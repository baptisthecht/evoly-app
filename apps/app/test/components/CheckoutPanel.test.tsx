import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { formatMoney } from "@evoly/i18n";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import type { ReservationView } from "@/app/site/[sub]/[eventSlug]/actions";
import { CheckoutPanel } from "@/components/public/CheckoutPanel";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({
  submitBuyerAction: vi.fn(),
  cancelReservationAction: vi.fn(),
  changeSeatsAction: vi.fn(),
}));
vi.mock("@/app/site/[sub]/[eventSlug]/actions", () => actions);
const completed = vi.hoisted(() => vi.fn());
vi.mock("@/components/public/embedEvents", () => ({
  notifyOrderCompleted: completed,
}));
vi.mock("@/components/public/SeatMapPicker", () => ({
  SeatMapPicker: () => null,
}));

const reservation = (over: Partial<ReservationView> = {}): ReservationView => ({
  options: [],
  token: "jeton-123",
  reference: "EVO-ABC",
  expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  currency: "EUR",
  totalMinor: 0,
  serviceFeeMinor: 0,
  payableMinor: 0,
  isFree: true,
  discountMinor: 0,
  promoCode: null,
  lines: [
    {
      orderItemId: "i1",
      ticketTypeId: "t1",
      name: "Fosse",
      tierName: null,
      quantity: 2,
      unitPriceMinor: 0,
      nominative: false,
    },
  ],
  questions: { order: [], perLine: {} },
  ...over,
});
const assign = vi.fn();
const draw = (
  r: ReservationView,
  props: Partial<{
    requirePhone: boolean;
    onCancel: () => void;
  }> = {},
) =>
  render(
    <Fr>
      <CheckoutPanel
        reservation={r}
        organizationName="Club test"
        requirePhone={props.requirePhone ?? false}
        onCancel={props.onCancel ?? vi.fn()}
      />
    </Fr>,
  );
const fill = async (
  user: ReturnType<typeof userEvent.setup>,
  buyer = { first: "Léa", last: "Martin", email: "lea@exemple.be" },
) => {
  if (buyer.first)
    await user.type(
      screen.getByLabelText(new RegExp(fr.checkout.firstName), {
        selector: "#buyer-first",
      }),
      buyer.first,
    );
  if (buyer.last)
    await user.type(
      screen.getByLabelText(new RegExp(fr.checkout.lastName), {
        selector: "#buyer-last",
      }),
      buyer.last,
    );
  if (buyer.email)
    await user.type(
      screen.getByLabelText(new RegExp(fr.checkout.email), {
        selector: "#buyer-email",
      }),
      buyer.email,
    );
};

beforeEach(() => {
  for (const f of Object.values(actions)) f.mockReset();
  completed.mockReset();
  assign.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
});
afterEach(() => vi.unstubAllGlobals());

describe("panier (paiement et commande gratuite)", () => {
  it("commande gratuite remplie : coordonnées envoyées, commande terminée signalée, acheteur envoyé vers ses billets", async () => {
    actions.submitBuyerAction.mockResolvedValue({ ok: true });
    draw(reservation());
    const user = userEvent.setup();
    await fill(user);
    await user.click(
      screen.getByRole("button", { name: fr.checkout.confirmFree }),
    );
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith("/billets/jeton-123"),
    );
    expect(actions.submitBuyerAction).toHaveBeenCalledWith(
      "jeton-123",
      expect.objectContaining({
        firstName: "Léa",
        lastName: "Martin",
        email: "lea@exemple.be",
      }),
    );
    expect(completed).toHaveBeenCalledWith(2, 0, "EUR");
  });

  it("formulaire vide ou adresse invalide : erreurs affichées, rien n'est envoyé", async () => {
    draw(reservation());
    const user = userEvent.setup();
    await fill(user, { first: "", last: "", email: "lea@exemple" });
    await user.click(
      screen.getByRole("button", { name: fr.checkout.confirmFree }),
    );
    expect(
      screen.getAllByText(fr.checkout.required).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(fr.checkout.invalidEmail)).toBeTruthy();
    expect(actions.submitBuyerAction).not.toHaveBeenCalled();
  });

  it("refus du serveur : l'explication s'affiche et le bouton redevient utilisable", async () => {
    actions.submitBuyerAction.mockResolvedValue({
      ok: false,
      error: "QUELQUE_CHOSE_D_INCONNU",
    });
    draw(reservation());
    const user = userEvent.setup();
    await fill(user);
    await user.click(
      screen.getByRole("button", { name: fr.checkout.confirmFree }),
    );
    await screen.findByText(fr.checkout.error_UNKNOWN);
    expect(
      (
        screen.getByRole("button", {
          name: fr.checkout.confirmFree,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it("réservation expirée : le panier l'annonce et propose de recommencer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      draw(
        reservation({ expiresAt: new Date(Date.now() + 2_000).toISOString() }),
      );
      expect(screen.queryByText(fr.checkout.expired)).toBeNull();
      await act(async () => void (await vi.advanceTimersByTimeAsync(3_000)));
      expect(screen.getByText(fr.checkout.expired)).toBeTruthy();
      expect(
        screen.getByRole("button", { name: fr.checkout.restart }),
      ).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("billet payant sans paiement configuré : le panier le dit, aucun bouton de paiement inutilisable", () => {
    draw(
      reservation({
        isFree: false,
        totalMinor: 2_500,
        payableMinor: 2_500,
        lines: [
          {
            orderItemId: "i1",
            ticketTypeId: "t1",
            name: "Fosse",
            tierName: null,
            quantity: 1,
            unitPriceMinor: 2_500,
            nominative: false,
          },
        ],
      }),
    );
    expect(screen.getByText(fr.checkout.paymentsUnavailable)).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: new RegExp(fr.checkout.confirmFree),
      }),
    ).toBeNull();
  });

  it("billets nominatifs sans les noms : l'envoi est bloqué", async () => {
    draw(
      reservation({
        lines: [
          {
            orderItemId: "i1",
            ticketTypeId: "t1",
            name: "Gala",
            tierName: null,
            quantity: 2,
            unitPriceMinor: 0,
            nominative: true,
          },
        ],
      }),
    );
    const user = userEvent.setup();
    await fill(user);
    await user.click(
      screen.getByRole("button", { name: fr.checkout.confirmFree }),
    );
    expect(screen.getByText(fr.checkout.holdersRequired)).toBeTruthy();
    expect(actions.submitBuyerAction).not.toHaveBeenCalled();
  });

  it("téléphone obligatoire : l'envoi est bloqué tant qu'il manque", async () => {
    draw(reservation(), { requirePhone: true });
    const user = userEvent.setup();
    await fill(user);
    await user.click(
      screen.getByRole("button", { name: fr.checkout.confirmFree }),
    );
    expect(actions.submitBuyerAction).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(fr.checkout.required).length,
    ).toBeGreaterThanOrEqual(1);
  });
});

describe("panier : questions, titulaires, adresse, options", () => {
  const order = {
    id: "q1",
    label: "Comment nous avez-vous connus ?",
    helpText: null,
    type: "SELECT",
    required: true,
    options: ["Un ami", "Instagram"],
    scope: "ORDER",
  };
  const ticket = {
    id: "q2",
    label: "Régime alimentaire",
    helpText: null,
    type: "TEXT",
    required: true,
    options: null,
    scope: "TICKET",
  };
  const confirm = () =>
    screen.getByRole("button", { name: fr.checkout.confirmFree });
  const sent = () =>
    (actions.submitBuyerAction.mock.calls[0] as unknown[]).find(
      (x) => x && typeof x === "object" && "firstName" in (x as object),
    ) as Record<string, unknown>;

  it("questions obligatoires : refusées tant qu'elles sont vides, puis envoyées pour la commande et pour chaque billet", async () => {
    actions.submitBuyerAction.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    draw(
      reservation({
        questions: { order: [order], perLine: { i1: [ticket] } } as never,
      }),
    );
    await fill(user);
    await user.click(confirm());
    expect(actions.submitBuyerAction).not.toHaveBeenCalled();
    await user.selectOptions(
      screen.getByLabelText(new RegExp(order.label.replace("?", "\\?"))),
      "Un ami",
    );
    await user.type(document.getElementById("q-i1-0-q2")!, "Végétarien");
    await user.type(document.getElementById("q-i1-1-q2")!, "Sans gluten");
    await user.click(confirm());
    await waitFor(() => expect(actions.submitBuyerAction).toHaveBeenCalled());
    expect(sent().answers).toEqual({
      order: { q1: "Un ami" },
      tickets: { i1: [{ q2: "Végétarien" }, { q2: "Sans gluten" }] },
    });
  });

  it("billets nominatifs : titulaires exigés ; « C'est moi » recopie l'acheteur", async () => {
    actions.submitBuyerAction.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    draw(
      reservation({
        lines: [
          {
            orderItemId: "i1",
            ticketTypeId: "t1",
            name: "Fosse",
            tierName: null,
            quantity: 2,
            unitPriceMinor: 0,
            nominative: true,
          },
        ],
      }),
    );
    await fill(user);
    await user.click(confirm());
    expect(actions.submitBuyerAction).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(fr.checkout.holdersRequired).length,
    ).toBeGreaterThan(0);
    await user.click(
      screen.getByRole("button", { name: fr.checkout.holderIsMe }),
    );
    const holder = (key: "holderFirstName" | "holderLastName", index: number) =>
      screen.getByLabelText(
        fr.checkout[key]!.replace("{index}", String(index)).replace(
          "{name}",
          "Fosse",
        ),
      );
    expect((holder("holderFirstName", 1) as HTMLInputElement).value).toBe(
      "Léa",
    );
    await user.type(holder("holderFirstName", 2), "Tom");
    await user.type(holder("holderLastName", 2), "Dubois");
    await user.click(confirm());
    await waitFor(() => expect(actions.submitBuyerAction).toHaveBeenCalled());
    expect(sent().holders).toEqual({
      i1: [
        { firstName: "Léa", lastName: "Martin" },
        { firstName: "Tom", lastName: "Dubois" },
      ],
    });
  });

  it("faute de frappe dans l'adresse : suggestion proposée, appliquée d'un clic", async () => {
    const user = userEvent.setup();
    draw(reservation());
    await fill(user, { first: "Léa", last: "Martin", email: "lea@gmial.com" });
    await user.tab();
    await user.click(
      await screen.findByRole("button", { name: /lea@gmail\.com/ }),
    );
    expect(
      (document.getElementById("buyer-email") as HTMLInputElement).value,
    ).toBe("lea@gmail.com");
  });

  it("options dans le récapitulatif ; revenir au choix des billets annule la réservation", async () => {
    actions.cancelReservationAction.mockResolvedValue({ ok: true });
    const onCancel = vi.fn();
    const user = userEvent.setup();
    draw(
      reservation({
        options: [
          { optionId: "o1", name: "Boisson", quantity: 2, unitPriceMinor: 300 },
        ],
      }),
      { onCancel },
    );
    // récapitulatif : la ligne de l'option et son montant, avec ses centimes comme la page de vente (6,00 €)
    const summary = document.body.textContent!.replace(/\s+/g, " ");
    expect(summary).toContain("2 × Boisson");
    expect(summary).toContain(
      formatMoney(600, "EUR", "fr").replace(/\s+/g, " "),
    );
    await user.click(
      screen.getByRole("button", { name: fr.checkout.changeSelection }),
    );
    await waitFor(() => expect(onCancel).toHaveBeenCalled());
    expect(actions.cancelReservationAction).toHaveBeenCalledWith("jeton-123");
  });
});

describe("panier : frais de service payés par l'acheteur (RG-FEE-22)", () => {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  // un billet à 10 € : 0,49 € + 3 %, soit 0,79 € de frais et 10,79 € à payer sur la page de Mollie
  const paid = (over: Partial<ReservationView> = {}) =>
    reservation({
      isFree: false,
      mollie: true,
      totalMinor: 1_000,
      serviceFeeMinor: 79,
      payableMinor: 1_079,
      lines: [
        {
          orderItemId: "i1",
          ticketTypeId: "t1",
          name: "Fosse",
          tierName: null,
          quantity: 1,
          unitPriceMinor: 1_000,
          nominative: false,
        },
      ],
      ...over,
    });
  const feeLine = () => {
    const el = screen.queryByText(fr.checkout.serviceFee, {
      selector: "li > span",
    });
    return el ? norm(el.parentElement!.textContent!) : null;
  };
  const totalLine = () =>
    norm(
      screen.getByText(fr.public.total, { selector: "li > span" })
        .parentElement!.textContent!,
    );
  const payButton = () =>
    screen.getByRole("button", {
      name: (n) => n.startsWith(fr.checkout.pay.split("{")[0]!.trim()),
    });

  it("une étape à part (maquette, « Vos coordonnées ») : son titre reçoit le focus, un cadenas sur le bouton de paiement", () => {
    draw(paid());
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: fr.checkout.detailsTitle }),
    );
    expect(payButton().querySelector("svg")).toBeTruthy();
    // le retour est le bouton « Modifier ma sélection », une flèche
    expect(
      screen.getByRole("button", { name: fr.checkout.changeSelection })
        .textContent,
    ).toBe("");
  });

  it("récapitulatif : ligne « Frais de service », total frais compris, mention « non remboursables »", () => {
    draw(paid());
    expect(feeLine()).toBe(`${fr.checkout.serviceFee}0,79 €`);
    expect(totalLine()).toBe(`${fr.public.total}10,79 €`);
    expect(screen.getByText(fr.checkout.serviceFeeNotRefundable)).toBeTruthy();
    expect(fr.checkout.serviceFeeNotRefundable).toContain("pas remboursables");
  });

  it("bouton de paiement au montant frais compris ; la commande terminée est annoncée à ce montant", async () => {
    actions.submitBuyerAction.mockResolvedValue({
      ok: true,
      data: { kind: "PAID" },
    });
    draw(paid());
    expect(norm(payButton().textContent!)).toBe(
      norm(fr.checkout.pay.replace("{amount}", "10,79 €")),
    );
    const user = userEvent.setup();
    await fill(user);
    await user.click(payButton());
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith("/billets/jeton-123"),
    );
    expect(completed).toHaveBeenCalledWith(1, 1_079, "EUR");
  });

  it("sans frais de service (offre Partenaire) : ni ligne ni mention, le bouton reprend le total des billets", () => {
    draw(paid({ serviceFeeMinor: 0, payableMinor: 1_000 }));
    expect(feeLine()).toBeNull();
    expect(screen.queryByText(fr.checkout.serviceFeeNotRefundable)).toBeNull();
    expect(totalLine()).toBe(`${fr.public.total}10,00 €`);
    expect(norm(payButton().textContent!)).toBe(
      norm(fr.checkout.pay.replace("{amount}", "10,00 €")),
    );
  });

  it("commande gratuite : aucun frais, ni ligne ni mention, confirmation sans paiement", () => {
    draw(reservation());
    expect(feeLine()).toBeNull();
    expect(screen.queryByText(fr.checkout.serviceFeeNotRefundable)).toBeNull();
    expect(
      screen.getByRole("button", { name: fr.checkout.confirmFree }),
    ).toBeTruthy();
  });
});
