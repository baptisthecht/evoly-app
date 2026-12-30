import "@evoly/ui/fonts.css";
import "./globals.css";
import type { Locale } from "@evoly/i18n";
import { charte } from "@evoly/ui";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { PreparePages } from "@/components/shell/PreparePages";
import { Tracking } from "@/components/tracking/Tracking";
import { browserTexts } from "@/i18n/browser";
import { visitedArea } from "@/i18n/request";
import { isAppHost } from "@/lib/pwa";

const BASE: Metadata = {
  title: { default: "Evoly", template: "%s - Evoly" },
  description: "Votre prochain souvenir vous attend.",
  robots: { index: false, follow: false },
};

/** Sur app.evoly.me seulement : application installable (manifeste, réglages iPhone). Jamais sur les billetteries. */
export async function generateMetadata(): Promise<Metadata> {
  if (!(await isAppHost())) return BASE;
  return {
    ...BASE,
    manifest: "/app.webmanifest",
    appleWebApp: { capable: true, title: "Evoly", statusBarStyle: "black" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: charte.blanc },
    { media: "(prefers-color-scheme: dark)", color: charte.encre },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [locale, area, appHost] = await Promise.all([
    getLocale(),
    visitedArea(),
    isAppHost(),
  ]);
  return (
    <html lang={locale} className={appHost ? "app-host" : undefined}>
      <body className="min-h-dvh">
        <NextIntlClientProvider
          locale={locale}
          messages={browserTexts(locale as Locale, area)}
        >
          {/* sur app.evoly.me seulement : jamais sur les billetteries des organisateurs ; avant la page : au clavier et
              au lecteur d'écran, le bandeau des cookies vient en premier */}
          {appHost && <Tracking />}
          {children}
        </NextIntlClientProvider>
        {/* pas au scanner, qui marche sans réseau et n'a qu'un écran */}
        {area !== "scanner" && <PreparePages />}
        {appHost && <PwaRegister />}
      </body>
    </html>
  );
}
