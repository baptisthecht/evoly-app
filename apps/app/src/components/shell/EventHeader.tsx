import { venueShort } from "@evoly/core";
import { formatEventWhen, type Locale } from "@evoly/i18n";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { EventStatusBadge } from "@/components/events/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import { Picto } from "@/components/ui/Picto";
import { eventPublicUrl } from "@/server/urls";
import { CopyLinkButton } from "./CopyLinkButton";
import { eventHeaderData } from "./eventData";
import { EventTabs } from "./EventTabs";
import { PageHeader } from "./PageHeader";

/**
 * En-tête d'un événement (nouvelle charte, maquette UIUX/appli-charte « Bal folk des Rois ») : le fil « Événements »,
 * le titre en 28 px avec son statut, la date longue et le lieu séparés d'un point médian, « Voir la page » et « Copier
 * le lien » à droite, puis les sept onglets soulignés (« Participants » avec son nombre). Sur téléphone : sans les
 * boutons ni le lieu.
 */
export async function EventHeader({
  orgSlug,
  eventId,
}: {
  orgSlug: string;
  eventId: string;
}) {
  const data = await eventHeaderData(orgSlug, eventId);
  if (!data) return null;
  const { ctx, event, base, tabs, hidden } = data;
  const t = await getTranslations("nav");
  const locale = (await getLocale()) as Locale;
  const where = venueShort(event) ?? "";
  const url = eventPublicUrl(ctx.organization, event);
  // « Voir la page » : la billetterie en ligne, dans un nouvel onglet ; l'aperçu tant que l'événement n'est pas publié
  const live = event.status !== "DRAFT";
  return (
    <PageHeader
      eyebrow={
        <Link
          href={`/o/${ctx.organization.slug}/events`}
          className="text-[0.875rem] text-ink-soft transition-colors duration-[var(--motion-base)] hover:text-ink"
        >
          {t("events")}
        </Link>
      }
      title={event.title}
      badge={
        <EventStatusBadge
          status={event.status}
          salesStartAt={event.salesStartAt}
        />
      }
      meta={
        <p className="text-[0.875rem] text-ink-soft">
          {formatEventWhen(event.startsAt, event.timezone, locale)}
          {where ? (
            <span className="max-sm:hidden">{` \u00b7 ${where}`}</span>
          ) : null}
        </p>
      }
      actions={
        <>
          <Link
            href={live ? url : `${base}/preview`}
            {...(live ? { target: "_blank", rel: "noreferrer" } : {})}
            className={buttonClass("secondary", "md")}
          >
            <Picto name="i-open" className="size-5" />
            {t("viewPage")}
          </Link>
          {/* un brouillon n'a pas encore de page en ligne : rien à copier, et « Publier » reste la seule action
              principale */}
          {live ? <CopyLinkButton url={url} variant="primary" /> : null}
        </>
      }
      tabsNode={<EventTabs tabs={tabs} hidden={hidden} />}
      actionsDesktop
    />
  );
}
