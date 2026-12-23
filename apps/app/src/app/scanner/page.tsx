import type { Metadata, Viewport } from "next";
import { palette } from "@evoly/ui";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { env } from "@/lib/env";
import { ScanIcon } from "@/components/scanner/scannerIcons";
import { NIGHT, scanBtn, scanScreen } from "@/components/scanner/scannerStyle";

export const metadata: Metadata = {
  title: "Scanner",
  robots: { index: false, follow: false },
};
// le scanner est toujours de nuit (maquette validée de l'application)
export const viewport: Viewport = {
  themeColor: palette.charbon,
  colorScheme: "dark",
};

export default async function ScannerHome() {
  if ((await headers()).get("x-evoly-scanner") !== "1") notFound();
  const t = await getTranslations("scanner");
  return (
    <main
      style={NIGHT}
      className={`${scanScreen} grid place-items-center px-5 pt-6 pb-24 text-center`}
    >
      <div className="grid w-full max-w-sm justify-items-center gap-8">
        <div className="grid justify-items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-14 place-items-center rounded-[0.375rem] bg-[var(--scan-surface)]"
          >
            <ScanIcon className="size-7" />
          </span>
          <h1 className="font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance">
            {t("homeTitle")}
          </h1>
          <p className="text-[var(--scan-soft)]">{t("homeBody")}</p>
        </div>
        {/* US-SCN-06 : un membre de l'équipe se connecte à l'app, puis ouvre le scanner avec son lien personnel */}
        <a
          href={`${env().NEXT_PUBLIC_APP_URL}/acces-scanner`}
          className={`${scanBtn.secondary} w-full`}
        >
          {t("homeMember")}
        </a>
      </div>
    </main>
  );
}
