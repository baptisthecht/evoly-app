import { formatEventWhen, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ShareFriendLink } from "@/components/public/ShareFriendLink";
import { friendCodeFor } from "@/server/seating";
import { organizationPublicUrl } from "@/server/urls";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { serviceFeeReceipt } from "@/server/orders";
import { existsSync } from "node:fs";
import { palette } from "@evoly/ui";
import { join } from "node:path";
import { appleCredentials } from "@/server/wallet/apple";
import { googleCredentials } from "@/server/wallet/google";
import QRCode from "qrcode";
import { AutoRefresh } from "@/components/public/AutoRefresh";
import { HolderEditor } from "@/components/public/HolderEditor";
import { ResaleControl } from "@/components/public/ResaleControl";
import { RefundRequest } from "@/components/public/RefundRequest";
import { justBought, OrganizeToo } from "@/components/public/OrganizeToo";
import {
  buyerBearsRefundFees,
  checkRefundRequest,
  estimateBankFee,
  joinLicences,
  optionLineName,
  venueShort,
  displayTitle,
} from "@evoly/core";
import { resaleQuote, resaleShortUrl } from "@/server/resale";
import { db } from "@/lib/db";
import { PublicShell } from "@/components/public/PublicShell";
import { buttonClass } from "@/components/ui/Button";
import { findOrderIdByToken } from "@/server/checkout";
import { orderChangedAt } from "@/server/eventChanges";
import { syncPaymentFromMollie } from "@/server/molliePayments";
import { getBuyerOrder } from "@/server/orders";
import { getPublicOrganization } from "@/server/publicEvents";
import { withEventTheme } from "@/server/brand";
import { siteGate } from "@/server/siteGuard";
import { NotifyOpener } from "@/components/public/NotifyOpener";
import {
  TicketCarousel,
  type TicketWallet,
} from "@/components/public/TicketCarousel";
import { Picto, type PictoName } from "@/components/ui/Picto";
import { cn } from "@/components/ui/cn";
import { groupCode, holderName } from "@/server/ticketDesign/model";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orders");
  // page personnelle : jamais indexée, et le jeton ne fuit pas vers les liens sortants
  return {
    title: t("ticketsTitle"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/** Page des billets, ouverte par le lien magique (section 9.12, RG-POST-01). */
export default async function BuyerTicketsPage({
  params,
}: {
  params: Promise<{ sub: string; token: string }>;
}) {
  const { sub, token } = await params;
  if ((await siteGate(sub, `/billets/${token}`)).kind === "DISABLED")
    notFound();
  const site = await getPublicOrganization(sub);
  const orderId = await findOrderIdByToken(token);
  if (!site || !orderId) notFound();
  let order = await getBuyerOrder(orderId);
  if (order.organizationId !== site.id) notFound();
  // retour de la page de paiement de Mollie (docs/MOLLIE.md) : paiement relu, commande validée s'il est payé
  let mollieStatus: string | null = null;
  if (order.status === "PENDING" && order.molliePaymentId) {
    mollieStatus = await syncPaymentFromMollie(orderId).catch(() => null);
    order = await getBuyerOrder(orderId);
  }
  // abandonné, refusé ou expiré chez Mollie : l'acheteur peut réessayer tant que ses places sont réservées
  const mollieFailed =
    order.status === "PENDING" &&
    !!order.molliePaymentId &&
    ["canceled", "expired", "failed"].includes(mollieStatus ?? "");
  const confirming =
    order.status === "PENDING" && !!order.molliePaymentId && !mollieFailed;
  // billets d'un événement : son style propre (Pro), comme sa page et ses billets en PDF
  const org = withEventTheme(site, order.event);
  const t = await getTranslations("orders");
  const wallet = { apple: !!appleCredentials(), google: !!googleCredentials() };
  // badges officiels s'ils sont déposés dans public/wallet (voir LISEZMOI.md), sinon bouton texte
  const badgeLocale = (await getLocale()) === "en" ? "en" : "fr";
  const badge = (name: string) =>
    existsSync(
      join(process.cwd(), "public", "wallet", `${name}-${badgeLocale}.svg`),
    )
      ? `/wallet/${name}-${badgeLocale}.svg`
      : null;
  const badges = {
    apple: badge("add-to-apple-wallet"),
    google: badge("add-to-google-wallet"),
  };
  const locale = (await getLocale()) as Locale;
  const e = order.event;
  // « venez à plusieurs » : lien vers l'événement, qui propose aux amis les places libres les plus proches
  const seated =
    e.startsAt > new Date() &&
    order.tickets.some((tk) => tk.seat && tk.status === "VALID");
  const friendCode = seated ? await friendCodeFor(order.id) : null;
  const friendUrl = friendCode
    ? `${organizationPublicUrl(org.subdomain ?? org.slug)}/${e.slug}?amis=${friendCode}`
    : null;
  const eventHref = `/${e.slug}`;
  const place = e.locationType === "ONLINE" ? null : venueShort(e);
  const qrs =
    order.status === "PAID" || order.status === "PARTIALLY_REFUNDED"
      ? await Promise.all(
          order.tickets.map((tk) =>
            QRCode.toString(tk.code, {
              type: "svg",
              margin: 1,
              errorCorrectionLevel: "M",
              color: { dark: palette.charbon, light: palette.blanc },
            }),
          ),
        )
      : [];
  // options achetées sans billet : leur QR code de retrait (RG-OPT-03)
  const passQr =
    order.optionsCode &&
    (order.status === "PAID" || order.status === "PARTIALLY_REFUNDED")
      ? await QRCode.toString(order.optionsCode, {
          type: "svg",
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: palette.charbon, light: palette.blanc },
        })
      : null;
  // revente (section 9.13) : annonces ouvertes et conditions, billet par billet
  const openListings = await db.resaleListing.findMany({
    where: { sellerOrderId: order.id, status: { in: ["ACTIVE", "RESERVED"] } },
    select: {
      id: true,
      ticketId: true,
      status: true,
      priceMinor: true,
      linkCode: true,
    },
  });
  const quotes = new Map(
    await Promise.all(
      order.tickets
        .filter((tk) => tk.status === "VALID")
        .map(
          async (tk) =>
            [tk.id, await resaleQuote(token, tk.id).catch(() => null)] as const,
        ),
    ),
  );
  // US-REF-01 : remboursements possibles selon la politique de l'événement
  const refundsList = await db.refund.findMany({
    where: { orderId: order.id },
    include: { items: { select: { ticketId: true } } },
    orderBy: { createdAt: "desc" },
  });
  const pendingTickets = new Set(
    refundsList
      .filter((r) => ["REQUESTED", "APPROVED", "PROCESSING"].includes(r.status))
      .flatMap((r) => r.items.map((i) => i.ticketId)),
  );
  const refundCheck = checkRefundRequest({
    policy: e.refundPolicy,
    deadlineAt: e.refundDeadlineAt,
    eventStatus: e.status,
    eventStartsAt: e.startsAt,
    lastMajorChangeAt: await orderChangedAt(order.id, e.lastMajorChangeAt),
    now: new Date(),
  });
  const refundableTickets = order.tickets.filter(
    (tk) => tk.status === "VALID" && !pendingTickets.has(tk.id),
  );
  // RG-REF-11 : le montant exact rendu, affiché dans la demande. Tous les billets restants remboursés : les options non
  // retirées le sont avec eux (RG-OPT-07), sauf si un billet a déjà été scanné ou est déjà en cours de remboursement.
  const optionsWithLastTicketsMinor =
    pendingTickets.size === 0 &&
    order.tickets.every((tk) => tk.status !== "CHECKED_IN")
      ? order.options.reduce(
          (n, o) =>
            n +
            Math.max(0, o.quantity - o.redeemed - o.refunded) *
              o.unitPriceMinor,
          0,
        )
      : 0;
  const refundFees = buyerBearsRefundFees({
    initiator: "BUYER",
    reason: refundCheck.reason,
  })
    ? {
        mode: order.refundFeeMode,
        orderTotalMinor: order.totalMinor,
        applicationFeeMinor: order.applicationFeeMinor,
        paymentFeeMinor:
          order.paymentFeeMinor ??
          estimateBankFee(
            order.totalMinor + order.serviceFeeMinor,
            "card_eea_standard",
          ),
        alreadyWithheldMinor: refundsList
          .filter((r) => r.status !== "REJECTED")
          .reduce((n, r) => n + r.feesWithheldMinor, 0),
      }
    : null;
  // RG-FEE-23 : détail des frais de service payés, Evoly nommé comme vendeur
  const feeReceipt = serviceFeeReceipt(order, locale);
  const holdActive =
    order.status === "PENDING" &&
    !!order.holdExpiresAt &&
    order.holdExpiresAt > new Date();

  const paid = order.status === "PAID" || order.status === "PARTIALLY_REFUNDED";
  // RG-REF-12 : rien n'a été payé : une place s'annule, elle ne se rembourse pas
  const free = order.totalMinor === 0;
  const stateKey =
    free && order.status === "REFUNDED" ? "FREE_CANCELLED" : order.status;
  const listed = (ticketId: string) =>
    openListings.some((l) => l.ticketId === ticketId);
  // la date et le lieu sur chaque billet, écrits comme sur la page de vente
  const when = formatEventWhen(e.startsAt, e.timezone, locale);
  // US-POST-03 : les liens Wallet de chaque billet encore valable (le carrousel montre ceux du billet affiché)
  const walletLinks: TicketWallet[] = order.tickets.map((tk) =>
    (wallet.apple || wallet.google) &&
    tk.status !== "REFUNDED" &&
    tk.status !== "VOID" &&
    !listed(tk.id)
      ? {
          apple: wallet.apple
            ? `/billets/${token}/wallet/${tk.id}/apple`
            : null,
          google: wallet.google
            ? `/billets/${token}/wallet/${tk.id}/google`
            : null,
        }
      : null,
  );
  // une commande non payée : son titre, sa pastille d'état et, après un refus, le bouton pour réessayer
  const retry = mollieFailed && holdActive;
  const state: [PictoName, string] = retry
    ? ["s-ko", "var(--danger)"]
    : order.status === "PENDING"
      ? holdActive
        ? ["s-info", "var(--evoly-info)"]
        : ["s-warn", "var(--warning)"]
      : e.status === "CANCELLED"
        ? ["s-warn", "var(--warning)"]
        : ["s-info", "var(--evoly-info)"];
  const qrBox =
    "w-full max-w-[12rem] rounded-[var(--r-lg)] bg-blanc p-3 [corner-shape:var(--corner)] [&_svg]:block [&_svg]:h-auto [&_svg]:w-full";
  const icon = (name: PictoName, color: string, size = "size-6") => (
    <span
      aria-hidden="true"
      className="flex shrink-0"
      style={{ "--state-c": color } as CSSProperties}
    >
      <Picto name={name} className={size} />
    </span>
  );

  return (
    <PublicShell
      org={org}
      homeHref="/"
      column="billets"
      licence={joinLicences(org.licenceNumbers, e.producerLicence)}
    >
      <div className="mx-auto grid max-w-[30rem] gap-6 px-5 pt-6 pb-10">
        <NotifyOpener
          paid={paid}
          tickets={order.tickets.length}
          amountMinor={order.totalMinor + order.serviceFeeMinor}
          currency={order.currency}
        />
        {paid ? (
          <>
            <header className="grid gap-2">
              <h1 className="pub-screen flex items-start gap-2 [&>span]:mt-1">
                {icon("s-ok", "var(--positive)")}
                {t("reservedTitle")}
              </h1>
              <p className="text-ink-muted [overflow-wrap:anywhere]">
                {t("sentTo", {
                  count: order.tickets.length,
                  email: order.buyerEmail,
                })}
              </p>
            </header>
            <TicketCarousel
              label={t("ticketsTitle")}
              wallet={walletLinks}
              badges={badges}
              actions={
                <>
                  {e.locationType !== "PHYSICAL" && e.onlineUrl ? (
                    <a
                      href={e.onlineUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonClass("primary", "md", "w-full")}
                    >
                      {t("joinOnline")}
                    </a>
                  ) : null}
                  <a
                    href={`/billets/${token}/billets.pdf`}
                    className={buttonClass("secondary", "md", "w-full")}
                  >
                    {t("downloadPdf")}
                  </a>
                  <a
                    href={`/billets/${token}/calendrier.ics`}
                    className={buttonClass("secondary", "md", "w-full")}
                  >
                    {t("addToCalendar")}
                  </a>
                </>
              }
            >
              <ol className="flex gap-4">
                {order.tickets.map((tk, i) => {
                  const editable =
                    e.allowHolderChange &&
                    e.startsAt > new Date() &&
                    tk.status === "VALID" &&
                    !listed(tk.id);
                  // sans titulaire, le nom de l'acheteur, comme la maquette « Billet » (« Léa Martin » sous le QR code)
                  const holder =
                    holderName(tk.holderFirstName, tk.holderLastName) ||
                    holderName(order.buyerFirstName, order.buyerLastName);
                  // sans QR code : billet remboursé, revendu, annulé ou en revente
                  const blocked =
                    tk.status === "REFUNDED"
                      ? t(
                          free
                            ? "ticketStatus_CANCELLED"
                            : "ticketStatus_REFUNDED",
                        )
                      : tk.status === "VOID"
                        ? t(
                            tk.voidReason === "RESOLD"
                              ? "ticketResold"
                              : "ticketStatus_VOID",
                          )
                        : listed(tk.id)
                          ? t("qrHiddenWhileListed")
                          : null;
                  return (
                    <li
                      key={tk.id}
                      className="grid w-full shrink-0 snap-start content-start rounded-[calc(var(--r-xl)*4/3)] bg-surface-sunken [corner-shape:var(--corner)]"
                    >
                      <div className="grid gap-1 px-6 pt-6 pb-4">
                        <p className="text-sm text-ink-muted">
                          {t("ticketOf", {
                            index: i + 1,
                            count: order.tickets.length,
                          })}
                          {" · "}
                          {tk.ticketType.name}
                        </p>
                        <p className="pub-h">{displayTitle(e.title)}</p>
                        <p className="text-sm text-ink-muted">
                          {place ? `${when} · ${place}` : when}
                        </p>
                        {tk.tableLabel ? (
                          <p className="text-sm font-medium">{tk.tableLabel}</p>
                        ) : null}
                        {tk.seat ? (
                          <p className="text-sm font-medium" data-testid="seat">
                            {t("seat", {
                              row: tk.seat.row.name,
                              seat: tk.seat.label,
                            })}
                          </p>
                        ) : null}
                      </div>
                      <div aria-hidden="true" className="pub-ticket-cut" />
                      <div className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-4 px-6 pt-4 pb-6 text-center">
                        {blocked ? (
                          <p
                            className={cn(
                              "w-full rounded-[var(--r-lg)] bg-surface px-4 py-6 text-sm [corner-shape:var(--corner)]",
                              tk.status !== "VALID" && "font-medium",
                            )}
                          >
                            {blocked}
                          </p>
                        ) : (
                          <div
                            className={qrBox}
                            role="img"
                            aria-label={t("qrLabel", { code: tk.shortCode })}
                            dangerouslySetInnerHTML={{ __html: qrs[i]! }}
                          />
                        )}
                        {holder || !blocked ? (
                          <div className="grid justify-items-center gap-0.5">
                            {holder ? (
                              <p className="font-medium">{holder}</p>
                            ) : null}
                            {blocked ? null : (
                              <p className="text-sm text-ink-muted tabular-nums">
                                {groupCode(tk.shortCode)}
                              </p>
                            )}
                          </div>
                        ) : null}
                        {editable ? (
                          <HolderEditor
                            token={token}
                            ticketId={tk.id}
                            firstName={tk.holderFirstName ?? ""}
                            lastName={tk.holderLastName ?? ""}
                            showName={false}
                          />
                        ) : null}
                        {tk.status === "CHECKED_IN" ? (
                          <p className="flex items-center gap-1.5 text-sm font-medium">
                            {icon("s-warn", "var(--warning)", "size-4")}
                            {t("ticketStatus_CHECKED_IN")}
                          </p>
                        ) : null}
                        {tk.status === "VALID" && quotes.get(tk.id) ? (
                          <ResaleControl
                            token={token}
                            ticketId={tk.id}
                            currency={order.currency}
                            faceValueMinor={tk.faceValueMinor}
                            terms={quotes.get(tk.id)!.terms}
                            serviceTerms={quotes.get(tk.id)!.serviceTerms}
                            sellerPaidOnline={!!order.molliePaymentId}
                            canResell={quotes.get(tk.id)!.blockers.length === 0}
                            listing={(() => {
                              const l = openListings.find(
                                (x) => x.ticketId === tk.id,
                              );
                              return l
                                ? {
                                    id: l.id,
                                    status: l.status,
                                    priceMinor: l.priceMinor,
                                    url: resaleShortUrl(l.linkCode),
                                  }
                                : null;
                            })()}
                          />
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </TicketCarousel>
            <p className="text-center text-sm text-ink-muted">
              {t("showAtEntrance")}
            </p>
            {order.options.length ? (
              <section
                className="grid gap-2 rounded-[var(--r-lg)] bg-surface-sunken p-4 [corner-shape:var(--corner)]"
                aria-label={t("optionsTitle")}
              >
                <h2 className="pub-h">{t("optionsTitle")}</h2>
                <p className="text-sm text-ink-muted">{t("optionsHint")}</p>
                <ul className="grid gap-1 text-sm">
                  {order.options.map((o) => (
                    <li
                      key={o.id}
                      className="flex flex-wrap justify-between gap-3"
                    >
                      <span>
                        {o.quantity} ×{" "}
                        {optionLineName(o.option.name, o.variantLabel)}
                      </span>
                      <span className="tabular-nums">
                        {t("optionsLeft", {
                          left: o.quantity - o.redeemed - o.refunded,
                          quantity: o.quantity,
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
                {passQr ? (
                  <div className="grid justify-items-center gap-2 pt-2 text-center">
                    <p className="text-sm font-medium">{t("optionsPass")}</p>
                    <div
                      className={qrBox}
                      role="img"
                      aria-label={t("qrLabel", {
                        code: order.optionsShortCode ?? "",
                      })}
                      dangerouslySetInnerHTML={{ __html: passQr }}
                    />
                    <p className="text-sm text-ink-muted tabular-nums">
                      {groupCode(order.optionsShortCode ?? "")}
                    </p>
                  </div>
                ) : null}
              </section>
            ) : null}
            {refundsList.length > 0 ? (
              <ul className="grid gap-2">
                {refundsList.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3 text-sm [corner-shape:var(--corner)]"
                  >
                    <p className="font-medium">
                      {free
                        ? t(
                            r.status === "REQUESTED" || r.status === "REJECTED"
                              ? `cancelState_${r.status}`
                              : "cancelState_DONE",
                            { count: r.items.length },
                          )
                        : t(`refundState_${r.status}`, {
                            count: r.items.length,
                          })}
                    </p>
                    {r.responseMessage ? (
                      <p className="text-ink-muted">
                        {t("refundResponse", { message: r.responseMessage })}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {refundCheck.canRequest && refundableTickets.length > 0 ? (
              <RefundRequest
                token={token}
                tickets={refundableTickets.map((tk) => ({
                  id: tk.id,
                  label: `${tk.ticketType.name} · ${groupCode(tk.shortCode)}`,
                  faceValueMinor: tk.faceValueMinor,
                }))}
                currency={order.currency}
                optionsWithLastTicketsMinor={optionsWithLastTicketsMinor}
                fees={refundFees}
                automatic={
                  !refundCheck.outOfDeadline &&
                  (refundCheck.reason === "EVENT_CHANGED" ||
                    e.refundPolicy === "ALWAYS" ||
                    e.refundPolicy === "UNTIL_DEADLINE")
                }
                outOfDeadline={refundCheck.outOfDeadline}
                free={free}
                policyText={t(
                  `${free ? "cancelPolicy" : "policy"}_${
                    refundCheck.reason === "EVENT_CHANGED"
                      ? "EVENT_CHANGED"
                      : e.refundPolicy
                  }`,
                )}
              />
            ) : null}
            {friendUrl ? (
              <ShareFriendLink url={friendUrl} eventTitle={e.title} />
            ) : null}
            <div className="grid gap-1 text-center text-sm text-ink-muted">
              <p>{t("reference", { reference: order.reference })}</p>
              {feeReceipt ? (
                <p>
                  {t("paidBreakdown", {
                    tickets: feeReceipt.tickets,
                    fee: feeReceipt.fee,
                  })}
                </p>
              ) : null}
              <p>
                {free
                  ? t("totalFree")
                  : t("paidTotal", {
                      total: formatMoney(
                        order.totalMinor + order.serviceFeeMinor,
                        order.currency,
                        locale,
                      ),
                    })}
              </p>
              {feeReceipt ? (
                <p className="text-xs">
                  {feeReceipt.vat
                    ? t("serviceFeeSeller", {
                        evoly: feeReceipt.seller,
                        vat: feeReceipt.vat,
                        rate: feeReceipt.rate ?? "",
                      })
                    : t("serviceFeeSellerNoVat", { evoly: feeReceipt.seller })}
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <section className="grid gap-6" aria-live="polite">
            <div className="grid gap-2">
              <h1 className="pub-screen flex items-start gap-2 [&>span]:mt-1">
                {confirming ? (
                  <span
                    aria-hidden="true"
                    className="size-6 shrink-0 rounded-full border-[2.5px] border-current border-r-transparent motion-safe:animate-spin"
                  />
                ) : (
                  icon(state[0], state[1])
                )}
                {t(
                  order.status === "PENDING"
                    ? confirming
                      ? "confirmingTitle"
                      : retry
                        ? "paymentFailedTitle"
                        : holdActive
                          ? "heldTitle"
                          : "expiredTitle"
                    : e.status === "CANCELLED"
                      ? "status_EVENT_CANCELLED"
                      : `status_${stateKey}`,
                )}
              </h1>
              <p className="text-ink-muted">
                {t(
                  order.status === "PENDING"
                    ? confirming
                      ? "confirmingBody"
                      : retry
                        ? "paymentFailedBody"
                        : holdActive
                          ? "heldBody"
                          : "expiredBody"
                    : e.status === "CANCELLED"
                      ? "statusBody_EVENT_CANCELLED"
                      : `statusBody_${stateKey}`,
                )}
              </p>
            </div>
            {confirming ? <AutoRefresh /> : null}
            <div className="grid gap-3">
              {retry ? (
                <Link
                  href={`/payer/${token}`}
                  className={buttonClass("primary", "lg", "w-full")}
                >
                  {t("paymentRetry")}
                </Link>
              ) : null}
              <Link
                href={eventHref}
                className={buttonClass(
                  retry ? "secondary" : "primary",
                  "lg",
                  "w-full",
                )}
              >
                {t("backToEvent")}
              </Link>
            </div>
          </section>
        )}
        <p className="text-center text-sm">
          <a
            href={`${process.env.NEXT_PUBLIC_APP_URL ?? ""}/mon-espace`}
            className="pub-link pub-tap font-medium"
          >
            {t("allMyTickets")}
          </a>
        </p>
        {/* RG-BRD-08 : la dernière chose de la page, et rien quand l'organisateur a retiré la mention d'Evoly */}
        {paid && org.showPoweredBy ? (
          <OrganizeToo recent={justBought(order.paidAt)} />
        ) : null}
      </div>
    </PublicShell>
  );
}
