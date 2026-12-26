import { venueShort } from "@evoly/core";
import { formatEventWhen, type Locale } from "@evoly/i18n";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { DraftActions } from "@/components/events/DraftActions";
import { EventStatusBadge } from "@/components/events/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import { Picto } from "@/components/ui/Picto";
import { eventPublicUrl } from "@/server/urls";
import { CopyLinkButton } from "./CopyLinkButton";
import { eventHeaderData, eventNextSteps } from "./eventData";
import { EventTabs } from "./EventTabs";
import { PageHeader } from "./PageHeader";

/**
 * En-tête d'un événement (nouvelle charte, maquette UIUX/appli-charte « Bal folk des Rois ») : le fil « Événements »,
 * le titre en 28 px avec son statut, la date longue et le lieu séparés d'un point médian, « Voir la page » et « Copier
 * le lien » à droite, puis les sept onglets soulignés (« Participants » avec son nombre). Sur téléphone : sans les
 * boutons ni le lieu.
 *
 * Un seul bouton principal par écran (RG-EVT-13) : un brouillon montre « Aperçu » et « Publier », sauf sur sa vue
 * d'ensemble, qui a déjà les deux, et « Aperçu » seul sur la page Publication, dont le bouton publie ; « Copier le lien »
 * laisse la place aux prochaines étapes d'un événement publié (RG-EVT-15), qui l'ont aussi. Une apparence modifiée et pas
 * encore enregistrée a son propre bouton en bas de la page : les deux s'effacent, comme au téléphone (TabBarRow).
 */
export async function EventHeader({
  orgSlug,
  eventId,
  page = "",
}: {
  orgSlug: string;
  eventId: string;
  /** Page ouverte dans l'événement (« launch », « tickets ») ; vide : la vue d'ensemble. */
  page?: string;
}) {
  const data = await eventHeaderData(orgSlug, eventId);
  if (!data) return null;
  const { ctx, event, base, tabs, hidden, draft, awaiting, canPublish } = data;
  const t = await getTranslations("nav");
  const locale = (await getLocale()) as Locale;
  const where = venueShort(event) ?? "";
  const url = eventPublicUrl(ctx.organization, event);
  const steps = page === "" ? await eventNextSteps(orgSlug, eventId) : null;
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
          publishAt={event.publishAt}
          awaiting={awaiting}
        />
      }
      meta={
        <p className="text-[0.875rem] text-ink-soft">
          {formatEventWhen(
            event.startsAt,
            event.timezone,
            locale,
            event.startTimePending,
          )}
          {where ? (
            <span className="max-sm:hidden">{` \u00b7 ${where}`}</span>
          ) : null}
        </p>
      }
      actions={
        draft ? (
          page === "" ? null : (
            <DraftActions
              orgSlug={orgSlug}
              eventId={eventId}
              canPublish={canPublish && page !== "launch"}
              onPreview={page === "preview"}
              place="header"
              className={
                page === "launch"
                  ? undefined
                  : "group-has-[[data-page-bar]]/shell:hidden"
              }
            />
          )
        ) : (
          <>
            {/* la billetterie en ligne, dans un nouvel onglet */}
            <Link
              href={url}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("secondary", "md")}
            >
              <Picto name="i-open" className="size-5" />
              {t("viewPage")}
            </Link>
            {steps ? null : <CopyLinkButton url={url} variant="primary" />}
          </>
        )
      }
      tabsNode={<EventTabs tabs={tabs} hidden={hidden} />}
      actionsDesktop
    />
  );
}
