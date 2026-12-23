import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { paceBadgeTone } from "@/components/events/paceTone";
import { TicketsSpark } from "@/components/events/overview/Widgets";
import { Input } from "@/components/ui/Field";

// Relecture d'ensemble de la nuit du 23 décembre 2026, sur l'espace organisateur (docs/DECISIONS.md)
describe("relecture d'ensemble", () => {
  it("un champ au focus, au clavier comme au clic : bordure de 2 px (encre, rouge en erreur), sans anneau décalé", () => {
    render(<Input aria-label="Nom" aria-invalid="true" />);
    const classes = screen.getByRole("textbox", { name: "Nom" }).className;
    expect(classes).toContain(
      "focus:shadow-[inset_0_0_0_1px_var(--color-ink)]",
    );
    expect(classes).toContain(
      "aria-[invalid=true]:focus:shadow-[inset_0_0_0_1px_var(--color-danger)]",
    );
    expect(classes).toContain("focus-visible:outline-hidden");
    expect(classes).not.toContain("outline-offset-3");
    // le texte indicatif suit le jeton --placeholder, au gris du texte secondaire (maquette, 7,5:1)
    expect(classes).toContain("placeholder:text-[var(--placeholder)]");
  });

  it("un champ en lecture seule garde sa valeur en encre sur blanc, sous le filet clair des cartes (maquette)", () => {
    render(
      <Input aria-label="Personnes par table" readOnly defaultValue="8" />,
    );
    const field = screen.getByRole("textbox", { name: "Personnes par table" });
    expect(field.hasAttribute("readonly")).toBe(true);
    // le filet clair au repos et au survol (plus fort que hover:border-ink), la bordure de 2 px au focus
    expect(field.className).toContain("[&[readonly]:not(:focus)]:border-line");
    expect(field.className).not.toContain("read-only:");
  });

  it("le rythme a la même couleur à l'accueil et dans la vue d'ensemble : verte dans le rythme", () => {
    expect(
      ["ahead", "onTrack", "soldOut", "behind", "notStarted", "unknown"].map(
        paceBadgeTone,
      ),
    ).toEqual([
      "success",
      "success",
      "success",
      "warning",
      "neutral",
      "neutral",
    ]);
  });

  it("le chiffre du jour se pose 4 px au-dessus de sa barre, pas en haut du graphique", () => {
    const days = [
      { day: "2026-12-21", tickets: 8 },
      { day: "2026-12-22", tickets: 2 },
    ];
    const { container } = render(
      <TicketsSpark days={days} label="Billets vendus par jour" />,
    );
    const figure = container.querySelector("b")!;
    expect(figure.textContent).toBe("2");
    expect(figure.className).not.toContain("top-0");
    // 2 billets sur 8 : un quart des 4,5 rem de la zone, plus 4 px (jsdom écrit « calc(4px + 1.125rem) »)
    expect(figure.style.bottom.replace(/\s/g, "")).toMatch(
      /^calc\((4px\+1\.125rem|4\.5rem\*0\.25\+4px)\)$/,
    );
  });
});
