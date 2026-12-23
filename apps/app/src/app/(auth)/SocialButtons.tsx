import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import "@/components/connexion/connexion.css";
import { LogoApple } from "@/components/connexion/LogoApple";
import { buttonClass } from "@/components/ui/Button";
import { env } from "@/lib/env";
import { socialSignInAction } from "./actions";

/**
 * Boutons conformes aux consignes de marque de Google et d'Apple (components/connexion/connexion.css) : Google dans
 * son thème neutre, gris comme le bouton secondaire de la maquette, avec le logo « G » officiel (fichier fourni par
 * Google, public/brand/google-g.svg, jamais redessiné ni recoloré) à 10 px du texte ; Apple en noir, avec son logo.
 */
const PROVIDER = { google: "cx-google gap-2.5!", apple: "cx-apple gap-2.5!" };

/** Apple d'abord sur iPhone, iPad et Safari (décision du 20 décembre 2026), Google d'abord ailleurs. */
function appleFirst(ua: string) {
  return (
    /iPhone|iPad|iPod/.test(ua) ||
    (/Safari\//.test(ua) &&
      !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(ua))
  );
}

/**
 * US-AUTH-02 : boutons Google et Apple, en haut du formulaire comme sur la maquette (UIUX/appli-charte), puis « ou »,
 * affichés seulement si leurs identifiants sont configurés.
 */
export async function SocialButtons({ next }: { next?: string | null }) {
  const e = env();
  const providers = [
    ...(e.AUTH_GOOGLE_ID && e.AUTH_GOOGLE_SECRET ? (["google"] as const) : []),
    ...(e.AUTH_APPLE_ID && e.AUTH_APPLE_SECRET ? (["apple"] as const) : []),
  ];
  if (providers.length === 0) return null;
  if (appleFirst((await headers()).get("user-agent") ?? ""))
    providers.reverse();
  const t = await getTranslations("auth");
  return (
    <>
      <div className="grid gap-3">
        {providers.map((p) => (
          <form key={p} action={socialSignInAction.bind(null, p, next ?? null)}>
            <button
              type="submit"
              className={buttonClass(
                "secondary",
                "lg",
                `w-full ${PROVIDER[p]}`,
              )}
            >
              {p === "google" ? (
                <span
                  aria-hidden="true"
                  data-google-logo
                  className="size-[18px] shrink-0 bg-[url('/brand/google-g.svg')] bg-contain bg-center bg-no-repeat"
                />
              ) : (
                <LogoApple className="-mt-[3px] h-[19px] w-auto shrink-0" />
              )}
              {t(p === "google" ? "continueWithGoogle" : "continueWithApple")}
            </button>
          </form>
        ))}
      </div>
      <p className="cx-ou">{t("or")}</p>
    </>
  );
}
