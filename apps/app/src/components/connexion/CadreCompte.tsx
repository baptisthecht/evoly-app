import type { ReactNode } from "react";
import { Logo } from "@/components/Brand";
import { cn } from "@/components/ui/cn";

/**
 * Le cadre des écrans du compte hors de l'espace organisateur (maquette UIUX/appli-charte, « Sécurité du compte ») :
 * une barre en haut (à gauche un retour, le logo au milieu, à droite la langue), puis une colonne de 32 rem au milieu.
 * Les écrans voisins sans maquette le reprennent : la création de l'organisation, l'invitation, l'espace des
 * acheteurs.
 */
export function CadreCompte({
  gauche,
  droite,
  children,
  className,
}: {
  gauche?: ReactNode;
  droite?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="min-h-dvh">
      <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 px-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-5 sm:px-6">
        <div className="justify-self-start">{gauche}</div>
        {/* maquette « Sécurité du compte » : le logo tout à l'encre, anneau compris (le cadre des petites pages,
            comme « Mes billets », garde l'anneau rose vif) */}
        <Logo className="h-auto w-[5.5rem] text-ink [--logo-anneau:currentColor]" />
        <div className="justify-self-end">{droite}</div>
      </header>
      <main
        className={cn(
          "mx-auto w-full max-w-[32rem] px-5 pt-3 pb-16 sm:px-0 sm:pt-8",
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}
