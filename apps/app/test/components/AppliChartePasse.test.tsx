import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Banner, EmptyState } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Fr } from "./intl";

vi.mock("next/navigation", () => ({
  usePathname: () => "/o/club/events",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// nouvelle charte, passe sur l'espace organisateur : le chargement du tableau commun suit « .skel » de la maquette, le
// premier jour suit son cadre « Le premier jour : rien encore »
type Row = { id: string; name: string; total: number };
const columns = [
  { key: "name", header: "Nom", mobile: "title" as const },
  { key: "total", header: "Total", align: "right" as const },
];

describe("chargement du tableau commun", () => {
  it("quatre lignes fantômes cachées aux lecteurs d'écran, barres en pilule sur le gris des surfaces posées", () => {
    const { container } = render(
      <Fr>
        <DataTable
          rows={[] as Row[]}
          columns={columns}
          getRowId={(r) => r.id}
          caption="Événements"
          loading
        />
      </Fr>,
    );
    const ghosts = container.querySelectorAll('tbody tr[aria-hidden="true"]');
    expect(ghosts).toHaveLength(4);
    // pas d'état vide pendant le chargement
    expect(container.textContent).not.toContain("Aucun");
    const bars = ghosts[0]!.querySelectorAll("span");
    // au téléphone, le titre et le détail d'une fiche ; à l'ordinateur, une barre par colonne
    expect(bars).toHaveLength(2 + columns.length);
    for (const b of bars) {
      expect(b.className).toContain("bg-surface-2");
      expect(b.className).toContain("rounded-full");
      expect(b.className).toContain("motion-reduce:animate-none");
      expect(b.className).not.toContain("bg-surface-sunken");
    }
    // la fiche fantôme du téléphone : entre deux filets, plus de pavé gris arrondi
    expect(ghosts[0]!.className).toContain("border-b");
    expect(ghosts[0]!.className).not.toContain("rounded-");
    expect(ghosts[0]!.firstElementChild!.className).toContain("md:hidden");
  });
});

describe("le premier jour (maquette « Le premier jour : rien encore »)", () => {
  it("l'avis en une seule phrase : le titre en graisse 500 avec son point, le texte en encre, l'action en lien", () => {
    render(
      <Banner
        inline
        title="Pour vendre des billets payants, reliez votre compte Mollie."
        action={<a href="/o/club/settings/payments">Relier Mollie</a>}
      >
        Les événements gratuits sont déjà possibles, et votre page peut être en
        ligne avant.
      </Banner>,
    );
    const status = screen.getByRole("status");
    expect(status.querySelectorAll("p")).toHaveLength(1);
    const lead = status.querySelector("p > b")!;
    expect(lead.textContent).toBe(
      "Pour vendre des billets payants, reliez votre compte Mollie.",
    );
    expect(lead.className).toContain("font-medium");
    expect(status.querySelector("p")!.className).not.toContain("text-ink-soft");
    expect(
      screen.getByRole("link", { name: "Relier Mollie" }).closest("p"),
    ).toBe(status.querySelector("p"));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("l'état vide : la tuile du calendrier, 48 px au-dessus et au-dessous, l'action seulement au téléphone", () => {
    const { container } = render(
      <EmptyState
        first
        icon="i-cal"
        title="Aucun événement pour l’instant"
        action={<a href="/o/club/events/new">Créer un événement</a>}
      >
        Un nom, une date, un lieu et vos tarifs : votre page de vente est prête
        en deux minutes.
      </EmptyState>,
    );
    const root = container.firstElementChild!;
    expect(root.className).toContain("py-12");
    expect(root.className).not.toContain("py-16");
    expect(root.querySelector("svg")).not.toBeNull();
    expect(
      screen.getByRole("link", { name: "Créer un événement" }).parentElement!
        .className,
    ).toContain("sm:hidden");
  });

  it("ailleurs, l'état vide garde ses 64 px et son action partout", () => {
    const { container } = render(
      <EmptyState
        title="Aucune question"
        action={<button type="button">Ajouter une question</button>}
      />,
    );
    expect(container.firstElementChild!.className).toContain("py-16");
    expect(
      screen.getByRole("button", { name: "Ajouter une question" })
        .parentElement!.className,
    ).not.toContain("sm:hidden");
  });
});
