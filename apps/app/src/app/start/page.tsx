import { normalizePromotionCode } from "@evoly/core";
import { isLocale } from "@evoly/i18n";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { offerForVisitor, OFFER_COOKIE } from "@/server/promotions";
import { siteOrigin } from "@/server/start/http";
import { QuickStartForm } from "./QuickStartForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("quickstart");
  return { title: t("title") };
}

type Params = Record<string, string | string[] | undefined>;

/** La création rapide du site dans la langue du visiteur (evoly.me/start/, /en/start/…), avec ce que le lien passe. */
function startOfSite(locale: string, params: Params): string {
  const url = new URL(
    isLocale(locale) && locale !== "fr" ? `/${locale}/start/` : "/start/",
    siteOrigin(),
  );
  for (const [k, v] of Object.entries(params))
    if (k !== "offre")
      for (const x of [v].flat())
        if (typeof x === "string") url.searchParams.append(k, x);
  return url.toString();
}

/**
 * US-ONB-03 : la création rapide est la page du site (evoly.me/start/, apps/web). L'ancienne adresse y mène, avec ce
 * que lui passent les annonces et la barre de l'accueil. Seul le visiteur venu par le lien d'une offre commerciale en
 * cours (docs/OFFRES.md, plus proposées depuis le 13 décembre 2026) garde ce formulaire, qui accorde l'offre.
 */
export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const locale = await getLocale();
  // offre de la campagne : dans l'adresse dès l'arrivée (le cookie du proxy n'existe qu'à partir de la page suivante)
  const code = normalizePromotionCode(
    [params.offre].flat()[0] ?? (await cookies()).get(OFFER_COOKIE)?.value,
  );
  const offer = code ? await offerForVisitor(code, locale) : null;
  // sans offre de cette campagne, offerForVisitor donne l'offre publique : elle n'a plus sa place sur /start
  if (!offer || offer.code !== code) redirect(startOfSite(locale, params));
  return <QuickStartForm offer={offer.banner ?? null} />;
}
