import type { ReactNode } from "react";
import { CadreCompte } from "@/components/connexion/CadreCompte";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { requireUser } from "@/server/session";
import { IdentifyVisitor } from "@/components/tracking/IdentifyVisitor";

/** Création de l'organisation : le cadre du compte (logo en haut, colonne de 32 rem), voisin de l'inscription. */
export default async function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireUser();
  return (
    <CadreCompte droite={<LocaleSwitch look="select" />}>
      <IdentifyVisitor id={session.user.id} />
      {children}
    </CadreCompte>
  );
}
