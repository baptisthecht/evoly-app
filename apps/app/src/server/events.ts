import "server-only";
import {
  assertTransition,
  checkTicketPrice,
  CoreError,
  EVENT_TRANSITIONS,
  eventPublicCode,
  isValidTimeZone,
  netOfSums,
  normalizeAccessCode,
  parseLicences,
  parseMajorToMinor,
  publicationBlockers,
  salesPace,
  salesWindow,
  slugify,
  uniqueSlug,
  utcToZonedLocal,
  zonedLocalToUtc,
  venueShort,
} from "@evoly/core";
import { Prisma } from "@evoly/db";
import { currencyExponent } from "@evoly/i18n";
import { db } from "@/lib/db";
import { audit } from "./audit";
import {
  captureFunnelEvent,
  productAnalyticsEnabled,
} from "./productAnalytics";
import type { OrgContext } from "./context";
import { recordEventChange } from "./eventChanges";
import { savePublication, type PublicationInput } from "./publication";

export type LocationType = "PHYSICAL" | "ONLINE" | "HYBRID";

export interface EventEssentials {
  title: string;
  summary?: string | null;
  startsAtLocal: string;
  endsAtLocal?: string | null;
  timezone: string;
  locationType: LocationType;
  locationName?: string | null;
  addressLine1?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string | null;
  onlineUrl?: string | null;
  /** l'événement a lieu dans la salle du lieu partenaire qui a parrainé l'organisation (section 9.32) */
  atVenue?: boolean;
  /** RG-ONB-06 : heure laissée à plus tard à la création rapide (00:00 en attendant), ou page des réglages qui le montre encore */
  startTimePending?: boolean;
  /** RG-ONB-06 : création rapide, lieu laissé à plus tard (aucun lieu en attendant) */
  placePending?: boolean;
}

export interface EventSettingsInput extends EventEssentials {
  /** RG-EVT-17 : licence d'un producteur invité, telle que saisie (absent : inchangée). */
  producerLicence?: string | null;
  capacity?: number | null;
  maxTicketsPerOrder: number;
  maxTicketsPerBuyer?: number | null;
  presaleMaxTicketsPerBuyer?: number | null;
  /** version affichée par le formulaire (date de dernière modification), pour détecter une modification simultanée */
  version?: string | null;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
  accessCode?: string | null;
  refundPolicy: "NON_REFUNDABLE" | "UNTIL_DEADLINE" | "ON_REQUEST" | "ALWAYS";
  refundDeadlineLocal?: string | null;
  /** RG-REF-09 : remboursement demandé par l'acheteur, intégral ou moins les frais (absent : inchangé). */
  refundFeeMode?: "FULL" | "MINUS_FEES";
  salesStartLocal?: string | null;
  salesEndLocal?: string | null;
  resaleEnabled: boolean;
  resaleCutoffMinutes: number;
  resaleWaitlistFirst?: boolean;
  resaleWaitlistMinutes?: number;
  showResaleSection: boolean;
  /** Partie des réglages que la page montre et enregistre (Général, Lieu, Vente) ; absente : tout. */
  section?: SettingsSection;
}

/** Les champs de chaque partie des réglages d'un événement. */
const SECTION_FIELDS = {
  general: [
    "title",
    "summary",
    "producerLicence",
    "startsAtLocal",
    "startTimePending",
    "endsAtLocal",
    "timezone",
    "capacity",
    "visibility",
    "accessCode",
  ],
  venue: [
    "locationType",
    "locationName",
    "addressLine1",
    "postalCode",
    "city",
    "country",
    "onlineUrl",
    "atVenue",
  ],
  sales: [
    "salesStartLocal",
    "salesEndLocal",
    "maxTicketsPerOrder",
    "maxTicketsPerBuyer",
    "presaleMaxTicketsPerBuyer",
    "refundPolicy",
    "refundDeadlineLocal",
    "refundFeeMode",
    "resaleEnabled",
    "resaleCutoffMinutes",
    "resaleWaitlistFirst",
    "resaleWaitlistMinutes",
    "showResaleSection",
  ],
} as const satisfies Record<string, readonly string[]>;
export type SettingsSection = keyof typeof SECTION_FIELDS;

const LOCKED: readonly string[] = ["CANCELLED", "ENDED", "ARCHIVED"];

export function exponentFor(currency: string): number {
  return currencyExponent(currency);
}

/** Prix saisi → unités mineures, avec le minimum d'un billet payant (RG-TKT-01). */
export function parsePrice(input: string, currency: string): number {
  const minor = parseMajorToMinor(input, exponentFor(currency));
  if (minor == null) throw new CoreError("INVALID_PRICE");
  const check = checkTicketPrice(minor, currency);
  if (check === "BELOW_MINIMUM") throw new CoreError("PRICE_BELOW_MINIMUM");
  if (check !== "OK") throw new CoreError("INVALID_PRICE");
  return minor;
}

function resolveDates(
  e: Pick<EventEssentials, "startsAtLocal" | "endsAtLocal" | "timezone">,
) {
  if (!isValidTimeZone(e.timezone)) throw new CoreError("INVALID_TIMEZONE");
  const startsAt = zonedLocalToUtc(e.startsAtLocal, e.timezone);
  const endsAt = e.endsAtLocal
    ? zonedLocalToUtc(e.endsAtLocal, e.timezone)
    : null;
  if (endsAt && endsAt.getTime() <= startsAt.getTime())
    throw new CoreError("END_BEFORE_START");
  return { startsAt, endsAt };
}

function resolveLocation(
  e: EventEssentials,
  defaultCountry: string,
  placePending = false, // RG-ONB-06 : lieu laissé à plus tard, vide en attendant
) {
  const physical = e.locationType !== "ONLINE";
  const online = e.locationType !== "PHYSICAL";
  if (
    physical &&
    !placePending &&
    !e.locationName?.trim() &&
    !e.addressLine1?.trim()
  )
    throw new CoreError("LOCATION_REQUIRED");
  if (online) {
    // lien nettoyé avant le contrôle : un lien collé avec des espaces autour reste valable
    const url = e.onlineUrl?.trim();
    if (!url) throw new CoreError("ONLINE_URL_REQUIRED");
    if (!/^https:\/\//i.test(url)) throw new CoreError("ONLINE_URL_INVALID");
  }
  return {
    locationType: e.locationType,
    locationName: physical ? e.locationName?.trim() || null : null,
    addressLine1: physical ? e.addressLine1?.trim() || null : null,
    postalCode: physical ? e.postalCode?.trim() || null : null,
    city: physical ? e.city?.trim() || null : null,
    country: physical ? (e.country || defaultCountry).toUpperCase() : null,
    onlineUrl: online ? e.onlineUrl!.trim() : null, // contrôlé nettoyé plus haut
  };
}

async function freeSlug(
  organizationId: string,
  title: string,
): Promise<string> {
  const base = slugify(title) || "evenement";
  const rows = await db.event.findMany({
    where: { organizationId, slug: { startsWith: base } },
    select: { slug: true },
  });
  // chemins réservés des pages publiques (billets de l'acheteur…)
  return uniqueSlug(
    base,
    new Set([
      ...rows.map((r) => r.slug),
      "billets",
      "boutique",
      "commande",
      "revente",
      "api",
    ]),
  );
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

/** Création rapide (US-EVT-01) : l'essentiel, le lieu et un premier tarif. L'événement reste un brouillon. */
/**
 * Section 9.32 : la salle du lieu partenaire qui a parrainé l'organisation, si le lieu est actif et que sa salle a une adresse.
 * Seuls les événements qui y ont lieu rapportent au lieu (décision du 19 octobre 2026).
 */
export async function partnerVenueFor(organizationId: string) {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: {
      referredByVenue: {
        select: {
          id: true,
          active: true,
          hallName: true,
          addressLine1: true,
          postalCode: true,
          city: true,
          country: true,
          organization: { select: { name: true } },
        },
      },
    },
  });
  const v = org?.referredByVenue;
  if (!v || !v.active || !v.addressLine1) return null;
  return {
    id: v.id,
    name: v.hallName || v.organization.name,
    addressLine1: v.addressLine1,
    postalCode: v.postalCode,
    city: v.city,
    country: v.country,
  };
}

const venueAddress = (v: {
  name: string;
  addressLine1: string;
  postalCode: string | null;
  city: string | null;
  country: string | null;
}) => ({
  locationName: v.name,
  addressLine1: v.addressLine1,
  postalCode: v.postalCode,
  city: v.city,
  country: v.country,
});

export async function createEvent(
  ctx: OrgContext,
  e: EventEssentials,
  // null : prix laissé à plus tard à la création rapide, aucun tarif (RG-ONB-06)
  firstTicket: { name: string; price: string; quantity?: number | null } | null,
) {
  const o = ctx.organization;
  const { startsAt, endsAt } = resolveDates(e);
  const venue =
    e.atVenue && e.locationType !== "ONLINE"
      ? await partnerVenueFor(o.id)
      : null; // section 9.32
  const placePending = !venue && !!e.placePending;
  const location = resolveLocation(
    venue ? { ...e, ...venueAddress(venue) } : e,
    o.country,
    placePending,
  );
  const priceMinor = firstTicket
    ? parsePrice(firstTicket.price, o.currency)
    : 0;
  // RG-REF-09 : le remboursement par défaut de l'organisation, propre à l'événement ensuite
  const defaults = await db.organization.findUnique({
    where: { id: o.id },
    select: { refundFeeMode: true },
  });
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const event = await db.event.create({
        data: {
          organizationId: o.id,
          slug: await freeSlug(o.id, e.title),
          publicCode: eventPublicCode(),
          title: e.title.trim(),
          summary: e.summary?.trim() || null,
          currency: o.currency,
          locale: o.locale,
          timezone: e.timezone,
          refundFeeMode: defaults?.refundFeeMode ?? "FULL",
          startsAt,
          startTimePending: !!e.startTimePending,
          endsAt,
          ...location,
          placePending,
          ...(venue ? { venuePartnerId: venue.id } : {}),
          createdById: ctx.user.id,
          ...(firstTicket
            ? {
                ticketTypes: {
                  create: {
                    name: firstTicket.name.trim(),
                    priceMinor,
                    currency: o.currency,
                    quantity: firstTicket.quantity ?? null,
                    sortOrder: 0,
                  },
                },
              }
            : {}),
        },
      });
      await audit({
        action: "event.created",
        organizationId: o.id,
        actorUserId: ctx.user.id,
        targetType: "Event",
        targetId: event.id,
      });
      captureFunnelEvent("event_created", ctx.user.id, {
        organization_id: o.id,
        event_id: event.id,
        paid: priceMinor > 0,
      });
      return event;
    } catch (err) {
      if (!isUniqueViolation(err) || attempt === 4) throw err; // code public ou identifiant déjà pris : on réessaie
    }
  }
  throw new Error("inaccessible");
}

export async function findEvent(ctx: OrgContext, eventId: string) {
  const event = await db.event.findFirst({
    where: {
      id: eventId,
      organizationId: ctx.organization.id,
      deletedAt: null,
    },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  return event;
}

function assertEditable(event: { status: string }) {
  if (LOCKED.includes(event.status)) throw new CoreError("EVENT_LOCKED");
}

type StoredEvent = Awaited<ReturnType<typeof findEvent>>;

/** Les réglages enregistrés, dans la forme où la page les envoie. */
function storedSettings(
  e: StoredEvent,
): Required<
  Omit<
    EventSettingsInput,
    "version" | "section" | "accessCode" | "startTimePending" | "placePending"
  >
> {
  const local = (d: Date | null) => (d ? utcToZonedLocal(d, e.timezone) : null);
  return {
    title: e.title,
    summary: e.summary,
    producerLicence: e.producerLicence,
    startsAtLocal: utcToZonedLocal(e.startsAt, e.timezone),
    endsAtLocal: local(e.endsAt),
    timezone: e.timezone,
    locationType: e.locationType,
    locationName: e.locationName,
    addressLine1: e.addressLine1,
    postalCode: e.postalCode,
    city: e.city,
    country: e.country,
    onlineUrl: e.onlineUrl,
    atVenue: !!e.venuePartnerId,
    capacity: e.capacity,
    maxTicketsPerOrder: e.maxTicketsPerOrder,
    maxTicketsPerBuyer: e.maxTicketsPerBuyer,
    presaleMaxTicketsPerBuyer: e.presaleMaxTicketsPerBuyer,
    visibility: e.visibility,
    refundPolicy: e.refundPolicy,
    refundDeadlineLocal: local(e.refundDeadlineAt),
    refundFeeMode: e.refundFeeMode,
    salesStartLocal: local(e.salesStartAt),
    salesEndLocal: local(e.salesEndAt),
    resaleEnabled: e.resaleEnabled,
    resaleCutoffMinutes: e.resaleCutoffMinutes,
    resaleWaitlistFirst: e.resaleWaitlistFirst,
    resaleWaitlistMinutes: e.resaleWaitlistMinutes,
    showResaleSection: e.showResaleSection,
  };
}

/**
 * RG-EVT-01 : la page n'enregistre que la partie qu'elle montre, le reste garde ce qui est enregistré. Ses champs masqués
 * datent de son ouverture : l'heure donnée dans « Général » juste avant d'ouvrir « Lieu » repassait à 00:00 au premier
 * lieu tapé. De même, une page restée sur « Heure à choisir » ne remplace pas l'heure donnée ailleurs entre-temps.
 */
function ownPart(
  event: StoredEvent,
  sent: EventSettingsInput,
): EventSettingsInput {
  const stored: EventSettingsInput = storedSettings(event);
  const input = { ...sent };
  if (sent.section)
    for (const [part, fields] of Object.entries(SECTION_FIELDS))
      if (part !== sent.section)
        Object.assign(
          input,
          Object.fromEntries(fields.map((f) => [f, stored[f]])),
        );
  if (input.startTimePending && !event.startTimePending)
    input.startsAtLocal =
      input.startsAtLocal.slice(0, 10) + stored.startsAtLocal.slice(10);
  return input;
}

/** Réglages d'un événement (autosauvegarde, RG-EVT-01). Changement de date ou de lieu après publication : RG-EVT-05. */
export async function updateEventSettings(
  ctx: OrgContext,
  eventId: string,
  sent: EventSettingsInput,
) {
  const event = await findEvent(ctx, eventId);
  assertEditable(event);
  const input = ownPart(event, sent);
  const { startsAt, endsAt } = resolveDates(input);
  const partner = await partnerVenueFor(ctx.organization.id); // section 9.32
  const venue =
    partner && input.atVenue && input.locationType !== "ONLINE"
      ? partner
      : null;
  const location = resolveLocation(
    venue ? { ...input, ...venueAddress(venue) } : input,
    ctx.organization.country,
    event.placePending,
  );
  // RG-ONB-06 : l'heure laissée à plus tard est donnée quand une autre heure que 00:00 est choisie (l'enregistrement
  // automatique d'un autre réglage ne la confirme pas) ; le lieu, dès qu'il est saisi
  const timeGiven =
    event.startTimePending &&
    utcToZonedLocal(startsAt, input.timezone).slice(11) !== "00:00";
  const placeGiven =
    event.placePending &&
    !!(location.locationName || location.addressLine1 || location.onlineUrl);
  const toUtc = (v?: string | null) =>
    v ? zonedLocalToUtc(v, input.timezone) : null;
  const salesStartAt = toUtc(input.salesStartLocal);
  const salesEndAt = toUtc(input.salesEndLocal);
  if (salesStartAt && salesEndAt && salesEndAt <= salesStartAt)
    throw new CoreError("SALES_END_BEFORE_START");
  const refundDeadlineAt =
    input.refundPolicy === "UNTIL_DEADLINE"
      ? toUtc(input.refundDeadlineLocal)
      : null;
  if (input.refundPolicy === "UNTIL_DEADLINE" && !refundDeadlineAt)
    throw new CoreError("REFUND_DEADLINE_REQUIRED");
  if (input.capacity != null) {
    const totals = await db.ticketType.aggregate({
      where: { eventId },
      _sum: { quantitySold: true, quantityHeld: true, quantityAllocated: true },
    });
    if (
      input.capacity <
      (totals._sum.quantitySold ?? 0) +
        (totals._sum.quantityHeld ?? 0) +
        (totals._sum.quantityAllocated ?? 0)
    )
      throw new CoreError("CAPACITY_BELOW_SOLD");
  }
  const published =
    event.status === "PUBLISHED" || event.status === "SALES_PAUSED";
  // RG-EVT-10 : un autre membre a enregistré depuis l'affichage du formulaire → on enregistre quand même, et on prévient
  const concurrent =
    !!input.version &&
    event.updatedAt.getTime() > Date.parse(input.version) + 500;
  const access = await accessCodeData(event.id, event.accessCodeHash, input);
  const save = async (tx: Prisma.TransactionClient) => {
    // RG-EVT-05 : ses acheteurs l'apprendront par e-mail, dix minutes après la dernière modification
    const change = published
      ? await recordEventChange(tx, event.id, {
          startsAt,
          endsAt,
          timezone: input.timezone,
          ...location,
        })
      : null;
    const updated = await tx.event.update({
      where: { id: event.id },
      data: {
        title: input.title.trim(),
        summary: input.summary?.trim() || null,
        ...(input.producerLicence !== undefined
          ? { producerLicence: parseLicences(input.producerLicence) }
          : {}),
        timezone: input.timezone,
        startsAt,
        endsAt,
        ...location,
        ...(partner ? { venuePartnerId: venue ? venue.id : null } : {}),
        capacity: input.capacity ?? null,
        maxTicketsPerOrder: input.maxTicketsPerOrder,
        maxTicketsPerBuyer: input.maxTicketsPerBuyer ?? null,
        presaleMaxTicketsPerBuyer: input.presaleMaxTicketsPerBuyer ?? null,
        visibility: input.visibility,
        ...access,
        refundPolicy: input.refundPolicy,
        refundDeadlineAt,
        ...(input.refundFeeMode ? { refundFeeMode: input.refundFeeMode } : {}),
        salesStartAt,
        salesEndAt,
        resaleEnabled: input.resaleEnabled,
        resaleCutoffMinutes: input.resaleCutoffMinutes,
        ...(input.resaleWaitlistFirst !== undefined
          ? { resaleWaitlistFirst: input.resaleWaitlistFirst }
          : {}),
        ...(input.resaleWaitlistMinutes !== undefined
          ? { resaleWaitlistMinutes: input.resaleWaitlistMinutes }
          : {}),
        showResaleSection: input.showResaleSection,
        ...(timeGiven ? { startTimePending: false } : {}),
        ...(placeGiven ? { placePending: false } : {}),
        lastMajorChangeAt: change?.lastMajorChangeAt,
      },
    });
    return { updated, major: change?.major ?? false };
  };
  // le temps d'une file de réservations, à l'ouverture des ventes
  const { updated, major } = await db.$transaction(save, {
    timeout: 15_000,
    maxWait: 10_000,
  });
  if (event.resaleEnabled && !input.resaleEnabled) {
    const { cancelListingsForEvent } = await import("./resale");
    await cancelListingsForEvent(event.id); // RG-RSL-09 : annonces ouvertes retirées, vendeurs prévenus
  }
  if (major) {
    await audit({
      action: "event.major_change",
      organizationId: ctx.organization.id,
      actorUserId: ctx.user.id,
      targetType: "Event",
      targetId: event.id,
      metadata: {
        previousStartsAt: event.startsAt.toISOString(),
        startsAt: startsAt.toISOString(),
      },
    });
  }
  return Object.assign(updated, { concurrent, before: event.updatedAt });
}

// RG-EVT-02 ; Mollie n'est pas demandé (RG-ONB-03) : ses tarifs payants restent « bientôt en vente » jusque-là ;
// RG-ONB-06 : les détails laissés à plus tard à la création rapide
async function blockersFor(
  ctx: OrgContext,
  event: {
    id: string;
    startsAt: Date;
    startTimePending: boolean;
    placePending: boolean;
  },
) {
  const [activeTicketTypes, org] = await Promise.all([
    db.ticketType.count({ where: { eventId: event.id, status: "ACTIVE" } }),
    db.organization.findUnique({
      where: { id: ctx.organization.id },
      select: { namePending: true },
    }),
  ]);
  return publicationBlockers({
    activeTicketTypes,
    startsAt: event.startsAt,
    now: new Date(),
    organizationNamePending: !!org?.namePending,
    startTimePending: event.startTimePending,
    placePending: event.placePending,
  });
}

/** Conditions de publication, affichées dans la liste de contrôle de l'aperçu (RG-EVT-02). */
export async function eventPublicationBlockers(
  ctx: OrgContext,
  eventId: string,
) {
  return blockersFor(ctx, await findEvent(ctx, eventId));
}

/** Refus de publier : le premier manque en code, tous dans `details` pour les dire d'un coup (RG-EVT-02, RG-EVT-13). */
async function assertPublishable(
  ...of: Parameters<typeof blockersFor>
): Promise<void> {
  const missing = await blockersFor(...of);
  if (missing.length > 0)
    throw new CoreError(`PUBLISH_${missing[0]}`, undefined, missing);
}

export async function publishEvent(ctx: OrgContext, eventId: string) {
  const event = await findEvent(ctx, eventId);
  assertTransition(EVENT_TRANSITIONS, event.status, "PUBLISHED", "événement");
  await assertPublishable(ctx, event);
  await db.event.update({
    where: { id: event.id },
    data: { status: "PUBLISHED", publishedAt: event.publishedAt ?? new Date() },
  });
  if (event.status === "DRAFT" && productAnalyticsEnabled()) {
    // première publication de l'organisation : l'étape qui compte pour le parcours
    const published = await db.event.findMany({
      where: {
        organizationId: ctx.organization.id,
        publishedAt: { not: null },
      },
      select: { id: true },
      take: 2,
    });
    captureFunnelEvent("event_published", ctx.user.id, {
      organization_id: ctx.organization.id,
      event_id: event.id,
      first: published.length === 1,
    });
  }
  await audit({
    action:
      event.status === "DRAFT" ? "event.published" : "event.sales_resumed",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: event.id,
  });
}

/**
 * RG-EVT-14 : la page Publication publie. Sur un brouillon, « Publier » (maintenant) et « Programmer » (à une date)
 * enregistrent leurs réglages et publient l'événement ; s'il manque un détail (RG-EVT-02), rien n'est enregistré. Une
 * date posée sur un brouillon ne le rendait jamais public. Sur un événement déjà publié, les réglages seuls. Rend vrai
 * si l'événement vient d'être publié ou programmé.
 */
export async function publishOrSave(
  ctx: OrgContext,
  eventId: string,
  input: PublicationInput,
): Promise<boolean> {
  const event = await findEvent(ctx, eventId);
  const draft = event.status === "DRAFT";
  if (draft) await assertPublishable(ctx, event);
  await savePublication(ctx, eventId, input);
  if (draft) await publishEvent(ctx, eventId);
  return draft;
}

export async function pauseSales(ctx: OrgContext, eventId: string) {
  const event = await findEvent(ctx, eventId);
  assertTransition(
    EVENT_TRANSITIONS,
    event.status,
    "SALES_PAUSED",
    "événement",
  );
  await db.event.update({
    where: { id: event.id },
    data: { status: "SALES_PAUSED" },
  });
  await audit({
    action: "event.sales_paused",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: event.id,
  });
}

/** RG-EVT-07 : copie en brouillon, sans commandes ni compteurs, dates à revoir. */
export async function duplicateEvent(ctx: OrgContext, eventId: string) {
  const source = await db.event.findFirst({
    where: {
      id: eventId,
      organizationId: ctx.organization.id,
      deletedAt: null,
    },
    include: {
      ticketTypes: {
        include: { priceTiers: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!source) throw new CoreError("NOT_FOUND");
  const title = `${source.title} (copie)`.slice(0, 120);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const copy = await db.event.create({
        data: {
          organizationId: source.organizationId,
          slug: await freeSlug(source.organizationId, source.title),
          publicCode: eventPublicCode(),
          title,
          summary: source.summary,
          producerLicence: source.producerLicence, // RG-EVT-17
          description: source.description ?? undefined,
          coverImageUrl: source.coverImageUrl,
          visibility:
            source.visibility === "PRIVATE" ? "UNLISTED" : source.visibility,
          locale: source.locale,
          currency: source.currency,
          timezone: source.timezone,
          startsAt: source.startsAt,
          startTimePending: source.startTimePending, // RG-ONB-06
          endsAt: source.endsAt,
          doorsOpenAt: source.doorsOpenAt,
          locationType: source.locationType,
          venueId: source.venueId,
          locationName: source.locationName,
          addressLine1: source.addressLine1,
          addressLine2: source.addressLine2,
          postalCode: source.postalCode,
          city: source.city,
          region: source.region,
          country: source.country,
          latitude: source.latitude,
          longitude: source.longitude,
          onlineUrl: source.onlineUrl,
          placePending: source.placePending,
          capacity: source.capacity,
          maxTicketsPerOrder: source.maxTicketsPerOrder,
          maxTicketsPerBuyer: source.maxTicketsPerBuyer,
          presaleMaxTicketsPerBuyer: source.presaleMaxTicketsPerBuyer,
          checkoutHoldMinutes: source.checkoutHoldMinutes,
          requireBuyerPhone: source.requireBuyerPhone,
          allowHolderChange: source.allowHolderChange,
          showNextPriceTier: source.showNextPriceTier,
          resaleEnabled: source.resaleEnabled,
          resaleCutoffMinutes: source.resaleCutoffMinutes,
          showResaleSection: source.showResaleSection,
          refundPolicy: source.refundPolicy,
          refundFeeMode: source.refundFeeMode,
          confirmationMessage: source.confirmationMessage,
          faq: source.faq ?? undefined,
          primaryColor: source.primaryColor,
          accentColor: source.accentColor,
          // la copie garde toute l'apparence de l'événement (RG-BRD-04)
          backgroundColor: source.backgroundColor,
          radius: source.radius,
          headingFont: source.headingFont,
          bodyFont: source.bodyFont,
          buttonLabel: source.buttonLabel,
          layout: source.layout,
          colorStyle: source.colorStyle,
          pageSections: source.pageSections ?? undefined,
          posterImageUrl: source.posterImageUrl,
          galleryImageUrls: source.galleryImageUrls,
          pageBackground: source.pageBackground,
          createdById: ctx.user.id,
          ticketTypes: {
            create: source.ticketTypes.map((t) => ({
              name: t.name,
              description: t.description,
              priceMinor: t.priceMinor,
              currency: t.currency,
              vatRateBps: t.vatRateBps,
              quantity: t.quantity,
              minPerOrder: t.minPerOrder,
              maxPerOrder: t.maxPerOrder,
              maxPerBuyer: t.maxPerBuyer,
              status: t.status === "SOLD_OUT" ? "ACTIVE" : t.status,
              visibility: t.visibility,
              sortOrder: t.sortOrder,
              isNominative: t.isNominative,
              requireHolderEmail: t.requireHolderEmail,
              resaleAllowed: t.resaleAllowed,
              priceTiers: {
                create: t.priceTiers.map((p) => ({
                  name: p.name,
                  priceMinor: p.priceMinor,
                  startsAt: p.startsAt,
                  endsAt: p.endsAt,
                  quantityLimit: p.quantityLimit,
                  sortOrder: p.sortOrder,
                })),
              },
            })),
          },
        },
      });
      await audit({
        action: "event.duplicated",
        organizationId: ctx.organization.id,
        actorUserId: ctx.user.id,
        targetType: "Event",
        targetId: copy.id,
        metadata: { sourceId: source.id },
      });
      // une copie est un événement de plus : la même étape qu'un événement neuf (docs/TRACKING.md)
      captureFunnelEvent("event_created", ctx.user.id, {
        organization_id: ctx.organization.id,
        event_id: copy.id,
        paid: source.ticketTypes.some((t) => t.priceMinor > 0),
      });
      return copy;
    } catch (err) {
      if (!isUniqueViolation(err) || attempt === 4) throw err;
    }
  }
  throw new Error("inaccessible");
}

/** RG-EVT-08 : suppression d'un brouillon sans commande ; sinon, archivage. */
export async function deleteDraft(ctx: OrgContext, eventId: string) {
  const event = await findEvent(ctx, eventId);
  if (event.status !== "DRAFT")
    throw new CoreError("ONLY_DRAFTS_CAN_BE_DELETED");
  if ((await db.order.count({ where: { eventId } })) > 0)
    throw new CoreError("EVENT_HAS_ORDERS");
  await db.event.delete({ where: { id: event.id } });
  await audit({
    action: "event.deleted",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: event.id,
    metadata: { title: event.title },
  });
}

export async function listEvents(organizationId: string) {
  const events = await db.event.findMany({
    where: { organizationId, deletedAt: null },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      startsAt: true,
      timezone: true,
      capacity: true,
      city: true,
      locationType: true,
      locationName: true,
      currency: true,
      salesStartAt: true,
      publishAt: true,
      salesEndAt: true,
      publishedAt: true,
      createdAt: true,
      subdomain: true,
      ticketTypes: {
        select: {
          quantitySold: true,
          quantity: true,
          status: true,
          priceMinor: true,
          priceTiers: { select: { priceMinor: true } },
        },
      },
      // refonte A3 : le bilan d'un événement passé compte les entrées
      _count: {
        select: { tickets: { where: { checkedInAt: { not: null } } } },
      },
    },
    orderBy: { startsAt: "asc" },
  });
  const now = new Date();
  // refonte A3 : l'encaissé de chaque événement (ventes payées, remboursements déduits)
  const collected = new Map(
    (
      await db.order.groupBy({
        by: ["eventId"],
        where: {
          organizationId,
          status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
        },
        _sum: { totalMinor: true, refundedMinor: true },
      })
    ).map((c) => [c.eventId, netOfSums(c._sum)]),
  );
  return events.map((e) => {
    const sold = e.ticketTypes.reduce((n, t) => n + t.quantitySold, 0);
    const total =
      e.capacity ??
      (e.ticketTypes.every((t) => t.quantity != null)
        ? e.ticketTypes.reduce((n, t) => n + (t.quantity ?? 0), 0)
        : null);
    // refonte A3 : le rythme des ventes (packages/core/src/pace.ts)
    const pace = salesPace({
      sold,
      capacity: total,
      ...salesWindow(e),
      now,
    });
    return {
      ...e,
      sold,
      total,
      capacity: total,
      pace,
      // refonte A3 (maquettes UIUX/) : le lieu puis la ville (« Salle des fêtes, Wépion »)
      place: venueShort(e) ?? "",
      free:
        e.ticketTypes.length > 0 &&
        e.ticketTypes.every((t) => t.priceMinor === 0),
      entries: e._count.tickets,
      collectedMinor: collected.get(e.id) ?? 0,
    };
  });
}

export async function getEventWithTickets(ctx: OrgContext, eventId: string) {
  const event = await db.event.findFirst({
    where: {
      id: eventId,
      organizationId: ctx.organization.id,
      deletedAt: null,
    },
    include: {
      ticketTypes: {
        include: { priceTiers: { orderBy: { sortOrder: "asc" } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  return event;
}

/** RG-PUB-06 : un événement privé a toujours un code ; seul son hachage est enregistré. */
async function accessCodeData(
  eventId: string,
  currentHash: string | null,
  input: { visibility: string; accessCode?: string | null },
) {
  if (input.visibility !== "PRIVATE") return { accessCodeHash: null };
  if (!input.accessCode?.trim()) {
    if (!currentHash) throw new CoreError("ACCESS_CODE_REQUIRED");
    return {};
  }
  const code = normalizeAccessCode(input.accessCode);
  if (!code) throw new CoreError("ACCESS_CODE_INVALID");
  const { accessCodeHash } = await import("./questions");
  return { accessCodeHash: accessCodeHash(eventId, code) };
}
