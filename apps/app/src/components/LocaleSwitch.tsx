import { LOCALE_NAMES, LOCALES, type Locale } from "@evoly/i18n";
import { getLocale } from "next-intl/server";
import { setLocaleAction } from "@/app/(auth)/actions";
import { cn } from "./ui/cn";

/**
 * Choix de la langue, mémorisé (section 7.3) : menu déroulant compact, qui fonctionne sans JavaScript.
 * Couleurs de texte explicites : le sélecteur peut être placé dans une zone sombre (contraste WCAG AA).
 */
/**
 * align : bord du sélecteur sur lequel s'aligne la liste (« end » par défaut, pour un sélecteur placé à droite) ;
 * direction : sens d'ouverture (« up » pour un sélecteur placé en bas d'une barre latérale) ;
 * look : « select », la petite liste de la charte (34 px, le nom de la langue en entier), sur les écrans de connexion.
 */
export async function LocaleSwitch({
  className,
  align = "end",
  direction = "down",
  look = "pill",
}: {
  className?: string;
  align?: "start" | "end";
  direction?: "down" | "up";
  look?: "pill" | "select";
}) {
  const current = (await getLocale()) as Locale;
  return (
    <details className={cn("group relative", className)}>
      <summary
        className={
          look === "select"
            ? "flex h-[var(--h-s)] cursor-pointer list-none items-center gap-2 rounded-[var(--r-md)] border border-[var(--field-line)] bg-surface pr-2.5 pl-3 text-sm text-ink transition-[border-color] hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)] [&::-webkit-details-marker]:hidden"
            : "flex h-9 cursor-pointer list-none items-center gap-1 rounded-full bg-surface-sunken px-3 font-label text-xs font-bold uppercase text-ink [&::-webkit-details-marker]:hidden"
        }
        aria-label={LOCALE_NAMES[current]}
      >
        {look === "select" ? LOCALE_NAMES[current] : current}
        <svg
          viewBox="0 0 12 12"
          className={cn(
            "transition-transform group-open:rotate-180",
            look === "select" ? "size-3.5 text-ink-muted" : "size-3",
          )}
          aria-hidden="true"
        >
          <path
            d="M2.5 4.5 6 8l3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </summary>
      <form
        action={setLocaleAction}
        className={cn(
          "absolute z-50 grid min-w-40 gap-1 rounded-lg bg-surface-raised p-2 text-ink shadow-lg ring-1 ring-line",
          align === "start" ? "left-0" : "right-0",
          direction === "up" ? "bottom-full mb-2" : "top-full mt-2",
        )}
      >
        {LOCALES.map((l) => (
          <button
            key={l}
            name="locale"
            value={l}
            lang={l}
            aria-pressed={current === l}
            className={cn(
              "min-h-10 rounded-md px-3 text-left text-sm",
              current === l
                ? "bg-surface-inverse font-semibold text-ink-inverse"
                : "hover:bg-surface-sunken",
            )}
          >
            {LOCALE_NAMES[l]}
          </button>
        ))}
      </form>
    </details>
  );
}
