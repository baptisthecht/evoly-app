import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  type AccountRow,
  AccountsTable,
} from "@/app/admin/comptes/AccountsTable";
import { Fr } from "./intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const row = (o: Partial<AccountRow>): AccountRow => ({
  id: "u1",
  name: "Léa Martin",
  email: "lea@exemple.be",
  verified: true,
  staff: false,
  method: "Google",
  created: "22 déc. 2026, 23:17",
  createdAt: Date.parse("2026-12-22T22:17:00Z"),
  seen: "23 décembre 2026, 08:40",
  seenAt: Date.parse("2026-12-23T07:40:00Z"),
  organizations: [],
  ...o,
});
const rows = [
  row({
    id: "u2",
    name: "",
    email: "camille@exemple.be",
    verified: false,
    method: "Code par e-mail",
    created: "2 décembre 2026, 11:00",
    createdAt: Date.parse("2026-12-02T10:00:00Z"),
    seen: null,
    seenAt: null,
    organizations: [
      { id: "o1", name: "Kot à projet Namur" },
      { id: "o2", name: "Les Nuits du Quai" },
    ],
  }),
  row({}),
  row({
    id: "u3",
    name: "Élise Morel",
    email: "elise@exemple.be",
    staff: true,
    method: "Mot de passe",
    createdAt: Date.parse("2026-11-02T10:00:00Z"),
    organizations: [{ id: "o3", name: "Démonstration" }],
  }),
];
const show = () =>
  render(
    <Fr>
      <AccountsTable rows={rows} />
    </Fr>,
  );
const lines = () =>
  within(screen.getByRole("table")).getAllByRole("row").slice(1);

describe("comptes du back-office (RG-ADM-04)", () => {
  it("les plus récents d'abord ; l'adresse ouvre un message, l'organisation sa fiche, l'absence d'organisation se voit", () => {
    show();
    const [first, second, third] = lines();
    expect(first!.textContent).toContain("Léa Martin");
    expect(first!.textContent).toContain("Aucune");
    expect(first!.textContent).toContain("Google");
    expect(first!.textContent).toContain("22 déc. 2026, 23:17");
    expect(
      within(first!)
        .getByRole("link", { name: "lea@exemple.be" })
        .getAttribute("href"),
    ).toBe("mailto:lea@exemple.be");
    expect(second!.textContent).toContain("Sans nom");
    expect(second!.textContent).toContain("Non vérifiée");
    expect(second!.textContent).toContain("Inconnue");
    expect(
      within(second!)
        .getByRole("link", { name: "Les Nuits du Quai" })
        .getAttribute("href"),
    ).toBe("/admin/organisations/o2");
    expect(third!.textContent).toContain("Équipe Evoly");
  });

  it("filtre et recherche : sans organisation, adresse non vérifiée, par nom, e-mail ou organisation", () => {
    show();
    const filter = screen.getByLabelText("Filtrer les comptes");
    fireEvent.change(filter, { target: { value: "sans" } });
    expect(lines().map((l) => l.textContent!.includes("Léa"))).toEqual([true]);
    fireEvent.change(filter, { target: { value: "verifier" } });
    expect(lines()).toHaveLength(1);
    expect(lines()[0]!.textContent).toContain("camille@exemple.be");
    fireEvent.change(filter, { target: { value: "tous" } });
    const search = screen.getByPlaceholderText("Nom ou e-mail");
    fireEvent.change(search, { target: { value: "NAMUR" } });
    expect(lines()).toHaveLength(1);
    fireEvent.change(search, { target: { value: "elise@" } });
    expect(lines()[0]!.textContent).toContain("Élise Morel");
    fireEvent.change(search, { target: { value: "personne" } });
    expect(screen.getByText(/Aucun compte ne correspond/)).toBeTruthy();
  });
});
