import type { ReactNode } from "react";
import { Logo } from "@/components/Brand";
import { cn } from "@/components/ui/cn";

/**
 * Le cadre des petites pages ouvertes depuis un e-mail (espace des acheteurs, liste d'attente, alerte, rappel,
 * désinscription, page d'un ambassadeur) : la barre du téléphone de la maquette « Mes billets » (UIUX/appli-charte :
 * le logo à gauche, une action à droite), puis une colonne au milieu, de 25 rem pour un formulaire, de 40 rem pour une
 * liste.
 */
export function CadreSimple({
  droite,
  large,
  children,
}: {
  droite?: ReactNode;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="flex min-h-14 items-center justify-between gap-4 px-5 pt-[env(safe-area-inset-top)] sm:min-h-16 sm:px-6">
        <Logo className="h-auto w-20 text-ink" />
        {droite}
      </header>
      <main
        className={cn(
          "mx-auto w-full px-5 pt-10 pb-16",
          large ? "max-w-[42.5rem]" : "max-w-[27.5rem]",
        )}
      >
        {children}
      </main>
    </div>
  );
}
