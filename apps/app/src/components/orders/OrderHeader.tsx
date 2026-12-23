import { formatMoney, formatTime, INTL_LOCALE, type Locale } from "@evoly/i18n";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ResendTickets } from "@/app/o/[orgSlug]/orders/[orderId]/OrderActions";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Card";
import { OrderStatusBadge } from "./StatusBadges";
import { orderStatusKey } from "./statusKey";
import { requireOrgContext } from "@/server/context";
import { getOrderDetail } from "@/server/ordersAdmin";

/**
 * En-tête d'une commande (nouvelle charte, maquette UIUX/appli-charte « Léa Martin ») : le fil « Commandes / référence »,
 * l'acheteur en titre avec le statut de la commande, l'événement, la date et le montant en une phrase, « Renvoyer les
 * billets » à droite, puis les onglets soulignés (« Billets » avec leur nombre).
 */
export async function OrderHeader({
  orgSlug,
  orderId,
}: {
  orgSlug: string;
  orderId: string;
}) {
  const ctx = await requireOrgContext(orgSlug);
  const order = await getOrderDetail(ctx, orderId).catch(() => null);
  if (!order) return null;
  const t = await getTranslations("ordersAdmin");
  const nav = await getTranslations("nav");
  const locale = (await getLocale()) as Locale;
  const org = `/o/${ctx.organization.slug}`;
  const base = `${org}/orders/${order.id}`;
  const tz = order.event.timezone;
  // « le 22 déc. 2026 à 09:34 » : la date courte de la maquette, l'heure comme partout dans l'application
  const date = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone: tz,
    dateStyle: "medium",
  }).format(order.createdAt);
  return (
    <PageHeader
      eyebrow={
        <p className="flex flex-wrap items-center gap-1.5 text-[0.875rem] text-ink-soft">
          <Link
            href={`${org}/orders`}
            className="transition-colors duration-[var(--motion-base)] hover:text-ink"
          >
            {nav("orders")}
          </Link>
          <span aria-hidden="true" className="text-ink-mute">
            /
          </span>
          <span className="tabular-nums">{order.reference}</span>
        </p>
      }
      title={
        `${order.buyerFirstName} ${order.buyerLastName}`.trim() ||
        order.buyerEmail ||
        t("onsiteSale") // nom et adresse facultatifs à la caisse (RG-POS-05)
      }
      badge={
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <OrderStatusBadge status={order.status}>
            {t(orderStatusKey(order))}
          </OrderStatusBadge>
          {/* RG-BLK-03 : nom identique à celui d'une personne bloquée (alerte, la commande est passée) */}
          {order.flaggedAt ? (
            <Badge tone="danger" icon="s-ko">
              {t("flagged")}
            </Badge>
          ) : null}
        </span>
      }
      meta={
        <p className="text-[0.875rem] text-ink-soft">
          {t("orderMeta", {
            event: order.event.title,
            date,
            time: formatTime(order.createdAt, tz, locale),
            amount:
              order.totalMinor === 0
                ? t("free").toLocaleLowerCase(INTL_LOCALE[locale])
                : formatMoney(order.totalMinor, order.currency, locale),
          })}
          {order.source === "RESALE"
            ? `, ${t("fromResale")}`
            : order.source === "COMPLIMENTARY"
              ? `, ${t("fromComplimentary")}`
              : ""}
        </p>
      }
      actions={
        // sans adresse (vente sur place), rien à renvoyer
        order.buyerEmail &&
        (order.status === "PAID" || order.status === "PARTIALLY_REFUNDED") ? (
          <ResendTickets orgSlug={ctx.organization.slug} orderId={order.id} />
        ) : null
      }
      tabsLabel={t("tabsLabel")}
      // le nombre dans sa pastille grise : les billets (maquette), les remboursements et les options quand il y en a ;
      // les e-mails sans nombre, comme la maquette
      tabs={[
        { label: t("tab_tickets"), count: order.tickets.length, href: base },
        { label: t("tab_buyer"), href: `${base}?tab=buyer` },
        {
          label: t("tab_payment"),
          count: order.refunds.length || undefined,
          href: `${base}?tab=payment`,
        },
        ...(order.options.length
          ? [
              {
                label: t("tab_options"),
                count: order.options.length,
                href: `${base}?tab=options`,
              },
            ]
          : []),
        { label: t("tab_emails"), href: `${base}?tab=emails` },
      ]}
    />
  );
}
