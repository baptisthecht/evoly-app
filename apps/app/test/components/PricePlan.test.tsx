import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { PlanPicker } from "@/app/o/[orgSlug]/billing/PlanPicker";
import { PriceFields } from "@/app/o/[orgSlug]/events/[eventId]/tickets/PriceFields";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({ checkoutAction: vi.fn() }));
vi.mock("@/app/o/[orgSlug]/billing/actions", () => actions);
const all = fr as unknown as Record<string, Record<string, string>>;
const tk = all.tickets!;
const b = all.billing!;
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
beforeEach(() => {
  for (const f of Object.values(actions)) {
    f.mockReset();
    f.mockResolvedValue({ ok: true, data: null });
  }
});

/** Le formulaire parent garde le prix, comme l'éditeur d'un tarif. */
function Harness({
  initial = "",
  locked = false,
  compact = false,
  hint,
  error,
}: {
  initial?: string;
  locked?: boolean;
  compact?: boolean;
  hint?: string;
  error?: string | null;
}) {
  const [price, setPrice] = useState(initial);
  return (
    <form aria-label="tarif">
      <PriceFields
        id="prix"
        name="price"
        label="Prix du billet"
        hint={hint}
        error={error}
        price={price}
        onPrice={setPrice}
        locked={locked}
        compact={compact}
      />
    </form>
  );
}
const draw = (props: Parameters<typeof Harness>[0] = {}) =>
  render(
    <Fr>
      <Harness {...props} />
    </Fr>,
  );
const price = () => screen.getByLabelText("Prix du billet") as HTMLInputElement;

describe("prix d'un tarif : le prix du billet, seul champ (RG-FEE-21)", () => {
  it("un seul champ : ni montant perçu, ni commission, ni estimation de frais, ni prix arrondi proposé", () => {
    const { container } = draw({ initial: "21,37" });
    expect(screen.getAllByRole("textbox")).toEqual([price()]);
    expect(price().value).toBe("21,37");
    expect(document.getElementById("prix-net")).toBeNull();
    expect(screen.queryByLabelText(tk.youGet!)).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    // aucun montant calculé à côté du champ : seulement son libellé
    expect(norm(container.textContent!)).toBe("Prix du billet");
  });

  it("prix saisi : gardé tel quel par le formulaire parent, sans recalcul", () => {
    draw();
    fireEvent.change(price(), { target: { value: "20" } });
    expect(price().value).toBe("20");
    fireEvent.change(price(), { target: { value: "21,37" } });
    expect(price().value).toBe("21,37");
  });

  it("le prix du billet porte un nom : c'est lui qui part au serveur", () => {
    draw({ initial: "25" });
    const data = new FormData(
      screen.getByRole("form", { name: "tarif" }) as HTMLFormElement,
    );
    expect([...data.keys()]).toEqual(["price"]);
    expect(data.get("price")).toBe("25");
  });

  it("prix verrouillé : le champ est en lecture seule", () => {
    draw({ initial: "21,37", locked: true });
    expect(price().readOnly).toBe(true);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("aide et erreur du champ affichées ; forme compacte des paliers : le libellé entoure le champ", () => {
    const a = draw({ hint: "Prix figé", error: "Prix invalide" });
    expect(screen.getByText("Prix invalide")).toBeTruthy();
    a.unmount();
    const b = draw({ hint: "Prix figé" });
    expect(screen.getByText("Prix figé")).toBeTruthy();
    b.unmount();
    draw({ initial: "12", compact: true });
    expect(price().closest("label")!.textContent).toBe("Prix du billet");
    expect(price().value).toBe("12");
    fireEvent.change(price(), { target: { value: "13" } });
    expect(price().value).toBe("13");
  });
});

describe("passage à l'offre Pro (RG-SUB-02)", () => {
  const prices = { MONTH: 2_900, YEAR: 29_000 };
  const sent = () => actions.checkoutAction.mock.calls[0]!.at(-1) as FormData;
  const choose = (interval: "MONTH" | "YEAR") =>
    fireEvent.click(
      screen
        .getAllByRole("radio")
        .find((r) => (r as HTMLInputElement).value === interval)!,
    );
  // le bouton cliqué part avec le formulaire (name et value), comme dans un envoi natif
  const click = async (name: string) =>
    act(async () => void fireEvent.click(screen.getByRole("button", { name })));

  it("année proposée par défaut, avec son économie", () => {
    const { container } = render(
      <Fr>
        <PlanPicker
          orgSlug="club"
          prices={prices}
          currency="EUR"
          trial={false}
        />
      </Fr>,
    );
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.find((r) => r.checked)!.value).toBe("YEAR");
    const saving = Math.round(
      ((prices.MONTH * 12 - prices.YEAR) * 100) / (prices.MONTH * 12),
    );
    expect(container.textContent).toContain(String(saving));
  });

  it("essai gratuit ou souscription : libellé et conditions adaptés", () => {
    const a = render(
      <Fr>
        <PlanPicker orgSlug="club" prices={prices} currency="EUR" trial />
      </Fr>,
    );
    expect(screen.getByRole("button", { name: b.startTrial })).toBeTruthy();
    expect(screen.getByText(b.trialTermsNoCard!)).toBeTruthy(); // essai sans carte
    a.unmount();
    render(
      <Fr>
        <PlanPicker
          orgSlug="club"
          prices={prices}
          currency="EUR"
          trial={false}
        />
      </Fr>,
    );
    expect(screen.getByRole("button", { name: b.upgrade })).toBeTruthy();
    expect(screen.getByText(b.subscribeTerms!)).toBeTruthy();
    expect(screen.queryByRole("button", { name: b.startTrial })).toBeNull();
  });

  it("essai de 14 jours sans carte : le choix de l'essai part avec la période choisie", async () => {
    render(
      <Fr>
        <PlanPicker orgSlug="club" prices={prices} currency="EUR" trial />
      </Fr>,
    );
    choose("MONTH");
    await click(b.startTrial!);
    await waitFor(() => expect(actions.checkoutAction).toHaveBeenCalled());
    expect([sent().get("mode"), sent().get("interval")]).toEqual([
      "trial",
      "MONTH",
    ]);
  });

  it("la période choisie part vers le paiement", async () => {
    render(
      <Fr>
        <PlanPicker
          orgSlug="club"
          prices={prices}
          currency="EUR"
          trial={false}
        />
      </Fr>,
    );
    choose("MONTH");
    await click(b.upgrade!);
    await waitFor(() => expect(actions.checkoutAction).toHaveBeenCalled());
    expect([sent().get("mode"), sent().get("interval")]).toEqual([
      "pay",
      "MONTH",
    ]);
  });

  it("essai sans carte, ou abonnement tout de suite ; le bouton choisi part avec la période, un refus est affiché (docs/MOLLIE.md, lot 6)", async () => {
    actions.checkoutAction.mockResolvedValue({
      ok: false,
      error: "MOLLIE_UNAVAILABLE",
    });
    render(
      <Fr>
        <PlanPicker orgSlug="club" prices={prices} currency="EUR" trial />
      </Fr>,
    );
    expect(screen.getByText(b.trialTermsNoCard!)).toBeTruthy();
    expect(screen.getByText(b.subscribeTerms!)).toBeTruthy();
    await click(b.subscribeNow!);
    await waitFor(() => expect(actions.checkoutAction).toHaveBeenCalled());
    expect([sent().get("mode"), sent().get("interval")]).toEqual([
      "pay",
      "YEAR",
    ]);
    expect((await screen.findByRole("alert")).textContent).toBe(
      all.formErrors!.MOLLIE_UNAVAILABLE,
    );
  });

  it("pendant une période en cours : un seul bouton, rien à payer avant le premier prélèvement, vérification remboursée", () => {
    const { container } = render(
      <Fr>
        <PlanPicker
          orgSlug="club"
          prices={prices}
          currency="EUR"
          trial={false}
          startsOn="2 décembre 2026"
          cta={b.subscribe}
        />
      </Fr>,
    );
    expect(screen.queryByRole("button", { name: b.startTrial })).toBeNull();
    expect(screen.getByRole("button", { name: b.subscribe })).toBeTruthy();
    const text = norm(container.textContent ?? "");
    expect(text).toContain("Rien à payer avant le 2 décembre 2026");
    expect(text).toContain(
      "paiement de vérification de 0,02 €, remboursé aussitôt",
    );
    expect(text).not.toContain(norm(b.subscribeTerms!));
  });

  it("offre payante en attente (RG-SUB-09) : elle passe en premier, à la place de l'essai, et part seule ; l'abonnement reste proposé", async () => {
    const offer = {
      cta: "3 mois de Pro pour 1 €",
      terms: "Payé une seule fois sur la page sécurisée de Mollie",
    };
    render(
      <Fr>
        <PlanPicker
          orgSlug="club"
          prices={prices}
          currency="EUR"
          trial={false}
          offer={offer}
        />
      </Fr>,
    );
    expect(screen.queryByRole("button", { name: b.startTrial })).toBeNull();
    const buttons = screen.getAllByRole("button").map((x) => x.textContent);
    expect(buttons).toEqual([offer.cta, b.subscribeNow]);
    expect(screen.getByText(offer.terms)).toBeTruthy();
    expect(screen.getByText(b.subscribeTerms!)).toBeTruthy();
    await click(offer.cta);
    await waitFor(() => expect(actions.checkoutAction).toHaveBeenCalled());
    expect(sent().get("mode")).toBe("offer");
  });
});
