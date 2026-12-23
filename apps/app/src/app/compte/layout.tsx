import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CadreCompte } from "@/components/connexion/CadreCompte";
import { LIEN } from "@/components/connexion/liens";
import { Picto } from "@/components/ui/Picto";
import { cn } from "@/components/ui/cn";

/** Le compte : le cadre de la maquette « Sécurité du compte » (UIUX/appli-charte), un retour en haut à gauche. */
export default async function Layout({ children }: { children: ReactNode }) {
  const t = await getTranslations("twoFactor");
  return (
    <CadreCompte
      gauche={
        <Link
          href="/"
          className={cn(LIEN, "inline-flex min-h-6 items-center gap-1 text-sm")}
        >
          <Picto name="i-back" className="size-4" />
          {t("back")}
        </Link>
      }
    >
      {children}
    </CadreCompte>
  );
}
