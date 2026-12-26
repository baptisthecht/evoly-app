import { ticketServiceFee } from "@evoly/core";
import { formatEventWhen, formatMoney, type Locale } from "@evoly/i18n";
import { getLocale, getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { serviceFeeFor } from "@/server/plans";

/** Ce que l'aperçu de l'Apparence montre : la page de vente d'un événement, ses textes déjà écrits. */
export interface PreviewEvent {
  /** L'événement montré (ses aperçus de l'e-mail, du billet et du pass) ; sans lui : l'exemple. */
  id?: string | null;
  title: string;
  orgName: string;
  when: string;
  place: string;
  tiers: { name: string; price: string }[];
  /** Le total de deux billets du premier tarif, frais de service compris. */
  total: string;
  coverImageUrl: string | null;
  posterImageUrl: string | null;
  photos: number;
  faq: number;
}

const SELECT = {
  id: true,
  title: true,
  startsAt: true,
  startTimePending: true,
  timezone: true,
  currency: true,
  locationType: true,
  locationName: true,
  city: true,
  coverImageUrl: true,
  posterImageUrl: true,
  galleryImageUrls: true,
  faq: true,
  organizationId: true,
} as const;

/**
 * L'événement de l'aperçu : celui de la page Apparence, ou pour la marque le prochain de l'organisation (sinon le
 * dernier) ; sans événement, un exemple.
 */
export async function previewEvent(
  organizationId: string,
  orgName: string,
  eventId?: string | null,
): Promise<PreviewEvent> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("appearance");
  const tp = await getTranslations("public");
  const event = eventId
    ? await db.event.findFirst({
        where: { id: eventId, organizationId, deletedAt: null },
        select: SELECT,
      })
    : ((await db.event.findFirst({
        where: {
          organizationId,
          deletedAt: null,
          startsAt: { gte: new Date() },
        },
        orderBy: { startsAt: "asc" },
        select: SELECT,
      })) ??
      (await db.event.findFirst({
        where: { organizationId, deletedAt: null },
        orderBy: { startsAt: "desc" },
        select: SELECT,
      })));
  const money = (minor: number, currency: string) =>
    formatMoney(minor, currency, locale);
  if (!event) {
    const sample = [1500, 1200];
    return {
      id: null,
      title: t("sampleTitle"),
      orgName,
      when: formatEventWhen(
        new Date(Date.UTC(2027, 2, 20, 19)),
        "Europe/Brussels",
        locale,
      ),
      place: t("samplePlace"),
      tiers: [
        { name: t("sampleTier"), price: money(sample[0]!, "EUR") },
        { name: t("sampleTierReduced"), price: money(sample[1]!, "EUR") },
      ],
      total: money(2 * sample[0]!, "EUR"),
      coverImageUrl: null,
      posterImageUrl: null,
      photos: 0,
      faq: 0,
    };
  }
  const tiers = await db.ticketType.findMany({
    where: { eventId: event.id },
    orderBy: { sortOrder: "asc" },
    take: 3,
    select: { name: true, priceMinor: true },
  });
  const fee = await serviceFeeFor(organizationId, event.currency);
  const first = tiers[0]?.priceMinor ?? 0;
  const terms = fee ? { planId: "", currency: event.currency, ...fee } : null;
  const total =
    2 * first + (terms && first > 0 ? 2 * ticketServiceFee(first, terms) : 0);
  return {
    id: event.id,
    title: event.title,
    orgName,
    when: formatEventWhen(
      event.startsAt,
      event.timezone,
      locale,
      event.startTimePending,
    ),
    place:
      event.locationType === "ONLINE"
        ? tp("online")
        : (event.locationName ?? event.city ?? ""),
    tiers: tiers.map((tt) => ({
      name: tt.name,
      price:
        tt.priceMinor === 0 ? tp("free") : money(tt.priceMinor, event.currency),
    })),
    total: money(total, event.currency),
    coverImageUrl: event.coverImageUrl,
    posterImageUrl: event.posterImageUrl,
    photos: event.galleryImageUrls.length,
    faq: Array.isArray(event.faq) ? event.faq.length : 0,
  };
}
