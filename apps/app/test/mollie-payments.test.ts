import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

process.env.MOLLIE_CLIENT_ID = "app_essai_evoly";
process.env.MOLLIE_CLIENT_SECRET = "secret_essai_evoly";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers(),
}));

const { db } = await import("@/lib/db");
const { cancelReservation, reserveOrder, reservationByToken, submitBuyer } =
  await import("@/server/checkout");
const { saveMollieAuthorization } = await import("@/server/mollieAccounts");
const { paymentAccountFor, syncPaymentFromMollie } =
  await import("@/server/molliePayments");
const { eventPublicationBlockers } = await import("@/server/events");
const { POST: webhook } = await import("@/app/api/webhooks/mollie/route");

type Route = { method: string; path: string; status?: number; body?: unknown };
type Call = { method: string; url: URL; body: string; headers: Headers };
const calls: Call[] = [];

/** Mollie répond selon la méthode et le chemin ; chaque réponse ne sert qu'une fois, dans l'ordre donné. */
function mollie(...routes: Route[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init: RequestInit = {}) => {
      const url = new URL(String(input));
      const method = init.method ?? "GET";
      calls.push({
        method,
        url,
        body: typeof init.body === "string" ? init.body : "",
        headers: new Headers(init.headers),
      });
      const i = routes.findIndex(
        (r) => r.method === method && r.path === url.pathname,
      );
      if (i < 0)
        return new Response(
          JSON.stringify({
            status: 404,
            title: "Not Found",
            detail: url.pathname,
          }),
          { status: 404 },
        );
      const [r] = routes.splice(i, 1);
      return new Response(
        r!.body === undefined ? null : JSON.stringify(r!.body),
        {
          status: r!.status ?? 200,
        },
      );
    }),
  );
}
beforeEach(() => {
  calls.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

const rid = () => Math.random().toString(36).slice(2, 10);
const days = (n: number) => new Date(Date.now() + n * 86_400_000);
const buyer = (email: string) => ({
  firstName: "Léa",
  lastName: "Martin",
  email,
  marketingOptIn: false,
});
const tokens = {
  access_token: "access_mollie",
  refresh_token: "refresh_mollie",
  expires_in: 3600,
  token_type: "bearer",
  scope: "payments.read payments.write refunds.write",
};
const checkout = (id: string) => ({
  href: `https://www.mollie.com/checkout/select-method/${id}`,
});

/** Organisation au compte Mollie prêt, événement à 15 € (100 places). */
async function setup(o: { ready?: boolean; capacity?: number } = {}) {
  const id = rid();
  const org = await db.organization.create({
    data: {
      name: `Club ${id}`,
      slug: `club-${id}`,
      subdomain: `club-${id}`,
      country: "BE",
      currency: "EUR",
      timezone: "Europe/Brussels",
      locale: "fr",
    },
  });
  const account = await saveMollieAuthorization({
    organizationId: org.id,
    mollieOrganizationId: `org_${id}`,
    tokens,
    testmode: false,
  });
  if (o.ready !== false)
    await db.mollieAccount.update({
      where: { id: account.id },
      data: {
        profileId: `pfl_${id}`,
        profileStatus: "verified",
        methods: ["bancontact", "creditcard"],
        onboardingStatus: "COMPLETED",
        canReceivePayments: true,
      },
    });
  const event = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `gala-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Gala ${id}`,
      currency: "EUR",
      timezone: "Europe/Brussels",
      startsAt: days(30),
      status: "PUBLISHED",
      visibility: "PUBLIC",
      capacity: o.capacity ?? null,
      ticketTypes: {
        create: [
          {
            name: "Entrée",
            priceMinor: 1500,
            currency: "EUR",
            quantity: 100,
            sortOrder: 0,
          },
        ],
      },
    },
    include: { ticketTypes: true },
  });
  return { id, org, event, ticketTypeId: event.ticketTypes[0]!.id };
}

async function reserveAndStart(s: Awaited<ReturnType<typeof setup>>) {
  const r = await reserveOrder({
    eventId: s.event.id,
    lines: [{ ticketTypeId: s.ticketTypeId, quantity: 2 }],
    locale: "fr",
  });
  const paymentId = `tr_${rid()}`;
  mollie({
    method: "POST",
    path: "/v2/payments",
    status: 201,
    body: {
      id: paymentId,
      status: "open",
      amount: { currency: "EUR", value: "31.88" },
      _links: { checkout: checkout(paymentId) },
    },
  });
  const res = await submitBuyer(
    r.token,
    buyer(`lea.${rid()}@exemple.be`),
    undefined,
    {
      returnUrl: `https://club.evoly.me/billets/${r.token}`,
    },
  );
  vi.unstubAllGlobals();
  // l'appel de création est rendu à part : les vérifications suivantes ne voient que leurs propres appels
  const create = calls.find((c) => c.method === "POST")!;
  calls.length = 0;
  return { r, res, paymentId, create };
}

const paid = (
  id: string,
  fingerprint: string | null = "fp_carte",
  value = "31.88", // 2 billets à 15 € et leurs frais de service (2 × 0,94 €)
) => ({
  id,
  status: "paid",
  amount: { currency: "EUR", value },
  method: "creditcard",
  details: fingerprint ? { cardFingerprint: fingerprint } : null,
  _links: {},
});

describe("paiement des billets par Mollie : compte qui encaisse", () => {
  it("compte Mollie prêt : il encaisse ; pas encore prêt, ou aucun compte : aucun", async () => {
    const ready = await setup();
    expect(await paymentAccountFor(ready.org.id)).toMatchObject({
      provider: "MOLLIE",
      account: { organizationId: ready.org.id, profileId: `pfl_${ready.id}` },
    });
    const notReady = await setup({ ready: false });
    expect(await paymentAccountFor(notReady.org.id)).toBeNull();
    await db.mollieAccount.delete({
      where: { organizationId: notReady.org.id },
    });
    expect(await paymentAccountFor(notReady.org.id)).toBeNull();
  });

  it("publication d'un événement payant : un compte Mollie prêt est nécessaire, et suffit", async () => {
    const s = await setup();
    const ctx = (mollieReady: boolean) =>
      ({
        organization: { id: s.org.id },
        mollie: mollieReady ? { ready: true } : null,
      }) as never;
    expect(await eventPublicationBlockers(ctx(true), s.event.id)).not.toContain(
      "MOLLIE_REQUIRED",
    );
    expect(await eventPublicationBlockers(ctx(false), s.event.id)).toContain(
      "MOLLIE_REQUIRED",
    );
  });
});

describe("paiement des billets par Mollie : création du paiement", () => {
  it("réservation annoncée à payer par Mollie ; paiement créé sur le profil de l'organisateur, billets et frais de service en un seul paiement, frais de service en frais d'application (RG-FEE-06) ; réservation prolongée", async () => {
    const s = await setup();
    const before = Date.now();
    const { r, res, paymentId, create } = await reserveAndStart(s);
    expect(r.mollie).toBe(true);
    expect(res).toEqual({ kind: "REDIRECT", url: checkout(paymentId).href });
    const body = JSON.parse(create.body);
    const order = await db.order.findUniqueOrThrow({
      where: { id: r.orderId },
    });
    expect(order).toMatchObject({
      totalMinor: 3000,
      serviceFeeMinor: 188, // 2 × (0,49 € + 3 % de 15 €)
      applicationFeeMinor: 0, // plus de commission
    });
    expect(r).toMatchObject({ serviceFeeMinor: 188, payableMinor: 3188 });
    expect(body).toMatchObject({
      amount: { currency: "EUR", value: "31.88" }, // totalMinor + serviceFeeMinor
      profileId: `pfl_${s.id}`,
      redirectUrl: `https://club.evoly.me/billets/${r.token}`,
      locale: "fr_BE",
      metadata: { orderId: r.orderId, reference: order.reference },
    });
    expect(body.description).toContain(order.reference);
    expect(body.webhookUrl).toBeUndefined(); // adresse locale : Mollie la refuserait
    expect(body.testmode).toBeUndefined();
    // les frais de service, et eux seuls, vont à Evoly en frais d'application
    expect(body.applicationFee).toEqual({
      amount: { currency: "EUR", value: "1.88" },
      description: `Evoly ${order.reference}`,
    });
    expect(create.headers.get("authorization")).toBe("Bearer access_mollie");
    expect(create.headers.get("idempotency-key")).toBe(
      `order:${r.orderId}:mollie-payment:1`,
    );
    expect(order).toMatchObject({
      molliePaymentId: paymentId,
      paymentProvider: "MOLLIE",
      status: "PENDING",
    });
    expect(order.holdExpiresAt!.getTime()).toBeGreaterThanOrEqual(
      before + 15 * 60_000 - 1000,
    );
    // la page de paiement par code QR annonce aussi Mollie
    expect(await reservationByToken(r.token)).toMatchObject({
      mollie: true,
      totalMinor: 3000,
      serviceFeeMinor: 188,
      payableMinor: 3188,
    });
  });

  it("sans adresse de retour, pas de paiement ; paiement encore ouvert repris ; annulé, un nouveau est créé", async () => {
    const s = await setup();
    const { r, paymentId } = await reserveAndStart(s);
    await expect(
      submitBuyer(r.token, buyer("lea@exemple.be")),
    ).rejects.toMatchObject({ code: "PAYMENTS_UNAVAILABLE" });
    const again = { returnUrl: `https://club.evoly.me/billets/${r.token}` };
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      body: {
        id: paymentId,
        status: "open",
        _links: { checkout: checkout(paymentId) },
      },
    });
    expect(
      await submitBuyer(r.token, buyer("lea@exemple.be"), undefined, again),
    ).toEqual({ kind: "REDIRECT", url: checkout(paymentId).href });
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
    vi.unstubAllGlobals();
    const next = `tr_${rid()}`;
    mollie(
      {
        method: "GET",
        path: `/v2/payments/${paymentId}`,
        body: { id: paymentId, status: "canceled", _links: {} },
      },
      {
        method: "POST",
        path: "/v2/payments",
        status: 201,
        body: {
          id: next,
          status: "open",
          _links: { checkout: checkout(next) },
        },
      },
    );
    expect(
      await submitBuyer(r.token, buyer("lea@exemple.be"), undefined, again),
    ).toEqual({ kind: "REDIRECT", url: checkout(next).href });
    expect(
      calls.find((c) => c.method === "POST")!.headers.get("idempotency-key"),
    ).toBe(`order:${r.orderId}:mollie-payment:${paymentId}`);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: r.orderId } }))
        .molliePaymentId,
    ).toBe(next);
  });
});

describe("paiement des billets par Mollie : validation", () => {
  it("retour de l'acheteur : payé chez Mollie, commande validée avec le moyen de paiement et l'empreinte de la carte, billets émis", async () => {
    const s = await setup();
    const { r, paymentId } = await reserveAndStart(s);
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      body: paid(paymentId),
    });
    expect(await syncPaymentFromMollie(r.orderId)).toBe("paid");
    const order = await db.order.findUniqueOrThrow({
      where: { id: r.orderId },
      include: { tickets: true },
    });
    expect(order).toMatchObject({
      status: "PAID",
      paymentProvider: "MOLLIE",
      molliePaymentId: paymentId,
      paymentMethodType: "creditcard",
      cardFingerprint: "fp_carte",
      holdExpiresAt: null,
    });
    expect(order.tickets).toHaveLength(2);
    const tt = await db.ticketType.findUniqueOrThrow({
      where: { id: s.ticketTypeId },
    });
    expect(tt).toMatchObject({ quantitySold: 2, quantityHeld: 0 });
    // relu une seconde fois (webhook après le retour) : rien ne change
    vi.unstubAllGlobals();
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      body: paid(paymentId),
    });
    await syncPaymentFromMollie(r.orderId);
    expect(await db.ticket.count({ where: { orderId: r.orderId } })).toBe(2);
  });

  it("webhook : identifiant relu chez Mollie ; inconnu ignoré (200) ; manquant refusé (400) ; Mollie en panne : 500, Mollie relancera", async () => {
    const s = await setup();
    const { r, paymentId } = await reserveAndStart(s);
    const post = (id?: string) =>
      webhook(
        new Request("http://localhost/api/webhooks/mollie", {
          method: "POST",
          body: new URLSearchParams(id ? { id } : {}),
        }),
      );
    mollie();
    expect((await post("tr_inconnu123")).status).toBe(200);
    expect(calls).toHaveLength(0);
    expect((await post()).status).toBe(400);
    expect((await post("<script>")).status).toBe(200);
    vi.unstubAllGlobals();
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      status: 503,
      body: { title: "Unavailable" },
    });
    expect((await post(paymentId)).status).toBe(500);
    vi.unstubAllGlobals();
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      body: paid(paymentId),
    });
    expect((await post(paymentId)).status).toBe(200);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: r.orderId } })).status,
    ).toBe("PAID");
  });

  it("montant différent de celui de la commande, frais de service compris : rien n'est validé", async () => {
    const s = await setup();
    const { r, paymentId } = await reserveAndStart(s);
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      body: paid(paymentId, "fp", "1.00"),
    });
    await expect(syncPaymentFromMollie(r.orderId)).rejects.toMatchObject({
      code: "PAYMENT_AMOUNT_MISMATCH",
    });
    // le prix des billets sans les frais de service ne suffit pas non plus (RG-FEE-06)
    vi.unstubAllGlobals();
    mollie({
      method: "GET",
      path: `/v2/payments/${paymentId}`,
      body: paid(paymentId, "fp", "30.00"),
    });
    await expect(syncPaymentFromMollie(r.orderId)).rejects.toMatchObject({
      code: "PAYMENT_AMOUNT_MISMATCH",
    });
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: r.orderId } })).status,
    ).toBe("PENDING");
  });

  it("carte bloquée par l'organisation : paiement remboursé en entier chez Mollie, places libérées, aucun billet", async () => {
    const s = await setup();
    const blocked = await db.blockedBuyer.create({
      data: { organizationId: s.org.id, reason: "fraude" },
    });
    await db.blockedCard.create({
      data: {
        blockedBuyerId: blocked.id,
        organizationId: s.org.id,
        fingerprint: "fp_bloquee",
      },
    });
    const { r, paymentId } = await reserveAndStart(s);
    mollie(
      {
        method: "GET",
        path: `/v2/payments/${paymentId}`,
        body: paid(paymentId, "fp_bloquee"),
      },
      {
        method: "POST",
        path: `/v2/payments/${paymentId}/refunds`,
        status: 201,
        body: { id: "re_1", status: "pending" },
      },
    );
    await syncPaymentFromMollie(r.orderId);
    const refund = calls.find((c) => c.url.pathname.endsWith("/refunds"))!;
    expect(JSON.parse(refund.body)).toMatchObject({
      amount: { currency: "EUR", value: "31.88" }, // billets et frais de service rendus en entier
      metadata: { orderId: r.orderId, cause: "blocked" },
    });
    expect(refund.headers.get("idempotency-key")).toBe(
      `order:${r.orderId}:blocked-refund`,
    );
    const order = await db.order.findUniqueOrThrow({
      where: { id: r.orderId },
    });
    expect(order).toMatchObject({
      status: "REFUNDED",
      refundedMinor: 3000, // le prix des billets : jamais plus que totalMinor
      serviceFeeMinor: 188,
      cardFingerprint: "fp_bloquee",
    });
    expect(await db.ticket.count({ where: { orderId: r.orderId } })).toBe(0);
    expect(
      (await db.ticketType.findUniqueOrThrow({ where: { id: s.ticketTypeId } }))
        .quantityHeld,
    ).toBe(0);
  });

  it("paiement arrivé après la fin de la réservation, sans place restante : remboursé en entier chez Mollie", async () => {
    const s = await setup({ capacity: 2 });
    const { r, paymentId } = await reserveAndStart(s);
    // réservation libérée, puis les deux places vendues à quelqu'un d'autre
    await db.order.update({
      where: { id: r.orderId },
      data: { status: "EXPIRED" },
    });
    await db.ticketType.update({
      where: { id: s.ticketTypeId },
      data: { quantityHeld: 0, quantitySold: 2 },
    });
    mollie(
      {
        method: "GET",
        path: `/v2/payments/${paymentId}`,
        body: paid(paymentId),
      },
      {
        method: "POST",
        path: `/v2/payments/${paymentId}/refunds`,
        status: 201,
        body: { id: "re_2", status: "pending" },
      },
    );
    await syncPaymentFromMollie(r.orderId);
    const refund = calls.find((c) => c.url.pathname.endsWith("/refunds"))!;
    expect(JSON.parse(refund.body)).toMatchObject({
      amount: { value: "31.88" }, // billets et frais de service
      metadata: { cause: "unfulfilled" },
    });
    expect(
      await db.order.findUniqueOrThrow({ where: { id: r.orderId } }),
    ).toMatchObject({ status: "REFUNDED", refundedMinor: 3000 });
  });

  it("réservation annulée pendant le paiement chez Mollie, puis payée : remboursée en entier une seule fois, aucun billet, aucune place prise", async () => {
    const s = await setup();
    const { r, paymentId } = await reserveAndStart(s);
    // « Changer la sélection » dans un autre onglet, ou événement annulé : réservation annulée, places libérées
    await cancelReservation(r.token);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: r.orderId } })).status,
    ).toBe("CANCELLED");
    // l'acheteur termine quand même son paiement chez Mollie, qui appelle le webhook
    const relu = () =>
      mollie(
        {
          method: "GET",
          path: `/v2/payments/${paymentId}`,
          body: paid(paymentId),
        },
        {
          method: "POST",
          path: `/v2/payments/${paymentId}/refunds`,
          status: 201,
          body: { id: `re_${rid()}`, status: "pending" },
        },
      );
    const refunds = () =>
      calls.filter(
        (c) => c.method === "POST" && c.url.pathname.endsWith("/refunds"),
      );
    relu();
    expect(
      (
        await webhook(
          new Request("http://localhost/api/webhooks/mollie", {
            method: "POST",
            body: new URLSearchParams({ id: paymentId }),
          }),
        )
      ).status,
    ).toBe(200);
    expect(refunds()).toHaveLength(1);
    expect(JSON.parse(refunds()[0]!.body)).toMatchObject({
      amount: { currency: "EUR", value: "31.88" }, // billets et frais de service
      metadata: { orderId: r.orderId, cause: "cancelled" },
    });
    expect(refunds()[0]!.headers.get("idempotency-key")).toBe(
      `order:${r.orderId}:cancelled-refund`,
    );
    expect(
      await db.order.findUniqueOrThrow({ where: { id: r.orderId } }),
    ).toMatchObject({
      status: "REFUNDED",
      totalMinor: 3000,
      serviceFeeMinor: 188,
      refundedMinor: 3000,
      paymentMethodType: "creditcard",
    });
    expect(await db.ticket.count({ where: { orderId: r.orderId } })).toBe(0);
    expect(
      await db.ticketType.findUniqueOrThrow({ where: { id: s.ticketTypeId } }),
    ).toMatchObject({ quantitySold: 0, quantityHeld: 0 });
    // relu une seconde fois (Mollie rappelle le webhook quand le remboursement avance) : aucun second remboursement
    vi.unstubAllGlobals();
    relu();
    expect(await syncPaymentFromMollie(r.orderId)).toBe("paid");
    expect(refunds()).toHaveLength(1);
    expect(
      await db.order.findUniqueOrThrow({ where: { id: r.orderId } }),
    ).toMatchObject({ status: "REFUNDED", refundedMinor: 3000 });
  });
});
