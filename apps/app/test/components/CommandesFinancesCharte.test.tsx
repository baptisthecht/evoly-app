import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FinanceOptionsTable } from "@/app/o/[orgSlug]/finances/FinanceTables";
import {
  EmptyBlock,
  OrderStatusBadge,
  TicketStatusBadge,
  ToneBadge,
} from "@/components/orders/StatusBadges";
import { FilterSelect } from "@/components/ui/FilterSelect";

// commandes et finances dans la nouvelle charte (maquette UIUX/appli-charte, « L'espace organisateur, validé ») :
// statuts en badges A, état vide, tableau des options, liste de filtre
const tone = (el: HTMLElement) =>
  el
    .querySelector<HTMLElement>("[style*='--state-c']")
    ?.style.getPropertyValue("--state-c") ?? null;
const dot = (el: HTMLElement) =>
  el.querySelector<HTMLElement>(".evoly-state-pt")?.style.background ?? null;

describe("statuts d'une commande et d'un billet", () => {
  it("commande : payée en vert, remboursée en partie en orange, en échec en rouge, les autres avec le point gris", () => {
    const { container } = render(
      <>
        <OrderStatusBadge status="PAID">Payée</OrderStatusBadge>
        <OrderStatusBadge status="PARTIALLY_REFUNDED">
          Remboursée en partie
        </OrderStatusBadge>
        <OrderStatusBadge status="FAILED">En échec</OrderStatusBadge>
        <OrderStatusBadge status="REFUNDED">Remboursée</OrderStatusBadge>
      </>,
    );
    const [paid, partial, failed, refunded] = [
      ...container.querySelectorAll<HTMLElement>(".evoly-state"),
    ];
    expect(paid!.textContent).toBe("Payée");
    expect(tone(paid!)).toBe("var(--positive)");
    expect(tone(partial!)).toBe("var(--warning)");
    expect(tone(failed!)).toBe("var(--danger)");
    // une pastille pleine ou le point, jamais les deux
    expect(dot(paid!)).toBeNull();
    expect(tone(refunded!)).toBeNull();
    expect(dot(refunded!)).toBe("var(--ink-mute)");
  });

  it("par son ton (liste des commandes) : réussi en vert, à surveiller en orange, en échec en rouge, sinon le point gris", () => {
    const { container } = render(
      <>
        <ToneBadge tone="success">Payée</ToneBadge>
        <ToneBadge tone="warning">Remboursement demandé</ToneBadge>
        <ToneBadge tone="danger">Signalé</ToneBadge>
        <ToneBadge tone="neutral">Annulée</ToneBadge>
      </>,
    );
    const [ok, warn, ko, other] = [
      ...container.querySelectorAll<HTMLElement>(".evoly-state"),
    ];
    expect(tone(ok!)).toBe("var(--positive)");
    expect(tone(warn!)).toBe("var(--warning)");
    expect(tone(ko!)).toBe("var(--danger)");
    expect(dot(ok!)).toBeNull();
    expect(tone(other!)).toBeNull();
    expect(dot(other!)).toBe("var(--ink-mute)");
    expect(other!.textContent).toBe("Annulée");
  });

  it("billet : valide en vert, entré à l'encre, remboursé avec le point gris", () => {
    const { container } = render(
      <>
        <TicketStatusBadge status="VALID">Valide</TicketStatusBadge>
        <TicketStatusBadge status="CHECKED_IN">Entré</TicketStatusBadge>
        <TicketStatusBadge status="REFUNDED">Remboursé</TicketStatusBadge>
      </>,
    );
    const [valid, inside, refunded] = [
      ...container.querySelectorAll<HTMLElement>(".evoly-state"),
    ];
    expect(tone(valid!)).toBe("var(--positive)");
    expect(tone(inside!)).toBe("var(--ink)");
    expect(dot(refunded!)).toBe("var(--ink-mute)");
  });
});

describe("état vide", () => {
  it("le pictogramme caché aux lecteurs d'écran, le titre, la phrase et l'action ; sans phrase ni action, le titre seul", () => {
    const { container, rerender } = render(
      <EmptyBlock
        icon="i-ticket"
        title="Aucune commande pour l'instant"
        action={<button type="button">Copier le lien</button>}
      >
        Les commandes apparaissent ici dès la première vente.
      </EmptyBlock>,
    );
    expect(container.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
    expect(screen.getByText("Aucune commande pour l'instant")).toBeTruthy();
    expect(
      screen.getByText("Les commandes apparaissent ici dès la première vente."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copier le lien" })).toBeTruthy();
    rerender(
      <EmptyBlock icon="i-card" title="Aucune vente sur cette période." />,
    );
    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("finances : options vendues", () => {
  it("le nom de l'option en tête de sa ligne, les quantités et le montant, puis le total", () => {
    render(
      <FinanceOptionsTable
        labels={{
          option: "Option",
          event: "Événement",
          sold: "Vendues",
          redeemed: "Retirées",
          amount: "Montant",
        }}
        rows={[
          {
            id: "o1",
            name: "Jeton boisson",
            eventTitle: "Bal folk des Rois",
            sold: 2,
            redeemed: 1,
            amount: "6,00 €",
          },
        ]}
        total={{ label: "Total", sold: 2, redeemed: 1, amount: "6,00 €" }}
      />,
    );
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(
      within(rows[0]!)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual(["Option", "Événement", "Vendues", "Retirées", "Montant"]);
    expect(
      within(rows[1]!).getByRole("rowheader", { name: "Jeton boisson" }),
    ).toBeTruthy();
    expect(rows[1]!.textContent).toBe("Jeton boissonBal folk des Rois216,00 €");
    expect(rows[2]!.textContent).toBe("Total216,00 €");
    expect(rows[2]!.className).toContain("font-medium");
  });
});

describe("liste de filtre de la nouvelle charte", () => {
  it("la valeur seule, en graisse normale ; choisir une autre valeur l'affiche et envoie le formulaire", () => {
    const submit = vi.fn((e: Event) => e.preventDefault());
    const { container } = render(
      <form onSubmit={(e) => submit(e.nativeEvent)}>
        <FilterSelect
          variant="select"
          name="period"
          aria-label="Période"
          valueLabel="Les 30 derniers jours"
          defaultValue="LAST_30_DAYS"
          autoSubmit
        >
          <option value="LAST_30_DAYS">Les 30 derniers jours</option>
          <option value="ALL">Depuis le début</option>
        </FilterSelect>
      </form>,
    );
    const label = container.querySelector("label")!;
    // pas de valeur en gras : un texte à l'encre, puis le chevron
    expect(label.querySelector("b")).toBeNull();
    expect(label.querySelector("span.text-ink")!.textContent).toBe(
      "Les 30 derniers jours",
    );
    expect(label.querySelector("svg")!.getAttribute("class")).toContain(
      "size-4",
    );
    // jsdom n'a pas requestSubmit sur tous les formulaires : on l'assure
    const form = container.querySelector("form")!;
    form.requestSubmit = () => submit(new Event("submit"));
    fireEvent.change(screen.getByRole("combobox", { name: "Période" }), {
      target: { value: "ALL" },
    });
    expect(label.querySelector("span.text-ink")!.textContent).toBe(
      "Depuis le début",
    );
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
