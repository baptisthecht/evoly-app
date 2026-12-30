"use client";

import { variantKey } from "@evoly/core";
import { formatMoney, type Locale } from "@evoly/i18n";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Picto } from "@/components/ui/Picto";
import { useHydrated } from "@/components/useHydrated";
import { Photo } from "../Photo";
import { addToCart, useCartCount } from "./cart";

export interface ProductBuyProps {
  organizationId: string;
  locale: Locale;
  currency: string;
  name: string;
  images: Array<{ url: string; alt: string | null }>;
  options: Array<{
    id: string;
    name: string;
    values: Array<{ id: string; name: string }>;
  }>;
  variants: Array<{
    id: string;
    key: string;
    priceMinor: number;
    available: number | null;
  }>;
}

/** Galerie d'un produit : la photo choisie en grand, les autres en vignettes. */
export function ProductGallery({
  name,
  images,
}: {
  name: string;
  images: ProductBuyProps["images"];
}) {
  const t = useTranslations("shopPublic");
  const [shown, setShown] = useState(0);
  const empty = (
    <div
      aria-hidden="true"
      className="aspect-square w-full rounded-[var(--r-xl)] [corner-shape:var(--corner)] bg-surface-sunken"
    />
  );
  if (!images.length) return empty;
  const main = images[Math.min(shown, images.length - 1)]!;
  return (
    <div className="grid gap-3">
      <Photo
        src={main.url}
        alt={main.alt || name}
        sizes="(min-width: 64rem) 60rem, 150vw"
        className="aspect-square w-full rounded-[var(--r-xl)] [corner-shape:var(--corner)] bg-surface-sunken object-cover"
        fallback={empty}
      />
      {images.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto" aria-label={t("gallery")}>
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setShown(i)}
                aria-label={t("showPhoto", { n: i + 1 })}
                aria-pressed={i === shown}
                className={`block size-16 overflow-hidden rounded-[var(--r-md)] [corner-shape:var(--corner)] ring-2 ${i === shown ? "ring-ink" : "ring-transparent"}`}
              >
                <Photo
                  src={img.url}
                  sizes="8rem"
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Choix des options (une valeur par option), prix de la variante, disponibilité, quantité et « Ajouter au panier »
 * (US-SHOP-04). Le panier vit dans le navigateur ; le serveur relit tout avant la réservation.
 */
export function ProductBuy({
  organizationId,
  locale,
  currency,
  options,
  variants,
}: ProductBuyProps) {
  const t = useTranslations("shopPublic");
  const ready = useHydrated();
  const count = useCartCount(organizationId);
  // choix de départ : la première valeur de chaque option dont une variante est disponible, sinon la première
  const [picked, setPicked] = useState<Record<string, string>>(() => {
    const firstOk = variants.find((v) => v.available !== 0) ?? variants[0];
    const ids = new Set(firstOk?.key.split(".") ?? []);
    return Object.fromEntries(
      options.map((g) => [
        g.id,
        g.values.find((v) => ids.has(v.id))?.id ?? g.values[0]!.id,
      ]),
    );
  });
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const key = variantKey(options.map((g) => picked[g.id]!));
  const variant = variants.find((v) => v.key === key) ?? null;
  const max = Math.min(20, variant?.available ?? 20);
  const soldOut = !variant || variant.available === 0;
  const money = (v: number) =>
    formatMoney(v, currency, locale, { trimZeroCents: true });
  return (
    <div className="grid gap-5">
      <p className="text-2xl font-medium tabular-nums" aria-live="polite">
        {variant ? money(variant.priceMinor) : t("unavailable")}
      </p>
      {options.map((g) => (
        <fieldset key={g.id} className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">{g.name}</legend>
          <div className="flex flex-wrap gap-2">
            {g.values.map((v) => {
              const k = variantKey(
                options.map((o) => (o.id === g.id ? v.id : picked[o.id]!)),
              );
              const out = variants.find((x) => x.key === k)?.available === 0;
              const missing = !variants.some((x) => x.key === k);
              return (
                <label
                  key={v.id}
                  className={`pub-chip ${out || missing ? "text-ink-muted line-through" : ""}`}
                >
                  <input
                    type="radio"
                    name={`option-${g.id}`}
                    value={v.id}
                    checked={picked[g.id] === v.id}
                    onChange={() => {
                      setPicked((p) => ({ ...p, [g.id]: v.id }));
                      setQuantity(1);
                      setAdded(false);
                    }}
                    className="sr-only"
                  />
                  {v.name}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {variant &&
      variant.available != null &&
      variant.available > 0 &&
      variant.available <= 5 ? (
        <p className="text-sm font-medium">
          {t("fewLeft", { count: variant.available })}
        </p>
      ) : null}
      {soldOut ? (
        <p className="rounded-[var(--r-lg)] [corner-shape:var(--corner)] bg-surface-sunken px-4 py-3 text-[0.9375rem] font-medium">
          {t("soldOut")}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-none items-center gap-1">
            <Button
              type="button"
              variant="secondary"
              className="size-[var(--btn-h-md)] px-0!"
              aria-label={t("less")}
              disabled={!ready || quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              <Picto
                name="i-minus"
                className="size-[1.125rem] flex-none"
                strokeWidth={2}
              />
            </Button>
            <span
              className="w-8 text-center text-[0.9375rem] font-medium tabular-nums"
              aria-live="polite"
            >
              {quantity}
            </span>
            <Button
              type="button"
              variant="secondary"
              className="size-[var(--btn-h-md)] px-0!"
              aria-label={t("more")}
              disabled={!ready || quantity >= max}
              onClick={() => setQuantity((q) => Math.min(max, q + 1))}
            >
              <Picto
                name="i-plus"
                className="size-[1.125rem] flex-none"
                strokeWidth={2}
              />
            </Button>
          </div>
          <Button
            type="button"
            size="lg"
            disabled={!ready}
            onClick={() => {
              addToCart(organizationId, variant!.id, quantity);
              setAdded(true);
            }}
          >
            {t("addToCart")}
          </Button>
        </div>
      )}
      {added ? (
        <p role="status" className="text-sm">
          {t("added")}{" "}
          <Link
            href="/boutique/panier"
            className="pub-link pub-tap font-medium"
          >
            {t("viewCart", { count })}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/** Lien vers le panier, avec son nombre d'articles (en-tête de la boutique). */
export function CartLink({ organizationId }: { organizationId: string }) {
  const t = useTranslations("shopPublic");
  const count = useCartCount(organizationId);
  return (
    <Link
      href="/boutique/panier"
      className={buttonClass("secondary", "md", "gap-2")}
    >
      {t("cart")}
      {count > 0 ? (
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-[0.5rem] bg-[var(--btn-primary-bg)] px-1.5 text-xs font-medium text-[var(--btn-primary-ink)] tabular-nums [corner-shape:var(--corner)]">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
