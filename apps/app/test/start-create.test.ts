import { slugify, utcToZonedLocal } from "@evoly/core";
import { describe, expect, it, vi } from "vitest";

// appels du site vitrine (evoly.me/start) vers l'app, rejoués tels quels : requêtes avec leur origine, sans navigateur
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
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
const read = async (res: Response) => ({
  status: res.status,
  body: (await res.json()) as Record<string, unknown> & {
    restants: string[];
    organisation: { id: string; slug: string; nom: string; nouvelle: boolean };
    evenement: { id: string; titre: string; adresse: string };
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
      country: "BE",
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

    // en ligne avant Mollie (RG-ONB-03) : la page dit que la vente n'est pas encore ouverte
    expect(await read(await publish(cookie, id))).toEqual({
      status: 200,
      body: { adresse: `${slugify(titre)}.${BASE}`, venteOuverte: false },
    });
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
