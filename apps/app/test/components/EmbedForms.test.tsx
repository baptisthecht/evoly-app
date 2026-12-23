import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RemoveOrigin } from "@/app/o/[orgSlug]/events/[eventId]/diffusion/EmbedForms";
import { Fr } from "./intl";

vi.mock("@/app/o/[orgSlug]/events/actions", () => ({
  addEmbedOriginAction: vi.fn(),
  removeEmbedOriginAction: vi.fn(),
}));

describe("diffusion : retirer un site autorisé (garde d'envoi)", () => {
  it("« Retirer » inactif dans la page du serveur, actif une fois la page active", () => {
    const el = (
      <Fr>
        <RemoveOrigin
          orgSlug="club"
          eventId="e1"
          origin="monclub.be"
          label="Retirer"
        />
      </Fr>
    );
    // l'attribut, pas les classes « disabled:… »
    expect(/<button[^>]*\sdisabled=""/.test(renderToString(el))).toBe(true);
    render(el);
    expect(
      (screen.getByRole("button", { name: "Retirer" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
});
