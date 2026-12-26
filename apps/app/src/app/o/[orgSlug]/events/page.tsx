import { can, salesAwaitPayments } from "@evoly/core";
import type { Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import {
  EVENT_TABS,
  eventTabHref,
  groupEvents,
  type EventTabKey,
} from "@/components/events/eventGroups";
import { orgEvents } from "@/components/events/orgEvents";
import { EventsTable } from "@/components/events/EventsTable";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Card";
import { SearchField, SectionTitle } from "@/components/ui/Controls";
import { mollieState } from "@/lib/mollieState";
import { eventPublicUrl } from "@/server/urls";
import { requireOrgContext } from "@/server/context";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("events") };
}

/**
 * Événements (nouvelle charte, maquette UIUX/appli-charte « Événements ») : les onglets sont dans l'en-tête (avec leur
 * nombre) ; ici la recherche à gauche et le nombre d'événements à droite, le tableau, puis sous « À venir » les deux
 * derniers événements passés, avec leur propre ligne de titres (« Bilan »).
 */
export default async function EventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const { orgSlug } = await params;
  const sp = await searchParams;
  const tab: EventTabKey = (EVENT_TABS as readonly string[]).includes(
    sp.tab ?? "",
  )
    ? (sp.tab as EventTabKey)
    : "upcoming";
  const q = (sp.q ?? "").trim().toLowerCase();
  const ctx = await requireOrgContext(orgSlug);
  const t = await getTranslations("events");
  const tt = await getTranslations("table");
  const locale = (await getLocale()) as Locale;
  const paymentsReady = mollieState(ctx.mollie) === "ready";
  const all = (await orgEvents(ctx.organization.id)).map((e) => ({
    ...e,
    url: eventPublicUrl(ctx.organization, e),
    awaiting: salesAwaitPayments(e.ticketTypes, paymentsReady),
  }));
  const events = q ? all.filter((e) => e.title.toLowerCase().includes(q)) : all;
  const groups = groupEvents(events);
  const base = `/o/${orgSlug}`;
  const money = can(ctx.membership, "FINANCE_VIEW");
  const canCreate = can(ctx.membership, "EVENTS_CREATE") && !ctx.readOnly;

  // aucun événement : le premier jour de l'accueil (maquette), mêmes mots et même action que la barre du haut
  if (all.length === 0)
    return (
      <EmptyState
        first
        icon="i-cal"
        title={t("emptyTitle")}
        action={
          canCreate ? (
            <ButtonLink href={`${base}/events/new`}>
              {(await getTranslations("dashboard"))("createEvent")}
            </ButtonLink>
          ) : null
        }
      >
        {t("emptyBody")}
      </EmptyState>
    );

  const list = groups[tab];
  return (
    // maquette : 24 px entre la recherche et le tableau, 48 px avant « Récemment passés »
    <div className="grid gap-8 sm:gap-12">
      <div className="grid gap-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <form
            action={`${base}/events`}
            role="search"
            className="w-full sm:w-[18rem]"
          >
            {tab !== "upcoming" ? (
              <input type="hidden" name="tab" value={tab} />
            ) : null}
            <SearchField
              label={t("searchEvents")}
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder={t("searchEvents")}
              className="w-full"
            />
          </form>
          <p className="text-[0.875rem] text-ink-soft max-sm:hidden">
            {t("countEvents", { count: list.length })}
          </p>
        </div>

        {/* rien dans l'onglet : l'état vide commun ; après une recherche, celui du tableau commun (la loupe, la
            recherche rappelée, « Effacer la recherche » : le champ n'a pas de croix) */}
        {list.length === 0 && q ? (
          <EmptyState
            icon="i-search"
            title={tt("noResults", { query: (sp.q ?? "").trim() })}
            action={
              <ButtonLink href={eventTabHref(base, tab)} variant="secondary">
                {tt("clearSearch")}
              </ButtonLink>
            }
          >
            {tt("noResultsHint")}
          </EmptyState>
        ) : list.length === 0 ? (
          <EmptyState icon="i-cal" title={t("emptyTab")} />
        ) : (
          <EventsTable
            events={list}
            base={base}
            locale={locale}
            money={money}
            past={tab === "past" || tab === "archived"}
            menu
            canDuplicate={canCreate}
          />
        )}
      </div>

      {tab === "upcoming" && groups.past.length > 0 && !q ? (
        // maquette : 12 px entre le titre et le tableau (la marge du titre)
        <section aria-labelledby="recent-past">
          <SectionTitle
            id="recent-past"
            title={t("recentPast")}
            // au téléphone, l'onglet « Passés » y mène déjà : le titre tient sur une ligne
            link={{
              href: eventTabHref(base, "past"),
              label: t("allPast"),
              phone: false,
            }}
          />
          <EventsTable
            events={groups.past.slice(0, 2)}
            base={base}
            locale={locale}
            money={money}
            past
          />
        </section>
      ) : null}
    </div>
  );
}
