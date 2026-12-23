import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { Fr } from "./intl";

vi.mock("next/navigation", () => ({
  usePathname: () => "/o/club/orders",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// nouvelle charte (maquette « Commandes » au téléphone, « .m-orders ») : le tableau en lignes. Défaut corrigé : une
// deuxième pastille élargissait la colonne de droite et la cellule du montant recouvrait le lien du nom, qui n'ouvrait
// plus la commande (e2e/refunds.spec.ts, téléphone)
interface Row {
  id: string;
  name: string;
  total: string;
  event: string;
  status: string;
  reference: string;
  date: string;
}
const rows: Row[] = [
  {
    id: "1",
    name: "Léa Martin",
    total: "gratuit",
    event: "2 billets, Atelier",
    status: "Payée",
    reference: "EVO-KQW8-WZ82",
    date: "21 déc., 23:54",
  },
];
const columns: TableColumn<Row>[] = [
  { key: "reference", header: "N°", mobile: "meta" },
  { key: "name", header: "Acheteur", mobile: "title" },
  { key: "event", header: "Événement", mobile: "subtitle" },
  { key: "total", header: "Montant", align: "right", mobile: "titleEnd" },
  {
    key: "status",
    header: "Statut",
    mobile: "badge",
    cell: (r) => (
      <span>
        <span>{r.status}</span> <span>Remboursement demandé</span>
      </span>
    ),
  },
  { key: "date", header: "Date", mobile: "metaEnd" },
];
const cell = (label: string) =>
  screen
    .getAllByRole("cell")
    .find((c) => c.getAttribute("data-label") === label)!;

describe("tableau en lignes au téléphone", () => {
  it("à gauche le nom, le détail, la pastille puis la référence ; à droite le montant et la date, serrés sur leur contenu", () => {
    render(
      <Fr>
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(r) => r.id}
          rowHref={(r) => `/o/club/orders/${r.id}`}
          caption="Commandes"
          mobileLines
        />
      </Fr>,
    );
    for (const label of ["Acheteur", "Événement", "Statut", "N°"]) {
      const c = cell(label);
      expect(c.className).toContain("max-md:col-start-1");
      expect(c.className).not.toContain("max-md:col-start-2");
      // une cellule de gauche passe à la ligne au lieu de déborder sous sa voisine
      expect(c.className).toContain("max-md:whitespace-normal");
      expect(c.className).toContain("max-md:[overflow-wrap:anywhere]");
    }
    for (const label of ["Montant", "Date"]) {
      const c = cell(label);
      expect(c.className).toContain("max-md:col-start-2");
      expect(c.className).toContain("max-md:justify-self-end");
    }
    // maquette : le nom en 15 px, graisse 500 ; le détail en 14 px gris ; la pastille sous le détail
    expect(cell("Acheteur").className).toContain("max-md:text-[0.9375rem]");
    expect(cell("Acheteur").className).toContain("max-md:font-medium");
    expect(cell("Événement").className).toContain("max-md:text-ink-soft");
    expect(cell("Statut").className).toContain("max-md:row-start-3");
    expect(cell("N°").className).toContain("max-md:row-start-4");
    // le nom reste le lien de la commande
    expect(
      screen.getByRole("link", { name: "Léa Martin" }).getAttribute("href"),
    ).toBe("/o/club/orders/1");
  });
});
