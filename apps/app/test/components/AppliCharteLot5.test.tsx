import { EUR_TERMS } from "@evoly/core";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { TicketTypeForm } from "@/app/o/[orgSlug]/events/[eventId]/tickets/TicketTypeEditor";
import type { TicketTypeRow } from "@/app/o/[orgSlug]/events/[eventId]/tickets/TicketTypeEditor";
import { TicketTypesTable } from "@/app/o/[orgSlug]/events/[eventId]/tickets/TicketTypesTable";
import { ButtonTabs } from "@/components/ui/ButtonTabs";
import { segClass, segItemClass, segLinkClass } from "@/components/ui/Controls";
import { DateTimeField } from "@/components/ui/DateTimeField";
import { Field, Input } from "@/components/ui/Field";
import { Fr } from "./intl";

const nav = vi.hoisted(() => ({ path: "/o/club/events/e1/tickets" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/app/o/[orgSlug]/events/actions", () => ({
  saveTicketTypeAction: vi.fn(),
  ticketCommandAction: vi.fn(),
  saveTiersAction: vi.fn(),
}));

// nouvelle charte, lot 5 (maquette UIUX/appli-charte : « Tarifs », « Nouveau tarif »)
const tk = fr.tickets as unknown as Record<string, string>;

describe("choix segmenté (« .segmented ») : une pilule", () => {
  it("le choix segmenté et ses options sont des pilules ; choisie, l'option est sur blanc, en graisse 600", () => {
    expect(segClass).toContain("rounded-[999px]");
    expect(segItemClass).toContain("rounded-[999px]");
    expect(segLinkClass).toContain("rounded-[999px]");
    expect(segLinkClass).toContain("aria-[current=true]:font-semibold");
  });

  it("onglets en boutons de la billetterie : la pilule de 42 px, l'onglet ouvert marqué pour les lecteurs d'écran, le compteur après une espace", () => {
    render(
      <ButtonTabs
        label="Billetterie"
        items={[
          { href: "/o/club/events/e1/tickets", label: "Tarifs" },
          {
            href: "/o/club/events/e1/tickets/questions",
            label: "Questions",
            count: 3,
          },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Billetterie" });
    expect(within(nav).getByRole("list").className).toContain(
      "rounded-[999px]",
    );
    const on = within(nav).getByRole("link", { name: "Tarifs" });
    expect(on.getAttribute("aria-current")).toBe("page");
    expect(on.className).toContain("min-h-9");
    expect(on.className).toContain("font-semibold");
    expect(on.className).toContain("shadow-[var(--seg-shadow)]");
    const off = within(nav).getByRole("link", { name: "Questions 3" });
    expect(off.getAttribute("aria-current")).toBeNull();
    expect(off.className).toContain("font-medium");
    expect(off.className).toContain("text-ink-soft");
  });
});

describe("champs de la nouvelle charte", () => {
  it("prix : la devise dans le champ, à droite, en gris, lue avec le libellé seulement", () => {
    render(
      <Field label="Prix" htmlFor="p">
        <Input id="p" suffix="€" />
      </Field>,
    );
    const input = screen.getByLabelText("Prix");
    expect(input.className).toContain("pr-10");
    const unit = input.parentElement!.querySelector("[aria-hidden]")!;
    expect(unit.textContent).toBe("€");
    expect(unit.className).toContain("text-ink-soft");
  });

  it("libellé et champ : 8 px entre eux", () => {
    const { container } = render(
      <Field label="Nom" htmlFor="n">
        <Input id="n" />
      </Field>,
    );
    expect((container.firstChild as HTMLElement).className).toContain("gap-2");
  });

  it("date : le calendrier gris à gauche, le texte 12 px après lui ; au repos, la date mise en forme", () => {
    const { container } = render(
      <DateTimeField
        locale="fr"
        aria-label="Début des ventes"
        defaultValue="2026-12-01T20:00"
      />,
    );
    const icon = container.querySelector("svg")!;
    expect(icon.getAttribute("class")).toContain("text-ink-soft");
    const input = screen.getByLabelText("Début des ventes");
    expect(input.className).toContain("pl-12");
    expect(container.textContent).toContain("er");
    expect(container.textContent).toContain("déc.");
  });
});

describe("fenêtre « Nouveau tarif » (maquette)", () => {
  const form = () =>
    render(
      <Fr>
        <TicketTypeForm
          orgSlug="club"
          eventId="e1"
          row={null}
          terms={EUR_TERMS.free}
        />
      </Fr>,
    );

  it("le nom avec son exemple, le prix avec sa devise, sans phrase d'exemple sous les champs", () => {
    const { container } = form();
    expect(
      (screen.getByLabelText(new RegExp(`^${tk.name}`)) as HTMLInputElement)
        .placeholder,
    ).toBe(tk.namePlaceholder);
    const price = screen.getByLabelText(new RegExp(`^${tk.price}`));
    expect(price.parentElement!.textContent).toContain("€");
    expect(container.textContent).not.toContain("Les acheteurs verront");
  });

  it("« Limiter par personne » : le libellé et son aide à gauche, l'interrupteur à droite", () => {
    form();
    const sw = screen.getByRole("switch", { name: tk.limitPerBuyer });
    const row = sw.parentElement!;
    expect(row.className).toContain("justify-between");
    expect(row.lastElementChild).toBe(sw);
    expect(row.textContent).toContain(tk.maxPerBuyerHint);
  });

  it("« Plus d'options » : un lien souligné qui déplie les réglages rares", () => {
    form();
    const more = screen.getByRole("button", { name: tk.moreOptions });
    expect(more.className).toContain("underline");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByLabelText(tk.description!)).toBeTruthy();
  });
});

describe("tableau des tarifs (maquette « Tarifs »)", () => {
  const tt = (over: Partial<TicketTypeRow>): TicketTypeRow => ({
    id: "t1",
    name: "Prévente",
    description: "",
    price: "14",
    priceMinor: 1400,
    quantity: "120",
    quantitySold: 120,
    minPerOrder: 1,
    maxPerOrder: 10,
    maxPerBuyer: null,
    salesStartLocal: "",
    salesEndLocal: "2026-12-01T23:59",
    visibility: "VISIBLE",
    status: "ACTIVE",
    isNominative: false,
    requireHolderEmail: false,
    resaleAllowed: true,
    priceLocked: true,
    tiers: [],
    ...over,
  });
  const table = (manage: boolean) =>
    render(
      <Fr>
        <TicketTypesTable
          orgSlug="club"
          eventId="e1"
          terms={EUR_TERMS.free}
          currency="EUR"
          tiersEnabled={false}
          tiersLocked={false}
          manage={manage}
          rows={[
            tt({}),
            tt({
              id: "t2",
              name: "Sur place",
              quantitySold: 3,
              status: "SOLD_OUT",
            }),
            tt({
              id: "t3",
              name: "Normal",
              quantitySold: 172,
              quantity: "240",
            }),
          ]}
        />
      </Fr>,
    );

  it("vendu jusqu'au bout ou marqué complet : « Épuisé » avec sa pastille pleine ; sinon le point de couleur", () => {
    table(true);
    const rows = screen.getAllByRole("row").slice(1);
    for (const r of rows.slice(0, 2)) {
      const badge = within(r).getByText(tk.tableSoldOut!);
      expect(badge.closest("span")!.querySelector("svg")).toBeTruthy();
    }
    expect(rows[2]!.textContent).toContain(tk.status_ACTIVE);
    // la période avec le mois en entier, « 1er » en exposant
    expect(rows[0]!.textContent).toContain("1er décembre");
    expect(rows[0]!.querySelector("sup")!.textContent).toBe("er");
    // « 120 sur 120 », puis la jauge fine, verte au complet
    expect(rows[0]!.textContent).toContain("120 sur 120");
  });

  it("« ··· » ouvre la fenêtre du tarif ; il n'existe que pour qui peut gérer les tarifs", async () => {
    table(true);
    const more = screen.getByRole("button", {
      name: tk.rowActions!.replace("{name}", "Normal"),
    });
    await act(async () => void fireEvent.click(more));
    expect(screen.getByRole("dialog", { name: "Normal" })).toBeTruthy();
  });

  it("en lecture seule : ni « ··· » ni colonne d'actions", () => {
    table(false);
    expect(
      screen.queryByRole("button", {
        name: tk.rowActions!.replace("{name}", "Normal"),
      }),
    ).toBeNull();
    expect(screen.queryByText(tk.actionsColumn!)).toBeNull();
  });
});
