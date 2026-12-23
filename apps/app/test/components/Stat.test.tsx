import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  Stat,
  StatCell,
  StatMoney,
  StatRow,
  statUp,
} from "@/components/ui/Stat";

/*
 * Indicateurs de la nouvelle charte (maquette UIUX/appli-charte, « .stats », « .m-stat ») : colonnes à filets sur
 * ordinateur, encarts gris au téléphone, montants à l'euro près et forme courte au téléphone au-delà de cinq chiffres.
 */

const text = (el: Element) => (el.textContent ?? "").replace(/\s/g, " ");

describe("montant d'un indicateur", () => {
  it("à l'euro près, le montant exact au centime pour les lecteurs d'écran", () => {
    const { container } = render(
      <StatMoney minor={666_649} currency="EUR" locale="fr" />,
    );
    const [whole, exact] = container.querySelectorAll("span");
    expect(text(whole!)).toBe("6 666 €");
    expect(whole!.getAttribute("aria-hidden")).toBe("true");
    expect(whole!.className).toBe(""); // pas de forme courte sous six chiffres
    expect(text(exact!)).toBe("6 666,49 €");
    expect(exact!.className).toBe("sr-only");
  });

  it("un vrai signe moins pour un montant retiré", () => {
    const { container } = render(
      <StatMoney minor={-1_800} currency="EUR" locale="fr" />,
    );
    expect(text(container.querySelector("span")!)).toBe("\u221218 €");
    expect(text(container.querySelector(".sr-only")!)).toBe("\u221218,00 €");
  });

  it("au-delà de cinq chiffres, la forme courte au téléphone : sans décimale en milliers, une en millions", () => {
    const { container } = render(
      <>
        <StatMoney minor={12_345_678} currency="EUR" locale="fr" />
        <StatMoney minor={123_456_789} currency="EUR" locale="en" />
      </>,
    );
    const spans = [...container.querySelectorAll("span")];
    // le montant entier sur ordinateur, la forme courte au téléphone, l'exact pour les lecteurs d'écran
    expect(spans.map((s) => [s.className, text(s)])).toEqual([
      ["max-sm:hidden", "123 457 €"],
      ["sm:hidden", "123 k €"],
      ["sr-only", "123 456,78 €"],
      ["max-sm:hidden", "€1,234,568"],
      ["sm:hidden", "€1.2m"],
      ["sr-only", "€1,234,567.89"],
    ]);
  });
});

describe("indicateur et rangée", () => {
  it("le libellé, le chiffre en Stack Sans Headline 28 px, l'évolution dont seul le nombre est vert", () => {
    render(
      <Stat
        label="Encaissé, 30 jours"
        value="6 666 €"
        sub={<>{statUp("+1 247 €")} sur la période d’avant</>}
      />,
    );
    expect(screen.getByText("Encaissé, 30 jours").className).toContain(
      "text-ink-soft",
    );
    const value = screen.getByText("6 666 €");
    expect(value.className).toContain("font-display");
    expect(value.className).toContain("lg:text-[1.75rem]");
    expect(screen.getByText("+1 247 €").className).toBe("text-success");
    expect(screen.getByText(/sur la période/).className).toContain(
      "text-ink-soft",
    );
  });

  it("toute la ligne en vert, un montant retiré en rouge doux, un total en vert", () => {
    render(
      <>
        <Stat label="A" value="1" sub="+12 %" subTone="success" />
        <Stat label="B" value={"\u221218 €"} valueTone="minus" />
        <Stat label="C" value="48 €" valueTone="success" />
      </>,
    );
    expect(screen.getByText("+12 %").className).toContain("text-success");
    expect(screen.getByText("\u221218 €").className).toContain("text-minus");
    expect(screen.getByText("48 €").className).toContain("text-success");
  });

  it("une colonne par indicateur montré, la colonne du graphique en plus ; un indicateur caché au téléphone", () => {
    render(
      <StatRow label="Chiffres" aside={<p>Graphique</p>}>
        <StatCell>
          <Stat label="A" value="1" />
        </StatCell>
        {null}
        <StatCell>
          <Stat label="B" value="2" />
        </StatCell>
        <StatCell phone={false}>
          <Stat label="C" value="3" />
        </StatCell>
      </StatRow>,
    );
    const row = screen.getByRole("region", { name: "Chiffres" });
    expect(row.style.getPropertyValue("--n")).toBe("3");
    expect(row.className).toContain(
      "lg:grid-cols-[repeat(var(--n),minmax(0,1fr))_minmax(0,1.3fr)]",
    );
    const cells = row.querySelectorAll("[data-stat]");
    expect(cells).toHaveLength(3);
    expect(cells[0]!.className).toContain("bg-surface-sunken");
    expect(cells[2]!.className).toContain("max-sm:hidden");
    expect(screen.getByText("Graphique").parentElement!.className).toContain(
      "lg:block",
    );
  });

  it("sans graphique, des colonnes égales seulement", () => {
    render(
      <StatRow label="Totaux">
        <StatCell>
          <Stat label="A" value="1" />
        </StatCell>
      </StatRow>,
    );
    const row = screen.getByRole("region", { name: "Totaux" });
    expect(row.className).toContain(
      "lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]",
    );
    expect(row.className).not.toContain("1.3fr");
  });
});
