import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PasswordInput } from "@/app/(auth)/PasswordInput";
import { CadreCompte } from "@/components/connexion/CadreCompte";
import { PanneauConnexion } from "@/components/connexion/PanneauConnexion";
import { prenomDe } from "@/components/connexion/prenom";
import { Fr } from "./intl";

// connexion, nouvelle charte : l'éventail de billets (maquette UIUX/connexion) et le champ du mot de passe
const panneau = (bande = false, champs?: ReactNode) =>
  render(
    <Fr>
      <PanneauConnexion site="https://evoly.example" bande={bande} />
      <main>{champs}</main>
    </Fr>,
  );
/** Le nom écrit sur le billet de devant, dans son dernier champ (« Organisé par »). */
const nom = () =>
  document.querySelector(".is-concert .cx-billet-champs > div:last-child b")!
    .textContent;

describe("panneau de la connexion : l'éventail de billets", () => {
  afterEach(() => vi.useRealTimers());

  it("la phrase, le logo vers le site et cinq billets de décor, celui de devant au nom d'un organisateur", () => {
    const { container } = panneau();
    const cadre = container.firstElementChild!;
    expect(cadre.className).toContain("cx-panneau");
    expect(cadre.className).not.toContain("is-bande");
    expect(screen.getByText("Votre public vous attend.").tagName).toBe("P");
    expect(
      screen.getByRole("link", { name: "Evoly" }).getAttribute("href"),
    ).toBe("https://evoly.example");
    const eventail = container.querySelector(".cx-eventail")!;
    expect(eventail.getAttribute("aria-hidden")).toBe("true");
    // le prénom tapé s'y écrit : tout l'éventail reste hors des sessions enregistrées (docs/TRACKING.md)
    expect(eventail.className).toContain("ph-no-capture");
    expect(eventail.querySelectorAll(".cx-billet")).toHaveLength(5);
    expect(eventail.querySelectorAll(".cx-billet-qr")).toHaveLength(5);
    const devant = eventail.querySelector(".is-concert")!;
    expect(devant.textContent).toContain("Concert acoustique");
    expect(devant.textContent).toContain("Organisé parLéa Martin");
    expect(devant.textContent).not.toContain("Titulaire");
    expect(eventail.querySelector(".is-comedy")!.textContent).toContain(
      "TitulaireChloé Roy",
    );
    // rien ne tourne en boucle : plus de bouton pause
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("au téléphone : le bandeau, trois billets, sans leur QR code", () => {
    const { container } = panneau(true);
    expect(container.firstElementChild!.className).toContain("is-bande");
    expect(container.querySelectorAll(".cx-billet")).toHaveLength(3);
    expect(container.querySelector(".cx-billet-qr")).toBeNull();
  });

  it("le prénom tapé s'écrit sur le billet de devant ; une boîte partagée ou une adresse vide y laisse l'exemple", () => {
    panneau(
      false,
      <>
        <input type="email" aria-label="Adresse" />
        <input type="password" aria-label="Mot de passe" />
      </>,
    );
    const adresse = screen.getByLabelText("Adresse");
    expect(nom()).toBe("Léa Martin");
    fireEvent.input(adresse, { target: { value: "camille.dupont@ex" } });
    expect(nom()).toBe("Camille");
    fireEvent.input(adresse, { target: { value: "tresorerie@exemple.be" } });
    expect(nom()).toBe("Léa Martin");
    fireEvent.input(adresse, { target: { value: "" } });
    expect(nom()).toBe("Léa Martin");
    // le mot de passe n'est jamais lu
    fireEvent.input(screen.getByLabelText("Mot de passe"), {
      target: { value: "camille" },
    });
    expect(nom()).toBe("Léa Martin");
  });

  it("à l'inscription : l'adresse reçue du site, puis le nom, qui passe avant elle", () => {
    panneau(
      false,
      <>
        <input name="name" aria-label="Nom" />
        <input type="email" defaultValue="sofia.ricci@exemple.it" />
        <textarea aria-label="Message" />
      </>,
    );
    expect(nom()).toBe("Sofia");
    fireEvent.input(screen.getByLabelText("Nom"), {
      target: { value: "  Inès de la Fontaine" },
    });
    expect(nom()).toBe("Inès");
    fireEvent.input(screen.getByLabelText("Message"), {
      target: { value: "Paul" },
    });
    expect(nom()).toBe("Inès");
    fireEvent.input(screen.getByLabelText("Nom"), { target: { value: " " } });
    expect(nom()).toBe("Sofia");
  });

  it("un champ qui reçoit le focus ouvre un peu plus l'éventail, qui revient aussitôt", () => {
    vi.useFakeTimers();
    const { container, unmount } = panneau(
      false,
      <>
        <input type="email" aria-label="Adresse" />
        <button type="button">Se connecter</button>
      </>,
    );
    const eventail = container.querySelector<HTMLElement>(".cx-eventail")!;
    const ouverture = () => eventail.style.getPropertyValue("--p");
    fireEvent.focusIn(screen.getByRole("button"));
    expect(ouverture()).toBe("");
    fireEvent.focusIn(screen.getByLabelText("Adresse"));
    expect(ouverture()).toBe("1.1");
    vi.advanceTimersByTime(260);
    expect(ouverture()).toBe("");
    // plus rien n'écoute une fois le panneau parti
    unmount();
    fireEvent.focusIn(document.body);
    expect(ouverture()).toBe("");
  });
});

describe("prénom tiré d'une adresse", () => {
  it.each([
    ["camille.dupont@exemple.be", "Camille"],
    ["Camille_Dupont@exemple.be", "Camille"],
    ["élodie.durand@exemple.fr", "Élodie"],
    ["bjorn.nilsen@exemple.no", "Bjorn"],
    ["christophe-martin", "Christophe"],
    ["camille.de.ryck@exemple.be", "Camille"],
  ])("%s : %s", (adresse, attendu) => {
    expect(prenomDe(adresse)).toBe(attendu);
  });

  it.each([
    "",
    "@exemple.be",
    "c",
    "c.dupont@exemple.be",
    "cdupont@exemple.be",
    "camille@exemple.be",
    "camilledupont@exemple.be",
    "lea22@exemple.be",
    "jm.dupont@exemple.be",
    "info@exemple.be",
    "contact.bal@exemple.be",
    "les.amis@exemple.be",
    "van.damme@exemple.be",
    "madame.dupont@exemple.be",
    "penningmeester@exemple.be",
    "festivaldesarts2027@exemple.be",
    "1234@exemple.be",
  ])("« %s » ne dit pas de prénom", (adresse) => {
    expect(prenomDe(adresse)).toBe("");
  });
});

describe("champ du mot de passe", () => {
  it("« Afficher » montre ce qui est tapé, « Masquer » le cache ; le champ garde son nom et son état", () => {
    render(
      <Fr>
        <label htmlFor="mdp">Mot de passe</label>
        <PasswordInput id="mdp" name="password" invalid />
      </Fr>,
    );
    const champ = screen.getByLabelText("Mot de passe") as HTMLInputElement;
    expect(champ.type).toBe("password");
    expect(champ.name).toBe("password");
    expect(champ.getAttribute("aria-invalid")).toBe("true");
    const bouton = screen.getByRole("button", { name: "Afficher" });
    expect(bouton.getAttribute("aria-controls")).toBe("mdp");
    fireEvent.click(bouton);
    expect(champ.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Masquer" }));
    expect(champ.type).toBe("password");
  });

  it("sans erreur, le champ n'est pas marqué invalide", () => {
    render(
      <Fr>
        <label htmlFor="mdp2">Mot de passe</label>
        <PasswordInput id="mdp2" name="password" />
      </Fr>,
    );
    expect(
      screen.getByLabelText("Mot de passe").hasAttribute("aria-invalid"),
    ).toBe(false);
  });
});

describe("cadre du compte", () => {
  it("le retour à gauche, le logo au milieu, la langue à droite, puis la colonne", () => {
    render(
      <CadreCompte gauche={<a href="/">Retour</a>} droite={<span>Langue</span>}>
        <h1>Sécurité du compte</h1>
      </CadreCompte>,
    );
    const haut = screen.getByRole("banner");
    expect(haut.textContent).toBe("RetourLangue");
    // le logo tout à l'encre, anneau compris, comme la maquette « Sécurité du compte »
    expect(
      screen.getByRole("img", { name: "Evoly" }).getAttribute("class"),
    ).toContain("[--logo-anneau:currentColor]");
    expect(screen.getByRole("main").contains(screen.getByRole("heading"))).toBe(
      true,
    );
  });
});
