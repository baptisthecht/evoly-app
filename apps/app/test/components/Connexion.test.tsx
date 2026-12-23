import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PasswordInput } from "@/app/(auth)/PasswordInput";
import { CadreCompte } from "@/components/connexion/CadreCompte";
import { PanneauConnexion } from "@/components/connexion/PanneauConnexion";
import { Fr } from "./intl";

// connexion, nouvelle charte (maquette UIUX/appli-charte) : le panneau A et le champ du mot de passe
describe("panneau A de la connexion", () => {
  it("l'accroche, le logo vers le site et le bouton pause, qui arrête le nuage et le relance", () => {
    const { container } = render(
      <Fr>
        <PanneauConnexion site="https://evoly.example" />
      </Fr>,
    );
    const panneau = container.firstElementChild!;
    expect(panneau.className).toContain("cx-panneau");
    expect(panneau.className).not.toContain("is-bande");
    expect(screen.getByText(/Votre prochain souvenir/).textContent).toBe(
      "Votre prochain souvenir vous attend.",
    );
    expect(screen.getByText("vous attend").tagName).toBe("SPAN");
    expect(
      screen.getByRole("link", { name: "Evoly" }).getAttribute("href"),
    ).toBe("https://evoly.example");
    // deux moitiés du nuage, décoratives, dessinées pour l'ordinateur
    const images = container.querySelectorAll(".cx-nuage img");
    expect([...images].map((i) => i.getAttribute("src"))).toEqual([
      "/connexion/nuage-ordinateur-1.svg",
      "/connexion/nuage-ordinateur-2.svg",
    ]);
    expect(
      container.querySelector(".cx-nuage")!.getAttribute("aria-hidden"),
    ).toBe("true");
    fireEvent.click(
      screen.getByRole("button", { name: "Mettre en pause l’animation" }),
    );
    expect(panneau.className).toContain("is-paused");
    fireEvent.click(
      screen.getByRole("button", { name: "Relancer l’animation" }),
    );
    expect(panneau.className).not.toContain("is-paused");
  });

  it("au téléphone : le bandeau et les dessins du téléphone", () => {
    const { container } = render(
      <Fr>
        <PanneauConnexion site="https://evoly.example" bande />
      </Fr>,
    );
    expect(container.firstElementChild!.className).toContain("is-bande");
    expect(container.querySelector(".cx-nuage img")!.getAttribute("src")).toBe(
      "/connexion/nuage-telephone-1.svg",
    );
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
