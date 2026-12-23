"use client";

import type { PublicSeatMap } from "@/server/seating";

import { formatMoney, type Locale } from "@evoly/i18n";
import {
  availabilityDisplay,
  optionServiceFee,
  ticketServiceFee,
  unitDiscount,
} from "@evoly/core";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  botChallengeAction,
  friendSeatsAction,
  previewPromoAction,
  reserveAction,
  type PromoPreview,
  type ReservationView,
} from "@/app/site/[sub]/[eventSlug]/actions";
import { solveBotChallenge } from "./botProof";
import { Input } from "../ui/Field";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Card";
import { Picto } from "../ui/Picto";
import { CheckoutPanel } from "./CheckoutPanel";
import { cn } from "../ui/cn";
import { WaitlistJoin } from "./WaitlistJoin";

export interface PickerTicket {
  id: string;
  groupSize?: number; // tables et forfaits (section 9.31)
  included?: string[];
  name: string;
  description: string | null;
  priceMinor: number;
  tierName: string | null;
  next: { priceMinor: number; startsAt: string } | null;
  remaining: number;
  quantity: number | null;
  minPerOrder: number;
  maxPerOrder: number;
  onSale: boolean;
  /** RG-ONB-03 : tarif payant d'une organisation dont les paiements ne sont pas prêts */
  awaitingPayments?: boolean;
}

/**
 * Choix des billets (US-PUB-02). Le prix d'un tarif est celui du billet ; dès qu'un billet payant est choisi, les frais
 * de service et le total à payer s'affichent avant « Continuer » (RG-FEE-22).
 */
export function TicketPicker({
  tickets: baseTickets,
  currency,
  timeZone,
  maxPerOrder,
  state,
  checkout,
  seatMap = null,
  options = [],
  waitlistOffer = null,
  serviceFee = null,
  buyLabel = null,
  fixedBar = false,
}: {
  tickets: PickerTicket[];
  currency: string;
  timeZone: string;
  maxPerOrder: number;
  state: "OPEN" | "NOT_STARTED" | "PAUSED" | "CLOSED" | "PREVIEW";
  checkout?: {
    eventId: string;
    organizationName: string;
    requirePhone: boolean;
  };
  seatMap?: PublicSeatMap | null;
  options?: Array<{
    id: string;
    name: string;
    description: string | null;
    priceMinor: number;
    maxPerOrder: number;
    left: number | null;
    standalone?: boolean;
    /** produit de la boutique : sans frais de service */
    noServiceFee?: boolean;
  }>;
  /** Grille des frais de service de l'organisation dans la devise de l'événement (null : aucun frais). */
  serviceFee?: { fixedMinor: number; rateBps: number; capMinor: number } | null;
  waitlistOffer?: {
    token: string;
    ticketTypeId: string;
    quantity: number;
    expiresAt: string;
  } | null;
  /** Texte du bouton d'achat réglé par l'organisateur (24 signes), sinon « Continuer ». */
  buyLabel?: string | null;
  /** Au téléphone, la barre d'achat reste en bas de l'écran (page de vente ; pas dans l'aperçu de l'espace organisateur). */
  fixedBar?: boolean;
}) {
  const t = useTranslations("public");
  const locale = useLocale() as Locale;
  const tc = useTranslations("checkout");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [optQty, setOptQty] = useState<Record<string, number>>({});
  // section 9.28 : code d'ambassadeur lu dans l'adresse de la visite (?a=CODE), sans rien enregistrer sur l'appareil
  const [ambassadorCode, setAmbassadorCode] = useState<string | null>(null);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("a");
    if (code && /^[a-z0-9-]{3,40}$/i.test(code))
      setAmbassadorCode(code.toLowerCase());
  }, []);
  const [reservation, setReservation] = useState<ReservationView | null>(null);
  const tseat = useTranslations("seatPicker");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promo, setPromo] = useState<PromoPreview | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  // section 9.30 : avec son lien personnel, l'inscrit voit les places qui lui sont proposées
  const offered = useMemo(
    () =>
      baseTickets.map((b) =>
        waitlistOffer && b.id === waitlistOffer.ticketTypeId
          ? {
              ...b,
              remaining: waitlistOffer.quantity,
              maxPerOrder: Math.min(b.maxPerOrder, waitlistOffer.quantity),
              onSale: true,
            }
          : b,
      ),
    [baseTickets, waitlistOffer],
  );
  const tickets = useMemo(
    () => [
      ...offered,
      ...(promo?.unlocked ?? []).filter(
        (u) => !offered.some((b) => b.id === u.id),
      ),
    ],
    [offered, promo],
  );
  const discounted = (tt: PickerTicket) =>
    promo &&
    (promo.ticketTypeIds.length === 0 || promo.ticketTypeIds.includes(tt.id))
      ? tt.priceMinor -
        unitDiscount(tt.priceMinor, {
          id: "",
          eventId: "",
          code: promo.code,
          discountType: promo.discountType,
          percentOffBps: promo.percentOffBps,
          amountOffMinor: promo.amountOffMinor,
          ticketTypeIds: promo.ticketTypeIds,
          usedCount: 0,
          isActive: true,
        })
      : tt.priceMinor;
  const applyPromo = async () => {
    if (!checkout || !promoInput.trim()) return;
    setPromoError(null);
    const res = await previewPromoAction(checkout.eventId, promoInput);
    if (res.ok) {
      setPromo(res.data);
      setPromoOpen(false);
    } else
      setPromoError(
        tc.has(`error_${res.error}`)
          ? tc(`error_${res.error}`)
          : tc("error_PROMO_NOT_FOUND"),
      );
  };
  // tout est complet : ni code promo ni total, la section Revente prend le relais (RG-EVT-04)
  const allSoldOut =
    tickets.length > 0 && tickets.every((tt) => tt.remaining <= 0);
  // RG-ONB-03 : rien à acheter tant qu'il ne reste que des tarifs « bientôt en vente » ou complets
  const nothingOnSale =
    tickets.length > 0 &&
    tickets.every((tt) => tt.remaining <= 0 || tt.awaitingPayments);
  const total =
    tickets.reduce((n, tt) => n + (qty[tt.id] ?? 0) * discounted(tt), 0) +
    options.reduce((n, o) => n + (optQty[o.id] ?? 0) * o.priceMinor, 0);
  // frais de service annoncés avant la réservation, calculés comme le serveur les calculera (RG-FEE-01, RG-OPT-06)
  const feeTerms = serviceFee ? { planId: "", currency, ...serviceFee } : null;
  const fees = feeTerms
    ? tickets.reduce(
        (n, tt) =>
          n + (qty[tt.id] ?? 0) * ticketServiceFee(discounted(tt), feeTerms),
        0,
      ) +
      options.reduce(
        (n, o) =>
          n +
          (o.noServiceFee
            ? 0
            : (optQty[o.id] ?? 0) * optionServiceFee(o.priceMinor, feeTerms)),
        0,
      )
    : 0;
  const hasOptions = options.some((o) => (optQty[o.id] ?? 0) > 0);
  const setOpt = (o: (typeof options)[number], next: number) =>
    setOptQty((q) => ({
      ...q,
      [o.id]: Math.max(
        0,
        Math.min(next, o.maxPerOrder, o.left ?? o.maxPerOrder),
      ),
    }));
  const count = Object.values(qty).reduce((a, b) => a + b, 0);
  // RG-OPT-03 : options seules (vestiaire seul…) : aucun billet, et seulement des options vendables sans billet
  const optCount = options.reduce((n, o) => n + (optQty[o.id] ?? 0), 0);
  const optionsOnly =
    count === 0 &&
    optCount > 0 &&
    options.every((o) => !(optQty[o.id] ?? 0) || o.standalone);
  const canBuy = count > 0 || optionsOnly;
  // plafond d'un tarif : sa limite et celle de la commande (relevées par un code de groupe), le stock restant
  const raised = promo?.raisesLimitTo ?? null;
  const covers = (tt: PickerTicket) =>
    !!promo &&
    (promo.ticketTypeIds.length === 0 || promo.ticketTypeIds.includes(tt.id));
  const capOf = (tt: PickerTicket) => {
    const ttMax =
      raised && covers(tt) ? Math.max(tt.maxPerOrder, raised) : tt.maxPerOrder;
    const orderMax = raised ? Math.max(maxPerOrder, raised) : maxPerOrder;
    return Math.min(
      ttMax,
      Number.isFinite(tt.remaining) ? tt.remaining : ttMax,
      orderMax - (count - (qty[tt.id] ?? 0)),
    );
  };
  const set = (tt: PickerTicket, next: number) => {
    const cap = capOf(tt);
    let v = Math.max(0, Math.min(next, cap));
    if (v > 0 && v < tt.minPerOrder)
      v = next > (qty[tt.id] ?? 0) ? Math.min(tt.minPerOrder, cap) : 0;
    setQty((q) => ({ ...q, [tt.id]: v }));
  };
  // section 9.9 : places à choisir par catégorie, d'après les billets sélectionnés
  // « à côté de mes amis » : lien partagé (?amis=…), places de l'ami et meilleures places proches des siennes
  const [friend, setFriend] = useState<{
    code: string;
    firstName: string;
    seatIds: string[];
    center: { x: number; y: number };
  } | null>(null);
  useEffect(() => {
    if (!checkout) return;
    const code = new URLSearchParams(window.location.search).get("amis");
    if (code)
      void friendSeatsAction(checkout.eventId, code).then(
        (f) => f && setFriend({ code, ...f }),
      );
  }, [checkout]);
  const needed: Record<string, number> = {};
  // fosse, zone debout : billets sans place, pas de choix sur le plan
  if (seatMap)
    for (const [ticketTypeId, n] of Object.entries(qty)) {
      const c = seatMap.categories.find((x) =>
        x.ticketTypeIds.includes(ticketTypeId),
      );
      if (c && !c.standing && n > 0) needed[c.id] = (needed[c.id] ?? 0) + n;
    }
  useEffect(() => {
    if (count !== 0) return;
    // rien à retirer : le même objet, donc aucun nouveau rendu (sinon boucle sans fin avec le tableau d'options par défaut)
    setOptQty((q) => {
      const kept = Object.fromEntries(
        Object.entries(q).filter(
          ([id]) => options.find((o) => o.id === id)?.standalone,
        ),
      );
      return Object.keys(kept).length === Object.keys(q).length ? q : kept;
    });
  }, [count, options]);
  const reserve = async () => {
    if (!checkout || !canBuy) return;
    setPending(true);
    setError(null);
    const lines = Object.entries(qty)
      .filter(([, n]) => n > 0)
      .map(([ticketTypeId, quantity]) => ({ ticketTypeId, quantity }));
    // meilleures places attribuées tout de suite (ou près de l'ami) ; l'acheteur peut les voir et les changer ensuite
    // RG-BUY-10 : défi anti-robots résolu dans le navigateur si l'organisateur l'a activé
    const challenge = await botChallengeAction(checkout.eventId);
    const botProof = challenge
      ? await solveBotChallenge(challenge).catch(() => null)
      : null;
    const opts = Object.entries(optQty)
      .filter(([, n]) => n > 0)
      .map(([optionId, quantity]) => ({ optionId, quantity }));
    const res = await reserveAction(
      checkout.eventId,
      lines,
      promo?.code ?? null,
      null,
      friend?.code ?? null,
      botProof,
      opts,
      waitlistOffer?.token ?? null,
      ambassadorCode,
    );
    setPending(false);
    if (res.ok) return setReservation(res.data);
    setError(
      tc.has(`error_${res.error}`)
        ? tc(`error_${res.error}`)
        : tc("error_UNKNOWN"),
    );
  };
  if (reservation && checkout) {
    return (
      <CheckoutPanel
        reservation={reservation}
        seatMap={seatMap}
        friendName={friend?.firstName ?? null}
        organizationName={checkout.organizationName}
        requirePhone={checkout.requirePhone}
        onCancel={() => {
          setReservation(null);
          setQty({});
          setOptQty({});
        }}
      />
    );
  }
  const amount = (v: number) =>
    v === 0 ? t("free") : formatMoney(v, currency, locale);
  // sous le total : les billets choisis, « frais de service compris » dès qu'il y en a (maquette, « .buybar »)
  const chosen =
    count > 0 ? t("buyCount", { count }) : t("buyOptions", { count: optCount });
  const summary = !canBuy
    ? t("buyNothing")
    : fees > 0
      ? t("buyFeesIncluded", { items: chosen })
      : chosen;
  const stepper = (
    label: string,
    n: number,
    onLess: () => void,
    onMore: () => void,
    lessLabel: string,
    moreLabel: string,
    moreDisabled: boolean,
  ) => (
    <div
      className="flex flex-none items-center gap-1"
      role="group"
      aria-label={label}
    >
      <Button
        type="button"
        variant="secondary"
        className="size-[var(--btn-h-md)] px-0!"
        onClick={onLess}
        disabled={n === 0}
        aria-label={lessLabel}
      >
        <Picto
          name="i-minus"
          className="size-[1.125rem] flex-none"
          strokeWidth={2}
        />
      </Button>
      <output
        className="w-7 text-center text-[0.9375rem] font-medium tabular-nums"
        aria-live="polite"
      >
        {n}
      </output>
      <Button
        type="button"
        variant="secondary"
        className="size-[var(--btn-h-md)] px-0!"
        onClick={onMore}
        disabled={moreDisabled}
        aria-label={moreLabel}
      >
        <Picto
          name="i-plus"
          className="size-[1.125rem] flex-none"
          strokeWidth={2}
        />
      </Button>
    </div>
  );
  return (
    <div className="grid gap-3">
      {friend ? (
        <p
          role="status"
          className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3 text-sm"
        >
          {tseat("friendBanner", { name: friend.firstName })}
        </p>
      ) : null}
      {waitlistOffer ? (
        <p
          role="status"
          className="rounded-[var(--r-md)] bg-[var(--evoly-info-soft)] px-4 py-3 text-sm"
        >
          {t("waitlistOfferBanner", {
            time: new Intl.DateTimeFormat(locale, {
              timeZone,
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(waitlistOffer.expiresAt)),
          })}
        </p>
      ) : null}
      {/* les tarifs (maquette, « .rows.buy ») : le nom, le prix dessous, la quantité ou l'état à droite */}
      <ul className="border-t border-line text-[0.9375rem] leading-normal">
        {tickets.map((tt) => {
          const availability = availabilityDisplay(tt.remaining, tt.quantity);
          const n = qty[tt.id] ?? 0;
          const selectable =
            tt.onSale && (state === "OPEN" || state === "PREVIEW");
          const soldOut = availability.kind === "SOLD_OUT";
          return (
            <li
              key={tt.id}
              className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-3 lg:last:border-b-0"
            >
              <div className="min-w-0 flex-[1_1_8rem]">
                <p className="font-medium">{tt.name}</p>
                <p className="text-sm text-ink-muted tabular-nums">
                  {discounted(tt) !== tt.priceMinor ? (
                    <>
                      <span className="line-through">
                        {amount(tt.priceMinor)}
                      </span>{" "}
                      <span className="font-medium text-ink">
                        {amount(discounted(tt))}
                      </span>
                    </>
                  ) : (
                    amount(tt.priceMinor)
                  )}
                </p>
                {tt.description ? (
                  <p className="text-sm text-ink-muted">{tt.description}</p>
                ) : null}
                {tt.groupSize && tt.groupSize > 1 ? (
                  <p className="text-sm">
                    {t("tablePeople", { count: tt.groupSize })}
                  </p>
                ) : null}
                {tt.included?.length ? (
                  <p className="text-sm text-ink-muted">
                    {t("tableIncludes", { items: tt.included.join(", ") })}
                  </p>
                ) : null}
                {tt.tierName || availability.kind === "FEW_LEFT" ? (
                  <p className="text-sm text-ink-muted">
                    {[
                      tt.tierName,
                      availability.kind === "FEW_LEFT"
                        ? t("fewLeft", { count: availability.remaining })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                ) : null}
                {tt.next ? (
                  <p className="text-sm text-ink-muted">
                    {t("nextTier", {
                      price: amount(tt.next.priceMinor),
                      date: new Intl.DateTimeFormat(locale, {
                        timeZone,
                        day: "numeric",
                        month: "long",
                      }).format(new Date(tt.next.startsAt)),
                    })}
                  </p>
                ) : null}
                {soldOut && checkout && state === "OPEN" ? (
                  <WaitlistJoin
                    eventId={checkout.eventId}
                    ticketTypeId={tt.id}
                    name={tt.name}
                    max={Math.max(1, Math.min(4, tt.maxPerOrder, maxPerOrder))}
                  />
                ) : null}
              </div>
              {soldOut ? (
                <Badge dot>{t("soldOut")}</Badge>
              ) : tt.awaitingPayments ? (
                <Badge dot>{t("awaitingPayments")}</Badge>
              ) : selectable ? (
                stepper(
                  t("quantityFor", { name: tt.name }),
                  n,
                  () => set(tt, n - 1),
                  () => set(tt, n + 1),
                  t("less", { name: tt.name }),
                  t("more", { name: tt.name }),
                  n >= capOf(tt),
                )
              ) : null}
            </li>
          );
        })}
      </ul>
      {options.length > 0 && state === "OPEN" ? (
        <section className="grid gap-3 pt-3" aria-label={t("optionsTitle")}>
          <div className="grid gap-1">
            <h3 className="pub-h">{t("optionsTitle")}</h3>
            <p className="text-sm text-ink-muted">
              {count === 0
                ? t(
                    options.some((o) => o.standalone)
                      ? "optionsStandaloneHint"
                      : "optionsNeedTicket",
                  )
                : t("optionsHint")}
            </p>
          </div>
          <ul className="border-t border-line text-[0.9375rem] leading-normal">
            {options.map((o) => {
              const n = optQty[o.id] ?? 0;
              const cap = Math.min(o.maxPerOrder, o.left ?? o.maxPerOrder);
              return (
                <li
                  key={o.id}
                  className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-3"
                >
                  <div className="min-w-0 flex-[1_1_8rem]">
                    <p className="font-medium">{o.name}</p>
                    <p className="text-sm text-ink-muted tabular-nums">
                      {amount(o.priceMinor)}
                    </p>
                    {o.description ? (
                      <p className="text-sm text-ink-muted">{o.description}</p>
                    ) : null}
                  </div>
                  {stepper(
                    t("quantityFor", { name: o.name }),
                    n,
                    () => setOpt(o, n - 1),
                    () => setOpt(o, n + 1),
                    t("optionLess", { name: o.name }),
                    t("optionMore", { name: o.name }),
                    (count === 0 && !o.standalone) || n >= cap,
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {state === "OPEN" && checkout && (!nothingOnSale || promo) ? (
        promo ? (
          <p className="flex items-center justify-between gap-3 rounded-[var(--r-md)] bg-surface-sunken px-4 py-2.5 text-sm">
            <span>{tc("promoApplied", { code: promo.code })}</span>
            <button
              type="button"
              className="inline-flex min-h-6 items-center font-medium underline underline-offset-[0.28em]"
              onClick={() => setPromo(null)}
            >
              {tc("promoRemove")}
            </button>
          </p>
        ) : promoOpen ? (
          <div className="grid gap-2">
            <div className="flex gap-2">
              <Input
                aria-label={tc("promoLabel")}
                placeholder={tc("promoLabel")}
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyPromo()}
                className="uppercase"
                autoCapitalize="characters"
              />
              <Button type="button" variant="secondary" onClick={applyPromo}>
                {tc("promoApply")}
              </Button>
            </div>
            {promoError ? (
              <p role="alert" className="text-sm text-danger">
                {promoError}
              </p>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            className="inline-flex min-h-6 items-center justify-self-start text-sm font-medium underline underline-offset-[0.28em]"
            onClick={() => setPromoOpen(true)}
          >
            {tc("promoToggle")}
          </button>
        )
      ) : null}
      {nothingOnSale && !promo ? null : state === "OPEN" ||
        state === "PREVIEW" ? (
        <>
          {/* RG-FEE-22 : dès qu'un billet payant est choisi, les frais de service avant « Continuer » */}
          {canBuy && fees > 0 ? (
            <ul className="grid gap-1 text-sm">
              <li className="flex items-baseline justify-between gap-3">
                <span>{tc(hasOptions ? "subtotal" : "ticketsSubtotal")}</span>
                <span className="tabular-nums">{amount(total)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 text-ink-muted">
                <span>{tc("serviceFee")}</span>
                <span className="tabular-nums">{amount(fees)}</span>
              </li>
            </ul>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded-[var(--r-md)] bg-[var(--evoly-danger-soft)] px-4 py-3 text-sm text-[var(--evoly-danger)]"
            >
              {error}
            </p>
          ) : null}
          {/* au téléphone, la barre d'achat reste en bas de l'écran ; sur ordinateur, le total et le bouton sous les
              billets (maquette, « .buybar » et « .buy-col ») */}
          <div
            className={cn(
              "pub-buybar z-30 flex items-center gap-4 border-t border-line pt-4 lg:grid lg:gap-4",
              fixedBar
                ? "bg-surface px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 lg:bg-transparent lg:px-0 lg:pb-0"
                : "flex-wrap",
            )}
          >
            {/* lu dans l'ordre « Total, ce qui est choisi, le montant » ; au téléphone, le montant en premier à l'œil */}
            <p className="flex min-w-[7.5rem] flex-1 flex-col lg:flex-row lg:items-center lg:justify-between lg:gap-3">
              <span className="max-lg:contents">
                <span className="sr-only font-medium lg:not-sr-only lg:block">
                  {t("total")}
                </span>
                <span className="block text-sm text-ink-muted max-lg:order-2">
                  {summary}
                </span>
              </span>
              <span className="text-lg font-semibold tabular-nums max-lg:order-1">
                {canBuy
                  ? amount(total + fees)
                  : formatMoney(0, currency, locale)}
              </span>
            </p>
            <Button
              type="button"
              size="lg"
              disabled={state !== "OPEN" || !checkout || !canBuy || pending}
              aria-busy={pending}
              className="max-w-[calc(100%-8.5rem)] flex-none text-center whitespace-normal lg:w-full lg:max-w-none"
              onClick={reserve}
            >
              {pending ? tc("processing") : buyLabel || t("continue")}
            </Button>
          </div>
          {state === "PREVIEW" ? (
            <p className="text-center text-xs text-ink-muted">
              {t("previewNoPurchase")}
            </p>
          ) : null}
        </>
      ) : (
        <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3 text-sm">
          {t(`salesState_${state}`)}
        </p>
      )}
    </div>
  );
}
