import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Logo } from "@/components/Brand";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { CookieSettingsButton } from "@/components/tracking/CookieSettingsButton";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { LIEN, siteUrl } from "./liens";
import { PanneauConnexion } from "./PanneauConnexion";

/**
 * Le cadre des écrans de connexion (maquette UIUX/appli-charte, « Connexion ») : sur un ordinateur, le panneau à
 * gauche, sur 37,5 rem, et la colonne du formulaire ; au téléphone, la colonne seule (chaque écran pose son haut,
 * `HautConnexion`). Les liens légaux restent visibles là où l'on se connecte, y compris avec Google.
 */
export async function CadreConnexion({ children }: { children: ReactNode }) {
  const l = await getTranslations("legalLinks");
  const site = siteUrl();
  // 24 px à toucher au téléphone, sans déplacer ce qui les entoure
  const legal = cn(LIEN, "-my-0.5 inline-flex min-h-6 items-center");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,37.5rem)_minmax(30rem,1fr)]">
      <aside className="sticky top-0 hidden h-dvh lg:block">
        <PanneauConnexion site={site} className="h-full" />
      </aside>
      <main className="flex min-w-0 flex-col pb-[max(env(safe-area-inset-bottom),1.5rem)] lg:px-10 lg:pt-6 lg:pb-6">
        {children}
        <footer className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 text-sm text-ink-muted lg:px-0">
          <LocaleSwitch look="select" direction="up" className="lg:hidden" />
          <nav
            aria-label={l("label")}
            className="flex flex-wrap justify-center gap-x-5 gap-y-1"
          >
            <a href={`${site}/privacy/`} className={legal}>
              {l("privacy")}
            </a>
            <a href={`${site}/cgu/`} className={legal}>
              {l("terms")}
            </a>
            <CookieSettingsButton className={legal} />
          </nav>
        </footer>
      </main>
    </div>
  );
}

/**
 * Le haut d'un écran de connexion. Sur un ordinateur : la langue à gauche, le lien vers l'autre écran à droite
 * (« Pas encore de compte ? Créer mon compte »). Au téléphone : le bandeau du panneau (`bande`, la connexion seule),
 * ou la barre du logo et du lien.
 */
export async function HautConnexion({
  vers,
  bande = false,
}: {
  vers?: "login" | "register";
  bande?: boolean;
}) {
  const t = await getTranslations("auth");
  const site = siteUrl();
  const label = vers ? t(vers === "register" ? "register" : "login") : null;
  const href = vers === "register" ? "/register" : "/login";
  return (
    <>
      <div className="hidden min-h-[var(--h-s)] items-center gap-3 lg:flex">
        <LocaleSwitch look="select" align="start" />
        <span className="flex-1" />
        {vers ? (
          <>
            {/* la question part quand la colonne est étroite (jusqu'à 1 152 px) : le bouton suffit, sur une ligne */}
            <span className="text-sm text-ink-muted max-[72rem]:hidden">
              {t(vers === "register" ? "noAccount" : "haveAccount")}
            </span>
            <ButtonLink
              href={href}
              variant="secondary"
              size="sm"
              className="whitespace-nowrap"
            >
              {label}
            </ButtonLink>
          </>
        ) : null}
      </div>
      {bande ? (
        <div className="lg:hidden">
          <PanneauConnexion site={site} bande />
        </div>
      ) : (
        <div className="flex min-h-14 items-center justify-between gap-4 px-5 pt-[env(safe-area-inset-top)] lg:hidden">
          <a
            href={site}
            className="-my-1 inline-flex min-h-6 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)]"
          >
            <Logo className="h-auto w-[5.5rem] text-ink" />
          </a>
          {vers ? (
            <Link href={href} className={cn(LIEN, "text-sm")}>
              {label}
            </Link>
          ) : null}
        </div>
      )}
    </>
  );
}

/** La colonne du formulaire : 25 rem, au milieu de la place qui reste sur un ordinateur. */
export function CorpsConnexion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[25rem] px-5 pt-6 sm:px-0 lg:my-auto",
        className,
      )}
    >
      {children}
    </div>
  );
}
