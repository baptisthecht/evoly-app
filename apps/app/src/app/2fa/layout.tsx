import type { ReactNode } from "react";
import { CadreConnexion } from "@/components/connexion/CadreConnexion";

/** Double authentification : le cadre des écrans de connexion (panneau A, components/connexion). */
export default function Layout({ children }: { children: ReactNode }) {
  return <CadreConnexion>{children}</CadreConnexion>;
}
