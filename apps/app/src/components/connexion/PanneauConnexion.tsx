import { useTranslations } from "next-intl";
import { Logo } from "@/components/Brand";
import { cn } from "@/components/ui/cn";
import "./connexion.css";
import { Eventail } from "./Eventail";

/**
 * Le panneau de la connexion (maquette UIUX/connexion, « L'éventail », choisi par le porteur le 23 décembre 2026) : le
 * logo, une phrase et les billets de l'image de partage d'evoly.me, en éventail. Ils s'ouvrent une fois à l'arrivée, puis
 * répondent à ce que l'on fait dans le formulaire ; rien ne tourne en boucle. Le formulaire n'en sait rien : pour changer
 * le panneau, on ne touche qu'à ce dossier. `bande` : sa forme du téléphone, en haut de la connexion.
 */
export function PanneauConnexion({
  site,
  bande = false,
  className,
}: {
  /** Adresse du site d'Evoly, où mène le logo. */
  site: string;
  bande?: boolean;
  className?: string;
}) {
  const t = useTranslations("auth");
  return (
    <div className={cn("cx-panneau", bande && "is-bande", className)}>
      {/* cible de 24 px au moins : la zone du lien déborde du logo, une marge négative la compense */}
      <a
        href={site}
        className="relative z-[2] -my-[0.1375rem] inline-flex min-h-6 items-center self-start rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)]"
      >
        <Logo
          className={cn("h-auto text-ink", bande ? "w-[5.5rem]" : "w-[6.5rem]")}
        />
      </a>
      <p className="cx-accroche relative z-[2]">{t("panelTagline")}</p>
      <Eventail bande={bande} />
    </div>
  );
}
