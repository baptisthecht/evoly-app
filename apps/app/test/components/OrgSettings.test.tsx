import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  OrganizationSettingsForm,
  type SettingsValues,
} from "@/app/o/[orgSlug]/settings/SettingsClient";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({
  saveSettingsAction: vi.fn(),
  deleteOrganizationAction: vi.fn(),
}));
vi.mock("@/app/o/[orgSlug]/settings/actions", () => actions);
const t = (fr as unknown as Record<string, Record<string, string>>)
  .orgSettings!;
const values: SettingsValues = {
  name: "Club",
  legalName: "Club ASBL",
  licenceNumbers: "",
  type: "ASSOCIATION",
  description: "",
  contactEmail: "info@club.be",
  phone: "",
  website: "",
  country: "BE",
  currency: "EUR",
  locale: "fr",
  timezone: "Europe/Brussels",
  addressLine1: "Rue Haute 1",
  addressLine2: "",
  postalCode: "1000",
  city: "Bruxelles",
  vatNumber: "",
  vatRegistered: false,
};
beforeEach(() => {
  for (const f of Object.values(actions)) {
    f.mockReset();
    f.mockResolvedValue({ ok: true, data: null });
  }
});
interface Over {
  currencyLocked?: boolean;
  readOnly?: boolean;
  namePending?: boolean;
  values?: Partial<SettingsValues>;
}
const form = (over: Over) => (
  <Fr>
    <OrganizationSettingsForm
      orgSlug="club"
      values={{ ...values, ...over.values }}
      countries={[
        { code: "FR", name: "France" },
        { code: "BE", name: "Belgique" },
        { code: "CH", name: "Suisse" },
      ]}
      currencies={["EUR", "CHF"]}
      currencyLocked={over.currencyLocked ?? false}
      readOnly={over.readOnly ?? false}
      namePending={over.namePending}
    />
  </Fr>
);
const draw = (over: Over = {}) => render(form(over));
const send = async () => {
  await act(
    async () =>
      void fireEvent.submit(
        screen.getByRole("button", { name: t.save }).closest("form")!,
      ),
  );
  await waitFor(() => expect(actions.saveSettingsAction).toHaveBeenCalled());
  return actions.saveSettingsAction.mock.calls.at(-1)!.at(-1) as FormData;
};

describe("paramètres de l'organisation : la devise", () => {
  it("devise verrouillée après les premières ventes : lue comme la maquette (« Euro (EUR) »), envoyée une seule fois par le champ caché", async () => {
    draw({ currencyLocked: true });
    expect(document.getElementById("org-currency")).toBeNull(); // plus de liste : une valeur en lecture seule
    expect(screen.getByText("Euro (EUR)")).toBeTruthy();
    expect(screen.getByText(t.currencyLocked!)).toBeTruthy();
    expect((await send()).getAll("currency")).toEqual(["EUR"]); // sans cela, l'enregistrement serait refusé faute de devise
  });

  it("devise libre : envoyée une seule fois, par la liste, sans champ caché", async () => {
    draw();
    fireEvent.change(document.getElementById("org-currency")!, {
      target: { value: "CHF" },
    });
    expect((await send()).getAll("currency")).toEqual(["CHF"]);
  });
});

describe("paramètres de l'organisation : le nom laissé à plus tard (RG-ONB-06)", () => {
  const field = () => document.getElementById("org-name") as HTMLInputElement;
  // l'espace insécable du texte devient une espace simple pour la recherche
  const hint = t.namePendingHint!.replace(/\s/g, " ");
  it("vide, avec ce qu'il manque : le nom provisoire, celui de l'événement, ne passe pas pour rempli", async () => {
    draw({ namePending: true });
    expect(field().value).toBe("");
    expect(screen.getByText(hint)).toBeTruthy();
    fireEvent.input(field(), { target: { value: "Cercle Agro" } });
    // au téléphone, « Enregistrer » se pose au-dessus des onglets dès qu'il y a de quoi enregistrer
    const bar = screen
      .getByRole("button", { name: t.save })
      .closest<HTMLElement>("div.border-t")!;
    expect(bar.className).toContain("max-lg:sticky");
    expect((await send()).get("name")).toBe("Cercle Agro");
  });
  it("donné, ou en lecture seule : le nom affiché", () => {
    const r = draw();
    expect([field().value, screen.queryByText(hint)]).toEqual([
      values.name,
      null,
    ]);
    const bar = screen
      .getByRole("button", { name: t.save })
      .closest<HTMLElement>("div.border-t")!;
    expect(bar.className).not.toContain("max-lg:sticky");
    r.unmount();
    draw({ namePending: true, readOnly: true });
    expect(field().value).toBe(values.name);
  });
});

describe("paramètres de l'organisation : numéro de licence de spectacle (RG-ORG-09)", () => {
  const field = () => document.getElementById("org-licence");
  it("montré à une organisation en France, ou qui a déjà un numéro ; ailleurs, ni affiché ni envoyé", async () => {
    let r = draw();
    expect(field()).toBeNull();
    expect((await send()).has("licenceNumbers")).toBe(false);
    r.unmount();
    r = draw({ values: { licenceNumbers: "2-123456" } });
    expect(field()).toHaveProperty("value", "2-123456");
    r.unmount();
    draw({ values: { country: "FR" } });
    expect(screen.getByLabelText(t.licenceNumbers!)).toBe(field());
    fireEvent.input(field()!, { target: { value: "2-123456, 3-123457" } });
    expect((await send()).get("licenceNumbers")).toBe("2-123456, 3-123457");
  });

  it("enregistré : le champ montre le numéro rangé, celui du billet, sans perdre le curseur ; une saisie d'après reste", async () => {
    const { rerender } = draw({ values: { country: "FR" } });
    field()!.focus();
    fireEvent.input(field()!, { target: { value: "n° 2 - 123456" } });
    await send();
    const saved = { country: "FR", licenceNumbers: "2-123456" };
    rerender(form({ values: saved })); // la page revient avec ce que le serveur a gardé
    expect(field()).toHaveProperty("value", "2-123456");
    expect(document.activeElement).toBe(field());
    fireEvent.input(field()!, { target: { value: "2-123456, 3-1" } });
    rerender(form({ values: saved }));
    expect(field()).toHaveProperty("value", "2-123456, 3-1");
  });

  it("un numéro refusé : dit sous le champ, avec un exemple, et ce qui était tapé reste", async () => {
    actions.saveSettingsAction.mockResolvedValue({
      ok: false,
      error: "INVALID_INPUT",
      fields: { licenceNumbers: "validation.LICENCE_NUMBER_INVALID" },
    });
    draw({ values: { country: "FR" } });
    fireEvent.input(field()!, { target: { value: "0001234567" } });
    await send();
    await waitFor(() =>
      expect(document.getElementById("org-licence-error")?.textContent).toBe(
        fr.validation.LICENCE_NUMBER_INVALID,
      ),
    );
    expect(field()).toHaveProperty("value", "0001234567");
  });
});

describe("paramètres de l'organisation : enregistrement et lecture seule", () => {
  it("lecture seule : tous les groupes de champs désactivés, pas de bouton d'enregistrement", () => {
    const { container } = draw({ readOnly: true });
    const groups = [...container.querySelectorAll("fieldset")];
    expect(groups.length).toBeGreaterThan(0);
    expect(groups.every((g) => g.disabled)).toBe(true);
    expect(screen.queryByRole("button", { name: t.save })).toBeNull();
  });

  it("barre d'enregistrement : « Modifications non enregistrées » dès la saisie, Annuler remet les valeurs", async () => {
    draw();
    const cancel = screen.getByRole("button", { name: fr.common.cancel });
    expect((cancel as HTMLButtonElement).disabled).toBe(true);
    // « Annuler » à la taille d'« Enregistrer » : 50 px et le même arrondi
    const save = screen.getByRole("button", { name: t.save! });
    expect(cancel.className).toContain("var(--control-h-lg)");
    expect(save.className).toContain("var(--control-h-lg)");
    // le fuseau en ville traduite et décalage, la valeur reste l'identifiant
    const tz = document.querySelector<HTMLSelectElement>("#org-tz")!;
    expect(tz.value).toBe("Europe/Brussels");
    expect(tz.selectedOptions[0]!.textContent).toMatch(
      /^Bruxelles \(UTC\+[12]\)$/,
    );
    expect(screen.queryByText(t.unsaved!)).toBeNull();
    const name = document.getElementById("org-name") as HTMLInputElement;
    const before = name.value;
    fireEvent.input(name, { target: { value: "Autre nom" } });
    expect(screen.getByText(t.unsaved!)).toBeTruthy();
    expect((cancel as HTMLButtonElement).disabled).toBe(false);
    await act(async () => void fireEvent.click(cancel));
    expect(name.value).toBe(before);
    expect(screen.queryByText(t.unsaved!)).toBeNull();
  });

  it("type d'organisation : des boutons radio, le choix est envoyé", async () => {
    draw();
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(4);
    fireEvent.click(radios[1]!);
    expect((await send()).get("type")).toBe("COMPANY");
  });

  it("enregistré : confirmé ; erreur d'un champ affichée sous ce champ", async () => {
    draw();
    await send();
    expect(await screen.findByText(t.saved!)).toBeTruthy();
    actions.saveSettingsAction.mockResolvedValue({
      ok: false,
      error: "INVALID_INPUT",
      fields: { name: "validation.required" },
    });
    await send();
    const v = fr.validation as Record<string, string>;
    expect(await screen.findByText(v.required ?? v.invalid!)).toBeTruthy();
    expect(document.getElementById("org-name-error")!.textContent).toBe(
      v.required ?? v.invalid,
    ); // sous le champ du nom
    expect(
      document.getElementById("org-name")!.getAttribute("aria-invalid"),
    ).toBe("true"); // désormais marqué par le composant de champ
  });
});
