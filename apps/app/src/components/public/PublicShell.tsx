import "@evoly/ui/brand-fonts.css";
import "./public.css";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@evoly/i18n";
import { Fragment, type ReactNode } from "react";
import { cn } from "../ui/cn";
import { photoAt } from "@/lib/photoSizes";
import { buyerSiteLink } from "@/lib/siteLinks";
import type { PublicOrganization } from "@/server/publicEvents";
import { onCustomDomain } from "@/server/requestInfo";
import { ticketCopy } from "@/server/ticketDesign/copy";
import { OrgMark } from "./OrgMark";
import { publicTheme, type PublicTheme } from "./publicTheme";
import { brandSocials, SOCIAL_NAMES } from "./socials";

/**
 * Enveloppe des pages publiques (maquette de l'application, « .pub-top » et « .pub-foot ») : en haut, la marque de
 * l'organisation seule, à sa couleur (Evoly n'est que dans le pied de page) ; les réglages de l'Apparence en variables
 * à la racine (RG-BRD-01, RG-BRD-04), texte toujours lisible (RG-UI-01). La page de vente n'a pas de barre en haut au
 * téléphone : son en-tête commence la page (`topBar="desktop"`).
 */
export async function PublicShell({
  org,
  homeHref,
  children,
  theme: given,
  topBar = "always",
  column,
  licence = org.licenceNumbers,
}: {
  org: PublicOrganization;
  homeHref: string;
  children: ReactNode;
  /** Thème déjà calculé avec les images de l'événement (page de vente) ; sinon, celui de la marque. */
  theme?: PublicTheme;
  topBar?: "always" | "desktop";
  /** Page à colonne centrée (page de l'organisation, billets) : sur ordinateur, la barre et le pied prennent ses bords
   * (public.css, « data-col ») au lieu de la largeur de la page de vente. */
  column?: "org" | "billets";
  /** Licences de spectacle (RG-ORG-09) ; sur les pages d'un événement, avec celle du producteur invité (RG-EVT-17). */
  licence?: string | null;
}) {
  const t = await getTranslations("public");
  const locale = (await getLocale()) as Locale;
  const theme = given ?? publicTheme(org.brand);
  const name = org.brand?.displayName ?? org.name;
  // réseaux sociaux et site web de l'organisateur, dans l'ordre de la page Marque
  const socials = brandSocials(org.brand?.socialLinks);
  return (
    <div
      className="pub-page public-scope relative min-h-dvh bg-surface text-ink [font-family:var(--type-body)]"
      {...theme.attrs}
      data-col={column}
    >
      {/* posé à la racine : les variables qui en dérivent (champs, libellés) valent aussi pour le bandeau des cookies et
          les fenêtres ; valeurs sûres (couleurs vérifiées, polices de la liste fermée ou importées par leur identifiant) */}
      <style>{theme.css}</style>
      {theme.backdrop ? (
        <div
          aria-hidden="true"
          className="pub-backdrop"
          style={{
            // floutée : une petite taille suffit
            backgroundImage: `url(${JSON.stringify(photoAt(theme.backdrop, 640))})`,
          }}
        />
      ) : null}
      <div className="relative z-[1] flex min-h-dvh flex-col">
        <header
          className={cn(
            "pub-bar flex min-h-14 items-center justify-between gap-4 px-5 pt-[env(safe-area-inset-top)] shadow-[inset_0_-1px_0_var(--line)] lg:min-h-16 lg:px-[max(3rem,calc((100%-74rem)/2))]",
            topBar === "desktop" && "max-lg:hidden",
          )}
        >
          <Link
            href={homeHref}
            className="flex min-w-0 items-center gap-3 font-medium"
          >
            <OrgMark name={name} logoUrl={org.brand?.logoUrl} />
            <span className="min-w-0 truncate">{name}</span>
          </Link>
        </header>
        <main className="flex-1">{children}</main>
        <footer
          className={cn(
            "pub-bar flex flex-col gap-3 border-t border-line px-5 pt-8 text-sm text-ink-muted lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-4 lg:px-[max(3rem,calc((100%-74rem)/2))] lg:pb-8",
            topBar === "desktop" ? "pb-24" : "pb-8",
          )}
        >
          <p>
            © {new Date().getFullYear()} {name}
            {licence ? (
              <span className="block">
                {ticketCopy(locale).licence}{" "}
                {licence.split(", ").map((n, i) => (
                  <Fragment key={n}>
                    {i ? ", " : null}
                    <span className="whitespace-nowrap">{n}</span>
                  </Fragment>
                ))}
              </span>
            ) : null}
          </p>
          {socials.length ? (
            <nav
              aria-label={t("socials")}
              className="flex flex-wrap gap-x-4 gap-y-2"
            >
              {socials.map(([k, href]) => (
                <a
                  key={k}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-tap font-medium text-ink underline-offset-4 hover:underline"
                >
                  {k === "website" ? t("website") : SOCIAL_NAMES[k]}
                </a>
              ))}
            </nav>
          ) : null}
          {org.showPoweredBy ? (
            <a
              href={buyerSiteLink("mention", locale)}
              // sur le domaine de l'organisateur, un lien vers un autre site : il ne vaut pas recommandation (docs/SEO.md)
              rel={(await onCustomDomain()) ? "nofollow" : undefined}
              className="pub-tap font-medium text-ink"
            >
              {t("poweredBy")}
            </a>
          ) : null}
        </footer>
      </div>
    </div>
  );
}
