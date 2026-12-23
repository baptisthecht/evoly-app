import { can, hasFeature } from "@evoly/core";
import {
  formatDateTime,
  formatMoney,
  formatShortDate,
  formatTime,
  type Locale,
} from "@evoly/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { SearchField } from "@/components/ui/Controls";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { EmptyState } from "@/components/ui/Card";
import { Picto } from "@/components/ui/Picto";
import { orderStatusKey } from "@/components/orders/statusKey";
import { CopyLinkButton } from "@/components/shell/CopyLinkButton";
import { eventPublicUrl, organizationPublicUrl } from "@/server/urls";
import { db } from "@/lib/db";
import { requireOrgContext } from "@/server/context";
import { listDistributors } from "@/server/distributors";
import { searchExternalTickets } from "@/server/externalImport";
import { searchOrders, type OrderFilter } from "@/server/ordersAdmin";
import { OrdersTable } from "./OrdersTable";
import { ArrowRightIcon } from "@/components/ui/icons";

const FILTERS: OrderFilter[] = [
  "ALL",
  "PAID",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
  "REFUND_REQUESTED",
  "REFUND_FAILED",
];
/** Bouton de page (« .btn-secondary.btn-sm.btn-icon ») : un carré gris de 34 px, le pictogramme de 18 px au centre. */
const pagerButton = buttonClass("secondary", "sm", "w-[var(--btn-h-sm)]");

const TONES = {
  PAID: "success",
  PARTIALLY_REFUNDED: "warning",
  REFUNDED: "neutral",
  FAILED: "danger",
  CANCELLED: "neutral",
} as const;

/** Canaux d'une commande Evoly (maquette : « Canal : Tous »). */
const SOURCES = ["ONLINE", "BOX_OFFICE", "COMPLIMENTARY", "RESALE"] as const;
type Source = (typeof SOURCES)[number];

export interface OrdersSearch {
  q?: string;
  event?: string;
  type?: string;
  filter?: string;
  page?: string;
  /** canal : un canal Evoly (en ligne, sur place…), un réseau, ou vide pour tous */
  channel?: string;
  xpage?: string;
}

/**
 * US-ORD-01 : recherche et filtres (refonte A3, maquette UIUX/pages-a3.html, « Commandes »). Avec `eventId`, la même
 * liste dans l'onglet Participants d'un événement : ni filtre ni colonne « Événement », qui y seraient redondants.
 */
export async function OrdersView({
  orgSlug,
  sp: raw,
  eventId,
}: {
  orgSlug: string;
  sp: OrdersSearch;
  eventId?: string;
}) {
  const sp = eventId ? { ...raw, event: eventId } : raw;
  const ctx = await requireOrgContext(orgSlug);
  if (!can(ctx.membership, "ORDERS_VIEW")) notFound();
  const filter = (FILTERS as string[]).includes(sp.filter ?? "")
    ? (sp.filter as OrderFilter)
    : "ALL";
  const page = Math.max(0, Number(sp.page ?? 0) || 0);
  const source = (SOURCES as readonly string[]).includes(sp.channel ?? "")
    ? (sp.channel as Source)
    : undefined;
  const [result, events] = await Promise.all([
    searchOrders(ctx, {
      q: sp.q,
      eventId: sp.event || undefined,
      ticketTypeId: sp.event && sp.type ? sp.type : undefined,
      filter,
      source,
      page,
    }),
    // le filtre « Événement » : inutile dans l'onglet Participants d'un événement
    eventId
      ? Promise.resolve([] as { id: string; title: string }[])
      : db.event.findMany({
          where: {
            organizationId: ctx.organization.id,
            deletedAt: null,
            status: { not: "DRAFT" },
          },
          select: { id: true, title: true },
          orderBy: { startsAt: "desc" },
        }),
  ]);
  // US-ORD-01 : filtre par tarif, une fois l'événement choisi
  const types = sp.event
    ? await db.ticketType.findMany({
        where: {
          eventId: sp.event,
          event: { organizationId: ctx.organization.id },
        },
        select: { id: true, name: true },
        orderBy: { sortOrder: "asc" },
      })
    : [];
  const t = await getTranslations("ordersAdmin");
  const locale = (await getLocale()) as Locale;
  // billets vendus par les réseaux, comme de vrais achats (docs/COMPATIBILITE_RESEAUX.md)
  const networks =
    sp.event && hasFeature(ctx.features, "DISTRIBUTION")
      ? await listDistributors(ctx)
      : [];
  const channel = sp.channel ?? "";
  const networkChannel = networks.find((n) => n.id === channel);
  const showOrders = !networkChannel;
  const showNetworks =
    networks.length > 0 && !source && (channel === "" || !!networkChannel);
  const external = showNetworks
    ? await searchExternalTickets(ctx, {
        eventId: sp.event!,
        distributorId: networkChannel?.id,
        q: sp.q,
        page: Math.max(0, Number(sp.xpage ?? 0) || 0),
      })
    : null;
  const qs = (extra: Record<string, string | number>) =>
    new URLSearchParams({
      ...(sp.q ? { q: sp.q } : {}),
      ...(sp.event && !eventId ? { event: sp.event } : {}),
      ...(sp.type ? { type: sp.type } : {}),
      ...(filter !== "ALL" ? { filter } : {}),
      ...(channel ? { channel } : {}), // le canal choisi suit la pagination
      ...Object.fromEntries(
        Object.entries(extra).map(([k, v]) => [k, String(v)]),
      ),
    }).toString();
  const tz = ctx.organization.timezone;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  // « aujourd'hui », « hier », sinon « 5 nov. » ; l'heure dessous
  const when = (d: Date) => {
    const days = Math.round(
      (Date.parse(dayKey(d)) - Date.parse(dayKey(new Date()))) / 86_400_000,
    );
    return {
      day:
        days === 0 || days === -1
          ? rtf.format(days, "day")
          : formatShortDate(d, tz, locale),
      time: formatTime(d, tz, locale),
    };
  };
  // nouvelle charte (maquette « Commandes ») : chaque liste dit sa valeur seule, « Tous les événements » par défaut
  const eventName =
    events.find((e) => e.id === sp.event)?.title ?? t("allEvents");
  const typeName =
    types.find((x) => x.id === sp.type)?.name ?? t("allTicketTypes");
  const channelName = source
    ? t(`channel_${source}`)
    : (networkChannel?.name ?? t("allChannels"));
  const statusName =
    filter === "ALL" ? t("allStatuses") : t(`filter_${filter}`);
  const total = showOrders ? result.total : (external?.total ?? 0);
  const perPage = 50;
  const shown =
    (showOrders ? result.rows.length : 0) +
    (showNetworks && external ? external.rows.length : 0);
  const pages = Math.max(
    showOrders ? result.pages : 0,
    showNetworks && external ? external.pages : 0,
  );
  // maquette « Commandes, rien encore » : sans aucune commande (ni recherche ni filtre), l'état vide seul, avec le lien
  // de la billetterie à partager (celui de l'événement dans son onglet Participants)
  const nothingYet =
    total === 0 &&
    shown === 0 &&
    !sp.q?.trim() &&
    filter === "ALL" &&
    !channel &&
    !sp.type &&
    (!!eventId || !sp.event);
  if (nothingYet) {
    const event = eventId
      ? await db.event.findFirst({
          where: { id: eventId, organizationId: ctx.organization.id },
          select: { slug: true, subdomain: true },
        })
      : null;
    const url = event
      ? eventPublicUrl(ctx.organization, event)
      : organizationPublicUrl(
          ctx.organization.subdomain ?? ctx.organization.slug,
        );
    return (
      <EmptyState
        icon="i-ticket"
        title={t("emptyNoneTitle")}
        action={<CopyLinkButton url={url} variant="primary" />}
      >
        {t("emptyNoneBody")}
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-6">
      {/* une demande de remboursement attend : l'avis gris de la charte (« .notice »), sa pastille orange, en lien */}
      {result.pendingRequests > 0 && filter !== "REFUND_REQUESTED" ? (
        <Link
          href={`${eventId ? `/o/${orgSlug}/events/${eventId}/orders` : `/o/${orgSlug}/orders`}?filter=REFUND_REQUESTED`}
          className="evoly-corner flex items-center gap-3 rounded-[var(--r-md)] bg-surface-sunken px-4 py-3.5 text-[0.9375rem] leading-[1.45] font-medium text-ink transition-colors duration-[var(--motion-base)] hover:bg-surface-2"
        >
          <span
            className="flex shrink-0"
            style={{ "--state-c": "var(--warning)" } as CSSProperties}
          >
            <Picto name="s-warn" className="size-5" />
          </span>
          <span className="flex-1">
            {t(result.pendingFree ? "freePending" : "pendingRequests", {
              count: result.pendingRequests,
            })}
          </span>
          <ArrowRightIcon className="size-4 shrink-0 text-ink-soft" />
        </Link>
      ) : null}
      {/* la barre d'outils de la maquette : recherche de 240 px, puis « Tous les événements », « Tous les canaux »,
          « Tous les statuts », 12 px entre eux */}
      <form className="flex flex-wrap items-center gap-3" role="search">
        {/* sur téléphone (maquette « Sur téléphone ») : la recherche en 40 px sur toute la largeur, puis les filtres sur
            une rangée qui défile */}
        <SearchField
          label={t("searchLabel")}
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder={t("searchPlaceholder")}
          className="w-full max-sm:h-10 sm:w-60"
        />
        <div className="flex gap-3 max-sm:-mx-[18px] max-sm:w-[calc(100%+36px)] max-sm:overflow-x-auto max-sm:px-[18px] max-sm:[scrollbar-width:none] sm:contents">
          {eventId ? null : (
            <FilterSelect
              variant="select"
              aria-label={t("eventFilter")}
              valueLabel={eventName}
              name="event"
              defaultValue={sp.event ?? ""}
              autoSubmit
            >
              <option value="">{t("allEvents")}</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </FilterSelect>
          )}
          {types.length > 0 ? (
            <FilterSelect
              variant="select"
              aria-label={t("ticketTypeFilter")}
              valueLabel={typeName}
              name="type"
              defaultValue={sp.type ?? ""}
              autoSubmit
            >
              <option value="">{t("allTicketTypes")}</option>
              {types.map((tt) => (
                <option key={tt.id} value={tt.id}>
                  {tt.name}
                </option>
              ))}
            </FilterSelect>
          ) : null}
          <FilterSelect
            variant="select"
            aria-label={t("channelFilter")}
            valueLabel={channelName}
            name="channel"
            defaultValue={channel}
            autoSubmit
          >
            <option value="">{t("allChannels")}</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {t(`channel_${s}`)}
              </option>
            ))}
            {networks.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            variant="select"
            aria-label={t("statusFilter")}
            valueLabel={statusName}
            name="filter"
            defaultValue={filter}
            autoSubmit
          >
            {FILTERS.map((f) => (
              <option key={f} value={f}>
                {f === "ALL" ? t("allStatuses") : t(`filter_${f}`)}
              </option>
            ))}
          </FilterSelect>
        </div>
      </form>
      <OrdersTable
        caption={t("tableCaption")}
        orgSlug={orgSlug}
        showEvent={!eventId}
        canManage={can(ctx.membership, "ORDERS_MANAGE") && !ctx.readOnly}
        rows={[
          ...(showOrders
            ? result.rows.map((o) => {
                const complimentary = o.source === "COMPLIMENTARY";
                const free = o.totalMinor === 0;
                const w = when(o.paidAt ?? o.createdAt);
                return {
                  id: o.id,
                  kind: "order" as const,
                  name:
                    `${o.buyerFirstName} ${o.buyerLastName}`.trim() ||
                    o.buyerEmail ||
                    t("onsiteSale"), // nom et adresse facultatifs à la caisse (RG-POS-05)
                  email: o.buyerEmail,
                  event: o.event.title,
                  reference: o.reference,
                  channel: t(`channel_${o.source}`),
                  statusLabel: t(
                    o.status === "PAID" && complimentary
                      ? "status_SENT"
                      : orderStatusKey(o),
                  ),
                  statusTone: (TONES[o.status as keyof typeof TONES] ??
                    "neutral") as "neutral",
                  extra: [
                    ...(o.refunds.some((r) => r.status === "REQUESTED")
                      ? [
                          {
                            label: t(
                              free ? "freeRequested" : "refundRequested",
                            ),
                            tone: "warning" as const,
                          },
                        ]
                      : []),
                    ...(o.refunds.some((r) => r.status === "FAILED")
                      ? [{ label: t("refundFailed"), tone: "danger" as const }]
                      : []),
                    // RG-BLK-03 : nom identique à celui d'une personne bloquée
                    ...(o.flaggedAt
                      ? [{ label: t("flagged"), tone: "danger" as const }]
                      : []),
                  ],
                  tickets: o._count.tickets,
                  // maquette « Commandes » : « Offert », « Gratuit »
                  total: complimentary
                    ? t("amountOffered")
                    : free
                      ? t("free")
                      : formatMoney(o.totalMinor, o.currency, locale),
                  totalMinor: o.totalMinor,
                  refunded:
                    o.status === "PARTIALLY_REFUNDED" && o.refundedMinor > 0
                      ? t("refundedAmount", {
                          amount: formatMoney(
                            o.refundedMinor,
                            o.currency,
                            locale,
                          ),
                        })
                      : null,
                  day: w.day,
                  time: w.time,
                  dateAt: (o.paidAt ?? o.createdAt).getTime(),
                  href: `/o/${orgSlug}/orders/${o.id}`,
                };
              })
            : []),
          ...(showNetworks && external
            ? external.rows.map((x) => {
                const w = x.checkedInAt ? when(x.checkedInAt) : null;
                return {
                  id: x.id,
                  kind: "network" as const,
                  name:
                    x.holderName ??
                    t("networkNoName", {
                      network: x.distributor.name,
                      last: (x.code ?? x.reservation ?? "").slice(-4),
                    }),
                  email: [x.holderEmail, x.holderPhone]
                    .filter(Boolean)
                    .join(", "),
                  event: [x.ticketType?.name, x.seatLabel]
                    .filter(Boolean)
                    .join(", "),
                  reference: x.code ?? `${x.reservation ?? ""} ${x.rank}`,
                  channel: x.distributor.name,
                  statusLabel:
                    x.status === "CANCELLED"
                      ? t("networkCancelled")
                      : x.checkedInAt
                        ? t("networkEntered", {
                            time: formatDateTime(x.checkedInAt, tz, locale),
                          })
                        : t("networkNotEntered"),
                  statusTone: (x.status === "CANCELLED"
                    ? "danger"
                    : x.checkedInAt
                      ? "success"
                      : "neutral") as "neutral",
                  extra: [],
                  tickets: 1,
                  total: "-",
                  totalMinor: -1,
                  refunded: null,
                  day: w?.day ?? "",
                  time: w?.time ?? "",
                  dateAt: x.checkedInAt ? x.checkedInAt.getTime() : 0,
                  href: null,
                };
              })
            : []),
        ]}
        footer={
          total > 0 ? (
            // la pagination de la maquette (« .pager ») : « 1 à 50 sur 486 », puis la page précédente et la suivante en
            // boutons gris de 34 px à pictogramme ; au bout de la liste, le bouton reste, inactif. La pagination et
            // chacun de ses morceaux ont leur clé : venus du serveur et rendus par le tableau (un composant client), ils y
            // arrivent en liste (sinon, l'avertissement de React sur les clés)
            <nav
              key="pager"
              className="flex flex-wrap items-center justify-between gap-4 text-[0.875rem] text-ink-soft tabular-nums"
              aria-label={t("pagination")}
            >
              <span key="range">
                {t("range", {
                  from: page * perPage + 1,
                  to: page * perPage + shown,
                  count: total,
                })}
              </span>
              {pages > 1 ? (
                <span key="pages" className="flex gap-2">
                  {page > 0 ? (
                    <Link
                      key="previous"
                      href={`?${qs({ page: page - 1, xpage: page - 1 })}`}
                      aria-label={t("previous")}
                      className={pagerButton}
                    >
                      <Picto name="i-back" className="size-[1.125rem]" />
                    </Link>
                  ) : (
                    <button
                      key="previous"
                      type="button"
                      disabled
                      aria-label={t("previous")}
                      className={pagerButton}
                    >
                      <Picto name="i-back" className="size-[1.125rem]" />
                    </button>
                  )}
                  {page < pages - 1 ? (
                    <Link
                      key="next"
                      href={`?${qs({ page: page + 1, xpage: page + 1 })}`}
                      aria-label={t("next")}
                      className={pagerButton}
                    >
                      <Picto name="i-fwd" className="size-[1.125rem]" />
                    </Link>
                  ) : (
                    <button
                      key="next"
                      type="button"
                      disabled
                      aria-label={t("next")}
                      className={pagerButton}
                    >
                      <Picto name="i-fwd" className="size-[1.125rem]" />
                    </button>
                  )}
                </span>
              ) : null}
            </nav>
          ) : null
        }
      />
    </div>
  );
}
