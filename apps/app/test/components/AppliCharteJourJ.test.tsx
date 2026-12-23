import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { EventSubTabs } from "@/components/shell/EventTabs";
import { buildEventTabs } from "@/components/shell/eventTabItems";
import { eventTabBar } from "@/components/shell/tabBarItems";
import { EmptyState } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Fr } from "./intl";

const nav = vi.hoisted(() => ({ path: "/o/club/events/e1/appearance" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// nouvelle charte : l'état vide commun (maquette « Commandes, rien encore », « .empty ») et la partie Apparence d'un
// événement sans seconde rangée (maquette « Apparence de l'événement »)
const n = (fr as unknown as Record<string, Record<string, string>>).nav!;
const base = "/o/club/events/e1";

describe("état vide de la charte", () => {
  it("le pictogramme dans une tuile grise de 44 px, le titre en Stack Sans Headline 18 px gris, le texte en 16 px gris, l'action 24 px plus bas, sans filets", () => {
    const { container } = render(
      <EmptyState
        icon="i-scan"
        title="Aucun lien bénévole."
        action={<button type="button">Nouveau lien</button>}
      >
        Créez un lien par personne ou par entrée.
      </EmptyState>,
    );
    const box = container.firstElementChild as HTMLElement;
    expect(box.className).not.toContain("border-y");
    expect(box.className).toContain("py-16");
    const tile = box.querySelector('span[aria-hidden="true"]') as HTMLElement;
    expect(tile.className).toContain("size-11");
    expect(tile.className).toContain("bg-surface-sunken");
    expect(tile.querySelector("svg")).not.toBeNull();
    const title = screen.getByText("Aucun lien bénévole.");
    expect(title.className).toContain("font-display");
    expect(title.className).toContain("text-[1.125rem]");
    expect(title.className).toContain("font-medium");
    expect(title.className).toContain("text-ink-soft");
    expect(
      screen.getByText("Créez un lien par personne ou par entrée.").className,
    ).toContain("text-ink-soft");
    expect(
      screen.getByRole("button", { name: "Nouveau lien" }).parentElement!
        .className,
    ).toContain("mt-4");
  });

  it("sans pictogramme, pas de tuile ; un tableau vide montre le même état vide, avec son pictogramme", () => {
    const { container } = render(<EmptyState title="Rien" />);
    expect(container.querySelector('span[aria-hidden="true"]')).toBeNull();
    render(
      <Fr>
        <DataTable
          rows={[] as { id: string }[]}
          columns={[{ key: "id", header: "N°" }]}
          getRowId={(r) => r.id}
          caption="Commandes"
          emptyState={{
            title: "Aucune commande pour l’instant",
            description:
              "Les commandes apparaissent ici dès la première vente.",
            icon: "i-ticket",
          }}
        />
      </Fr>,
    );
    const title = screen.getByText("Aucune commande pour l’instant");
    expect(title.className).toContain("font-display");
    expect(title.parentElement!.querySelector("svg")).not.toBeNull();
  });
});

describe("Apparence d'un événement", () => {
  const { tabs, hidden } = buildEventTabs({
    t: (k) => n[k] ?? k,
    base,
    used: { seating: false, options: false, ambassadors: false },
    canPublish: true,
  });

  it("plus de rangée « Style de la billetterie, Images, E-mails » sous Apparence", () => {
    for (const path of [
      `${base}/appearance`,
      `${base}/appearance/images`,
      `${base}/emails`,
    ]) {
      nav.path = path;
      const { container, unmount } = render(
        <Fr>
          <EventSubTabs tabs={tabs} hidden={hidden} />
        </Fr>,
      );
      expect(container.querySelector("[data-subtabs]")).toBeNull();
      expect(screen.queryByText(n.eventPage!)).toBeNull();
      unmount();
    }
  });

  it("au téléphone, « Plus » propose Apparence d'un seul lien, avec la palette", () => {
    const { more } = eventTabBar(tabs, { overview: "Aperçu" });
    const appearance = more.find((s) => s.label === n.groupAppearance)!;
    expect(appearance.items).toEqual([
      { label: n.groupAppearance, href: `${base}/appearance`, icon: "palette" },
    ]);
  });
});
