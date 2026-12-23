import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { env } from "@/lib/env";
import { SHARE_VERSION } from "./shareVersion";

/**
 * L'aperçu du lien quand quelqu'un partage la connexion ou l'inscription (Facebook, Messenger, WhatsApp) : la promesse
 * et l'image du site, au lieu de « Connexion - Evoly » sans image (RG-AUTH-14). Les images sont celles du site
 * (apps/web/static/og), copiées dans public/partage ; leur empreinte dans l'adresse fait relire une image changée aux
 * réseaux, qui gardent la précédente par adresse.
 */
export async function sharePreview(title: string): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations("auth"), getLocale()]);
  const share = { title: t("shareTitle"), description: t("shareDescription") };
  const url = new URL(
    `/partage/${locale}.jpg?v=${SHARE_VERSION}`,
    env().NEXT_PUBLIC_APP_URL,
  ).toString();
  return {
    title,
    description: share.description,
    openGraph: {
      type: "website",
      siteName: "Evoly",
      ...share,
      images: [{ url, width: 1200, height: 630, alt: share.title }],
    },
    twitter: { card: "summary_large_image", ...share, images: [url] },
  };
}
