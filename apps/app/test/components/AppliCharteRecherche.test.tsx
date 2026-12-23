import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataTable } from "@/components/ui/DataTable";
import { DownloadIcon, PlusIcon } from "@/components/ui/icons";
import { Fr } from "./intl";

vi.mock("next/navigation", () => ({
  usePathname: () => "/o/club/shop",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// nouvelle charte : une recherche sans résultat a son état vide (la loupe, la recherche rappelée, « Effacer la
// recherche »), et les boutons « Nouveau » et « Exporter » portent les pictogrammes de la maquette
type Row = { id: string; name: string };
const columns = [{ key: "name", header: "Nom", mobile: "title" as const }];

describe("recherche sans résultat dans le tableau commun", () => {
  it("la loupe, le titre « rien ne correspond » de la page, ce qu'on peut faire, puis « Effacer la recherche » qui vide le champ", () => {
    const onChange = vi.fn();
    const { container } = render(
      <Fr>
        <DataTable
          rows={[] as Row[]}
          columns={columns}
          getRowId={(r) => r.id}
          caption="Produits"
          search={{ value: " t-shirt ", onChange }}
          emptyState={{
            title: "Aucun produit ne correspond à votre recherche.",
            description: "Ajoutez votre premier produit.",
            action: <button type="button">Nouveau produit</button>,
          }}
        />
      </Fr>,
    );
    expect(
      screen.getByText("Aucun produit ne correspond à votre recherche."),
    ).not.toBeNull();
    // la description et l'action de la page ne valent que sans recherche
    expect(screen.queryByText("Ajoutez votre premier produit.")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Nouveau produit" }),
    ).toBeNull();
    expect(
      screen.getByText("Vérifiez l’orthographe ou essayez un autre mot."),
    ).not.toBeNull();
    const tile = container.querySelector(
      'td span[aria-hidden="true"]',
    ) as HTMLElement;
    expect(tile.className).toContain("size-11");
    expect(tile.querySelector("svg")).not.toBeNull();
    const clear = screen.getByRole("button", { name: "Effacer la recherche" });
    expect(clear.className).toContain("bg-surface-sunken");
    fireEvent.click(clear);
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("sans titre de la page, la recherche rappelée entre guillemets", () => {
    render(
      <Fr>
        <DataTable
          rows={[] as Row[]}
          columns={columns}
          getRowId={(r) => r.id}
          caption="Produits"
          search={{ value: "julie.martin@exemple.be", onChange: vi.fn() }}
        />
      </Fr>,
    );
    expect(
      screen.getByText("Aucun résultat pour « julie.martin@exemple.be »"),
    ).not.toBeNull();
  });

  it("sans recherche, l'état vide de la page ; une recherche faite d'espaces ne compte pas", () => {
    render(
      <Fr>
        <DataTable
          rows={[] as Row[]}
          columns={columns}
          getRowId={(r) => r.id}
          caption="Produits"
          search={{ value: "   ", onChange: vi.fn() }}
          emptyState={{ title: "Aucun produit pour l’instant", icon: "i-shop" }}
        />
      </Fr>,
    );
    expect(screen.getByText("Aucun produit pour l’instant")).not.toBeNull();
    expect(
      screen.queryByRole("button", { name: "Effacer la recherche" }),
    ).toBeNull();
  });

  it("le titre d'une longue recherche passe à la ligne au lieu de sortir de l'écran", () => {
    render(
      <Fr>
        <DataTable
          rows={[] as Row[]}
          columns={columns}
          getRowId={(r) => r.id}
          caption="Produits"
          search={{ value: "x".repeat(80), onChange: vi.fn() }}
        />
      </Fr>,
    );
    expect(
      screen.getByText(`Aucun résultat pour « ${"x".repeat(80)} »`).className,
    ).toContain("[overflow-wrap:anywhere]");
  });
});

describe("pictogrammes des boutons", () => {
  it("« + » et « Exporter » : les dessins de la maquette, au trait de 1,75 px, bouts ronds", () => {
    const plus = render(<PlusIcon />).container.querySelector("svg")!;
    expect(plus.getAttribute("stroke-width")).toBe("1.75");
    expect(plus.getAttribute("stroke-linecap")).toBe("round");
    expect(plus.querySelector("path")!.getAttribute("d")).toBe(
      "M12 4V20M20 12H4",
    );
    const down = render(<DownloadIcon />).container.querySelector("svg")!;
    expect(down.getAttribute("stroke-width")).toBe("1.75");
    const d = [...down.querySelectorAll("path")].map((p) =>
      p.getAttribute("d"),
    );
    expect(d).toEqual([
      "M12 4v11M7.5 10.5 12 15l4.5-4.5",
      "M4.5 16.5v1a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-1",
    ]);
    // toujours décoratifs dans un bouton qui dit ce qu'il fait
    expect(down.getAttribute("aria-hidden")).toBe("true");
  });
});
