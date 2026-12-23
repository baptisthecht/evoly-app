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
    expect(/<button[^>]*\sdisabled=""/.test(renderToString(form))).toBe(true);
    render(form);
    expect(
      (screen.getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
});
