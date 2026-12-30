import "server-only";
import {
  availableFor,
  effectivePrice,
  nextTier,
  onlineSalesEnd,
  type PriceTierInput,
} from "@evoly/core";
import { cache } from "react";
import { db } from "@/lib/db";
import { getPlans } from "./plans";
import { env } from "@/lib/env";
import { organizationPublicUrl } from "./urls";
import { effectivePlan, hasFeature } from "@evoly/core";
import { awaitingPayments, isPrepublished, salesOpeningAt } from "@evoly/core";
import { previewAllowed, publiclyVisible } from "./publication";
import { presaleUsable } from "./presale";
import { blockedForPublic } from "./waitlist";
import { mollieReady } from "./mollieAccounts";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";

const VISIBLE_STATUSES = [
  "PUBLISHED",
  "SALES_PAUSED",
  "CANCELLED",
  "ENDED",
] as const;

const ORG_SELECT = {
  id: true,
  name: true,
  licenceNumbers: true,
  description: true,
  featuredMode: true,
  featuredEventId: true,
  slug: true,
  subdomain: true,
  locale: true,
  timezone: true,
  currency: true,
  brand: {
    select: {
      displayName: true,
      logoUrl: true,
      faviconUrl: true,
      primaryColor: true,
      accentColor: true,
      hideEvolyBranding: true,
      backgroundColor: true,
      radius: true,
      headingFont: true,
      bodyFont: true,
      buttonLabel: true,
      socialLinks: true,
      layout: true,
      colorStyle: true,
      pageSections: true,
    },
  },
  subscription: { select: PLAN_SUBSCRIPTION_SELECT },
} as const;

async function publicOrg(where: { subdomain: string } | { id: string }) {
  const org = await db.organization.findFirst({
    where: { ...where, status: "ACTIVE", deletedAt: null },
    select: ORG_SELECT,
  });
  if (!org) return null;
  const plan = effectivePlan(org.subscription, new Date());
  const features = (await getPlans())[plan].features;
  const branded = hasFeature(features, "BRANDING");
  // RG-BRD-03 : en Free, thème Evoly et mention ; en Pro, la mention peut être retirée (US-BRD-02)
  const hide =
    hasFeature(features, "REMOVE_EVOLY_BRANDING") &&
    (org.brand?.hideEvolyBranding ?? false); // sans marque réglée, la mention Evoly reste (formule unique);
  return {
    ...org,
    plan,
    features,
    branded,
    brand: branded ? org.brand : null,
    showPoweredBy: !hide,
  };
}

export type PublicOrganization = NonNullable<
  Awaited<ReturnType<typeof publicOrg>>
>;

export type SiteResolution =
  | { kind: "ORG"; org: PublicOrganization }
  | { kind: "EVENT"; org: PublicOrganization; eventId: string }
  | { kind: "REDIRECT"; base: string; rootPath: string }
  | { kind: "DISABLED"; fallback: string | null };

/**
 * RG-DOM-01 : ce qu'affiche un hôte. Clé : sous-domaine (organisation, événement, ancienne adresse)
 * ou « _d_ » suivi d'un domaine personnalisé. Les offres sont vérifiées à chaque lecture (RG-SUB-08, RG-CDM-04).
 */
// pas de cache entre les visites : suspension, vente du dernier billet, revente et marque doivent être visibles aussitôt
export const resolveSite = cache(
  (key: string): Promise<SiteResolution | null> => resolveSiteUncached(key),
);

async function resolveSiteUncached(
  key: string,
): Promise<SiteResolution | null> {
  if (key.startsWith("_d_")) {
    const cd = await db.customDomain.findUnique({
      where: { domain: key.slice(3) },
    });
    if (!cd) return { kind: "DISABLED", fallback: null };
    const org = await publicOrg({ id: cd.organizationId });
    if (!org) return { kind: "DISABLED", fallback: null };
    if (cd.status !== "ACTIVE" || !hasFeature(org.features, "CUSTOM_DOMAINS"))
      return {
        kind: "DISABLED",
        fallback: org.subdomain ? organizationPublicUrl(org.subdomain) : null,
      };
    return cd.scope === "EVENT" && cd.eventId
      ? { kind: "EVENT", org, eventId: cd.eventId }
      : { kind: "ORG", org };
  }
  const org = await publicOrg({ subdomain: key });
  if (org) return { kind: "ORG", org };
  const event = await db.event.findFirst({
    where: { subdomain: key, deletedAt: null },
    select: { id: true, slug: true, organizationId: true },
  });
  if (event) {
    const owner = await publicOrg({ id: event.organizationId });
    if (!owner?.subdomain) return null;
    if (hasFeature(owner.features, "EVENT_SUBDOMAINS"))
      return { kind: "EVENT", org: owner, eventId: event.id };
    return {
      kind: "REDIRECT",
      base: organizationPublicUrl(owner.subdomain),
      rootPath: `/${event.slug}`,
    }; // retour en Free : vers l'adresse de l'organisation
  }
  const redirect = await db.hostRedirect.findUnique({
    where: { host: `${key}.${env().NEXT_PUBLIC_BASE_DOMAIN}` },
  });
  if (redirect && redirect.expiresAt > new Date()) {
    const target = await publicOrg({ id: redirect.organizationId });
    if (target?.subdomain)
      return {
        kind: "REDIRECT",
        base: organizationPublicUrl(target.subdomain),
        rootPath: "",
      }; // RG-SDM-03
  }
  return null;
}

/** Organisation d'un site public, quel que soit l'hôte (sous-domaine, domaine personnalisé, sous-domaine d'événement). */
export const getPublicOrganization = cache(async (key: string) => {
  const site = await resolveSite(key);
  return site && (site.kind === "ORG" || site.kind === "EVENT")
    ? site.org
    : null;
});

export interface PublicTicketType {
  id: string;
  name: string;
  description: string | null;
  priceMinor: number;
  tierName: string | null;
  next: { priceMinor: number; startsAt: Date } | null;
  remaining: number;
  quantity: number | null;
  groupSize: number; // tables et forfaits (section 9.31)
  included: string[]; // consommations comprises : « 2 × Bouteille »
  minPerOrder: number;
  maxPerOrder: number;
  onSale: boolean;
  /** RG-ONB-03 : tarif payant d'une organisation dont les paiements ne sont pas prêts : « bientôt en vente » */
  awaitingPayments: boolean;
}

function toTier(t: {
  id: string;
  priceMinor: number;
  startsAt: Date | null;
  endsAt: Date | null;
  quantityLimit: number | null;
  quantitySold: number;
  quantityHeld: number;
  sortOrder: number;
}): PriceTierInput {
  return t;
}

/** Événement public : jamais un brouillon ni un événement supprimé (RG-EVT-03). */
export function loadPublicEvent(
  where: { organizationId: string; slug: string } | { id: string },
  options: {
    allowDraft?: boolean;
    codeOnly?: boolean;
    presaleCode?: string | null;
    /** RG-POS-09 : ce que vend la caisse, même une fois la vente en ligne fermée */
    atDoor?: boolean;
  } = {},
) {
  return loadPublicEventOnce(
    JSON.stringify(where),
    !!options.allowDraft,
    !!options.codeOnly,
    options.presaleCode ?? "",
    !!options.atDoor,
  );
}

// mis en commun le temps d'une visite (métadonnées et page) : aucune donnée gardée d'une visite à l'autre
const loadPublicEventOnce = cache(
  (
    where: string,
    allowDraft: boolean,
    codeOnly: boolean,
    presaleCode: string,
    atDoor: boolean,
  ) =>
    loadPublicEventUncached(JSON.parse(where), {
      allowDraft,
      codeOnly,
      presaleCode: presaleCode || null,
      atDoor,
    }),
);

/**
 * Un brouillon par son lien d'aperçu (RG-EVT-03) : la page complète, tant que l'événement reste un brouillon. Sans le bon
 * jeton, rien ne dit qu'il existe.
 */
export async function loadDraftPreview(
  where: { organizationId: string; slug: string } | { id: string },
  token: string | undefined,
) {
  if (!token) return null;
  const draft = await db.event.findFirst({
    where: { ...where, status: "DRAFT", deletedAt: null },
    select: { id: true, previewToken: true },
  });
  if (!draft || !previewAllowed(draft, token)) return null;
  return loadPublicEvent({ id: draft.id }, { allowDraft: true });
}

/** Une commande payée au moins (billets ou options) : l'annulation de l'événement rembourse alors des acheteurs. */
export const hasPaidOrders = async (eventId: string) =>
  !!(await db.order.findFirst({
    where: { eventId, totalMinor: { gt: 0 }, paidAt: { not: null } },
    select: { id: true },
  }));

async function loadPublicEventUncached(
  where: { organizationId: string; slug: string } | { id: string },
  options: {
    allowDraft?: boolean;
    codeOnly?: boolean;
    presaleCode?: string | null;
    atDoor?: boolean;
  } = {},
) {
  const event = await db.event.findFirst({
    where: {
      ...("id" in where
        ? { id: where.id }
        : { organizationId: where.organizationId, slug: where.slug }),
      deletedAt: null,
      ...(options.allowDraft ? {} : { status: { in: [...VISIBLE_STATUSES] } }),
    },
    include: {
      ticketTypes: {
        where: {
          status: { in: ["ACTIVE", "SOLD_OUT"] },
          visibility: options.codeOnly ? "CODE_ONLY" : "VISIBLE",
        },
        include: { priceTiers: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!event) return null;
  const now = new Date();
  const opensAt = salesOpeningAt(event); // RG-PRG-02 : jamais avant la publication programmée
  const onlineClosed = now >= onlineSalesEnd(event);
  const ticketTypeIds = event.ticketTypes.map((t) => t.id);
  // lues ensemble, jamais l'une après l'autre : l'attente d'une page de vente est celle de la plus longue
  const [totals, presale, includedRows, waitlisted, mollie] = await Promise.all(
    [
      db.ticketType.aggregate({
        where: { eventId: event.id },
        _sum: {
          quantitySold: true,
          quantityHeld: true,
          quantityAllocated: true,
        },
      }),
      // RG-PRV-02 : un code de prévente valable ouvre la vente avant l'ouverture publique, pour ce visiteur
      !!options.presaleCode &&
        !!opensAt &&
        opensAt > now &&
        event.status === "PUBLISHED" &&
        presaleUsable(event, options.presaleCode, now),
      db.includedOption.findMany({
        where: { ticketTypeId: { in: ticketTypeIds } },
        include: { option: { select: { name: true } } },
      }),
      // section 9.30 : places réservées aux inscrits, tant qu'ils peuvent les acheter en ligne (RG-POS-09)
      options.atDoor && onlineClosed
        ? new Set<string>()
        : blockedForPublic(db, ticketTypeIds, now),
      db.mollieAccount.findUnique({
        where: { organizationId: event.organizationId },
      }),
    ],
  );
  const eventStock = {
    capacity: event.capacity,
    soldTotal: totals._sum.quantitySold ?? 0,
    heldTotal: totals._sum.quantityHeld ?? 0,
    allocatedTotal: totals._sum.quantityAllocated ?? 0,
  };
  const salesOpen =
    event.status === "PUBLISHED" &&
    (presale || !opensAt || opensAt <= now) &&
    (!onlineClosed || !!options.atDoor);
  const paymentsReady = !!mollie && mollieReady(mollie);
  const ticketTypes: PublicTicketType[] = event.ticketTypes.map((t) => {
    const tiers = t.priceTiers.map(toTier);
    const price = effectivePrice(t.priceMinor, tiers, now);
    const upcoming = event.showNextPriceTier ? nextTier(tiers, now) : null;
    const inWindow =
      (presale || !t.salesStartAt || t.salesStartAt <= now) &&
      (!t.salesEndAt || now < t.salesEndAt);
    const remaining =
      t.status === "SOLD_OUT" || waitlisted.has(t.id)
        ? 0
        : availableFor(t, eventStock);
    const waiting = awaitingPayments(price.priceMinor, paymentsReady);
    return {
      id: t.id,
      name: t.name,
      description: t.description,
      priceMinor: price.priceMinor,
      tierName: price.tierId
        ? (t.priceTiers.find((p) => p.id === price.tierId)?.name ?? null)
        : null,
      next:
        upcoming &&
        upcoming.priceMinor !== price.priceMinor &&
        upcoming.startsAt
          ? { priceMinor: upcoming.priceMinor, startsAt: upcoming.startsAt }
          : null,
      remaining,
      quantity: t.quantity ?? event.capacity,
      minPerOrder: t.minPerOrder,
      maxPerOrder: Math.min(t.maxPerOrder, event.maxTicketsPerOrder),
      onSale: salesOpen && inWindow && remaining > 0 && !waiting,
      awaitingPayments: waiting,
      groupSize: t.groupSize,
      included: includedRows
        .filter((r) => r.ticketTypeId === t.id)
        .map((r) => `${r.quantity} × ${r.option.name}`),
    };
  });
  return {
    event,
    ticketTypes,
    paymentsReady,
    salesOpen,
    salesOpensAt: opensAt,
    presale,
    prepublished: isPrepublished(event, now),
    soldOut:
      ticketTypes.length > 0 && ticketTypes.every((t) => t.remaining <= 0),
    /** Places restant dans la jauge de l'événement (null : pas de jauge globale). */
    stockLeft:
      event.capacity == null
        ? null
        : Math.max(
            0,
            event.capacity -
              eventStock.soldTotal -
              eventStock.heldTotal -
              eventStock.allocatedTotal,
          ),
  };
}

/** Au-delà : des places en quantité illimitée, jamais annoncées comme « restantes ». */
const UNLIMITED = 1_000_000;

/**
 * Vitrine de l'organisateur : prix « dès » et places restantes de chaque
 * événement, d'après la règle de sa page (loadPublicEvent), jamais une autre ;
 * limité aux premiers événements pour rester rapide.
 */
export async function publicEventCards(events: { id: string }[], limit = 12) {
  const cards = new Map<
    string,
    {
      fromPriceMinor: number | null;
      remaining: number | null;
      soldOut: boolean;
      /** RG-ONB-03 : les tarifs restants attendent les paiements de l'organisation, rien ne s'achète encore */
      awaitingPayments: boolean;
      currency: string;
    }
  >();
  const shown = await Promise.all(
    events.slice(0, limit).map((e) => loadPublicEvent({ id: e.id })),
  );
  for (const data of shown) {
    if (!data) continue;
    const available = data.ticketTypes.filter((t) => t.remaining > 0);
    const open = available.filter((t) => !t.awaitingPayments);
    // rien ne s'achète avant les paiements : ni « dès », ni « Réserver » (la page dit « Bientôt en vente »)
    const awaitingPayments = available.length > 0 && open.length === 0;
    const prices = awaitingPayments
      ? []
      : (open.length ? open : data.ticketTypes).map((t) => t.priceMinor);
    const sum = data.ticketTypes.reduce(
      (n, t) => n + Math.max(0, Math.min(t.remaining, UNLIMITED)),
      0,
    );
    const left = data.stockLeft == null ? sum : Math.min(sum, data.stockLeft);
    cards.set(data.event.id, {
      fromPriceMinor: prices.length ? Math.min(...prices) : null,
      remaining: left >= UNLIMITED ? null : left,
      soldOut: data.soldOut,
      awaitingPayments,
      currency: data.event.currency,
    });
  }
  return cards;
}

export type PublicEventData = NonNullable<
  Awaited<ReturnType<typeof loadPublicEvent>>
>;

/** RG-PUB-07 : événements publics à venir, puis passés. */
export async function listPublicEvents(organizationId: string) {
  const now = new Date();
  const events = await db.event.findMany({
    where: {
      organizationId,
      deletedAt: null,
      visibility: "PUBLIC",
      status: { in: ["PUBLISHED", "SALES_PAUSED", "ENDED"] },
      ...publiclyVisible(),
    },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      startsAt: true,
      timezone: true,
      city: true,
      locationName: true,
      locationType: true,
      status: true,
      primaryColor: true,
      accentColor: true,
      backgroundColor: true,
      radius: true,
      headingFont: true,
      bodyFont: true,
      buttonLabel: true,
      coverImageUrl: true,
    },
    orderBy: { startsAt: "asc" },
  });
  return {
    upcoming: events.filter((e) => e.startsAt >= now && e.status !== "ENDED"),
    past: events
      .filter((e) => e.startsAt < now || e.status === "ENDED")
      .reverse(),
  };
}

/**
 * Vitrine : événement mis en avant d'après le réglage de l'organisation. Aucun :
 * tout est dans « À l'affiche » ; le prochain : la première date ; un choisi :
 * lui s'il est encore à venir et public, sinon le prochain (fallback : à signaler).
 */
export function featuredOf<E extends { id: string }>(
  mode: "NONE" | "NEXT" | "CHOSEN",
  chosenId: string | null,
  upcoming: E[],
): { featured: E | null; rest: E[]; fallback: boolean } {
  if (mode === "NONE")
    return { featured: null, rest: upcoming, fallback: false };
  if (mode === "CHOSEN") {
    const chosen = upcoming.find((e) => e.id === chosenId);
    if (chosen)
      return {
        featured: chosen,
        rest: upcoming.filter((e) => e !== chosen),
        fallback: false,
      };
  }
  const [first, ...rest] = upcoming;
  return { featured: first ?? null, rest, fallback: mode === "CHOSEN" };
}
