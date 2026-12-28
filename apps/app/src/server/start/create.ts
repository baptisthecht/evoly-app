import "server-only";
import {
  addressCandidates,
  can,
  CoreError,
  slugify,
  utcToZonedLocal,
  zonedLocalToUtc,
  type Permission,
  type TrackedEvent,
} from "@evoly/core";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { countryOfTimeZone, findCountry } from "@/lib/countries";
import { findOrgContext, type OrgContext } from "@/server/context";
import {
  createEvent,
  eventPublicationBlockers,
  parsePrice,
  publishEvent,
} from "@/server/events";
import { mollieReady } from "@/server/mollieAccounts";
import { createOrganization } from "@/server/onboarding";
import { subdomainAvailability } from "@/server/subdomains";
import {
  completeAcquisition,
  justSignedUp,
  readAcquisition,
} from "@/server/trackingServer";
import { organizationPublicUrl } from "@/server/urls";
import {
  confirmOrganizationName,
  isUniqueViolation,
  provisionalSubdomain,
} from "./organisation";
import { organizationsForStart, type StartUser } from "./session";

/** Lieu choisi dans la liste des suggestions (`/api/start/lieux`) : la ville et le plan viennent avec. */
export interface StartPlace {
  name: string;
  addressLine1?: string;
  postalCode?: string;
  city?: string;
  country?: string;
  lat?: number;
  lon?: number;
}

/** Ce que le parcours a demandé avant le compte ; null : « Plus tard » (RG-ONB-06). */
export interface StartCreation {
  titre: string;
  date: string; // AAAA-MM-JJ, à l'heure du pays de l'organisation
  heure: string | null; // HH:MM
  lieu: StartPlace | null;
  prixCentimes: number | null; // 0 : gratuit
  /** une organisation du compte (où il peut créer un événement) ; absent : une nouvelle, nom à confirmer */
  organisationId?: string | null;
  /** fuseau de l'appareil : le pays de la nouvelle organisation tant que le lieu attend (RG-ONB-09) */
  fuseau?: string;
}

export interface StartDetails {
  organisation?: string;
  heure?: string;
  lieu?: StartPlace;
  prixCentimes?: number;
}

/** Nom du premier tarif, dans la langue de la page (il s'affiche sur la page et sur les billets). */
const ENTRY: Record<string, string> = {
  fr: "Entrée",
  en: "Admission",
  nl: "Toegang",
  de: "Eintritt",
  es: "Entrada",
  it: "Ingresso",
  pt: "Entrada",
};
const entryName = (locale: string) => ENTRY[locale] ?? ENTRY.fr!;
const price = (cents: number) => (cents / 100).toFixed(2);

/** Une vraie date du calendrier (« 2027-02-30 » refusée). */
function validDay(day: string): boolean {
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

async function contextFor(
  user: StartUser,
  slug: string,
  permission: Permission,
): Promise<OrgContext> {
  const found = await findOrgContext(user.id, slug);
  // organisation suspendue par Evoly : lecture seule (section 9.24)
  if (!found || found.readOnly || !can(found.membership, permission))
    throw new CoreError("FORBIDDEN");
  return { ...found, user } as OrgContext;
}

const place = (p: StartPlace, fallbackCountry: string) => ({
  locationType: "PHYSICAL" as const,
  locationName: p.name.trim(),
  addressLine1: p.addressLine1?.trim() || null,
  postalCode: p.postalCode?.trim() || null,
  city: p.city?.trim() || null,
  country: (
    findCountry((p.country ?? "").toUpperCase())?.code ?? fallbackCountry
  ).toUpperCase(),
  latitude: p.lat ?? null,
  longitude: p.lon ?? null,
});

/** Adresse de la page, telle que le parcours l'affiche : « bal-des-lumieres.evoly.me ». */
async function pageAddress(eventId: string): Promise<string> {
  const e = await db.event.findUniqueOrThrow({
    where: { id: eventId },
    select: {
      slug: true,
      subdomain: true,
      organization: { select: { subdomain: true, slug: true } },
    },
  });
  const url = e.subdomain
    ? `https://${e.subdomain}.${env().NEXT_PUBLIC_BASE_DOMAIN}`
    : `${organizationPublicUrl(e.organization.subdomain ?? e.organization.slug)}/${e.slug}`;
  return url.replace(/^https?:\/\//, "");
}

/**
 * RG-ONB-05 : l'adresse de l'événement, la première libre tirée de son titre (puis avec l'année, puis un numéro), en
 * dernier recours suivie de quatre caractères tirés au hasard.
 */
async function reserveAddress(eventId: string, title: string, year: number) {
  const base = slugify(title, 40) || "evenement";
  const random = Array.from(
    { length: 5 },
    () => `${base.slice(0, 40)}-${provisionalSubdomain().slice(4, 8)}`,
  );
  for (const candidate of [...addressCandidates(title, year), ...random]) {
    const free = await subdomainAvailability(candidate);
    if (!free.ok) continue;
    try {
      await db.event.update({
        where: { id: eventId },
        data: { subdomain: free.value },
      });
      return;
    } catch (err) {
      if (!isUniqueViolation(err)) throw err; // prise entre-temps : la suivante
    }
  }
}

/** Détails encore à donner avant de publier, dans l'ordre du parcours (RG-EVT-02, RG-ONB-06). */
async function remaining(ctx: OrgContext, eventId: string) {
  return eventPublicationBlockers(ctx, eventId);
}

/**
 * Ce que la création rend à la page : l'organisation, l'événement, les détails encore à donner, et ce qu'elle transmet
 * à Google, avec un accord seulement (RG-RGPD-08) ; rien quand la création est répétée.
 */
async function creationResult(
  ctx: OrgContext,
  event: { id: string; title: string },
  nouvelle: boolean,
  mesure: TrackedEvent[] = [],
) {
  const o = ctx.organization;
  return {
    organisation: { id: o.id, slug: o.slug, nom: o.name, nouvelle },
    evenement: {
      id: event.id,
      titre: event.title,
      adresse: await pageAddress(event.id),
    },
    restants: await remaining(ctx, event.id),
    mesure,
  };
}

/** Le temps pendant lequel une création répétée rend celle qui existe déjà (RG-ONB-08). */
const REPEAT_MS = 15 * 60_000;

/**
 * Le même brouillon, créé par ce compte il y a moins d'un quart d'heure et resté tel quel ; sans organisation choisie,
 * dans une organisation dont le nom reste à confirmer (celle née avec lui).
 */
async function sameDraft(user: StartUser, input: StartCreation) {
  const drafts = await db.event.findMany({
    where: {
      createdById: user.id,
      deletedAt: null,
      status: "DRAFT",
      title: input.titre.trim(),
      createdAt: { gt: new Date(Date.now() - REPEAT_MS) },
      startTimePending: input.heure === null,
      placePending: input.lieu === null,
      locationName: input.lieu?.name.trim() ?? null,
      organization: input.organisationId
        ? { id: input.organisationId }
        : { namePending: true },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      startsAt: true,
      timezone: true,
      currency: true,
      organization: { select: { slug: true } },
      ticketTypes: { select: { priceMinor: true } },
    },
  });
  const start = `${input.date}T${input.heure ?? "00:00"}`;
  return drafts.find(
    (e) =>
      utcToZonedLocal(e.startsAt, e.timezone) === start &&
      (input.prixCentimes === null
        ? e.ticketTypes.length === 0
        : e.ticketTypes.length === 1 &&
          e.ticketTypes[0]!.priceMinor ===
            parsePrice(price(input.prixCentimes), e.currency)),
  );
}

/** Les créations en cours, par compte et par saisie : deux envois simultanés n'en font qu'une (RG-ONB-08). */
const creating = new Map<string, ReturnType<typeof create>>();

/**
 * Création depuis le parcours (US-ONB-03, RG-ONB-06) : l'organisation, sauf si le compte en choisit une des siennes, et
 * l'événement en brouillon. Le nom de la nouvelle organisation reste à confirmer : le nom du compte Google ou Apple est
 * seulement proposé ensuite, jamais pris d'office (il s'afficherait en public).
 *
 * RG-ONB-08 : le même envoi répété (double appui, retour de Google ou d'Apple, réseau lent) ne crée ni deuxième
 * organisation ni deuxième événement.
 */
export function createFromStart(
  user: StartUser,
  input: StartCreation,
  locale: string,
) {
  const key = JSON.stringify([user.id, input]);
  const running = creating.get(key);
  if (running) return running.then((r): typeof r => ({ ...r, mesure: [] }));
  const creation = create(user, input, locale).finally(() =>
    creating.delete(key),
  );
  creating.set(key, creation);
  return creation;
}

async function create(user: StartUser, input: StartCreation, locale: string) {
  if (!validDay(input.date)) throw new CoreError("INVALID_DATE");
  const title = input.titre.trim();
  let ctx: OrgContext;
  const mesure: TrackedEvent[] = [];
  if (input.organisationId) {
    const mine = (await organizationsForStart(user.id)).find(
      (o) => o.id === input.organisationId,
    );
    if (!mine) throw new CoreError("FORBIDDEN");
    ctx = await contextFor(user, mine.slug, "EVENTS_CREATE");
    const same = await sameDraft(user, input);
    if (same) return creationResult(ctx, same, false);
  } else {
    const same = await sameDraft(user, input);
    if (same)
      return creationResult(
        await contextFor(user, same.organization.slug, "EVENTS_CREATE"),
        same,
        true,
      );
    const country =
      findCountry((input.lieu?.country ?? "").toUpperCase()) ??
      findCountry(countryOfTimeZone(input.fuseau))!;
    // prix contrôlé avant toute création : jamais une organisation laissée sans son événement
    if (input.prixCentimes !== null)
      parsePrice(price(input.prixCentimes), country.currency);
    if (await justSignedUp(user)) mesure.push("sign_up");
    let org: { slug: string } | null = null;
    for (let attempt = 0; attempt < 5 && !org; attempt++) {
      try {
        org = await createOrganization(
          user.id,
          {
            name: title,
            namePending: true,
            subdomain: provisionalSubdomain(),
            country: country.code,
            type: "ASSOCIATION", // modifiable dans les réglages de l'organisation
          },
          await readAcquisition(),
          null,
        );
      } catch (err) {
        if (!(err instanceof CoreError && err.code === "SUBDOMAIN_TAKEN"))
          throw err;
      }
    }
    if (!org) throw new CoreError("SUBDOMAIN_TAKEN");
    ctx = await contextFor(user, org.slug, "EVENTS_CREATE");
    mesure.push("organization_created");
  }
  const o = ctx.organization;
  const event = await createEvent(
    ctx,
    {
      title,
      summary: "",
      startsAtLocal: `${input.date}T${input.heure ?? "00:00"}`,
      endsAtLocal: "",
      timezone: o.timezone,
      locationType: "PHYSICAL",
      locationName: input.lieu?.name ?? "",
      addressLine1: input.lieu?.addressLine1 ?? "",
      postalCode: input.lieu?.postalCode ?? "",
      city: input.lieu?.city ?? "",
      country:
        findCountry((input.lieu?.country ?? "").toUpperCase())?.code ??
        o.country,
      onlineUrl: "",
      startTimePending: input.heure === null,
      placePending: input.lieu === null,
    },
    input.prixCentimes === null
      ? null
      : { name: entryName(locale), price: price(input.prixCentimes) },
  );
  if (input.lieu?.lat != null && input.lieu.lon != null)
    await db.event.update({
      where: { id: event.id },
      data: { latitude: input.lieu.lat, longitude: input.lieu.lon },
    });
  await reserveAddress(event.id, title, Number(input.date.slice(0, 4)));
  return creationResult(ctx, event, mesure.length > 0, mesure);
}

/** Un événement du parcours, encore en brouillon, et le contexte de son organisation. */
async function draftFor(
  user: StartUser,
  eventId: string,
  permission: Permission,
) {
  const event = await db.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: {
      id: true,
      status: true,
      startsAt: true,
      timezone: true,
      currency: true,
      organization: { select: { id: true, slug: true, namePending: true } },
    },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  const ctx = await contextFor(user, event.organization.slug, permission);
  return { event, ctx };
}

/**
 * Les détails laissés à plus tard, donnés après le compte (RG-ONB-06). Tout est contrôlé d'abord : un détail refusé
 * n'en enregistre aucun.
 */
export async function giveDetails(
  user: StartUser,
  eventId: string,
  d: StartDetails,
  locale: string,
) {
  const { event, ctx } = await draftFor(user, eventId, "EVENTS_EDIT");
  if (event.status !== "DRAFT") throw new CoreError("EVENT_NOT_DRAFT");
  if (d.organisation !== undefined) {
    if (!can(ctx.membership, "ORG_SETTINGS_EDIT"))
      throw new CoreError("FORBIDDEN");
    if (!event.organization.namePending)
      throw new CoreError("ORGANIZATION_NAME_SET");
  }
  let priceMinor: number | null = null;
  if (d.prixCentimes !== undefined) {
    if (!can(ctx.membership, "TICKETS_MANAGE"))
      throw new CoreError("FORBIDDEN");
    priceMinor = parsePrice(price(d.prixCentimes), event.currency);
    if ((await db.ticketType.count({ where: { eventId } })) > 0)
      throw new CoreError("PRICE_ALREADY_SET");
  }
  const day = utcToZonedLocal(event.startsAt, event.timezone).slice(0, 10);
  await db.$transaction([
    ...(priceMinor === null
      ? []
      : [
          db.ticketType.create({
            data: {
              eventId,
              name: entryName(locale),
              priceMinor,
              currency: event.currency,
              quantity: null,
              sortOrder: 0,
            },
          }),
        ]),
    ...(d.heure === undefined && d.lieu === undefined
      ? []
      : [
          db.event.update({
            where: { id: eventId },
            data: {
              ...(d.heure === undefined
                ? {}
                : {
                    startsAt: zonedLocalToUtc(
                      `${day}T${d.heure}`,
                      event.timezone,
                    ),
                    startTimePending: false,
                  }),
              ...(d.lieu === undefined
                ? {}
                : {
                    ...place(d.lieu, ctx.organization.country),
                    placePending: false,
                  }),
            },
          }),
        ]),
  ]);
  if (d.organisation !== undefined)
    await confirmOrganizationName(event.organization.id, d.organisation);
  await completeAcquisition(event.organization.id, user.id);
  return { restants: await remaining(ctx, eventId) };
}

/**
 * Publication depuis le parcours (RG-EVT-02) : sans Mollie, les tarifs payants restent « bientôt en vente » jusqu'à ce
 * que Mollie accepte les paiements (RG-ONB-03), ce que `venteOuverte` dit à la page.
 */
export async function publishFromStart(user: StartUser, eventId: string) {
  const { ctx } = await draftFor(user, eventId, "EVENTS_PUBLISH");
  await publishEvent(ctx, eventId);
  await completeAcquisition(ctx.organization.id, user.id);
  const adresse = await pageAddress(eventId);
  return {
    adresse,
    venteOuverte: await salesOpenFor(eventId, ctx.organization.id),
    qr: pageQr(adresse),
  };
}

/** La vente d'un événement publié est ouverte (RG-ONB-03) : des billets gratuits seulement, ou Mollie prêt à encaisser. */
export async function salesOpenFor(eventId: string, organizationId: string) {
  const [paid, mollie] = await Promise.all([
    db.ticketType.count({
      where: {
        eventId,
        status: "ACTIVE",
        OR: [
          { priceMinor: { gt: 0 } },
          { priceTiers: { some: { priceMinor: { gt: 0 } } } },
        ],
      },
    }),
    db.mollieAccount.findUnique({ where: { organizationId } }),
  ]);
  return paid === 0 || (!!mollie && mollieReady(mollie));
}

/**
 * Le code QR de la page publiée, pour ses affiches et sa story : le réglage des billets (correction M), en modules
 * (« 1 » foncé, « 0 » clair, ligne après ligne). La page le dessine elle-même, à la taille qu'il lui faut.
 */
export function pageQr(adresse: string) {
  const { modules } = QRCode.create(`https://${adresse}`, {
    errorCorrectionLevel: "M",
  });
  return {
    taille: modules.size,
    modules: Array.from(modules.data, (m) => (m ? "1" : "0")).join(""),
  };
}

/**
 * Après la publication, la page reste ouverte et attend la première vente (ou réservation) pour la fêter : le nombre
 * de commandes payées et la première d'entre elles (l'acheteur et ses billets), pour qui voit les commandes.
 */
export async function salesForStart(user: StartUser, eventId: string) {
  const event = await db.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { organization: { select: { slug: true } } },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  // une lecture : permise aussi à une organisation suspendue, en lecture seule (section 9.24)
  const found = await findOrgContext(user.id, event.organization.slug);
  if (!found || !can(found.membership, "ORDERS_VIEW"))
    throw new CoreError("FORBIDDEN");
  // une vente ou une réservation d'un acheteur, en ligne ou sur place : ni les billets offerts par l'organisateur, ni
  // une liste importée, ni la revente d'une place déjà vendue
  const where = {
    eventId,
    status: { in: ["PAID" as const, "PARTIALLY_REFUNDED" as const] },
    source: { in: ["ONLINE" as const, "BOX_OFFICE" as const] },
  };
  const [commandes, premiere] = await Promise.all([
    db.order.count({ where }),
    db.order.findFirst({
      where,
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
      select: {
        buyerFirstName: true,
        buyerLastName: true,
        items: { select: { quantity: true } },
      },
    }),
  ]);
  return {
    commandes,
    premiere: premiere && {
      prenom: premiere.buyerFirstName,
      nom: premiere.buyerLastName,
      billets: premiere.items.reduce((n, i) => n + i.quantity, 0),
    },
  };
}
