import type { SalesPaceResult } from "@evoly/core";
import { formatDayMonth, formatShortDate, type Locale } from "@evoly/i18n";
import { getTranslations } from "next-intl/server";
import { cn } from "./cn";
import { Gauge } from "./Gauge";

export { Gauge };

/**
 * Jauge des ventes avec le trait du rythme (refonte A3, docs/DECISIONS.md) : le trait rose marque la part de la
 * période de vente déjà passée ; la phrase dit en mots si l'on vend en avance, dans le rythme ou un peu lentement.
 */
export async function SalesGauge({
  sold,
  capacity,
  pace,
  timezone,
  locale,
  projection = false,
  opensAt = null,
  className,
}: {
  sold: number;
  capacity: number | null;
  pace: SalesPaceResult;
  timezone: string;
  locale: Locale;
  /** Ajoute la date projetée du complet quand on vend en avance. */
  projection?: boolean;
  /** Ventes pas encore ouvertes (événement programmé) : « ventes le 1er déc. », jauge vide sans trait. */
  opensAt?: Date | null;
  className?: string;
}) {
  const t = await getTranslations("pace");
  if (capacity == null)
    return (
      <p className={cn("text-[0.875rem] tabular-nums", className)}>
        {t("sold", { sold })}
      </p>
    );
  const word = opensAt
    ? t("notStartedOn", {
        date: formatShortDate(opensAt, timezone, locale),
      })
    : pace.pace === "unknown"
      ? null
      : t(pace.pace);
  // nouvelle charte : le retard se lit au mot, en orange foncé (« .slow ») ; le reste en gris, l'avance en vert foncé
  const tone =
    pace.pace === "ahead" || pace.pace === "soldOut"
      ? "text-success"
      : pace.pace === "behind"
        ? "text-warning"
        : "text-ink-soft";
  const showMarker =
    !opensAt &&
    pace.elapsedRatio != null &&
    pace.pace !== "soldOut" &&
    pace.pace !== "notStarted";
  const soldOut =
    projection && pace.pace === "ahead" && pace.soldOutAt
      ? formatDayMonth(pace.soldOutAt, timezone, locale)
      : null;
  return (
    <div className={cn("grid gap-2", className)}>
      {/* nouvelle charte (« .gcell ») : « 128 sur 250 » et le rythme en 14 px, 8 px au-dessus de la jauge fine ; sur
          une colonne étroite (téléphone), le rythme passe sous les ventes au lieu de couper les mots */}
      <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[0.875rem] tabular-nums">
        <span className="whitespace-nowrap">
          {t("soldOf", { sold, capacity })}
        </span>
        {word ? (
          // au téléphone, la colonne est étroite : « ventes le 24 déc. » peut passer à la ligne
          <span className={cn("sm:whitespace-nowrap", tone)}>{word}</span>
        ) : null}
      </p>
      <Gauge
        thin
        ratio={pace.soldRatio ?? 0}
        tone={
          pace.pace === "soldOut"
            ? "success"
            : pace.pace === "behind"
              ? "warning"
              : "ink"
        }
        marker={showMarker ? pace.elapsedRatio! : null}
        label={t("label", { sold, capacity, pace: word ?? "" })}
      />
      {soldOut ? (
        <p className="text-[0.875rem] text-success">
          {t("soldOutAt", { date: `${soldOut.day} ${soldOut.month}` })}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Feuille de calendrier (nouvelle charte, « .dleaf ») : 44 sur 48 px, sur le gris des surfaces (un cran plus foncé sur
 * un fond gris, globals.css) ; le mois en 11 px gris, le jour en Stack Sans Headline 18 px. Brouillon : vide, cerclée.
 */
export function DateLeaf({
  date,
  timezone,
  locale,
  draft = false,
  className,
}: {
  date: Date;
  timezone: string;
  locale: Locale;
  /** Brouillon : la feuille en pointillé, comme sur les maquettes. */
  draft?: boolean;
  className?: string;
}) {
  const { day, month } = formatDayMonth(date, timezone, locale);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "evoly-corner inline-grid h-12 w-11 shrink-0 place-content-center justify-items-center rounded-[var(--r-sm)] leading-none",
        draft
          ? "bg-transparent shadow-[inset_0_0_0_1px_var(--line-strong)]"
          : "evoly-leaf bg-surface-sunken",
        className,
      )}
    >
      <small className="text-[0.6875rem] font-medium text-ink-soft">
        {month}
      </small>
      <b className="mt-[0.1875rem] font-display text-[1.125rem] font-medium">
        {day}
      </b>
    </span>
  );
}
