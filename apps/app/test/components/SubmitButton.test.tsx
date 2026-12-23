import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SubmitButton } from "@/components/forms";
import { Fr } from "./intl";

const form = (
  <Fr>
    <form>
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  </Fr>
);

describe("bouton d'envoi des formulaires (SubmitButton)", () => {
  it("inactif dans la page du serveur, actif une fois la page active", () => {
    // l'attribut, pas les classes « disabled:… »
    const html = renderToString(form);
    expect(/<button[^>]*\sdisabled=""/.test(html)).toBe(true);
    // en attente : il garde son dessin (globals.css), sans passer du gris à l'encre à chaque chargement
    expect(/<button[^>]*\sdata-attente=/.test(html)).toBe(true);
    render(form);
    expect(
      (screen.getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(
      screen
        .getByRole("button", { name: "Enregistrer" })
        .hasAttribute("data-attente"),
    ).toBe(false);
  });

  it("pendant un envoi : inactif et gris, sans la marque de l'attente", () => {
    render(
      <Fr>
        <SubmitButton pending>Enregistrer</SubmitButton>
      </Fr>,
    );
    const b = screen.getByRole("button") as HTMLButtonElement;
    expect([b.disabled, b.hasAttribute("data-attente")]).toEqual([true, false]);
  });
});
