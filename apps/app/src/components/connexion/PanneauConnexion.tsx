"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Logo } from "@/components/Brand";
import { Picto } from "@/components/ui/Picto";
import { cn } from "@/components/ui/cn";
import { useHydrated } from "@/components/useHydrated";
import "./connexion.css";

/**
 * Le panneau A de la connexion (maquette UIUX/appli-charte, validé le 22 décembre 2026, provisoire) : l'encre, le nuage
 * de « + » rose qui scintille, le logo et l'accroche. Un décor sans logique, à part le bouton pause : pour le changer,
 * on remplace ce composant sans toucher aux formulaires. `bande` : sa forme du téléphone, en haut de la connexion.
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
  const [paused, setPaused] = useState(false);
  const ready = useHydrated();
  const format = bande ? "telephone" : "ordinateur";
  return (
    <div
      className={cn(
        "cx-panneau",
        bande && "is-bande",
        paused && "is-paused",
        className,
      )}
    >
      <div className="cx-nuage" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- dessins fixes, sans redimensionnement */}
        <img src={`/connexion/nuage-${format}-1.svg`} alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element -- dessins fixes, sans redimensionnement */}
        <img src={`/connexion/nuage-${format}-2.svg`} alt="" />
      </div>
      {/* cible de 24 px au moins : la zone du lien déborde du logo, une marge négative la compense */}
      <a
        href={site}
        className="relative z-[2] -my-[0.1375rem] inline-flex min-h-6 items-center self-start rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)]"
      >
        <Logo
          className={cn(
            "h-auto text-white",
            bande ? "w-[5.5rem]" : "w-[6.5rem]",
          )}
        />
      </a>
      <p className="cx-accroche relative z-[2]">
        {t.rich("panelTagline", { muted: (c) => <span>{c}</span> })}
      </p>
      <button
        type="button"
        className="cx-pause"
        disabled={!ready}
        aria-label={t(paused ? "playAnimation" : "pauseAnimation")}
        onClick={() => setPaused((p) => !p)}
      >
        <Picto name={paused ? "i-play" : "i-pause"} className="size-4" />
      </button>
    </div>
  );
}
