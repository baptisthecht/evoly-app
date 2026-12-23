"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { prenomDe } from "./prenom";

/*
 * Ce qui répond au formulaire dans l'éventail de la connexion, sans que le formulaire le sache : le panneau écoute la
 * page. Rien ne sort d'ici : le nom est écrit sur un billet de décor, jamais envoyé, et « ph-no-capture » garde tout
 * l'éventail hors des sessions enregistrées (docs/TRACKING.md).
 */

/** L'éventail : il s'ouvre un peu plus, puis revient, quand un champ du formulaire reçoit le focus. */
export function Ouverture({ children }: { children: ReactNode }) {
  const eventail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let retour: ReturnType<typeof setTimeout> | undefined;
    const ouvrir = (e: FocusEvent) => {
      const el = eventail.current;
      if (!el || !(e.target instanceof HTMLInputElement)) return;
      el.style.setProperty("--p", "1.1");
      clearTimeout(retour);
      retour = setTimeout(() => el.style.removeProperty("--p"), 260);
    };
    document.addEventListener("focusin", ouvrir);
    return () => {
      document.removeEventListener("focusin", ouvrir);
      clearTimeout(retour);
    };
  }, []);
  return (
    <div
      ref={eventail}
      className="cx-eventail ph-no-capture"
      aria-hidden="true"
    >
      {children}
    </div>
  );
}

/**
 * Le nom du billet de devant : le prénom que l'on tape (le premier mot de « Votre nom » à l'inscription, sinon celui que
 * dit l'adresse), ou l'exemple tant qu'il n'y a rien à lire.
 */
export function NomSaisi({ exemple }: { exemple: string }) {
  const [nom, setNom] = useState("");
  useEffect(() => {
    const lu = { nom: "", adresse: "" };
    const lire = (champ: EventTarget | null) => {
      if (!(champ instanceof HTMLInputElement)) return;
      if (champ.name === "name") lu.nom = champ.value.trim().split(/\s+/)[0]!;
      else if (champ.type === "email") lu.adresse = champ.value;
      else return;
      setNom(lu.nom || prenomDe(lu.adresse));
    };
    // ce qui était déjà là : une adresse reçue du site, une saisie faite avant que la page soit active
    document
      .querySelectorAll('main input[name="name"], main input[type="email"]')
      .forEach(lire);
    const saisie = (e: Event) => lire(e.target);
    document.addEventListener("input", saisie);
    return () => document.removeEventListener("input", saisie);
  }, []);
  return <>{nom || exemple}</>;
}
