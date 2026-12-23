import type { ReactNode } from "react";
import { CadreConnexion } from "@/components/connexion/CadreConnexion";

/** Connexion, inscription et mot de passe : le cadre du panneau A (components/connexion). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <CadreConnexion>{children}</CadreConnexion>;
}
