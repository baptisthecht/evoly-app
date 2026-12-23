"use client";

import { refundFeesWithheld, type RefundFeeMode } from "@evoly/core";
import { formatMoney, type Locale } from "@evoly/i18n";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestRefundAction } from "@/app/site/[sub]/[eventSlug]/actions";
import { Button } from "../ui/Button";

/**
 * US-REF-01 : demande de remboursement de tout ou partie des billets, selon la politique de l'événement. RG-REF-11 : le
 * montant exact rendu est affiché avant l'envoi, frais retenus compris quand l'acheteur les supporte (RG-REF-09).
 * RG-REF-12 : une commande gratuite n'a rien à rembourser : l'acheteur annule sa place, et les mots le disent.
 */
export function RefundRequest({
  token,
  tickets,
  automatic,
  outOfDeadline,
  policyText,
  free = false,
  currency = "EUR",
  optionsWithLastTicketsMinor = 0,
  fees = null,
}: {
  token: string;
  tickets: Array<{ id: string; label: string; faceValueMinor?: number }>;
  automatic: boolean;
  outOfDeadline: boolean;
  policyText: string;
  /** Commande gratuite : des places à annuler, sans argent rendu. */
  free?: boolean;
  currency?: string;
  /** Options non retirées, remboursées avec les derniers billets (RG-OPT-07). */
  optionsWithLastTicketsMinor?: number;
  /** Frais de la commande quand l'acheteur les supporte (mode « moins les frais ») ; sinon rien n'est retenu. */
  fees?: {
    mode: RefundFeeMode;
    orderTotalMinor: number;
    applicationFeeMinor: number;
    paymentFeeMinor: number;
    alreadyWithheldMinor: number;
  } | null;
}) {
  const t = useTranslations("orders");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setSelected] = useState<string[]>(
    tickets.length === 1 ? [tickets[0]!.id] : [],
  );
  // la page se relit après chaque demande : un billet déjà parti ne compte plus dans le choix
  const selected = picked.filter((id) => tickets.some((tk) => tk.id === id));
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const gross =
    tickets
      .filter((tk) => selected.includes(tk.id))
      .reduce((n, tk) => n + (tk.faceValueMinor ?? 0), 0) +
    (selected.length === tickets.length ? optionsWithLastTicketsMinor : 0);
  const withheld = fees
    ? refundFeesWithheld({ ...fees, grossMinor: gross })
    : 0;
  const money = (v: number) => formatMoney(v, currency, locale);
  const title = free
    ? t("cancelRequest", { count: tickets.length })
    : t("refundRequest");
  if (!open)
    return (
      <div className="grid justify-items-center gap-1 text-center">
        <p className="text-sm text-ink-muted">{policyText}</p>
        <button
          type="button"
          className="pub-link pub-tap text-sm font-medium"
          onClick={() => setOpen(true)}
        >
          {title}
        </button>
      </div>
    );
  return (
    <section
      className="grid gap-4 rounded-[var(--r-panel)] bg-surface-raised p-5 ring-1 ring-line"
      aria-labelledby="refund-title"
    >
      <h2 id="refund-title" className="pub-h">
        {title}
      </h2>
      <p className="text-sm">
        {automatic
          ? t(free ? "cancelAutomatic" : "refundAutomatic")
          : outOfDeadline
            ? t(free ? "cancelOutOfDeadline" : "refundOutOfDeadline")
            : t("refundReviewed")}
      </p>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t("refundWhich")}</legend>
        {tickets.map((tk) => (
          <label key={tk.id} className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(tk.id)}
              onChange={(e) =>
                setSelected((s) =>
                  e.target.checked
                    ? [...s, tk.id]
                    : s.filter((x) => x !== tk.id),
                )
              }
              className="size-5 accent-[var(--ink)]"
            />
            {tk.label}
          </label>
        ))}
      </fieldset>
      {selected.length > 0 && gross > 0 ? (
        <p className="grid gap-0.5 text-sm" aria-live="polite">
          <span className="font-medium">
            {t("refundAmount", { amount: money(gross - withheld) })}
          </span>
          {withheld > 0 ? (
            <span className="text-ink-muted">
              {t("refundFeesWithheld", { amount: money(withheld) })}
            </span>
          ) : null}
        </p>
      ) : null}
      <label className="grid gap-1 text-sm font-medium">
        {t("refundMessage")}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={500}
          rows={3}
          className="block w-full rounded-md bg-surface-raised px-4 py-3 font-normal shadow-[inset_0_0_0_1.5px_var(--line-strong)] outline-none focus:shadow-[inset_0_0_0_2px_var(--ink)]"
        />
      </label>
      {error ? (
        <p
          role="alert"
          className="rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="dark"
          disabled={busy || selected.length === 0}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const res = await requestRefundAction(token, selected, message);
            setBusy(false);
            if (!res.ok)
              return setError(
                t.has(`error_${res.error}`)
                  ? t(`error_${res.error}`)
                  : t("error_UNKNOWN"),
              );
            router.refresh();
          }}
        >
          {!automatic
            ? t("refundSubmit")
            : free
              ? t("cancelSubmitAuto", { count: selected.length })
              : t("refundSubmitAuto")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {/* « Annuler » à côté d'« Annuler 1 billet » voudrait dire deux choses */}
          {free ? t("cancelKeep", { count: tickets.length }) : t("cancel")}
        </Button>
      </div>
    </section>
  );
}
