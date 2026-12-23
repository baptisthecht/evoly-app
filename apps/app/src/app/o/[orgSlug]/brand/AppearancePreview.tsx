"use client";

import "@evoly/ui/brand-fonts.css";
import "@/components/public/public.css";
import { useTranslations } from "next-intl";
import { publicTheme, type ThemeBrand } from "@/components/public/publicTheme";
import { cn } from "@/components/ui/cn";
import type { PreviewEvent } from "./previewData";
import { buttonClass } from "@/components/ui/Button";
import { Picto } from "@/components/ui/Picto";

/** Les boutons de quantité de la page (TicketPicker), sans action dans l'aperçu. */
const STEP = buttonClass(
  "secondary",
  "md",
  "pointer-events-none size-[var(--btn-h-md)] px-0!",
);

/**
 * Aperçu de l'Apparence (maquette, « Page » de l'aperçu) : la page de vente au téléphone, réduite, calculée comme la
 * vraie (publicTheme), posée sur l'aperçu seul ; deux billets du premier tarif choisis, comme la maquette.
 */
export function AppearancePreview({
  brand,
  event,
  images,
}: {
  brand: ThemeBrand & { buttonLabel?: string | null };
  event: PreviewEvent;
  images: {
    coverImageUrl: string | null;
    posterImageUrl: string | null;
    pageBackground: string | null;
  };
}) {
  const t = useTranslations("public");
  const theme = publicTheme(brand, images, ".ap-prev");
  const layout = theme.layout;
  const photo = images.coverImageUrl;
  const title = (
    <p
      className={cn(
        "pub-display min-w-0 break-words hyphens-auto",
        layout === "color" || layout === "full" ? "pub-cover-title" : "pub-hs",
      )}
    >
      {event.title}
    </p>
  );
  return (
    <div
      className="ap-prev pub-page relative isolate flex h-[52.75rem] w-[24.375rem] flex-col overflow-hidden rounded-[2.25rem] bg-surface text-ink shadow-[0_0_0_1px_var(--line)] [font-family:var(--type-text)] [zoom:0.5] lg:[zoom:0.8]"
      {...theme.attrs}
      aria-hidden="true"
    >
      <style>{theme.css}</style>
      {theme.backdrop ? (
        <div
          className="pub-backdrop absolute!"
          style={{ backgroundImage: `url(${JSON.stringify(theme.backdrop)})` }}
        />
      ) : null}
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col overflow-hidden">
        {layout === "color" ? (
          <div className="pub-cover px-5 pt-16 pb-6">
            <StatusBar light />
            {title}
            <p className="mt-3 text-sm text-white/82">{event.orgName}</p>
          </div>
        ) : layout === "full" && photo ? (
          <div
            className="relative flex min-h-[26rem] flex-col justify-end bg-cover bg-center"
            style={{ backgroundImage: `url(${JSON.stringify(photo)})` }}
          >
            <StatusBar light />
            <div className="pub-veil px-5 pt-12 pb-6 text-white">
              {title}
              <p className="mt-3 text-sm text-white/82">{event.orgName}</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 px-5 pt-12">
            <StatusBar />
            <div
              className={cn(
                "overflow-hidden rounded-[var(--r-image,var(--r-lg))] bg-surface-2 bg-cover bg-center [corner-shape:var(--corner)]",
                layout === "poster"
                  ? "mx-auto aspect-[4/5] w-48"
                  : "aspect-[16/10]",
              )}
              style={{
                backgroundImage: `url(${JSON.stringify(
                  (layout === "poster" ? images.posterImageUrl : photo) ?? "",
                )})`,
              }}
            />
            {title}
          </div>
        )}
        <div className="grid gap-3 px-5 pt-6 text-sm">
          <p className="flex items-start gap-2">
            <Picto name="i-cal" className="mt-px size-[1.125rem] flex-none" />
            <span>{event.when}</span>
          </p>
          {event.place ? (
            <p className="flex items-start gap-2">
              <Picto name="i-pin" className="mt-px size-[1.125rem] flex-none" />
              <span className="pub-link">{event.place}</span>
            </p>
          ) : null}
        </div>
        <div className="grid gap-1 px-5 pt-6">
          <p className="pub-h">{t("tickets")}</p>
          <ul className="mt-2 grid border-t border-line">
            {event.tiers.map((tier, i) => (
              <li
                key={`${tier.name}-${i}`}
                className="flex min-h-16 items-center justify-between gap-3 border-b border-line py-2"
              >
                <span className="grid min-w-0">
                  <span className="truncate font-medium">{tier.name}</span>
                  <span className="text-sm text-ink-muted">{tier.price}</span>
                </span>
                <span className="flex items-center gap-3 tabular-nums">
                  <span className={STEP}>
                    <Picto name="i-minus" className="size-4" strokeWidth={2} />
                  </span>
                  <span className="w-4 text-center">{i === 0 ? 2 : 0}</span>
                  <span className={STEP}>
                    <Picto name="i-plus" className="size-4" strokeWidth={2} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="pub-buybar relative z-[1] flex items-center justify-between gap-4 border-t border-line bg-surface px-5 py-4">
        <span className="grid">
          <span className="font-semibold tabular-nums">{event.total}</span>
          <span className="text-sm text-ink-muted">
            {t("buyFeesIncluded", { items: t("buyCount", { count: 2 }) })}
          </span>
        </span>
        <span className="inline-flex min-h-[var(--btn-h-md)] items-center rounded-[var(--btn-r-md)] bg-[var(--btn-primary-bg)] px-[var(--btn-px-md)] font-medium text-[var(--btn-primary-ink)] [corner-shape:var(--corner)]">
          {brand.buttonLabel || t("continue")}
        </span>
      </div>
    </div>
  );
}

/** La barre d'état du téléphone : l'heure et les trois pictogrammes, en blanc sur l'en-tête. */
function StatusBar({ light = false }: { light?: boolean }) {
  return (
    <span
      className={cn(
        "absolute top-0 right-0 left-0 flex h-11 items-center justify-between px-7 text-[0.9375rem] font-semibold",
        light ? "text-white" : "text-ink",
      )}
    >
      9:41
      <svg viewBox="0 0 64 12" className="h-3 w-16" fill="currentColor">
        <rect x="0" y="8" width="3" height="4" rx="1" />
        <rect x="5" y="6" width="3" height="6" rx="1" />
        <rect x="10" y="3" width="3" height="9" rx="1" />
        <rect x="15" y="0" width="3" height="12" rx="1" />
        <path d="M31 11.5 27.5 8a5 5 0 0 1 7 0L31 11.5Zm-6-6a8.5 8.5 0 0 1 12 0l-1.6 1.6a6.2 6.2 0 0 0-8.8 0L25 5.5Z" />
        <rect
          x="42"
          y="1"
          width="19"
          height="10"
          rx="3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          opacity=".5"
        />
        <rect x="44" y="3" width="15" height="6" rx="1.5" />
      </svg>
    </span>
  );
}
