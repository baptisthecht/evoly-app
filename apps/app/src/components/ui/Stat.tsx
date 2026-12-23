import { formatMoney, fromMinor, INTL_LOCALE, type Locale } from "@evoly/i18n";
import { Children, type CSSProperties, type ReactNode } from "react";
import { cn } from "./cn";

/**
 * Un indicateur (nouvelle charte, maquette UIUX/appli-charte, « .stat ») : le libellé en 14 px gris, le chiffre en
 * Stack Sans Headline 28 px (graisse 500), puis une ligne en 14 px gris (l'évolution, dont le nombre peut passer en vert
 * foncé, ou un complément). Au téléphone et sur tablette, un encart gris dont le chiffre suit la largeur (« .m-stat »).
 */
export function Stat({
  label,
  value,
  sub,
  subTone = "muted",
  valueTone,
  className,
}: {
  label: string;
  value: ReactNode;
  /** Une ligne sous le chiffre : l'évolution ou un complément. */
  sub?: ReactNode;
  /** Toute la ligne en vert foncé (sinon, seul le nombre balisé par l'appelant l'est). */
  subTone?: "success" | "muted";
  /** Montant retiré (rouge doux) ou net (vert), comme sur la page Finances. */
  valueTone?: "minus" | "success";
  className?: string;
}) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1", className)}>
      {/* un mot plus long que l'encart du téléphone (« Remboursements ») se coupe avec un trait d'union */}
      <p className="text-[0.875rem] hyphens-auto text-ink-soft">{label}</p>
      <p
        className={cn(
          // au téléphone : 28 px, réduits avec la largeur de l'encart sans passer sous 18 px, sans couper un nombre
          // (maquette « .m-stat ») ; sur ordinateur, sur une ligne
          "font-display text-[length:max(1.125rem,min(1.75rem,23.6cqi))] leading-[1.15] font-medium tracking-[-0.01em] [overflow-wrap:normal] tabular-nums lg:text-[1.75rem] lg:whitespace-nowrap",
          valueTone === "minus" && "text-minus",
          valueTone === "success" && "text-success",
        )}
      >
        {value}
      </p>
      {sub ? (
        <p
          className={cn(
            "text-[0.875rem] tabular-nums",
            subTone === "success" ? "text-success" : "text-ink-soft",
          )}
        >
          {sub}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Le montant d'un indicateur (maquette UIUX/appli-charte : « 6 666 € », « −18 € ») : à l'unité, un vrai signe moins ;
 * au téléphone, au-delà de cinq chiffres, la forme courte (« 123 k€ », « 1,2 M€ ») ; le montant exact, au centime,
 * pour les lecteurs d'écran.
 */
export function StatMoney({
  minor,
  currency,
  locale,
}: {
  minor: number;
  currency: string;
  locale: Locale;
}) {
  const sign = minor < 0 ? "\u2212" : "";
  const abs = Math.abs(minor);
  const units = Math.round(fromMinor(abs, currency));
  const whole = sign + formatMoney(abs, currency, locale, { units: true });
  const short =
    units >= 100_000
      ? sign +
        new Intl.NumberFormat(INTL_LOCALE[locale], {
          style: "currency",
          currency,
          notation: "compact",
          maximumFractionDigits: units >= 1_000_000 ? 1 : 0,
        }).format(units)
      : null;
  return (
    <>
      <span aria-hidden="true" className={short ? "max-sm:hidden" : undefined}>
        {whole}
      </span>
      {short ? (
        <span aria-hidden="true" className="sm:hidden">
          {short}
        </span>
      ) : null}
      <span className="sr-only">
        {sign + formatMoney(abs, currency, locale)}
      </span>
    </>
  );
}

/** Le nombre d'une évolution, en vert foncé quand il monte (« .up »). */
export const statUp = (chunks: ReactNode) => (
  <span className="text-success">{chunks}</span>
);

/**
 * La rangée d'indicateurs (« .stats ») : sur ordinateur, des colonnes égales séparées par un filet vertical, 24 px de
 * part et d'autre ; à droite, une colonne facultative un peu plus large (le petit graphique de l'accueil). Au téléphone
 * (deux colonnes) et sur tablette (trois), des encarts gris de 24 px de marge, 16 px entre eux.
 */
export function StatRow({
  label,
  children,
  aside,
  className,
}: {
  label: string;
  children: ReactNode;
  /** La colonne de droite, sur ordinateur seulement. */
  aside?: ReactNode;
  className?: string;
}) {
  // une colonne égale par indicateur montré (les indicateurs conditionnels absents ne comptent pas)
  const count = Children.toArray(children).length;
  return (
    <section
      aria-label={label}
      style={{ "--n": count } as CSSProperties}
      className={cn(
        "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:gap-0",
        aside
          ? "lg:grid-cols-[repeat(var(--n),minmax(0,1fr))_minmax(0,1.3fr)]"
          : "lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]",
        className,
      )}
    >
      {children}
      {aside ? (
        <div className="hidden min-w-0 border-l border-line px-6 lg:block">
          {aside}
        </div>
      ) : null}
    </section>
  );
}

/** Un indicateur dans une rangée : l'encart du téléphone, la colonne à filet de l'ordinateur. */
export function StatCell({
  children,
  phone = true,
  className,
}: {
  children: ReactNode;
  /** Montré au téléphone (l'accueil n'en garde que deux, comme la maquette). */
  phone?: boolean;
  className?: string;
}) {
  return (
    <div
      data-stat=""
      className={cn(
        "evoly-corner @container min-w-0 rounded-[var(--r-xl)] bg-surface-sunken p-6",
        "lg:rounded-none lg:border-l lg:border-line lg:bg-transparent lg:px-6 lg:py-0 lg:first:border-l-0 lg:first:pl-0",
        !phone && "max-sm:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}
