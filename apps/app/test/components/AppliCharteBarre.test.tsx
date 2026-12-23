import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TabBar } from "@/components/shell/TabBar";
import type { TabBarTab } from "@/components/shell/tabBarItems";
import { Fr } from "./intl";

// Barre du bas au téléphone, règles de « .m-tabbar » (UIUX/appli-charte) : en allemand, « Veranstaltungen » (91 px)
// chevauchait « Bestellungen » dans une colonne de 73 px à 390 px. Un libellé long élargit désormais sa colonne
// (4 px au moins entre deux libellés) ; libellés à 10 px quand la barre fait 375 px ou moins ; icônes seules sous
// 16 rem (texte très agrandi). jsdom ne calcule pas la grille : les captures et mesures du lot 12 le vérifient dans
// le navigateur, ce test garde les règles qui le permettent.
vi.mock("next/navigation", () => ({ usePathname: () => "/o/club/events" }));
const tabs: TabBarTab[] = [
  { key: "home", label: "Start", href: "/o/club", icon: "home", exact: true },
  {
    key: "events",
    label: "Veranstaltungen",
    href: "/o/club/events",
    icon: "calendar",
  },
  {
    key: "orders",
    label: "Bestellungen",
    href: "/o/club/orders",
    icon: "receipt",
  },
];

describe("barre du bas, un libellé long", () => {
  it("élargit sa colonne au lieu de chevaucher son voisin : colonnes minmax(min-content, 1fr), lien en colonne auto", () => {
    render(
      <Fr>
        <TabBar label="Navigation" tabs={tabs} more={[]} />
      </Fr>,
    );
    const bar = screen.getByRole("navigation", { name: "Navigation" });
    // trois onglets et « Plus »
    expect(bar.getAttribute("style")).toContain(
      "grid-template-columns: repeat(4, minmax(min-content, 1fr))",
    );
    // la règle de base de l'application (:where(.grid) en minmax(0, 1fr)) donnerait au lien une largeur minimale nulle
    for (const item of [
      ...within(bar).getAllByRole("link"),
      within(bar).getByRole("button"),
    ])
      expect(item.className.split(" ")).toEqual(
        expect.arrayContaining(["grid-cols-[auto]", "min-h-[44px]"]),
      );
  });

  it("passe à 10 px dans une barre de 375 px ou moins, et aux icônes seules sous 16 rem, le libellé restant le nom du lien", () => {
    render(
      <Fr>
        <TabBar label="Navigation" tabs={tabs} more={[]} />
      </Fr>,
    );
    const bar = screen.getByRole("navigation", { name: "Navigation" });
    expect(bar.className.split(" ")).toContain("@container");
    const link = within(bar).getByRole("link", { name: "Veranstaltungen" });
    expect(link.className).toContain(
      "[@container(max-width:23.4375rem)]:text-[0.625rem]",
    );
    const label = within(link).getByText("Veranstaltungen");
    expect(label.tagName).toBe("SPAN");
    expect(label.className).toBe("[@container(max-width:16rem)]:sr-only");
    expect(
      within(within(bar).getByRole("button")).getByText("Plus").className,
    ).toBe("[@container(max-width:16rem)]:sr-only");
  });
});
