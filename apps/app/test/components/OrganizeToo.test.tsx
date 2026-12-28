import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { justBought, OrganizeToo } from "@/components/public/OrganizeToo";
import { Fr } from "./intl";

const t = fr.orders;
const START =
  "https://evoly.me/start/?utm_source=billets&utm_medium=referral&utm_campaign=confirmation";

describe("« Vous organisez aussi ? », après une commande (RG-BRD-08)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://evoly.me");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("juste après l'achat : la carte, une phrase et un bouton vers la création rapide", () => {
    render(
      <Fr>
        <OrganizeToo recent />
      </Fr>,
    );
    const card = screen.getByRole("complementary", { name: t.organizeTitle });
    expect(card.textContent).toContain(t.organizeBody);
    const button = screen.getByRole("link", { name: t.organizeButton });
    expect(button.getAttribute("href")).toBe(START);
  });

  it("la page rouverte plus tard : une ligne, avec le même lien", () => {
    const { container } = render(
      <Fr>
        <OrganizeToo recent={false} />
      </Fr>,
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(container.textContent).toBe(
      t.organizeLine.replace(/<\/?link>/g, ""),
    );
    const link = screen.getByRole("link", { name: "Créez votre billetterie" });
    expect(link.getAttribute("href")).toBe(START);
  });

  it("« juste après » dure une demi-heure ; une commande sans date de paiement n'en est pas une", () => {
    const paid = new Date("2027-01-09T20:00:00Z");
    const after = (minutes: number) =>
      new Date(paid.getTime() + minutes * 60_000);
    expect(justBought(paid, after(0))).toBe(true);
    expect(justBought(paid, after(29))).toBe(true);
    expect(justBought(paid, after(30))).toBe(false);
    expect(justBought(null, after(0))).toBe(false);
  });
});
