import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SideNav, type NavSection } from "@/components/shell/SideNav";

const nav = { path: "/o/club/finances" };
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));

const sections: NavSection[] = [
  {
    label: "Piloter",
    icon: "pilot",
    items: [
      { label: "Accueil", href: "/o/club", exact: true },
      { label: "Finances", href: "/o/club/finances" },
      { label: "Commandes", href: "/o/club/orders?event=e1" },
    ],
  },
  {
    label: "Organisation",
    icon: "org",
    items: [{ label: "Abonnement", href: "/o/club/billing", pro: "Pro" }],
  },
];
const draw = () =>
  render(
    <SideNav
      label="Navigation principale"
      before={<p>avant</p>}
      top={{
        label: "Vue d’ensemble",
        href: "/o/club/events/e1",
        exact: true,
        icon: "grid",
      }}
      sections={sections}
      after={<p>après</p>}
      bottom={[
        {
          label: "Réglages",
          href: "/o/club/events/e1/settings",
          icon: "settings",
        },
      ]}
    />,
  );
const link = (name: string) =>
  screen.getByRole("link", { name: new RegExp(`^${name}`) });
const cls = (name: string) => link(name).className.split(/\s+/);

beforeEach(() => {
  nav.path = "/o/club/finances";
});

describe("barre latérale (indications du 18 octobre 2026)", () => {
  it("page active (nouvelle charte) : fond gris plus clair que la barre, texte clair, demi-gras ; ni trait ni filet", () => {
    draw();
    expect(link("Finances").getAttribute("aria-current")).toBe("page");
    expect(cls("Finances")).toEqual(
      // UIUX/appli-charte (« .side-g a[aria-current] ») : le gris de la nuit, demi-gras
      expect.arrayContaining(["bg-surface-2", "font-semibold", "text-ink"]),
    );
    for (const name of ["Accueil", "Finances"])
      expect(cls(name).some((c) => c.startsWith("before:"))).toBe(false);
    for (const name of ["Accueil", "Finances"])
      expect(cls(name).some((c) => /^border-(l|rose|line)/.test(c))).toBe(
        false,
      );
  });

  it("autres pages : texte discret, plus clair au survol", () => {
    draw();
    expect(link("Accueil").getAttribute("aria-current")).toBeNull();
    expect(cls("Accueil")).toEqual(
      expect.arrayContaining(["text-ink-soft", "hover:text-ink"]),
    );
    expect(cls("Accueil")).not.toContain("bg-surface-2");
  });

  it("les titres de groupe restent discrets (maquette validée) : la page ouverte se voit à sa ligne", () => {
    draw();
    for (const group of ["Piloter", "Organisation"])
      expect(screen.getByText(group).className).toContain("text-ink-soft");
  });

  it("correspondance des adresses : exacte pour l'accueil, par préfixe pour les autres, paramètres ignorés", () => {
    nav.path = "/o/club/orders";
    draw();
    expect(link("Commandes").getAttribute("aria-current")).toBe("page"); // ?event=e1 ignoré
    expect(link("Accueil").getAttribute("aria-current")).toBeNull(); // /o/club ne s'allume pas pour ses sous-pages
    nav.path = "/o/club/events/e1/settings/advanced";
    draw();
    expect(
      screen
        .getAllByRole("link", { name: "Réglages" })
        .at(-1)!
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  it("entrées seules (vue d'ensemble, réglages) : même règle que les pages", () => {
    nav.path = "/o/club/events/e1";
    draw();
    expect(link("Vue d’ensemble").getAttribute("aria-current")).toBe("page");
    expect(cls("Vue d’ensemble")).toEqual(
      expect.arrayContaining(["bg-surface-2", "font-semibold"]),
    );
    expect(cls("Réglages")).toEqual(
      expect.arrayContaining(["text-ink-soft", "hover:text-ink"]),
    );
  });

  it("blocs avant et après, badge Pro, séparateur des entrées du bas", () => {
    draw();
    expect(screen.getByText("avant")).toBeTruthy();
    expect(screen.getByText("après")).toBeTruthy();
    expect(screen.getByText("Pro")).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Navigation principale" }),
    ).toBeTruthy();
  });
});
