import { can } from "@evoly/core";
import { formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Card";
import { requireOrgContext } from "@/server/context";
import { homeKpis, homeOverview } from "@/server/home";
import { eventPublicUrl } from "@/server/urls";
import {
  Stat,
  StatCell,
  StatMoney,
  StatRow,
  statUp,
} from "@/components/ui/Stat";
import { TicketsSpark } from "@/components/events/overview/Widgets";
import {
  DraftBand,
  LiveOrders,
  NextEventBand,
  TodoList,
  UpcomingTable,
} from "./HomeWidgets";
import { MollieBanner } from "./MollieBanner";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("home") };
}

export default async function OrgHome({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireOrgContext(orgSlug);
  const t = await getTranslations("dashboard");
  const locale = (await getLocale()) as Locale;
  const k = await homeKpis(ctx);
  const showMoney = can(ctx.membership, "FINANCE_VIEW");
  const home = await homeOverview(ctx);
  const base = `/o/${ctx.organization.slug}`;
  const signed = (n: number, text: string) =>
    n > 0 ? `+${text}` : n < 0 ? `\u2212${text.replace(/^-/, "")}` : text;
  // l'évolution sur la période d'avant : le nombre en vert foncé quand il monte (« .up »)
  const delta = (n: number, amount: string) =>
    t.rich("deltaPreviousUp", {
      amount: signed(n, amount),
      up: n > 0 ? statUp : (chunks) => chunks,
    });
  // les événements publiés (en vente ou programmés) : sinon, le brouillon à publier (RG-EVT-13), ou l'état vide
  const events = k.events + k.scheduled;
  const toDo = Object.values(home.todo).some((list) => list.length > 0);
  const todoList = {
    todo: home.todo,
    base,
    canBrand: can(ctx.membership, "BRAND_EDIT"),
  };

  // nouvelle charte (maquette UIUX/appli-charte, « Accueil ») : l'encaissé (ventes moins remboursements, comme aux
  // finances), les billets et les événements en vente sur 30 jours ; au téléphone, les deux premiers en encarts
  const kpis = [
    {
      label: t("kpiNet"),
      // à l'euro près, comme la maquette (« 6 666 € ») ; le détail au centime est sur la page Finances
      value: showMoney ? (
        <StatMoney
          minor={k.netMinor}
          currency={ctx.organization.currency}
          locale={locale}
        />
      ) : (
        "-"
      ),
      sub:
        showMoney && k.netDeltaMinor !== 0
          ? // comme la maquette : l'évolution à l'euro près (« +1 247 € sur la période d'avant »)
            delta(
              k.netDeltaMinor,
              formatMoney(
                Math.abs(k.netDeltaMinor),
                ctx.organization.currency,
                locale,
                { units: true },
              ),
            )
          : null,
    },
    {
      label: t("kpiTickets"),
      value: String(k.tickets),
      sub:
        k.ticketsDelta !== 0
          ? delta(k.ticketsDelta, String(Math.abs(k.ticketsDelta)))
          : null,
    },
    {
      label: t("kpiEvents"),
      value: String(k.events),
      sub:
        [
          k.scheduled ? t("scheduledCount", { count: k.scheduled }) : null,
          k.drafts ? t("draftsCount", { count: k.drafts }) : null,
        ]
          .filter(Boolean)
          .join(", ") || null,
    },
  ];
  const today = home.ticketsPerDay.at(-1)?.tickets ?? 0;

  // 48 px entre les blocs sur ordinateur, 16 au téléphone (maquette)
  return (
    // au téléphone, 32 px sous le titre (12 px de la page et 20 ici), comme la maquette
    <div className="grid gap-4 max-lg:pt-5 sm:gap-8 lg:gap-12">
      {/* RG-EVT-13 : rien en ligne, un brouillon : il passe avant tout le reste, « Publier » à portée de main */}
      {home.draft ? (
        <DraftBand
          draft={home.draft}
          orgSlug={ctx.organization.slug}
          base={base}
          locale={locale}
          canPublish={can(ctx.membership, "EVENTS_PUBLISH") && !ctx.readOnly}
        />
      ) : null}
      <MollieBanner ctx={ctx} />
      {home.draft && toDo ? <TodoList {...todoList} /> : null}

      {/* le premier jour, sans événement : ni chiffres à zéro ni graphique vide (maquette « Le premier jour ») */}
      {events > 0 ? (
        <StatRow
          label={t("kpisLabel")}
          aside={
            <div className="grid gap-1">
              <p className="text-[0.875rem] text-ink-soft">
                {t("ticketsChart")}
              </p>
              <TicketsSpark
                days={home.ticketsPerDay}
                label={t("ticketsChartLabel", { count: today })}
              />
            </div>
          }
        >
          {kpis.map((k, i) => (
            <StatCell key={k.label} phone={i < 2}>
              <Stat label={k.label} value={k.value} sub={k.sub} />
            </StatCell>
          ))}
        </StatRow>
      ) : null}

      {events > 0 ? (
        <>
          {home.next ? (
            <NextEventBand
              next={home.next}
              url={eventPublicUrl(ctx.organization, home.next)}
              base={base}
              locale={locale}
              money={showMoney}
            />
          ) : null}
          <UpcomingTable
            events={home.fill}
            money={showMoney}
            base={base}
            locale={locale}
          />
          <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
            {can(ctx.membership, "ORDERS_VIEW") ? (
              <LiveOrders
                recent={home.recent}
                base={base}
                locale={locale}
                money={showMoney}
              />
            ) : null}
            <TodoList {...todoList} />
          </div>
        </>
      ) : null}

      {events === 0 && !home.draft ? (
        <EmptyState
          first
          icon="i-cal"
          title={t("emptyTitle")}
          action={
            can(ctx.membership, "EVENTS_CREATE") ? (
              <ButtonLink href={`/o/${ctx.organization.slug}/events/new`}>
                {t("createEvent")}
              </ButtonLink>
            ) : null
          }
        >
          {t("emptyBody")}
        </EmptyState>
      ) : null}
    </div>
  );
}
