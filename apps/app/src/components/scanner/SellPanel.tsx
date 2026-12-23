"use client";

import { formatMoney, type Locale } from "@evoly/i18n";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { scanBtn, scanField } from "./scannerStyle";

/** Moins et plus de la vente sur place (sans maquette) : les petits boutons carrés du scanner, plus à l'encre claire. */
const step =
  "grid size-[2.625rem] shrink-0 place-items-center rounded-[0.9375rem] text-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--scan-ink)] disabled:cursor-not-allowed disabled:bg-[var(--scan-surface)] disabled:text-[var(--scan-mute)]";
const stepLess = `${step} bg-[var(--scan-surface)] text-[var(--scan-ink)] hover:bg-[var(--scan-surface-2)]`;
const stepMore = `${step} bg-[var(--scan-ink)] text-[var(--scan-bg)] hover:bg-[var(--scan-ink-hover)]`;

type Sale = {
  /** false : ventes en pause ou pas encore ouvertes (absent d'une liste gardée par le téléphone avant cette version) */
  open?: boolean;
  /** false : l'organisation n'a pas encore ses paiements en ligne, la caisse encaisse en espèces (RG-ONB-03) */
  payOnline?: boolean;
  currency: string;
  ticketTypes: Array<{
    id: string;
    name: string;
    priceMinor: number;
    remaining: number;
  }>;
  options?: Array<{
    id: string;
    name: string;
    priceMinor: number;
    left: number;
  }>;
};
type Refusal = {
  error: string;
  detail?: { min?: number; available?: number };
};
const stock = (sale: Sale): Record<string, number> =>
  Object.fromEntries([
    ...sale.ticketTypes.map((tt) => [tt.id, tt.remaining] as const),
    ...(sale.options ?? []).map((o) => [o.id, o.left] as const),
  ]);

/** Vente sur place depuis le scanner (section 9.27) : tarifs, total, e-mail facultatif, entrée validée. */
export function SellPanel({
  token,
  deviceId,
  sale,
}: {
  token: string;
  deviceId: string;
  sale: Sale;
}) {
  const t = useTranslations("scanner");
  const te = useTranslations("errors");
  const tc = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const [qty, setQty] = useState<Record<string, number>>({});
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<
    | { ok: true; tickets: number; passCode?: string | null }
    | ({ ok: false } & Refusal)
    | null
  >(null);
  const [left, setLeft] = useState(() => stock(sale));
  // liste rafraîchie par le scanner (RG-SCN-04) : places restantes à jour, et un tarif qui vient d'ouvrir se vend aussitôt
  const [seen, setSeen] = useState(sale);
  if (seen !== sale) {
    setSeen(sale);
    setLeft(stock(sale));
  }
  // paiement par QR code : le client scanne et paie sur son téléphone, l'écran suit le paiement
  const [qr, setQr] = useState<{
    orderId: string;
    qrSvg: string;
    totalMinor: number;
    status: string;
    tickets?: number;
  } | null>(null);
  useEffect(() => {
    if (!qr || qr.status !== "PENDING") return;
    // le statut reçu ne vaut que pour la commande vérifiée : sinon une vérification en retard pouvait afficher « Payé »
    // pour une nouvelle vente qui ne l'était pas (et le bénévole remettre des billets non payés)
    const orderId = qr.orderId;
    let current = true;
    const id = setInterval(async () => {
      const res = await fetch(
        `/api/scanner/${token}/sell?order=${orderId}&device=${encodeURIComponent(deviceId)}`,
        { cache: "no-store" },
      ).catch(() => null);
      if (!current || !res || !res.ok) return;
      const data = (await res.json()) as { status: string; tickets?: number };
      if (current && data.status !== "PENDING") {
        setQr((q) =>
          q && q.orderId === orderId
            ? { ...q, status: data.status, tickets: data.tickets }
            : q,
        );
        if (data.status === "PAID") navigator.vibrate?.(120);
      }
    }, 2500);
    return () => {
      current = false;
      clearInterval(id);
    };
  }, [qr, token, deviceId]);
  const total =
    sale.ticketTypes.reduce(
      (n, tt) => n + (qty[tt.id] ?? 0) * tt.priceMinor,
      0,
    ) +
    (sale.options ?? []).reduce(
      (n, o) => n + (qty[o.id] ?? 0) * o.priceMinor,
      0,
    );
  // seulement ce que l'écran propose : un tarif fermé entre-temps ne reste pas dans la vente sans qu'on le voie
  const lines = sale.ticketTypes
    .map((tt) => ({ ticketTypeId: tt.id, quantity: qty[tt.id] ?? 0 }))
    .filter((l) => l.quantity > 0);
  const options = (sale.options ?? [])
    .map((o) => ({ optionId: o.id, quantity: qty[o.id] ?? 0 }))
    .filter((o) => o.quantity > 0);
  const count = lines.length + options.length;
  // rien de payant à la caisse : le QR code confirme une réservation gratuite, sans paiement
  const payOnline =
    sale.payOnline !== false ||
    [...sale.ticketTypes, ...(sale.options ?? [])].every(
      (x) => x.priceMinor === 0,
    );
  /** Refus du serveur : sa raison, dans la langue du vendeur ; à défaut, le message général. */
  const refused = async (res: Response | null) => {
    const data = (await res?.json().catch(() => null)) as Refusal | null;
    setResult({ ok: false, error: data?.error ?? "", detail: data?.detail });
  };
  const reason = ({ error, detail }: Refusal) =>
    error === "OFFLINE"
      ? t("sellOffline")
      : error === "EMPTY"
        ? t("sellEmpty")
        : error && te.has(error)
          ? te(error, {
              min: detail?.min ?? 1,
              available: detail?.available ?? 0,
            })
          : error && tc.has(`error_${error}`)
            ? tc(`error_${error}`)
            : t("sellError");
  const money = (v: number) =>
    formatMoney(v, sale.currency, locale, { trimZeroCents: true });
  const set = (id: string, v: number) => {
    setResult(null); // vente suivante : la confirmation de la précédente ne doit pas passer pour la sienne
    setQty((q) => ({
      ...q,
      [id]: Math.max(0, Math.min(v, left[id] ?? 0, 50)),
    }));
  };
  const sell = async () => {
    if (count === 0) return setResult({ ok: false, error: "EMPTY" });
    if (!navigator.onLine) return setResult({ ok: false, error: "OFFLINE" });
    setPending(true);
    const res = await fetch(`/api/scanner/${token}/sell`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "cash",
        lines,
        options,
        email: email.trim() || undefined,
        deviceId,
      }),
    }).catch(() => null);
    setPending(false);
    if (!res || !res.ok) return refused(res);
    const data = (await res.json()) as {
      tickets: number;
      optionsShortCode?: string | null;
    };
    setLeft((l) =>
      Object.fromEntries(
        Object.entries(l).map(([id, n]) => [id, n - (qty[id] ?? 0)]),
      ),
    );
    setQty({});
    setEmail("");
    setResult({
      ok: true,
      tickets: data.tickets,
      passCode: data.optionsShortCode ?? null,
    });
    navigator.vibrate?.(80);
  };
  const startQr = async () => {
    if (count === 0) return setResult({ ok: false, error: "EMPTY" });
    if (!navigator.onLine) return setResult({ ok: false, error: "OFFLINE" });
    setPending(true);
    const res = await fetch(`/api/scanner/${token}/sell`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "qr", lines, options, deviceId }),
    }).catch(() => null);
    setPending(false);
    if (!res || !res.ok) return refused(res);
    const data = (await res.json()) as {
      orderId: string;
      qrSvg: string;
      totalMinor: number;
    };
    setLeft((l) =>
      Object.fromEntries(
        Object.entries(l).map(([id, n]) => [id, n - (qty[id] ?? 0)]),
      ),
    );
    setResult(null);
    setQr({ ...data, status: "PENDING" });
  };
  if (qr) {
    return (
      <section
        aria-label={t("tab_sell")}
        aria-live="polite"
        className="grid justify-items-center gap-4 text-center"
      >
        {qr.status === "PENDING" ? (
          <>
            <p className="font-display text-lg leading-[1.3] font-medium">
              {t("sellQrTitle")}
            </p>
            <div
              className="w-full max-w-64 rounded-[1.125rem] bg-[var(--evoly-blanc)] p-4 text-[var(--evoly-encre)]"
              dangerouslySetInnerHTML={{ __html: qr.qrSvg }}
            />
            <p className="font-display text-2xl tabular-nums">
              {money(qr.totalMinor)}
            </p>
            <p className="text-sm text-[var(--scan-soft)]">
              {t("sellQrWaiting")}
            </p>
          </>
        ) : qr.status === "PAID" ? (
          <p role="status" className="font-display text-lg font-medium">
            {t("sellQrPaid", { count: qr.tickets ?? 0 })}
          </p>
        ) : (
          <p
            role="alert"
            className="font-display text-lg font-medium text-[var(--scan-ko)]"
          >
            {t("sellQrExpired")}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setQr(null);
            setQty({});
          }}
          className={`${scanBtn.secondary} w-full`}
        >
          {t("sellQrNew")}
        </button>
      </section>
    );
  }
  // rien à vendre : ventes en pause ou pas encore ouvertes, ou tarifs tous hors de leurs propres dates
  if (
    sale.open === false ||
    (sale.ticketTypes.length === 0 && !sale.options?.length)
  )
    return (
      <section aria-label={t("tab_sell")}>
        <p className="py-6 text-center text-[var(--scan-soft)]">
          {te("EVENT_NOT_ON_SALE")}
        </p>
      </section>
    );
  return (
    <section aria-label={t("tab_sell")} className="grid gap-4">
      <ul className="grid">
        {sale.ticketTypes.map((tt) => {
          const n = qty[tt.id] ?? 0;
          return (
            <li
              key={tt.id}
              className="flex items-center justify-between gap-3 border-b border-[var(--scan-line)] py-3"
            >
              <div className="grid min-w-0">
                <span className="font-medium [overflow-wrap:anywhere]">
                  {tt.name}
                </span>
                <span className="text-sm text-[var(--scan-soft)] tabular-nums">
                  {(left[tt.id] ?? 0) > 0
                    ? money(tt.priceMinor)
                    : t("sellSoldOut")}
                </span>
              </div>
              <div
                className="flex items-center gap-2"
                role="group"
                aria-label={tt.name}
              >
                <button
                  type="button"
                  onClick={() => set(tt.id, n - 1)}
                  disabled={n === 0}
                  className={stepLess}
                  aria-label={`− ${tt.name}`}
                >
                  −
                </button>
                <output className="w-8 text-center font-display text-lg tabular-nums">
                  {n}
                </output>
                <button
                  type="button"
                  onClick={() => set(tt.id, n + 1)}
                  disabled={n >= (left[tt.id] ?? 0)}
                  className={stepMore}
                  aria-label={`+ ${tt.name}`}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {sale.options?.length ? (
        <ul className="grid" aria-label={t("sellOptions")}>
          {sale.options.map((o) => {
            const n = qty[o.id] ?? 0;
            return (
              <li
                key={o.id}
                className="flex items-center justify-between gap-3 border-b border-[var(--scan-line)] py-3"
              >
                <div className="grid min-w-0">
                  <span className="font-medium [overflow-wrap:anywhere]">
                    {o.name}
                  </span>
                  <span className="text-sm text-[var(--scan-soft)] tabular-nums">
                    {(left[o.id] ?? 0) > 0
                      ? money(o.priceMinor)
                      : t("sellSoldOut")}
                  </span>
                </div>
                <div
                  className="flex items-center gap-2"
                  role="group"
                  aria-label={o.name}
                >
                  <button
                    type="button"
                    onClick={() => set(o.id, n - 1)}
                    disabled={n === 0}
                    className={stepLess}
                    aria-label={`− ${o.name}`}
                  >
                    −
                  </button>
                  <output className="w-8 text-center font-display text-lg tabular-nums">
                    {n}
                  </output>
                  <button
                    type="button"
                    onClick={() => set(o.id, n + 1)}
                    disabled={n >= (left[o.id] ?? 0)}
                    className={stepMore}
                    aria-label={`+ ${o.name}`}
                  >
                    +
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {result?.ok && result.passCode ? (
        <p
          role="status"
          className="rounded-[0.75rem] bg-[var(--scan-surface)] p-4 text-center"
        >
          <span className="block text-sm text-[var(--scan-soft)]">
            {t("sellPassCode")}
          </span>
          <span className="font-mono text-2xl tracking-[0.2em]">
            {result.passCode}
          </span>
        </p>
      ) : null}
      <label className="grid gap-1.5 text-sm text-[var(--scan-soft)]">
        <span>{t("sellEmail")}</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          className={`${scanField} w-full`}
        />
      </label>
      <button
        type="button"
        onClick={sell}
        disabled={pending || count === 0}
        className={`${scanBtn.primary} w-full`}
      >
        {t("sellCash", { amount: money(total) })}
      </button>
      {payOnline ? (
        <button
          type="button"
          onClick={startQr}
          disabled={pending || count === 0}
          className={`${scanBtn.secondary} w-full`}
        >
          {t("sellQr", { amount: money(total) })}
        </button>
      ) : null}
      {result?.ok ? (
        <p role="status" className="text-sm font-medium">
          {result.tickets === 0
            ? t("sellDoneOptions")
            : t("sellDone", { count: result.tickets })}
        </p>
      ) : null}
      {result && !result.ok ? (
        <p role="alert" className="text-sm font-medium text-[var(--scan-ko)]">
          {reason(result)}
        </p>
      ) : null}
    </section>
  );
}
