import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// Offre payante (docs/OFFRES.md, décision du porteur du 23 novembre 2026) : le Pro offert reste aux associations, les
// autres organisations ont 3 mois de Pro pour 1 €, payé une fois sur la page de Mollie, sans mandat ni prélèvement
// ensuite. Compte Mollie d'Evoly simulé (fetch), comme dans mollie-pro.test.ts.
process.env.MOLLIE_API_KEY = "test_essai_evoly";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers(),
}));

const { db } = await import("@/lib/db");
const { createOrganization } = await import("@/server/onboarding");
const { handleProWebhook, runProBilling, startOfferCheckout, startProTrial } =
  await import("@/server/proBilling");
const { proInvoicePdf } = await import("@/server/proInvoices");
const { billingState } = await import("@/server/billing");
const { parsePromotionForm } = await import("@/server/promotionForm");
const { effectivePlan, promotionGrantEnd } = await import("@evoly/core");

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
        { status: r!.status ?? 200 },
      );
    }),
  );
}
beforeEach(() => {
  calls.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

const rid = () => Math.random().toString(36).slice(2, 10);
const eur = (value: string) => ({ currency: "EUR", value });
const dir = mkdtempSync(join(tmpdir(), "offre-payante-"));
function pdfText(bytes: Uint8Array) {
  const file = join(dir, `${rid()}.pdf`);
  writeFileSync(file, bytes);
  return execFileSync("pdftotext", [file, "-"], { encoding: "utf8" })
    .replace(/[   ]/g, " ")
    .replace(/\s+/g, " ");
}

// offres créées par ce fichier : suspendues à la fin, pour ne pas faire naître en Pro les organisations des fichiers
// suivants (même base pour tous les fichiers)
const created: string[] = [];
afterAll(async () => {
  await db.promotion.updateMany({
    where: { id: { in: created } },
    data: { active: false },
  });
});

/** Les deux offres du porteur : 3 mois offerts aux associations, 3 mois pour 1 € aux autres. */
async function offers(paid: Record<string, unknown> = {}) {
  const free = await db.promotion.create({
    data: {
      code: `assos-${rid()}`,
      name: "Associations : 3 mois offerts",
      durationValue: 3,
      durationUnit: "MONTH",
      organizationTypes: ["ASSOCIATION"],
      priority: 100,
      showOnSite: false,
    },
  });
  const pros = await db.promotion.create({
    data: {
      code: `pros-${rid()}`,
      name: "3 mois de Pro pour 1 €",
      durationValue: 3,
      durationUnit: "MONTH",
      priceMinor: 100,
      organizationTypes: ["COMPANY", "PUBLIC_BODY", "INDIVIDUAL"],
      priority: 100,
      showOnSite: false,
      ...paid,
    },
  });
  created.push(free.id, pros.id);
  return { free, pros };
}

async function organizer(
  type: "ASSOCIATION" | "COMPANY" | "INDIVIDUAL" | "PUBLIC_BODY",
) {
  const id = rid();
  const user = await db.user.create({
    data: { name: "Lou", email: `lou.${id}@exemple.be`, emailVerified: true },
  });
  const org = await createOrganization(user.id, {
    name: `Organisation ${id}`,
    subdomain: `orga-${id}`,
    country: "BE",
    type,
  });
  const ctx = {
    organization: {
      id: org.id,
      slug: org.slug,
      currency: "EUR",
      timezone: "Europe/Brussels",
      locale: "fr",
    },
    user: { id: user.id },
  } as never;
  return { id, org, user, ctx };
}

const subOf = (o: { org: { id: string } }) =>
  db.subscription.findUniqueOrThrow({ where: { organizationId: o.org.id } });

/** Ouverture de la page de paiement de l'offre (client Mollie créé, paiement unique de 1 €). */
async function openOffer(o: Awaited<ReturnType<typeof organizer>>, now: Date) {
  mollie(
    {
      method: "POST",
      path: "/v2/customers",
      status: 201,
      body: { id: `cst_${o.id}` },
    },
    {
      method: "POST",
      path: "/v2/payments",
      status: 201,
      body: {
        id: `tr_offre${o.id}`,
        status: "open",
        amount: eur("1.00"),
        sequenceType: "oneoff",
        _links: {
          checkout: { href: `https://www.mollie.com/checkout/${o.id}` },
        },
      },
    },
  );
  const url = await startOfferCheckout(o.ctx, now);
  vi.unstubAllGlobals();
  return url;
}

/** Paiement de l'offre payé chez Mollie, signalé par le webhook. */
async function paid(
  o: Awaited<ReturnType<typeof organizer>>,
  now: Date,
  extra: Route[] = [],
) {
  mollie(
    {
      method: "GET",
      path: `/v2/payments/tr_offre${o.id}`,
      body: {
        id: `tr_offre${o.id}`,
        status: "paid",
        amount: eur("1.00"),
        method: "bancontact",
        sequenceType: "oneoff",
        paidAt: now.toISOString(),
        _links: {},
      },
    },
    ...extra,
  );
  await handleProWebhook(`tr_offre${o.id}`, now);
  vi.unstubAllGlobals();
}

describe("offre payante (RG-SUB-09, docs/OFFRES.md)", () => {
  it("à la création : une entreprise naît en Free avec l'offre en attente, à la place de l'essai ; une association garde le Pro offert ; une organisation Partenaire ne voit pas l'offre", async () => {
    const { free, pros } = await offers();
    const company = await organizer("COMPANY");
    let sub = await subOf(company);
    expect(sub).toMatchObject({
      planId: "free",
      status: "NONE",
      offerPromotionId: pros.id,
    });
    // rien n'est accordé ni compté avant le paiement
    expect(
      await db.promotionRedemption.count({
        where: { organizationId: company.org.id },
      }),
    ).toBe(0);
    expect(
      (await db.promotion.findUniqueOrThrow({ where: { id: pros.id } }))
        .redeemedCount,
    ).toBe(0);
    const state = await billingState(company.ctx);
    expect(state.paidOffer).toEqual({
      priceMinor: 100,
      durationValue: 3,
      durationUnit: "MONTH",
    });
    expect(state.trialEligible).toBe(false);
    await expect(startProTrial(company.ctx, "YEAR")).rejects.toMatchObject({
      code: "TRIAL_NOT_OFFERED",
    });

    // les particuliers et indépendants aussi (décision : tout sauf les associations)
    const individual = await organizer("INDIVIDUAL");
    expect((await subOf(individual)).offerPromotionId).toBe(pros.id);

    const asso = await organizer("ASSOCIATION");
    sub = await subOf(asso);
    expect(sub).toMatchObject({
      planId: "pro",
      status: "ACTIVE",
      offerPromotionId: null,
    });
    expect(effectivePlan(sub, new Date())).toBe("pro");
    expect(
      await db.promotionRedemption.findUniqueOrThrow({
        where: { organizationId: asso.org.id },
      }),
    ).toMatchObject({ promotionId: free.id });

    // offre Partenaire attribuée par Evoly : elle ne change pas, l'offre payante ne lui est ni montrée ni vendue
    await db.subscription.update({
      where: { organizationId: individual.org.id },
      data: { planId: "partner", status: "ACTIVE", currentPeriodEnd: null },
    });
    expect((await billingState(individual.ctx)).paidOffer).toBeNull();
    mollie();
    await expect(startOfferCheckout(individual.ctx)).rejects.toMatchObject({
      code: "ALREADY_SUBSCRIBED",
    });
    expect(calls).toHaveLength(0);
    expect(await subOf(individual)).toMatchObject({
      planId: "partner",
      status: "ACTIVE",
    });
  });

  it("3 mois de Pro pour 1 € : paiement unique sans mandat sur la page de Mollie, Pro jusqu'à la fin de l'offre, facture, puis retour en Free sans prélèvement", async () => {
    const { pros } = await offers();
    const o = await organizer("COMPANY");
    const now = new Date();
    expect(await openOffer(o, now)).toBe(
      `https://www.mollie.com/checkout/${o.id}`,
    );
    const create = calls.find(
      (c) => c.method === "POST" && c.url.pathname === "/v2/payments",
    )!;
    const body = JSON.parse(create.body);
    expect(body).toMatchObject({
      amount: eur("1.00"),
      sequenceType: "oneoff",
      customerId: `cst_${o.id}`,
      metadata: { organizationId: o.org.id, kind: "OFFER" },
    });
    const row = await db.subscriptionPayment.findFirstOrThrow({
      where: { organizationId: o.org.id },
    });
    expect(row).toMatchObject({
      kind: "OFFER",
      status: "OPEN",
      amountMinor: 100,
      interval: null,
    });
    expect(create.headers.get("idempotency-key")).toBe(`pro-payment:${row.id}`);

    await paid(o, now);
    // aucun mandat demandé : rien ne sera prélevé ensuite
    expect(calls.some((c) => c.url.pathname.includes("/mandates"))).toBe(false);
    const sub = await subOf(o);
    const until = promotionGrantEnd(pros, now);
    expect(sub).toMatchObject({
      planId: "pro",
      status: "ACTIVE",
      billingProvider: null,
      mollieMandateId: null,
      offerPromotionId: null,
      interval: null,
    });
    expect(sub.currentPeriodEnd?.getTime()).toBe(until.getTime());
    expect(effectivePlan(sub, now)).toBe("pro");
    expect(effectivePlan(sub, new Date(until.getTime() + 1))).toBe("free");
    expect(
      await db.promotionRedemption.findUniqueOrThrow({
        where: { organizationId: o.org.id },
      }),
    ).toMatchObject({ promotionId: pros.id, userId: o.user.id });
    expect(
      (await db.promotion.findUniqueOrThrow({ where: { id: pros.id } }))
        .redeemedCount,
    ).toBe(1);
    const payment = await db.subscriptionPayment.findUniqueOrThrow({
      where: { id: row.id },
    });
    expect(payment).toMatchObject({ status: "PAID", refundedAt: null });
    expect(payment.periodEnd?.getTime()).toBe(until.getTime());

    // facture de 1 €, sans périodicité, libellée « offre promotionnelle »
    const invoice = await db.proInvoice.findUniqueOrThrow({
      where: { paymentId: row.id },
    });
    expect(invoice).toMatchObject({ interval: null, totalMinor: 100 });
    expect(pdfText((await proInvoicePdf(invoice.id)).bytes)).toContain(
      "Evoly Pro, offre promotionnelle",
    );

    const state = await billingState(o.ctx);
    expect(state.offerPaid).toBe(true);
    expect(state.paidOffer).toBeNull();
    mollie();
    await expect(startOfferCheckout(o.ctx)).rejects.toMatchObject({
      code: "ALREADY_SUBSCRIBED",
    });

    // à la fin de l'offre : aucun prélèvement par la tâche horaire, l'organisation redevient Free (la base garde les
    // abonnements des autres fichiers : seuls ceux de cette organisation comptent)
    calls.length = 0;
    mollie();
    await runProBilling(new Date(until.getTime() + 60_000));
    expect(
      calls.filter(
        (c) =>
          c.method === "POST" &&
          c.url.pathname === "/v2/payments" &&
          JSON.parse(c.body).metadata?.organizationId === o.org.id,
      ),
    ).toHaveLength(0);
    expect(
      await db.subscriptionPayment.count({
        where: { organizationId: o.org.id },
      }),
    ).toBe(1);
  });

  it("offre épuisée entre l'ouverture du paiement et le paiement : remboursée une seule fois, rien n'est accordé ni facturé ; l'essai redevient possible", async () => {
    const { pros } = await offers({ maxRedemptions: 1 });
    const now = new Date();
    const a = await organizer("COMPANY");
    const b = await organizer("PUBLIC_BODY");
    await openOffer(a, now);
    await openOffer(b, now);
    await paid(a, now);
    expect((await subOf(a)).planId).toBe("pro");

    const rowB = await db.subscriptionPayment.findFirstOrThrow({
      where: { organizationId: b.org.id },
    });
    calls.length = 0;
    await paid(b, now, [
      {
        method: "POST",
        path: `/v2/payments/tr_offre${b.id}/refunds`,
        status: 201,
        body: { id: `re_${b.id}`, status: "pending" },
      },
    ]);
    const refund = calls.find((c) => c.url.pathname.endsWith("/refunds"))!;
    expect(JSON.parse(refund.body)).toMatchObject({ amount: eur("1.00") });
    expect(refund.headers.get("idempotency-key")).toBe(
      `pro-offer-refund:${rowB.id}`,
    );
    const paymentB = await db.subscriptionPayment.findUniqueOrThrow({
      where: { id: rowB.id },
    });
    expect(paymentB).toMatchObject({
      status: "PAID",
      periodStart: null,
      periodEnd: null,
    });
    expect(paymentB.refundedAt).not.toBeNull();
    expect((await subOf(b)).planId).toBe("free");
    expect(await db.proInvoice.count({ where: { paymentId: rowB.id } })).toBe(
      0,
    );
    expect(
      await db.auditLog.count({
        where: { action: "billing.offer_refunded", targetId: rowB.id },
      }),
    ).toBe(1);
    expect(
      (await db.promotion.findUniqueOrThrow({ where: { id: pros.id } }))
        .redeemedCount,
    ).toBe(1);

    // remboursée une seule fois : la tâche horaire ne la reprend pas
    calls.length = 0;
    mollie();
    await runProBilling(new Date(now.getTime() + 10 * 60_000));
    expect(
      calls.some(
        (c) => c.url.pathname === `/v2/payments/tr_offre${b.id}/refunds`,
      ),
    ).toBe(false);

    // l'offre n'est plus disponible : plus de bouton, l'essai revient
    const state = await billingState(b.ctx);
    expect(state.paidOffer).toBeNull();
    expect(state.trialEligible).toBe(true);
    mollie();
    await expect(startOfferCheckout(b.ctx)).rejects.toMatchObject({
      code: "OFFER_UNAVAILABLE",
    });
  });

  it("administration : prix vide (offerte), « 1 » ou « 0,02 » ; moins de 0,02 ou illisible, refusé", () => {
    const form = (price: string) => {
      const f = new FormData();
      for (const [k, v] of Object.entries({
        code: "pros-test",
        name: "3 mois pour 1 €",
        planId: "pro",
        durationValue: "3",
        durationUnit: "MONTH",
        audience: "ALL_NEW",
        perOwnerLimit: "1",
        priority: "0",
        price,
      }))
        f.set(k, v);
      return parsePromotionForm(f);
    };
    const price = (v: string) => {
      const r = form(v);
      return r.ok ? r.data.priceMinor : r.fields.price;
    };
    expect(price("")).toBeNull();
    expect(price("1")).toBe(100);
    expect(price("0,02")).toBe(2);
    expect(price("2.50")).toBe(250);
    expect(price("0,01")).toBe("validation.invalid");
    expect(price("un euro")).toBe("validation.invalid");
  });
});
