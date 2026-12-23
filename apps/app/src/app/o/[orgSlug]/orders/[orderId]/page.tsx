import { can, optionLineName } from "@evoly/core";
import { formatDateTime, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/Card";
import {
  blockTitle,
  captionClass,
  rowClass,
  rowsClass,
  TicketStatusBadge,
} from "@/components/orders/StatusBadges";
import { requireOrgContext } from "@/server/context";
import { getOrderDetail } from "@/server/ordersAdmin";
import { blockPreview } from "@/server/blockedBuyers";
import { BlockBuyerDialog } from "../BlockedBuyers";
import Link from "next/link";
import {
  CorrectEmail,
  HolderForm,
  RefundDecision,
  RefundOptions,
  RefundTickets,
  RevertCheckIn,
} from "./OrderActions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ordersAdmin");
  return { title: t("detailTitle") };
}

/** Le code court d'un billet par groupes de quatre (« 7HMC R2XV »), plus lisible au téléphone avec l'acheteur. */
const spaced = (code: string) => code.replace(/(.{4})(?=.)/g, "$1 ");

const REFUND_TONES = {
  REQUESTED: "warning",
  APPROVED: "neutral",
  PROCESSING: "neutral",
  SUCCEEDED: "success",
  REJECTED: "neutral",
  FAILED: "danger",
} as const;

/**
 * RG-ORD-01 : acheteur, billets, scans, paiement, remboursements, reventes, e-mails. Nouvelle charte (maquette
 * UIUX/appli-charte « Léa Martin ») : chaque partie a son titre (« .h-block ») et sa liste à filets, sans cadre ; les
 * billets sur une ligne chacun (tarif et code, titulaire, statut, action discrète). Les autres onglets n'ont pas de
 * maquette : ils reprennent ces pièces.
 */
export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string; orderId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { orgSlug, orderId } = await params;
  const asked = (await searchParams).tab;
  const ctx = await requireOrgContext(orgSlug);
  if (!can(ctx.membership, "ORDERS_VIEW")) notFound();
  const order = await getOrderDetail(ctx, orderId).catch(() => null);
  if (!order) notFound();
  const t = await getTranslations("ordersAdmin");
  const locale = (await getLocale()) as Locale;
  const tz = order.event.timezone;
  const money = (v: number) => formatMoney(v, order.currency, locale);
  const manage = can(ctx.membership, "ORDERS_MANAGE") && !ctx.readOnly;
  const refunds = can(ctx.membership, "REFUNDS_MANAGE") && !ctx.readOnly;
  const finance = can(ctx.membership, "FINANCE_VIEW");
  const pendingRefundTicketIds = new Set(
    order.tickets
      .filter((tk) =>
        tk.refundItems.some((i) =>
          ["REQUESTED", "APPROVED", "PROCESSING"].includes(i.refund.status),
        ),
      )
      .map((tk) => tk.id),
  );
  // un onglet à la fois (l'en-tête de la commande porte les onglets) ; « Options » seulement s'il y en a
  const tab =
    asked === "buyer" ||
    asked === "payment" ||
    asked === "emails" ||
    (asked === "options" && order.options.length > 0)
      ? asked
      : "tickets";
  // « Bloquer cet acheteur » : adresse et nom préremplis, cartes de ses commandes dans l'organisation
  const block =
    tab === "buyer" && manage && order.buyerEmail
      ? await blockPreview(ctx, order.id)
      : null;
  const refundable = order.tickets.filter(
    (tk) =>
      (tk.status === "VALID" || tk.status === "CHECKED_IN") &&
      !pendingRefundTicketIds.has(tk.id),
  );
  // RG-REF-12 : une commande gratuite se dit « annulée », jamais « remboursée »
  const free = order.totalMinor === 0;
  // RG-OPT-07 : les options non retirées partent avec les derniers billets ; leur prix s'ajoute au montant annoncé
  const optionsLeftMinor = order.options.reduce(
    (n, o) =>
      n + Math.max(0, o.quantity - o.redeemed - o.refunded) * o.unitPriceMinor,
    0,
  );
  // une ligne « libellé, valeur » d'une liste à filets (paiement, réponses)
  const pair = "flex items-baseline justify-between gap-6";
  return (
    <div className="grid gap-12">
      {tab === "tickets" ? (
        <>
          <section className="grid gap-6">
            {refunds &&
            (order.status === "PAID" ||
              order.status === "PARTIALLY_REFUNDED") ? (
              <RefundTickets
                orgSlug={orgSlug}
                orderId={order.id}
                currency={order.currency}
                free={free}
                optionsWithLastTicketsMinor={
                  pendingRefundTicketIds.size ? 0 : optionsLeftMinor
                }
                title={
                  <h2 className={blockTitle}>
                    {t("ticketsTitle", { count: order.tickets.length })}
                  </h2>
                }
                tickets={refundable.map((tk) => ({
                  id: tk.id,
                  label: `${tk.ticketType.name} ${spaced(tk.shortCode)}`,
                  faceValueMinor: tk.faceValueMinor,
                  scanned: tk.status === "CHECKED_IN",
                }))}
              />
            ) : (
              <h2 className={blockTitle}>
                {t("ticketsTitle", { count: order.tickets.length })}
              </h2>
            )}
            <ul className={rowsClass}>
              {order.tickets.map((tk) => (
                <li
                  key={tk.id}
                  // ordinateur (« .tk-row », rendu de la maquette) : tarif et code, titulaire, à parts égales, puis le
                  // statut et l'action à leur taille, 12 px entre eux ; téléphone : le statut à droite du tarif, le
                  // titulaire dessous, puis l'action ; un formulaire ouvert passe sur toute la ligne
                  className={`${rowClass} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 md:flex md:flex-wrap md:gap-3`}
                >
                  <div className="min-w-0 md:flex-1">
                    <b className="block font-medium">
                      {tk.ticketType.name}
                      {tk.seat ? ` · ${tk.seat.row.name}${tk.seat.label}` : ""}
                    </b>
                    <span className={`${captionClass} tabular-nums`}>
                      {spaced(tk.shortCode)}
                      {tk.checkIns[0]
                        ? `, ${t("scannedAt", { time: formatDateTime(tk.checkIns[0].scannedAt, tz, locale, "short"), gate: tk.checkIns[0].gate ?? "" })}`
                        : ""}
                      {/* « annulé » se lit déjà à droite : une commande gratuite ne dit pas « remboursé » */}
                      {tk.voidReason && !(free && tk.voidReason === "REFUNDED")
                        ? `, ${t(`void_${tk.voidReason}`)}`
                        : ""}
                    </span>
                  </div>
                  <div className="min-w-0 max-md:col-start-1 max-md:row-start-2 md:flex-1">
                    {tk.holderFirstName ? (
                      <>
                        <b className="block font-medium [overflow-wrap:anywhere]">
                          {`${tk.holderFirstName} ${tk.holderLastName ?? ""}`.trim()}
                        </b>
                        <span
                          className={`${captionClass} [overflow-wrap:anywhere]`}
                        >
                          {tk.holderEmail ?? t("holderRole")}
                        </span>
                      </>
                    ) : (
                      <span className="text-ink-soft">{t("noHolder")}</span>
                    )}
                  </div>
                  <div className="max-md:col-start-2 max-md:row-start-1 max-md:justify-self-end md:flex-none">
                    <TicketStatusBadge status={tk.status}>
                      {t(
                        free && tk.status === "REFUNDED"
                          ? "ticket_CANCELLED"
                          : `ticket_${tk.status}`,
                      )}
                    </TicketStatusBadge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 max-md:col-span-full max-md:-ml-3.5 md:flex-none md:justify-end [&:has(form)]:ml-0 md:[&:has(form)]:basis-full">
                    {tk.status === "CHECKED_IN" &&
                    can(ctx.membership, "CHECKIN_MANAGE") &&
                    !ctx.readOnly ? (
                      <RevertCheckIn
                        orgSlug={orgSlug}
                        orderId={order.id}
                        ticketId={tk.id}
                      />
                    ) : null}
                    {manage &&
                    (tk.status === "VALID" || tk.status === "CHECKED_IN") ? (
                      <HolderForm
                        orgSlug={orgSlug}
                        orderId={order.id}
                        ticketId={tk.id}
                        code={spaced(tk.shortCode)}
                        firstName={tk.holderFirstName ?? ""}
                        lastName={tk.holderLastName ?? ""}
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {order.soldListings.length > 0 ? (
            <section className="grid gap-4">
              <h2 className={blockTitle}>{t("resaleTitle")}</h2>
              <ul className={rowsClass}>
                {order.soldListings.map((l) => (
                  <li key={l.id} className={`${rowClass} flex items-center`}>
                    {t(`resale_${l.status}`)},{" "}
                    {l.priceMinor === 0 ? t("free") : money(l.priceMinor)}
                    {l.sellerRefundMinor
                      ? `, ${t("resaleRefunded", { amount: money(l.sellerRefundMinor) })}`
                      : ""}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
      {tab === "buyer" ? (
        <>
          <section className="grid gap-4">
            <h2 className={blockTitle}>{t("buyer")}</h2>
            <ul className={rowsClass}>
              <li
                className={`${rowClass} flex flex-wrap items-center justify-between gap-x-6 gap-y-2`}
              >
                {order.buyerEmail ? (
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {order.buyerEmail}
                  </span>
                ) : (
                  <span className="text-ink-soft">{t("noEmail")}</span>
                )}
                {manage ? (
                  <CorrectEmail
                    orgSlug={orgSlug}
                    orderId={order.id}
                    email={order.buyerEmail}
                  />
                ) : null}
              </li>
              {order.buyerPhone ? (
                <li className={`${rowClass} flex items-center tabular-nums`}>
                  {order.buyerPhone}
                </li>
              ) : null}
              <li className={`${rowClass} flex items-center text-ink-soft`}>
                {order.marketingOptIn ? t("marketingYes") : t("marketingNo")}
              </li>
            </ul>
          </section>
          {order.flaggedAt || block ? (
            <section className="grid content-start gap-4">
              <h2 className={blockTitle}>{t("blockTitle")}</h2>
              {order.flaggedAt ? (
                <p className="text-[0.9375rem] text-danger">
                  {t("flaggedBody")}
                </p>
              ) : null}
              {block?.alreadyBlocked ? (
                <p className="text-[0.9375rem]">
                  {t("alreadyBlocked")}{" "}
                  <Link
                    href={`/o/${orgSlug}/orders?tab=blocked`}
                    className="font-medium underline underline-offset-[3px]"
                  >
                    {t("seeBlocked")}
                  </Link>
                </p>
              ) : block ? (
                <>
                  <p className="max-w-[40rem] text-[0.9375rem] text-ink-soft">
                    {t("blockBuyerBody")}
                  </p>
                  <div>
                    <BlockBuyerDialog
                      orgSlug={orgSlug}
                      orderId={order.id}
                      variant="secondary"
                      prefill={{
                        email: block.email,
                        firstName: block.firstName,
                        lastName: block.lastName,
                      }}
                      cards={block.cards}
                      trigger={t("blockThisBuyer")}
                    />
                  </div>
                </>
              ) : null}
            </section>
          ) : null}
          {order.answers.length > 0 ? (
            <section className="grid gap-4">
              <h2 className={blockTitle}>{t("answersTitle")}</h2>
              <dl className={rowsClass}>
                {order.answers.map((a) => {
                  const v = (a.value as { value?: unknown })?.value;
                  const ticket = a.ticketId
                    ? order.tickets.find((tk) => tk.id === a.ticketId)
                    : null;
                  return (
                    <div
                      key={a.id}
                      className={`${rowClass} grid items-center gap-x-6 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]`}
                    >
                      <dt className="text-ink-soft">
                        {a.question.label}
                        {ticket ? (
                          <span className="tabular-nums">
                            , {spaced(ticket.shortCode)}
                          </span>
                        ) : null}
                      </dt>
                      <dd className="font-medium [overflow-wrap:anywhere]">
                        {Array.isArray(v)
                          ? v.join(", ")
                          : typeof v === "boolean"
                            ? v
                              ? t("yes")
                              : t("no")
                            : String(v ?? "")}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ) : null}
        </>
      ) : null}
      {tab === "payment" ? (
        <>
          <section className="grid gap-4">
            <h2 className={blockTitle}>{t("payment")}</h2>
            <dl className={rowsClass}>
              <div className={`${rowClass} ${pair}`}>
                <dt className="text-ink-soft">{t("total")}</dt>
                <dd className="font-medium tabular-nums">
                  {order.totalMinor === 0 ? t("free") : money(order.totalMinor)}
                </dd>
              </div>
              {order.discountMinor > 0 ? (
                <div className={`${rowClass} ${pair}`}>
                  <dt className="text-ink-soft">
                    {t("discount", { code: order.promoCode?.code ?? "" })}
                  </dt>
                  <dd className="tabular-nums">
                    −{money(order.discountMinor)}
                  </dd>
                </div>
              ) : null}
              {order.refundedMinor > 0 ? (
                <div className={`${rowClass} ${pair}`}>
                  <dt className="text-ink-soft">{t("refunded")}</dt>
                  <dd className="tabular-nums">
                    −{money(order.refundedMinor)}
                  </dd>
                </div>
              ) : null}
              {order.paymentMethodType ? (
                <div className={`${rowClass} ${pair}`}>
                  <dt className="text-ink-soft">{t("method")}</dt>
                  <dd>
                    {t.has(`method_${order.paymentMethodType}`)
                      ? t(`method_${order.paymentMethodType}`)
                      : order.paymentMethodType}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>
          {order.refunds.length > 0 ? (
            <section className="grid gap-4">
              <h2 className={blockTitle}>
                {t(free ? "freeRefundsTitle" : "refundsTitle")}
              </h2>
              <ul className={rowsClass}>
                {order.refunds.map((r) => (
                  <li key={r.id} className={`${rowClass} grid gap-3`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <b className="font-medium tabular-nums">
                        {free
                          ? t("ticketsTitle", { count: r.items.length })
                          : r.amountMinor === 0
                            ? t("free")
                            : money(r.amountMinor)}
                      </b>
                      <Badge
                        tone={REFUND_TONES[r.status]}
                        icon={
                          r.status === "SUCCEEDED"
                            ? "s-ok"
                            : r.status === "FAILED"
                              ? "s-ko"
                              : r.status === "REQUESTED"
                                ? "s-warn"
                                : undefined
                        }
                        dot
                      >
                        {t(
                          free && r.status === "SUCCEEDED"
                            ? "freeRefund_SUCCEEDED"
                            : `refund_${r.status}`,
                        )}
                      </Badge>
                      {r.isOutOfDeadline ? (
                        <Badge tone="warning" dot>
                          {t("outOfDeadline")}
                        </Badge>
                      ) : null}
                    </div>
                    <p className={captionClass}>
                      {[
                        // « Par l'acheteur » redirait « Demande de l'acheteur » : le motif suffit
                        r.initiator === "BUYER" && r.reason === "BUYER_REQUEST"
                          ? null
                          : t(`initiator_${r.initiator}`),
                        t(`reason_${r.reason}`),
                        r.items
                          .map((i) => spaced(i.ticket.shortCode))
                          .join(", ") || null,
                        formatDateTime(r.createdAt, tz, locale, "short"),
                        // RG-REF-10 : remboursement moins les frais, demandé par l'acheteur
                        r.feesWithheldMinor > 0
                          ? t("feesWithheld", {
                              amount: money(r.feesWithheldMinor),
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {r.message ? (
                      <p className="text-[0.9375rem]">« {r.message} »</p>
                    ) : null}
                    {r.responseMessage ? (
                      <p className={captionClass}>
                        {t("response", {
                          name: r.handledBy?.name ?? "",
                          message: r.responseMessage,
                        })}
                      </p>
                    ) : null}
                    {r.failureReason ? (
                      <p className="text-[0.875rem] text-danger">
                        {t("failure", { reason: r.failureReason })}
                      </p>
                    ) : null}
                    {refunds && r.status === "REQUESTED" ? (
                      <RefundDecision
                        orgSlug={orgSlug}
                        orderId={order.id}
                        refundId={r.id}
                        mode="pending"
                        free={free}
                      />
                    ) : null}
                    {refunds && r.status === "FAILED" ? (
                      <RefundDecision
                        orgSlug={orgSlug}
                        orderId={order.id}
                        refundId={r.id}
                        mode="failed"
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
      {tab === "options" && order.options.length > 0 ? (
        <section className="grid gap-6">
          <h2 className={blockTitle}>{t("optionsTitle")}</h2>
          <ul className={rowsClass}>
            {order.options.map((o) => (
              <li
                key={o.id}
                className={`${rowClass} flex flex-wrap items-center justify-between gap-x-6 gap-y-1`}
              >
                <b className="font-medium">
                  {o.quantity} × {optionLineName(o.option.name, o.variantLabel)}
                </b>
                <span className="text-[0.875rem] text-ink-soft">
                  {t("optionsState", {
                    redeemed: o.redeemed,
                    refunded: o.refunded,
                    left: o.quantity - o.redeemed - o.refunded,
                  })}
                </span>
              </li>
            ))}
          </ul>
          {refunds &&
          (order.status === "PAID" || order.status === "PARTIALLY_REFUNDED") ? (
            <RefundOptions
              orgSlug={orgSlug}
              orderId={order.id}
              currency={order.currency}
              closed={
                new Date() >= order.event.startsAt &&
                !order.event.optionsRefundAfterStart
              }
              options={order.options.map((o) => ({
                id: o.id,
                name: optionLineName(o.option.name, o.variantLabel),
                left: o.quantity - o.redeemed - o.refunded,
                unitPriceMinor: o.unitPriceMinor,
              }))}
            />
          ) : null}
        </section>
      ) : null}
      {tab === "emails" ? (
        <section className="grid gap-4">
          <h2 className={blockTitle}>{t("emailsTitle")}</h2>
          {order.emailMessages.length === 0 ? (
            <p className="text-[0.9375rem] text-ink-soft">{t("noEmails")}</p>
          ) : (
            <ul className={rowsClass}>
              {order.emailMessages.map((m) => (
                <li
                  key={m.id}
                  className={`${rowClass} flex flex-wrap items-center justify-between gap-x-6 gap-y-1`}
                >
                  <div className="min-w-0">
                    <b className="block font-medium [overflow-wrap:anywhere]">
                      {m.subject}
                    </b>
                    <span
                      className={`${captionClass} [overflow-wrap:anywhere]`}
                    >
                      {m.toEmail}
                    </span>
                  </div>
                  <span className="text-[0.875rem] text-ink-soft">
                    {formatDateTime(m.queuedAt, tz, locale, "short")},{" "}
                    {t(`email_${m.status}`)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
