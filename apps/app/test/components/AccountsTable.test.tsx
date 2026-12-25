import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AccountRow,
  AccountsTable,
} from "@/app/admin/comptes/AccountsTable";
import { Fr } from "./intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
const actions = vi.hoisted(() => ({
  testAccountAction: vi.fn((_id: string, _isTest: boolean) =>
    Promise.resolve(),
  ),
}));
vi.mock("@/app/admin/actions", () => actions);
afterEach(() => actions.testAccountAction.mockClear());

const row = (o: Partial<AccountRow>): AccountRow => ({
  id: "u1",
  name: "Léa Martin",
  email: "lea@exemple.be",
  verified: true,
  staff: false,
  test: false,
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
    test: true,
    method: "Mot de passe",
    createdAt: Date.parse("2026-11-02T10:00:00Z"),
    organizations: [{ id: "o3", name: "Démonstration" }],
  }),
];
const table = (canEdit: boolean, list = rows) => (
  <Fr>
    <AccountsTable rows={list} canEdit={canEdit} />
  </Fr>
);
const show = (canEdit = false) => render(table(canEdit));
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

  it("étiquette « Test » : un administrateur l'ajoute et l'enlève depuis la ligne, sans perdre le focus ; l'équipe l'a toujours (RG-RGPD-07)", async () => {
    let done = () => {};
    actions.testAccountAction.mockImplementationOnce(
      () => new Promise<void>((r) => (done = r)),
    );
    const r = show(true);
    const button = (name: string) => screen.getByRole("button", { name });
    const add = button("Ajouter l’étiquette « Test » à Léa Martin");
    add.focus();
    fireEvent.click(add);
    fireEvent.click(add); // un second appui avant la réponse ne compte pas
    expect(actions.testAccountAction.mock.calls).toEqual([["u1", true]]);
    expect(add.getAttribute("aria-disabled")).toBe("true");
    // sans nom, l'adresse le dit
    expect(
      button("Ajouter l’étiquette « Test » à camille@exemple.be"),
    ).toBeTruthy();
    // la page revient à jour
    r.rerender(
      table(
        true,
        rows.map((x) => (x.id === "u1" ? { ...x, test: true } : x)),
      ),
    );
    await act(async () => done());
    const remove = button("Enlever l’étiquette « Test » de Léa Martin");
    expect(document.activeElement).toBe(remove);
    expect(remove.getAttribute("aria-disabled")).toBeNull();
    expect(within(lines()[0]!).getByText("Test")).toBeTruthy();
    await act(async () => void fireEvent.click(remove));
    expect(actions.testAccountAction).toHaveBeenLastCalledWith("u1", false);
    const staff = lines()[2]!;
    expect(staff.textContent).toContain("Élise Morel");
    expect(within(staff).getByText("Test")).toBeTruthy();
    expect(within(staff).queryByRole("button")).toBeNull();
  });

  it("sous un filtre qui ne la montrerait plus, la ligne reste jusqu'au filtre suivant : le geste se défait là (RG-RGPD-07)", async () => {
    const r = show(true);
    const filter = screen.getByLabelText("Filtrer les comptes");
    fireEvent.change(filter, { target: { value: "reels" } });
    const button = (name: string) => screen.getByRole("button", { name });
    const add = button("Ajouter l’étiquette « Test » à Léa Martin");
    await act(async () => void fireEvent.click(add));
    r.rerender(
      table(
        true,
        rows.map((x) => (x.id === "u1" ? { ...x, test: true } : x)),
      ),
    );
    expect(button("Enlever l’étiquette « Test » de Léa Martin")).toBeTruthy();
    // elle n'emporte pas les autres comptes de test, et le filtre suivant l'écarte
    expect(lines()).toHaveLength(2);
    fireEvent.change(filter, { target: { value: "tous" } });
    fireEvent.change(filter, { target: { value: "reels" } });
    expect(lines()).toHaveLength(1);
    expect(lines()[0]!.textContent).toContain("camille@exemple.be");
  });

  it("le support la voit sans pouvoir la changer ; les comptes se filtrent avec ou sans elle (RG-RGPD-07)", () => {
    show();
    const cells = () =>
      lines().map(
        (l) =>
          within(l)
            .getAllByRole("cell")
            .find((c) => c.dataset.label === "Étiquette")!.textContent,
      );
    expect(cells()).toEqual(["Aucune", "Aucune", "Test"]);
    expect(within(screen.getByRole("table")).queryAllByRole("button")).toEqual(
      screen.getAllByRole("button", { name: /Personne|Orga|Insc|Dern/ }),
    );
    const filter = screen.getByLabelText("Filtrer les comptes");
    fireEvent.change(filter, { target: { value: "test" } });
    expect(cells()).toEqual(["Test"]);
    fireEvent.change(filter, { target: { value: "reels" } });
    expect(cells()).toEqual(["Aucune", "Aucune"]);
  });
});
