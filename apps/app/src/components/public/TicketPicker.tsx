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
  const money = (v: number) =>
    v === 0
      ? t("free")
      : formatMoney(v, currency, locale, { trimZeroCents: true });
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
  return (
    <div className="grid gap-4">
      {friend ? (
        <p role="status" className="rounded-md bg-lilas/50 px-4 py-3 text-sm">
          {tseat("friendBanner", { name: friend.firstName })}
        </p>
      ) : null}
      {waitlistOffer ? (
        <p role="status" className="rounded-md bg-info-soft px-4 py-3 text-sm">
          {t("waitlistOfferBanner", {
            time: new Intl.DateTimeFormat(locale, {
              timeZone,
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(waitlistOffer.expiresAt)),
          })}
        </p>
      ) : null}
      <ul className="grid gap-3">
        {tickets.map((tt) => {
          const availability = availabilityDisplay(tt.remaining, tt.quantity);
          const n = qty[tt.id] ?? 0;
          const selectable =
            tt.onSale && (state === "OPEN" || state === "PREVIEW");
          return (
            <li
              key={tt.id}
              className={cn(
                "grid gap-3 rounded-lg p-4 ring-1 ring-line",
                availability.kind === "SOLD_OUT"
                  ? "bg-surface-sunken"
                  : "bg-surface-raised",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="grid min-w-0 gap-1">
                  <p className="font-semibold">{tt.name}</p>
                  {tt.description ? (
                    <p className="text-sm text-ink-muted">{tt.description}</p>
                  ) : null}
                  {tt.groupSize && tt.groupSize > 1 ? (
                    <p className="text-sm font-semibold">
                      {t("tablePeople", { count: tt.groupSize })}
                    </p>
                  ) : null}
                  {tt.included?.length ? (
                    <p className="text-sm text-ink-muted">
                      {t("tableIncludes", { items: tt.included.join(", ") })}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2 text-sm">
                    {tt.tierName ? (
                      <span className="rounded-full bg-surface-accent px-2 py-0.5 font-label text-xs font-bold">
                        {tt.tierName}
                      </span>
                    ) : null}
                    {availability.kind === "FEW_LEFT" ? (
                      <span className="font-semibold text-warning">
                        {t("fewLeft", { count: availability.remaining })}
                      </span>
                    ) : null}
                    {availability.kind === "SOLD_OUT" ? (
                      <span className="font-semibold text-ink-muted">
                        {t("soldOut")}
                      </span>
                    ) : tt.awaitingPayments ? (
                      <span className="font-semibold text-ink-muted">
                        {t("awaitingPayments")}
                      </span>
                    ) : null}
                    {availability.kind === "SOLD_OUT" &&
                    checkout &&
                    state === "OPEN" ? (
                      <WaitlistJoin
                        eventId={checkout.eventId}
                        ticketTypeId={tt.id}
                        name={tt.name}
                        max={Math.max(
                          1,
                          Math.min(4, tt.maxPerOrder, maxPerOrder),
                        )}
                      />
                    ) : null}
                  </div>
                  {tt.next ? (
                    <p className="text-xs text-ink-muted">
                      {t("nextTier", {
                        price: money(tt.next.priceMinor),
                        date: new Intl.DateTimeFormat(locale, {
                          timeZone,
                          day: "numeric",
                          month: "long",
                        }).format(new Date(tt.next.startsAt)),
                      })}
                    </p>
                  ) : null}
                </div>
                <p className="grid shrink-0 justify-items-end font-display text-xl tracking-[-0.03em] tabular-nums">
                  {discounted(tt) !== tt.priceMinor ? (
                    <>
                      <span className="font-sans text-sm font-normal text-ink-muted line-through">
                        {money(tt.priceMinor)}
                      </span>
                      <span>{money(discounted(tt))}</span>
                    </>
                  ) : (
                    money(tt.priceMinor)
                  )}
                </p>
              </div>
              {selectable ? (
                <div
                  className="flex items-center justify-end gap-2"
                  role="group"
                  aria-label={t("quantityFor", { name: tt.name })}
                >
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="size-10 px-0 text-lg"
                    onClick={() => set(tt, n - 1)}
                    disabled={n === 0}
                    aria-label={t("less", { name: tt.name })}
                  >
                    −
                  </Button>
                  <output
                    className="w-8 text-center font-display text-lg tabular-nums"
                    aria-live="polite"
                  >
                    {n}
                  </output>
                  <Button
                    type="button"
                    variant="dark"
                    size="sm"
                    className="size-10 px-0 text-lg"
                    onClick={() => set(tt, n + 1)}
                    disabled={n >= capOf(tt)}
                    aria-label={t("more", { name: tt.name })}
                  >
                    +
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {options.length > 0 && state === "OPEN" ? (
        <section className="grid gap-3" aria-label={t("optionsTitle")}>
          <div className="grid gap-1">
            <h3 className="font-semibold">{t("optionsTitle")}</h3>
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
          <ul className="grid gap-2">
            {options.map((o) => {
              const n = optQty[o.id] ?? 0;
              const cap = Math.min(o.maxPerOrder, o.left ?? o.maxPerOrder);
              return (
                <li
                  key={o.id}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="grid min-w-0 gap-0.5">
                    <p className="font-semibold">{o.name}</p>
                    {o.description ? (
                      <p className="text-sm text-ink-muted">{o.description}</p>
                    ) : null}
                    <p className="text-sm tabular-nums">
                      {money(o.priceMinor)}
                    </p>
                  </div>
                  <div
                    className="flex items-center justify-end gap-2"
                    role="group"
                    aria-label={t("quantityFor", { name: o.name })}
                  >
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="size-10 px-0 text-lg"
                      onClick={() => setOpt(o, n - 1)}
                      disabled={n === 0}
                      aria-label={t("optionLess", { name: o.name })}
                    >
                      −
                    </Button>
                    <output
                      className="w-8 text-center font-display text-lg tabular-nums"
                      aria-live="polite"
                    >
                      {n}
                    </output>
                    <Button
                      type="button"
                      variant="dark"
                      size="sm"
                      className="size-10 px-0 text-lg"
                      onClick={() => setOpt(o, n + 1)}
                      disabled={(count === 0 && !o.standalone) || n >= cap}
                      aria-label={t("optionMore", { name: o.name })}
                    >
                      +
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {state === "OPEN" && checkout && (!nothingOnSale || promo) ? (
        promo ? (
          <p className="flex items-center justify-between gap-3 rounded-md bg-surface-accent px-4 py-2.5 text-sm">
            <span>{tc("promoApplied", { code: promo.code })}</span>
            <button
              type="button"
              className="font-semibold underline underline-offset-4"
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
              <Button type="button" variant="dark" onClick={applyPromo}>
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
            className="justify-self-start text-sm font-semibold underline underline-offset-4"
            onClick={() => setPromoOpen(true)}
          >
            {tc("promoToggle")}
          </button>
        )
      ) : null}
      {nothingOnSale && !promo ? null : state === "OPEN" ||
        state === "PREVIEW" ? (
        <div className="grid gap-3 border-t border-line pt-4">
          {canBuy && fees > 0 ? (
            <ul className="grid gap-2">
              <li className="flex items-baseline justify-between gap-3 text-sm">
                <span>{tc(hasOptions ? "subtotal" : "ticketsSubtotal")}</span>
                <span className="font-semibold tabular-nums">
                  {money(total)}
                </span>
              </li>
              <li className="flex items-baseline justify-between gap-3 text-sm text-ink-muted">
                <span>{tc("serviceFee")}</span>
                <span className="font-semibold tabular-nums">
                  {money(fees)}
                </span>
              </li>
            </ul>
          ) : null}
          <div className="flex items-baseline justify-between">
            <span className="font-semibold">{t("total")}</span>
            <span className="font-display text-2xl tracking-[-0.03em] tabular-nums">
              {!canBuy ? "-" : money(total + fees)}
            </span>
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            size="lg"
            disabled={state !== "OPEN" || !checkout || !canBuy || pending}
            aria-busy={pending}
            className="w-full"
            onClick={reserve}
          >
            {pending ? tc("processing") : t("continue")}
          </Button>
          {state === "PREVIEW" ? (
            <p className="text-center text-xs text-ink-muted">
              {t("previewNoPurchase")}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="rounded-md bg-surface-sunken px-4 py-3 text-sm">
          {t(`salesState_${state}`)}
        </p>
      )}
    </div>
  );
}
