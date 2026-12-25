import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminShell } from "@/app/admin/AdminShell";
import {
  type OrganizationRow,
  OrganizationsTable,
} from "@/app/admin/organisations/OrganizationsTable";
import type { Staff } from "@/server/platform";
import { Fr } from "./intl";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/organisations",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const staff = (platformRole: "ADMIN" | "SUPPORT") =>
  ({
    user: {
      id: "u1",
      email: "elise@exemple.be",
      name: "Élise Morel",
      platformRole,
      twoFactorEnabled: true,
    },
    sessionId: "s1",
    verified: true,
  }) as unknown as Staff;
const attr = (el: Element, name: string) => el.getAttribute(name);

const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
beforeEach(() => void vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockClear();
});

// Back-office (section 9.24, maquette UIUX/appli-charte « Le back-office ») : en-tête sans barre latérale
describe("en-tête du back-office", () => {
  it("chaque visite dit que l'appareil est à Evoly, une fois ; une panne ne se voit pas (RG-RGPD-07)", async () => {
    fetchMock.mockRejectedValueOnce(new Error("hors ligne"));
    const page = (
      <AdminShell staff={staff("SUPPORT")} current="comptes">
        <h1>Comptes</h1>
      </AdminShell>
    );
    render(page).rerender(page);
    expect(fetchMock.mock.calls).toEqual([
      ["/api/admin/appareil", { method: "POST" }],
    ]);
    await Promise.resolve();
    expect(screen.getByRole("heading", { name: "Comptes" })).toBeTruthy();
  });

  it("administrateur : sept rubriques, la courante marquée, la base dans un nouvel onglet ; initiales et rôle", () => {
    render(
      <AdminShell staff={staff("ADMIN")} current="organisations">
        <h1>Organisations</h1>
      </AdminShell>,
    );
    const nav = within(screen.getByRole("navigation", { name: "Back-office" }));
    const links = nav.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Tableau de bord",
      "Organisations",
      "Comptes",
      "Acquisition",
      "Prospection",
      "Frais de service",
      "Base de données",
    ]);
    expect(links.map((l) => attr(l, "href"))).toEqual([
      "/admin",
      "/admin/organisations",
      "/admin/comptes",
      "/admin/acquisition",
      "/admin/prospection",
      "/admin/frais",
      "/pgadmin/",
    ]);
    expect(
      links
        .filter((l) => attr(l, "aria-current") === "page")
        .map((l) => l.textContent),
    ).toEqual(["Organisations"]);
    // le logo tout à l'encre, comme le cadre « Back-office » de la maquette : l'anneau prend la couleur du texte
    expect(
      screen.getAllByRole("img", { name: "Evoly" })[0]!.getAttribute("class"),
    ).toContain("[--logo-anneau:currentColor]");
    expect(
      attr(nav.getByRole("link", { name: "Base de données" }), "target"),
    ).toBe("_blank");
    expect(screen.getByText("Élise Morel · Admin")).toBeTruthy();
    expect(attr(screen.getByText("ÉM"), "aria-hidden")).toBe("true");
    expect(screen.getByRole("img", { name: "Evoly" })).toBeTruthy();
    // le contenu de la page, sous l'en-tête
    expect(
      within(screen.getByRole("main")).getByRole("heading", {
        name: "Organisations",
      }),
    ).toBeTruthy();
  });

  it("support : sans prospection, frais de service ni base de données", () => {
    render(
      <AdminShell staff={staff("SUPPORT")} current="tableau">
        <p>Contenu</p>
      </AdminShell>,
    );
    const links = within(
      screen.getByRole("navigation", { name: "Back-office" }),
    ).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Tableau de bord",
      "Organisations",
      "Comptes",
      "Acquisition",
    ]);
    expect(attr(links[0]!, "aria-current")).toBe("page");
    expect(attr(links[1]!, "aria-current")).toBeNull();
    expect(screen.getByText("Élise Morel · Support")).toBeTruthy();
  });
});

const row = (o: Partial<OrganizationRow>): OrganizationRow => ({
  id: "o1",
  name: "Kot à projet Namur",
  slug: "kot-namur",
  color: "#7A1F35",
  active: true,
  partner: false,
  mollieLinked: true,
  events: 2,
  sales: "960,00 €",
  salesMinor: 96_000,
  created: "23 décembre 2026",
  createdAt: Date.parse("2026-12-23T00:30:00Z"),
  ...o,
});

describe("liste des organisations du back-office", () => {
  const rows = [
    row({
      id: "o2",
      name: "Les Nuits du Quai",
      slug: "nuits-quai",
      color: null,
      active: false,
      partner: true,
      mollieLinked: false,
      events: 0,
      sales: "0,00 €",
      salesMinor: 0,
      created: "2 décembre 2026",
      createdAt: Date.parse("2026-12-02T10:00:00Z"),
    }),
    row({}),
  ];

  it("les plus récentes d'abord ; statut, offre, Mollie, chiffres ; chaque ligne mène à sa fiche", () => {
    render(
      <Fr>
        <OrganizationsTable rows={rows} />
      </Fr>,
    );
    const lines = within(screen.getByRole("table")).getAllByRole("row");
    expect(lines[1]!.textContent).toContain("Kot à projet Namur");
    expect(lines[2]!.textContent).toContain("Les Nuits du Quai");
    const kot = within(lines[1]!);
    expect(kot.getByText("Active")).toBeTruthy();
    expect(kot.getByText("Formule gratuite")).toBeTruthy();
    expect(kot.getByText("Relié")).toBeTruthy();
    expect(kot.getByText("960,00 €")).toBeTruthy();
    // initiales sur la couleur de l'organisation, lisibles
    const mark = kot.getByText("PN");
    expect(attr(mark, "aria-hidden")).toBe("true");
    expect(mark.style.background).toBe("rgb(122, 31, 53)");
    expect(mark.style.color).toBe("rgb(255, 255, 255)");
    expect(attr(kot.getByRole("link"), "href")).toBe("/admin/organisations/o1");
    const nuits = within(lines[2]!);
    expect(nuits.getByText("Suspendue")).toBeTruthy();
    expect(nuits.getByText("Partenaire")).toBeTruthy();
    expect(nuits.getByText("Non relié")).toBeTruthy();
    // sans couleur : le gris de la charte
    expect(nuits.getByText("NQ").style.background).toBe("");
  });

  it("recherche par nom ou adresse, puis aucune organisation trouvée", () => {
    render(
      <Fr>
        <OrganizationsTable rows={rows} />
      </Fr>,
    );
    const search = screen.getByPlaceholderText("Nom ou adresse");
    fireEvent.change(search, { target: { value: "QUAI" } });
    expect(screen.queryByText("Kot à projet Namur")).toBeNull();
    expect(screen.getByText("Les Nuits du Quai")).toBeTruthy();
    fireEvent.change(search, { target: { value: "kot-namur" } });
    expect(screen.getByText("Kot à projet Namur")).toBeTruthy();
    fireEvent.change(search, { target: { value: "cercle" } });
    expect(screen.getByText("Aucune organisation trouvée")).toBeTruthy();
  });
});
