"use client";

import {
  resaleBankFee,
  parseMajorToMinor,
  resaleAmounts,
  ticketServiceFee,
  type FeeTerms,
} from "@evoly/core";
import { formatMoney, type Locale } from "@evoly/i18n";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createListingAction,
  withdrawListingAction,
} from "@/app/site/[sub]/[eventSlug]/actions";
import { CopyButton } from "../CopyButton";
import { Button } from "../ui/Button";
import { Input } from "../ui/Field";

/** Mise en revente depuis la page des billets (section 9.13, étapes 1 à 3). */
export function ResaleControl({
  token,
  ticketId,
  currency,
  faceValueMinor,
  terms,
  serviceTerms,
  sellerPaidOnline = false,
  listing,
  canResell,
}: {
  token: string;
  ticketId: string;
  currency: string;
  faceValueMinor: number;
  terms: FeeTerms;
  /** Frais de service du futur acheteur : les frais bancaires déduits portent sur le prix et ces frais. */
  serviceTerms: FeeTerms;
  /** Billet payé en ligne (Mollie) : le remboursement qui rend son argent au vendeur a des frais (RG-FEE-51). */
  sellerPaidOnline?: boolean;
  listing: {
    id: string;
    status: string;
    priceMinor: number;
    url: string;
  } | null;
  canResell: boolean;
}) {
  const t = useTranslations("resale");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(
    String(faceValueMinor / 100).replace(".", ","),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const money = (v: number) =>
    formatMoney(v, currency, locale, { trimZeroCents: true });
  const explain = (code: string) =>
    t.has(`error_${code}`) ? t(`error_${code}`) : t("error_UNKNOWN");

  if (listing) {
    return (
      <div className="grid w-full min-w-0 gap-2 rounded-[var(--r-lg)] bg-surface p-3 text-left text-sm [corner-shape:var(--corner)]">
        <p className="font-medium">
          {listing.priceMinor === 0
            ? t("listedFree")
            : t("listedAt", { price: money(listing.priceMinor) })}
        </p>
        {listing.status === "RESERVED" ? (
          <p>{t("reservedNow")}</p>
        ) : (
          <p className="text-ink-muted">{t("shareHint")}</p>
        )}
        <div className="flex w-full min-w-0 items-center gap-2">
          <span
            className="min-w-0 flex-1 truncate rounded-[var(--r-md)] bg-surface-sunken px-2 py-1.5 font-mono text-xs"
            data-testid="resale-url"
          >
            {listing.url}
          </span>
          <CopyButton value={listing.url} />
        </div>
        {listing.status === "ACTIVE" ? (
          <button
            type="button"
            disabled={busy}
            className="pub-link pub-tap justify-self-start font-medium"
            onClick={async () => {
              setBusy(true);
              const res = await withdrawListingAction(token, listing.id);
              setBusy(false);
              if (!res.ok) return setError(explain(res.error));
              router.refresh();
            }}
          >
            {t("withdraw")}
          </button>
        ) : null}
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : null}
      </div>
    );
  }
  if (!canResell) return null;
  if (!open)
    return (
      <button
        type="button"
        className="pub-link pub-tap text-sm font-medium"
        onClick={() => setOpen(true)}
      >
        {t("resell")}
      </button>
    );
  const minor = parseMajorToMinor(price);
  const amounts =
    minor != null && minor <= faceValueMinor
      ? resaleAmounts(
          minor,
          terms,
          minor > 0
            ? resaleBankFee(
                minor + ticketServiceFee(minor, serviceTerms),
                sellerPaidOnline,
              )
            : 0,
        )
      : null;
  return (
    <div className="grid w-full min-w-0 gap-3 rounded-[var(--r-lg)] bg-surface p-3 text-left text-sm [corner-shape:var(--corner)]">
      <label className="grid gap-1 font-medium">
        {t("priceLabel", { max: money(faceValueMinor) })}
        <Input
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          aria-describedby={`resale-est-${ticketId}`}
        />
      </label>
      <p id={`resale-est-${ticketId}`} aria-live="polite">
        {minor == null
          ? t("priceInvalid")
          : minor > faceValueMinor
            ? t("aboveFaceValue", { max: money(faceValueMinor) })
            : minor === 0
              ? t("freeTransfer")
              : t("youGetBack", { amount: money(amounts!.sellerRefundMinor) })}
      </p>
      {amounts && minor! > 0 ? (
        <p className="text-xs text-ink-muted">
          {t("feesExplained", { bank: money(amounts.bankFeeMinor) })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="dark"
          disabled={busy || !amounts}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const res = await createListingAction(token, ticketId, price);
            setBusy(false);
            if (!res.ok) return setError(explain(res.error));
            router.refresh();
          }}
        >
          {t("list")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
