import type { ReactNode } from "react";
import { CadreCompte } from "@/components/connexion/CadreCompte";
import { LocaleSwitch } from "@/components/LocaleSwitch";

/** Invitation dans une équipe : le cadre du compte (logo en haut, colonne de 32 rem). */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <CadreCompte droite={<LocaleSwitch look="select" />}>
      {children}
    </CadreCompte>
  );
}
