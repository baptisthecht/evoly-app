import {
  acquisitionFromVisit,
  serializeAcquisition,
  slugify,
  SOURCE_COOKIE,
  utcToZonedLocal,
} from "@evoly/core";
import { Prisma } from "@evoly/db";
import { beforeEach, describe, expect, it, vi } from "vitest";

// appels du site vitrine (evoly.me/start) vers l'app, rejoués tels quels : requêtes avec leur origine, sans navigateur ;
// l'origine de la visite, que le navigateur y joint après un accord aux cookies et que Next donne déjà décodée
const visite = vi.hoisted(() => ({ origine: undefined as string | undefined }));
beforeEach(() => void (visite.origine = undefined));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SOURCE_COOKIE && visite.origine
        ? { name, value: decodeURIComponent(visite.origine) }
        : undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));

const { db } = await import("@/lib/db");
const { APP, SITE, browserHeaders, rid, signedIn } =
  await import("./start-session");
const creer = await import("@/app/api/start/creer/route");
const evenement = await import("@/app/api/start/evenement/[id]/route");
const publier = await import("@/app/api/start/evenement/[id]/publier/route");
const lieux = await import("@/app/api/start/lieux/route");
const { findOrgContext } = await import("@/server/context");
const { updateEventSettings } = await import("@/server/events");
const { updateOrganizationSettings } = await import("@/server/organization");
const { loadPublicEvent } = await import("@/server/publicEvents");
const { acquisitionFunnel } = await import("@/server/acquisitionReport");
const jsQR = (await import("jsqr")).default;

const BASE = process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "localhost:3001";
const madeleine = {
  name: "La Madeleine",
  addressLine1: "Rue Duquesnoy 14",
  postalCode: "1000",
  city: "Bruxelles",
  country: "BE",
  lat: 50.8455,
  lon: 4.3545,
};
const tout = {
  date: "2027-04-17",
  heure: null,
  lieu: null,
  prixCentimes: null,
};

const req = (
  path: string,
  cookie: string | null,
  body: unknown,
  origin = SITE,
  fetchSite?: string,
) =>
  new Request(`${APP}${path}`, {
    method: "POST",
    headers: {
      ...browserHeaders(origin, "fr", fetchSite),
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const create = (cookie: string | null, body: unknown) =>
  creer.POST(req("/api/start/creer", cookie, body));
const give = (cookie: string, id: string, body: unknown) =>
  evenement.POST(req(`/api/start/evenement/${id}`, cookie, body), params(id));
const publish = (cookie: string, id: string) =>
  publier.POST(
    req(`/api/start/evenement/${id}/publier`, cookie, {}),
    params(id),
  );
const sales = (cookie: string | null, id: string, origin = SITE) =>
  evenement.GET(
    new Request(`${APP}/api/start/evenement/${id}`, {
      headers: {
        ...browserHeaders(origin, "fr"),
        ...(cookie ? { cookie } : {}),
      },
    }),
    params(id),
  );
/** Le code QR de la page, lu comme le lirait un téléphone : dessiné avec sa marge, puis décodé. */
const scan = ({ taille, modules }: { taille: number; modules: string }) => {
  const marge = 4;
  const px = 4;
  const w = (taille + 2 * marge) * px;
  const img = new Uint8ClampedArray(w * w * 4).fill(255);
  for (let r = 0; r < taille; r++)
    for (let c = 0; c < taille; c++)
      if (modules[r * taille + c] === "1")
        for (let y = 0; y < px; y++)
          for (let x = 0; x < px; x++) {
            const i = (((r + marge) * px + y) * w + (c + marge) * px + x) * 4;
            img[i] = img[i + 1] = img[i + 2] = 0;
          }
  return jsQR(img, w, w)?.data;
};
const read = async (res: Response) => ({
  status: res.status,
  body: (await res.json()) as Record<string, unknown> & {
    restants: string[];
    organisation: { id: string; slug: string; nom: string; nouvelle: boolean };
    evenement: { id: string; titre: string; adresse: string };
    mesure: string[];
    error?: string;
  },
});

describe("création rapide depuis evoly.me/start (US-ONB-03, RG-ONB-05, RG-ONB-06, RG-AUTH-10)", () => {
  it("tout laissé à plus tard : nom provisoire, brouillon à 00:00 sans lieu ni tarif ; les détails donnés un par un, puis la page en ligne, billets « bientôt en vente »", async () => {
    const { cookie, user } = await signedIn();
    const titre = `Bal des Lumières ${rid()}`;
    const res = await create(cookie, { titre, ...tout });
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    const { status, body } = await read(res);
    expect(status).toBe(200);
    expect(body.restants).toEqual([
      "ORGANIZATION_NAME_MISSING",
      "NO_TICKET_TYPE",
      "TIME_MISSING",
      "PLACE_MISSING",
    ]);
    // RG-ONB-05 : l'adresse de la page vient du titre
    expect(body.evenement.adresse).toBe(`${slugify(titre)}.${BASE}`);
    expect(body.organisation).toMatchObject({ nom: titre, nouvelle: true });
    // le nom du compte n'est jamais pris d'office : le titre en attendant, à confirmer ; adresse provisoire
    const org = await db.organization.findUniqueOrThrow({
      where: { id: body.organisation.id },
      include: { members: true },
    });
    expect(org).toMatchObject({
      name: titre,
      namePending: true,
      type: "ASSOCIATION",
      country: "FR", // rien ne dit le pays : ni lieu, ni fuseau (RG-ONB-09)
      timezone: "Europe/Paris",
    });
    expect(org.subdomain).toMatch(/^org-[a-z0-9]{8}$/);
    expect(org.termsAcceptedAt).not.toBeNull();
    expect(org.members.map((m) => m.userId)).toEqual([user.id]);
    const id = body.evenement.id;
    const ev = await db.event.findUniqueOrThrow({
      where: { id },
      include: { ticketTypes: true },
    });
    expect(ev).toMatchObject({
      status: "DRAFT",
      startTimePending: true,
      placePending: true,
      locationName: null,
      subdomain: slugify(titre),
    });
    expect(utcToZonedLocal(ev.startsAt, ev.timezone)).toBe("2027-04-17T00:00");
    expect(ev.ticketTypes).toEqual([]);

    // publier tant qu'il manque un détail : refusé, avec le premier
    expect(await read(await publish(cookie, id))).toMatchObject({
      status: 409,
      body: { error: "PUBLISH_ORGANIZATION_NAME_MISSING" },
    });

    const nom = `Cercle ${rid()}`;
    expect(
      (await read(await give(cookie, id, { organisation: nom }))).body.restants,
    ).toEqual(["NO_TICKET_TYPE", "TIME_MISSING", "PLACE_MISSING"]);
    // le nom confirmé donne aussi son adresse à l'organisation
    expect(
      await db.organization.findUniqueOrThrow({ where: { id: org.id } }),
    ).toMatchObject({ name: nom, namePending: false, subdomain: slugify(nom) });
    expect(
      (await read(await give(cookie, id, { organisation: nom }))).body,
    ).toEqual({
      error: "ORGANIZATION_NAME_SET",
    });

    expect(
      (await read(await give(cookie, id, { prixCentimes: 2200 }))).body
        .restants,
    ).toEqual(["TIME_MISSING", "PLACE_MISSING"]);
    expect(
      await db.ticketType.findMany({
        where: { eventId: id },
        select: { name: true, priceMinor: true },
      }),
    ).toEqual([{ name: "Entrée", priceMinor: 2200 }]);
    // un détail refusé n'en enregistre aucun : l'heure envoyée avec reste à donner
    expect(
      (
        await read(
          await give(cookie, id, { prixCentimes: 1000, heure: "23:00" }),
        )
      ).body,
    ).toEqual({
      error: "PRICE_ALREADY_SET",
    });
    expect(
      (await db.event.findUniqueOrThrow({ where: { id } })).startTimePending,
    ).toBe(true);

    expect(
      (await read(await give(cookie, id, { heure: "21:30" }))).body.restants,
    ).toEqual(["PLACE_MISSING"]);
    expect(
      (await read(await give(cookie, id, { lieu: madeleine }))).body.restants,
    ).toEqual([]);
    const ready = await db.event.findUniqueOrThrow({ where: { id } });
    expect(utcToZonedLocal(ready.startsAt, ready.timezone)).toBe(
      "2027-04-17T21:30",
    );
    expect(ready).toMatchObject({
      startTimePending: false,
      placePending: false,
      locationName: "La Madeleine",
      city: "Bruxelles",
      latitude: 50.8455,
    });

    // en ligne avant Mollie (RG-ONB-03) : la page dit que la vente n'est pas encore ouverte ; le code QR de la page,
    // pour les affiches et la story, mène à son adresse
    const enLigne = await read(await publish(cookie, id));
    expect(enLigne).toEqual({
      status: 200,
      body: {
        adresse: `${slugify(titre)}.${BASE}`,
        venteOuverte: false,
        qr: {
          taille: expect.any(Number),
          modules: expect.stringMatching(/^[01]+$/),
        },
      },
    });
    const qr = enLigne.body.qr as { taille: number; modules: string };
    expect(qr.modules).toHaveLength(qr.taille ** 2);
    expect(scan(qr)).toBe(`https://${slugify(titre)}.${BASE}`);
    expect((await db.event.findUniqueOrThrow({ where: { id } })).status).toBe(
      "PUBLISHED",
    );
    expect((await loadPublicEvent({ id }))!.ticketTypes).toEqual([
      expect.objectContaining({ awaitingPayments: true, onSale: false }),
    ]);
    // un brouillon seulement : les détails ne changent plus une page en ligne
    expect(
      (await read(await give(cookie, id, { heure: "22:00" }))).body,
    ).toEqual({
      error: "EVENT_NOT_DRAFT",
    });
  });

  it("heure, lieu et prix donnés avant le compte : seul le nom reste ; billets gratuits, la vente s'ouvre à la publication", async () => {
    const { cookie } = await signedIn();
    const titre = `Concert ${rid()}`;
    const { body } = await read(
      await create(cookie, {
        titre,
        date: "2027-05-08",
        heure: "20:00",
        lieu: madeleine,
        prixCentimes: 0,
      }),
    );
    expect(body.restants).toEqual(["ORGANIZATION_NAME_MISSING"]);
    const id = body.evenement.id;
    const ev = await db.event.findUniqueOrThrow({
      where: { id },
      include: { ticketTypes: true },
    });
    expect(utcToZonedLocal(ev.startsAt, ev.timezone)).toBe("2027-05-08T20:00");
    expect(ev).toMatchObject({
      startTimePending: false,
      placePending: false,
      locationName: "La Madeleine",
      longitude: 4.3545,
    });
    expect(ev.ticketTypes.map((t) => [t.name, t.priceMinor])).toEqual([
      ["Entrée", 0],
    ]);
    await give(cookie, id, { organisation: `Asso ${rid()}` });
    expect((await read(await publish(cookie, id))).body).toMatchObject({
      venteOuverte: true,
    });
  });

  it("le même envoi répété ne crée qu'une organisation et qu'un événement ; une autre saisie, ou la même un quart d'heure plus tard, en crée un autre (RG-ONB-08)", async () => {
    const { cookie, user } = await signedIn();
    const saisie = {
      titre: `Loto ${rid()}`,
      date: "2027-05-22",
      heure: "19:00",
      lieu: madeleine,
      prixCentimes: 500,
    };
    const ids = (r: Awaited<ReturnType<typeof read>>) => [
      r.status,
      r.body.organisation.id,
      r.body.evenement.id,
    ];
    // deux envois en même temps : le retour de Google ou d'Apple en faisait parfois deux
    const [a, b] = await Promise.all([
      create(cookie, saisie).then(read),
      create(cookie, saisie).then(read),
    ]);
    expect(ids(b)).toEqual(ids(a));
    // l'inscription et l'organisation ne se transmettent à Google qu'une fois
    expect([a, b].flatMap((r) => r.body.mesure)).toEqual([
      "sign_up",
      "organization_created",
    ]);
    // puis encore une fois, la première terminée : la même réponse, rien de plus
    const c = await read(await create(cookie, saisie));
    expect(c).toEqual({ ...a, body: { ...a.body, mesure: [] } });
    expect(c.body.organisation.nouvelle).toBe(true);
    const miens = () =>
      Promise.all([
        db.organizationMember.count({ where: { userId: user.id } }),
        db.event.count({ where: { createdById: user.id } }),
      ]);
    expect(await miens()).toEqual([1, 1]);

    // dans une organisation choisie aussi
    await give(cookie, a.body.evenement.id, { organisation: `Asso ${rid()}` });
    const dans = {
      ...saisie,
      heure: null,
      organisationId: a.body.organisation.id,
    };
    const [d, e] = await Promise.all([
      create(cookie, dans).then(read),
      create(cookie, dans).then(read),
    ]);
    expect(ids(e)).toEqual(ids(d));
    expect(ids(await read(await create(cookie, dans)))).toEqual(ids(d));
    expect(await miens()).toEqual([1, 2]);

    // un autre prix : un autre événement
    await create(cookie, { ...dans, prixCentimes: 800 });
    expect(await miens()).toEqual([1, 3]);
    // la même saisie un quart d'heure plus tard : voulue, elle crée son événement
    await db.event.update({
      where: { id: d.body.evenement.id },
      data: { createdAt: new Date(Date.now() - 16 * 60_000) },
    });
    const plusTard = await read(await create(cookie, dans));
    expect(plusTard.body.evenement.id).not.toBe(d.body.evenement.id);
    expect(await miens()).toEqual([1, 4]);
  });

  it("l'origine de la visite suit le compte jusqu'à l'administration ; à Google, l'inscription d'un compte né ici et chaque nouvelle organisation (RG-RGPD-08)", async () => {
    const origine = (url: string, referrer = "") =>
      serializeAcquisition(
        acquisitionFromVisit({
          url,
          referrer,
          baseDomain: "evoly.me",
          adsAllowed: true,
        })!,
      );
    const gardee = async (id: string) =>
      (await db.organization.findUniqueOrThrow({ where: { id } })).acquisition;
    const saisie = () => ({ titre: `Bal ${rid()}`, ...tout });

    // arrivée par une annonce, cookies acceptés
    visite.origine = origine(
      "https://evoly.me/start/?utm_source=google&utm_medium=cpc&utm_campaign=belgique+-20%25&gclid=Cj0abc",
    );
    const a = await signedIn();
    const annonce = (await read(await create(a.cookie, saisie()))).body;
    expect(annonce.mesure).toEqual(["sign_up", "organization_created"]);
    expect(await gardee(annonce.organisation.id)).toMatchObject({
      source: "google",
      medium: "cpc",
      campaign: "belgique -20%",
      gclid: "Cj0abc",
      landing: "/start/",
    });
    const { detail } = await acquisitionFunnel(new Date(Date.now() - 60_000));
    expect(detail.find((d) => d.id === annonce.organisation.id)).toMatchObject({
      source: "google",
      campaign: "belgique -20%",
      gclid: "Cj0abc",
    });
    // une deuxième organisation n'est pas une deuxième inscription ; un événement de plus dans la sienne n'est rien
    const autre = (await read(await create(a.cookie, saisie()))).body;
    expect(autre.mesure).toEqual(["organization_created"]);
    const dedans = await create(a.cookie, {
      ...saisie(),
      organisationId: autre.organisation.id,
    });
    expect((await read(dedans)).body.mesure).toEqual([]);

    // inscription dans l'application, qui l'a déjà transmise, puis connexion une minute plus tard ; compte plus ancien
    for (const minutes of [1, 16]) {
      const { cookie, user } = await signedIn();
      await db.user.update({
        where: { id: user.id },
        data: { createdAt: new Date(Date.now() - minutes * 60_000) },
      });
      const { mesure } = (await read(await create(cookie, saisie()))).body;
      expect(mesure, `${minutes} min`).toEqual(["organization_created"]);
    }

    // cookies acceptés après la création : l'origine arrive avec l'étape suivante, puis ne change plus
    visite.origine = undefined;
    const b = await signedIn();
    const tard = (await read(await create(b.cookie, saisie()))).body;
    const id = tard.organisation.id;
    expect(await gardee(id)).toBeNull();
    await give(b.cookie, tard.evenement.id, { heure: "20:00" });
    expect(await gardee(id)).toBeNull();
    // un membre invité est arrivé autrement : son origine n'est pas celle de l'organisation
    const invite = await signedIn();
    const role = await db.role.findFirstOrThrow({
      where: { systemKey: "ADMIN" },
    });
    await db.organizationMember.create({
      data: { organizationId: id, userId: invite.user.id, roleId: role.id },
    });
    visite.origine = origine("https://evoly.me/?utm_source=courriel");
    const parInvite = { heure: "21:00" };
    expect(
      (await read(await give(invite.cookie, tard.evenement.id, parInvite)))
        .status,
    ).toBe(200);
    expect(await gardee(id)).toBeNull();
    visite.origine = origine(
      "https://evoly.me/start/",
      "https://www.google.be/",
    );
    await give(b.cookie, tard.evenement.id, { organisation: `Club ${rid()}` });
    expect(await gardee(id)).toMatchObject({ medium: "organic" });
    visite.origine = origine("https://evoly.me/?utm_source=instagram");
    await give(b.cookie, tard.evenement.id, { lieu: madeleine });
    expect(await gardee(id)).toMatchObject({ medium: "organic" });
    // à la publication aussi ; une organisation plus ancienne garde son origine inconnue
    for (const [age, source] of [
      [1, "instagram"],
      [25, undefined],
    ] as const) {
      await db.organization.update({
        where: { id },
        data: {
          acquisition: Prisma.DbNull,
          createdAt: new Date(Date.now() - age * 3600_000),
        },
      });
      await db.event.update({
        where: { id: tard.evenement.id },
        data: { status: "DRAFT" },
      });
      if (age === 1)
        await give(b.cookie, tard.evenement.id, { prixCentimes: 0 });
      expect(
        (await read(await publish(b.cookie, tard.evenement.id))).status,
      ).toBe(200);
      expect((await gardee(id)) as { source?: string } | null).toEqual(
        source ? expect.objectContaining({ source }) : null,
      );
    }
  });

  it("la page restée ouverte après la publication fête la première vente : commandes payées des acheteurs et la première, pour qui voit les commandes", async () => {
    const { cookie } = await signedIn();
    const titre = `Gala ${rid()}`;
    const { body } = await read(
      await create(cookie, {
        titre,
        date: "2027-06-12",
        heure: "20:00",
        lieu: madeleine,
        prixCentimes: 0,
      }),
    );
    const id = body.evenement.id;
    await give(cookie, id, { organisation: `Cercle ${rid()}` });
    await publish(cookie, id);
    expect(await read(await sales(cookie, id))).toEqual({
      status: 200,
      body: { commandes: 0, premiere: null },
    });

    const ev = await db.event.findUniqueOrThrow({
      where: { id },
      include: { ticketTypes: true },
    });
    const order = (
      status: "PAID" | "PENDING" | "PARTIALLY_REFUNDED",
      first: string,
      quantity: number,
      minutesAgo: number,
      source: "ONLINE" | "COMPLIMENTARY" | "IMPORT" = "ONLINE",
    ) =>
      db.order.create({
        data: {
          reference: `EVO-${rid()}`,
          organizationId: ev.organizationId,
          eventId: id,
          buyerEmail: `${rid()}@exemple.be`,
          buyerFirstName: first,
          buyerLastName: "Martin",
          currency: "EUR",
          subtotalMinor: 0,
          totalMinor: 0,
          status,
          source,
          paidAt:
            status === "PENDING"
              ? null
              : new Date(Date.now() - minutesAgo * 60_000),
          feeSnapshot: {},
          accessTokenHash: rid(),
          items: {
            create: [
              {
                ticketTypeId: ev.ticketTypes[0]!.id,
                quantity,
                unitPriceMinor: 0,
              },
            ],
          },
        },
      });
    // ni une commande en attente, ni des billets offerts par l'organisateur, ni une liste importée ; la première payée
    // par un acheteur est fêtée, même remboursée en partie depuis
    await order("PENDING", "Tom", 4, 0);
    await order("PAID", "Inès", 2, 30, "COMPLIMENTARY");
    await order("PAID", "Hugo", 3, 20, "IMPORT");
    expect((await read(await sales(cookie, id))).body).toEqual({
      commandes: 0,
      premiere: null,
    });
    await order("PAID", "Zoé", 1, 1);
    await order("PARTIALLY_REFUNDED", "Léa", 2, 5);
    expect(await read(await sales(cookie, id))).toEqual({
      status: 200,
      body: {
        commandes: 2,
        premiere: { prenom: "Léa", nom: "Martin", billets: 2 },
      },
    });

    // sans compte, depuis un autre site, un autre compte, un événement inconnu
    expect((await read(await sales(null, id))).status).toBe(401);
    expect(
      await read(await sales(cookie, id, "https://attaquant.example")),
    ).toMatchObject({ status: 403, body: { error: "INVALID_ORIGIN" } });
    const autre = await signedIn();
    expect(await read(await sales(autre.cookie, id))).toMatchObject({
      status: 403,
      body: { error: "FORBIDDEN" },
    });
    expect(await read(await sales(cookie, `inconnu-${rid()}`))).toMatchObject({
      status: 404,
      body: { error: "NOT_FOUND" },
    });
  });

  it("compte qui a déjà une organisation : l'événement s'y ajoute ; celle d'un autre compte, ses événements et une adresse prise", async () => {
    const a = await signedIn();
    const titre = `Gala ${rid()}`;
    const first = (await read(await create(a.cookie, { titre, ...tout }))).body;
    await give(a.cookie, first.evenement.id, { organisation: `Club ${rid()}` });
    // même titre, même année : l'adresse suivante, avec l'année (RG-ONB-05)
    const second = (
      await read(
        await create(a.cookie, {
          titre,
          ...tout,
          prixCentimes: 1500,
          organisationId: first.organisation.id,
        }),
      )
    ).body;
    expect(second.organisation).toMatchObject({
      id: first.organisation.id,
      nouvelle: false,
    });
    expect(second.evenement.adresse).toBe(`${slugify(titre)}-2027.${BASE}`);
    expect(second.restants).toEqual(["TIME_MISSING", "PLACE_MISSING"]);

    const b = await signedIn();
    expect(
      await read(
        await create(b.cookie, {
          titre,
          ...tout,
          organisationId: first.organisation.id,
        }),
      ),
    ).toMatchObject({ status: 403, body: { error: "FORBIDDEN" } });
    expect(
      await read(await give(b.cookie, first.evenement.id, { heure: "20:00" })),
    ).toMatchObject({ status: 403, body: { error: "FORBIDDEN" } });
    expect(
      await read(await publish(b.cookie, first.evenement.id)),
    ).toMatchObject({ status: 403, body: { error: "FORBIDDEN" } });
    expect(
      await read(
        await give(b.cookie, "c000000000000000000000000", { heure: "20:00" }),
      ),
    ).toMatchObject({ status: 404, body: { error: "NOT_FOUND" } });
    // organisation suspendue par Evoly : plus rien ne change (section 9.24)
    await db.organization.update({
      where: { id: first.organisation.id },
      data: { status: "SUSPENDED" },
    });
    expect(
      await read(await give(a.cookie, second.evenement.id, { heure: "20:00" })),
    ).toMatchObject({ status: 403, body: { error: "FORBIDDEN" } });
  });

  it("dans l'app : l'enregistrement automatique ne confirme ni l'heure ni le lieu ; une heure choisie, un lieu saisi et le nom enregistré, si", async () => {
    const { cookie, user } = await signedIn();
    const titre = `Soirée ${rid()}`;
    const { body } = await read(await create(cookie, { titre, ...tout }));
    const id = body.evenement.id;
    const ctx = {
      ...(await findOrgContext(user.id, body.organisation.slug))!,
      user: { id: user.id, name: user.name, email: user.email },
    };
    const settings = {
      title: `${titre} !`,
      startsAtLocal: "2027-04-17T00:00",
      timezone: "Europe/Brussels",
      locationType: "PHYSICAL" as const,
      locationName: "",
      maxTicketsPerOrder: 10,
      visibility: "PUBLIC" as const,
      refundPolicy: "NON_REFUNDABLE" as const,
      resaleEnabled: false,
      resaleCutoffMinutes: 120,
      showResaleSection: false,
    };
    const flags = async () =>
      db.event.findUniqueOrThrow({
        where: { id },
        select: { title: true, startTimePending: true, placePending: true },
      });
    await updateEventSettings(ctx, id, settings);
    expect(await flags()).toEqual({
      title: `${titre} !`,
      startTimePending: true,
      placePending: true,
    });
    await updateEventSettings(ctx, id, {
      ...settings,
      startsAtLocal: "2027-04-18T00:00",
    }); // la date seule
    expect(await flags()).toMatchObject({ startTimePending: true });
    await updateEventSettings(ctx, id, {
      ...settings,
      startsAtLocal: "2027-04-18T19:00",
    });
    expect(await flags()).toMatchObject({
      startTimePending: false,
      placePending: true,
    });
    await updateEventSettings(ctx, id, {
      ...settings,
      startsAtLocal: "2027-04-18T19:00",
      locationName: "Le Botanique",
      city: "Bruxelles",
    });
    expect(await flags()).toMatchObject({ placePending: false });
    // un lieu donné ne peut plus être retiré
    await expect(
      updateEventSettings(ctx, id, {
        ...settings,
        startsAtLocal: "2027-04-18T19:00",
      }),
    ).rejects.toMatchObject({ code: "LOCATION_REQUIRED" });

    const nom = `Asso ${rid()}`;
    await updateOrganizationSettings(ctx, {
      name: nom,
      type: "ASSOCIATION",
      country: "BE",
      currency: "EUR",
      locale: "fr",
      timezone: "Europe/Brussels",
      vatRegistered: false,
    });
    expect(
      await db.organization.findUniqueOrThrow({
        where: { id: body.organisation.id },
        select: { namePending: true, subdomain: true },
      }),
    ).toEqual({ namePending: false, subdomain: slugify(nom) });
  });

  it("RG-ONB-09 : la nouvelle organisation prend le pays du lieu, sinon celui de l'appareil, sinon la France, avec sa devise, son fuseau et sa langue", async () => {
    const born = async (body: object) => {
      const { cookie } = await signedIn();
      const res = await read(
        await create(cookie, { titre: `Concert ${rid()}`, ...tout, ...body }),
      );
      expect(res.status).toBe(200);
      const org = await db.organization.findUniqueOrThrow({
        where: { id: res.body.organisation.id },
        select: {
          country: true,
          currency: true,
          timezone: true,
          locale: true,
          events: { select: { country: true, timezone: true } },
        },
      });
      return [
        org.country,
        org.currency,
        org.timezone,
        org.locale,
        ...org.events.flatMap((e) => [e.country, e.timezone]),
      ];
    };
    const france = ["FR", "EUR", "Europe/Paris", "fr", "FR", "Europe/Paris"];
    expect(await born({ fuseau: "Europe/Paris" })).toEqual(france);
    expect(await born({ fuseau: "Europe/Zurich" })).toEqual([
      ...["CH", "CHF", "Europe/Zurich", "fr"],
      ...["CH", "Europe/Zurich"],
    ]);
    // le lieu passe avant l'appareil
    expect(await born({ fuseau: "Europe/Paris", lieu: madeleine })).toEqual([
      ...["BE", "EUR", "Europe/Brussels", "fr"],
      ...["BE", "Europe/Brussels"],
    ]);
    // un fuseau d'ailleurs ou illisible n'empêche jamais de créer
    expect(await born({ fuseau: "America/Montreal" })).toEqual(france);
    expect(await born({ fuseau: "x".repeat(100) })).toEqual(france);
    expect(await born({ fuseau: 12 })).toEqual(france);
  });

  it("RG-EVT-16 : les lieux proposés sont d'abord cherchés dans le pays du fuseau de l'appareil", async () => {
    const asked: URL[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        asked.push(new URL(url));
        return new Response(JSON.stringify({ features: [] }));
      }),
    );
    try {
      for (const zone of ["Europe/Lisbon", "", null])
        await lieux.GET(
          new Request(
            `${APP}/api/start/lieux?q=${rid()}${zone === null ? "" : `&fuseau=${encodeURIComponent(zone)}`}`,
            { headers: { origin: SITE, "x-evoly-locale": "fr" } },
          ),
        );
    } finally {
      vi.unstubAllGlobals();
    }
    expect(asked.map((u) => u.searchParams.get("lat"))).toEqual([
      "38.7223",
      "48.8566",
      "48.8566",
    ]);
  });

  it("appels refusés (RG-AUTH-10) : sans compte, depuis un autre site ou une page d'organisateur, données invalides ; la question préalable et les lieux", async () => {
    const { cookie } = await signedIn();
    const titre = `Refus ${rid()}`;
    expect(await read(await create(null, { titre, ...tout }))).toMatchObject({
      status: 401,
      body: { error: "UNAUTHENTICATED" },
    });
    for (const [origin, site] of [
      ["https://attaquant.example", "cross-site"],
      [`http://club.${BASE}`, "same-site"], // la page d'un organisateur : même site, autre origine
    ] as const)
      expect(
        await read(
          await creer.POST(
            req("/api/start/creer", cookie, { titre, ...tout }, origin, site),
          ),
        ),
      ).toMatchObject({ status: 403, body: { error: "INVALID_ORIGIN" } });
    expect(
      await read(await create(cookie, { titre, ...tout, heure: "25:00" })),
    ).toMatchObject({ status: 400, body: { error: "INVALID_INPUT" } });
    expect(
      await read(await create(cookie, { titre, ...tout, date: "2027-02-30" })),
    ).toMatchObject({ status: 409, body: { error: "INVALID_DATE" } });
    expect(
      await read(await create(cookie, { titre, ...tout, prixCentimes: 50 })),
    ).toMatchObject({ status: 409 }); // un billet payant coûte au moins 1 €
    expect(await db.event.count({ where: { title: titre } })).toBe(0);

    const pre = creer.OPTIONS(
      new Request(`${APP}/api/start/creer`, {
        method: "OPTIONS",
        headers: { origin: SITE },
      }),
    );
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(pre.headers.get("access-control-allow-methods")).toContain("POST");

    const places = await lieux.GET(
      new Request(`${APP}/api/start/lieux?q=ab`, {
        headers: { origin: SITE, "x-evoly-locale": "nl" },
      }),
    );
    expect(places.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(await places.json()).toEqual({ lieux: [] }); // moins de trois lettres : rien à chercher
  });
});
