import { EUR_TERMS } from "@evoly/core";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { CompareOffers } from "@/app/o/[orgSlug]/billing/CompareOffers";
import { EventResaleTable } from "@/app/o/[orgSlug]/events/[eventId]/resale/EventResaleTable";
import { OptionsTable } from "@/app/o/[orgSlug]/events/[eventId]/options/OptionsTable";
import { PromoTable } from "@/app/o/[orgSlug]/events/[eventId]/promo/PromoTable";
import { ComplimentaryTable } from "@/app/o/[orgSlug]/events/[eventId]/tickets/complimentary/ComplimentaryTable";
import { TicketTypesTable } from "@/app/o/[orgSlug]/events/[eventId]/tickets/TicketTypesTable";
import type { TicketTypeRow } from "@/app/o/[orgSlug]/events/[eventId]/tickets/TicketTypeEditor";
import { FinanceEventsTable } from "@/app/o/[orgSlug]/finances/FinanceTables";
import {
  CampaignsTable,
  ContactsTable,
  ImportDialog,
} from "@/app/o/[orgSlug]/marketing/MarketingTables";
import {
  InviteDialog,
  MembersTable,
} from "@/app/o/[orgSlug]/members/MembersTable";
import { OrdersTable } from "@/app/o/[orgSlug]/orders/OrdersTable";
import { ResaleTable } from "@/app/o/[orgSlug]/resale/ResaleTable";
import { Fr } from "./intl";

// tableaux de la refonte (étape 3) : pastilles, jauges, liens, actions et fenêtres
const ev = vi.hoisted(() =>
  Object.fromEntries(
    [
      "cancelListingAction",
      "complimentaryAction",
      "createOptionAction",
      "createPromoAction",
      "optionCommandAction",
      "optionsRefundPolicyAction",
      "promoCommandAction",
      "saveTicketTypeAction",
      "saveTiersAction",
      "ticketCommandAction",
      "updateOptionAction",
    ].map((k) => [k, vi.fn(async () => null)]),
  ),
);
const team = vi.hoisted(() =>
  Object.fromEntries(
    [
      "deleteRoleAction",
      "invitationCommandAction",
      "inviteAction",
      "leaveAction",
      "memberRoleAction",
      "removeMemberAction",
      "saveRoleAction",
      "transferAction",
    ].map((k) => [k, vi.fn(async () => null)]),
  ),
);
vi.mock("@/app/o/[orgSlug]/events/actions", () => ev);
vi.mock("@/app/o/[orgSlug]/members/actions", () => team);
// actions serveur des tableaux de la refonte A3 (renvoi groupé des billets, « Dernières places »)
vi.mock("@/app/o/[orgSlug]/orders/actions", () => ({
  resendManyAction: vi.fn(async () => null),
}));
vi.mock("@/app/o/[orgSlug]/marketing/actions", () => ({
  enableLastTicketsAction: vi.fn(async () => null),
  importContactsAction: vi.fn(async () => null),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/o/club",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
const all = fr as unknown as Record<string, Record<string, string>>;
const table = () => screen.getByRole("table");
const draw = (ui: React.ReactNode) => render(<Fr>{ui}</Fr>);

describe("codes promo et équipe", () => {
  it("codes promo : jauge des utilisations, point (sans pulsation) pour un code actif, supprimer seulement s'il n'a pas servi", () => {
    draw(
      <PromoTable
        orgSlug="club"
        eventId="e1"
        manage
        rows={[
          {
            id: "p1",
            code: "GALA",
            active: true,
            unlocks: true,
            value: "−20 %",
            scope: "Tous les tarifs",
            used: 5,
            max: 10,
            until: null,
          },
          {
            id: "p2",
            code: "VIP",
            active: false,
            unlocks: false,
            value: "Gratuit",
            scope: "VIP",
            used: 0,
            max: null,
            until: "12 mai",
          },
        ]}
      />,
    );
    const rows = within(table()).getAllByRole("row").slice(1);
    const gala = rows.find((r) => r.textContent!.includes("GALA"))!;
    expect(gala.textContent).toContain("5 / 10 utilisations");
    expect(
      gala.querySelector<HTMLElement>('[style*="width"]')!.style.width,
    ).toBe("50%");
    expect(gala.querySelector(".evoly-state-pt")).toBeTruthy();
    expect(gala.querySelector(".animate-ping")).toBeNull(); // refonte A3 : aucun mouvement continu
    expect(gala.textContent).toContain(all.promo!.unlocks);
    expect(
      within(gala).queryByRole("button", { name: all.promo!.delete }),
    ).toBeNull();
    const vip = rows.find((r) => r.textContent!.includes("VIP"))!;
    expect(
      within(vip).getByRole("button", { name: all.promo!.delete }),
    ).toBeTruthy();
    expect(
      within(vip).getByRole("button", { name: all.promo!.activate }),
    ).toBeTruthy();
  });

  it("membres : initiales, rôle modifiable sur place ou pastille ; inviter ouvre la fenêtre", async () => {
    draw(
      <>
        <InviteDialog
          orgSlug="club"
          roles={[{ id: "r1", label: "Billetterie" }]}
        />
        <MembersTable
          orgSlug="club"
          roles={[{ id: "r1", label: "Billetterie" }]}
          rows={[
            {
              id: "m1",
              name: "Léa Martin",
              email: "lea@club.be",
              joined: "1 mars",
              joinedAt: 1,
              self: true,
              owner: true,
              suspended: false,
              roleId: "o",
              roleLabel: "Propriétaire",
              editable: false,
            },
            {
              id: "m2",
              name: "Tom Dubois",
              email: "tom@club.be",
              joined: "2 mars",
              joinedAt: 2,
              self: false,
              owner: false,
              suspended: true,
              roleId: "r1",
              roleLabel: "Billetterie",
              editable: true,
            },
          ]}
        />
      </>,
    );
    const rows = within(table()).getAllByRole("row").slice(1);
    expect(rows[0]!.textContent).toContain("LM");
    expect(rows[0]!.textContent).toContain("Propriétaire");
    // nouvelle charte : « (vous) » en gris après son nom, « Retirer » qui nomme le membre
    expect(rows[0]!.textContent).toContain(`Léa Martin ${all.team!.youSuffix}`);
    expect(
      within(rows[1]!).getByRole("button", {
        name: all.team!.removeNamed!.replace("{name}", "Tom Dubois"),
      }),
    ).toBeTruthy();
    expect(within(rows[1]!).getByRole("combobox")).toBeTruthy();
    expect(rows[1]!.textContent).toContain(all.team!.suspended);
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: all.team!.inviteTitle }),
        ),
    );
    expect(
      screen.getByRole("dialog", { name: all.team!.inviteTitle }),
    ).toBeTruthy();
  });
});

describe("marketing, commandes, revente", () => {
  it("contacts : consentement en pastille ; campagnes : lien vers la fiche, taux, point (sans pulsation) pendant l'envoi", () => {
    const { unmount } = draw(
      <ContactsTable
        rows={[
          {
            id: "c1",
            name: "Inès Benali",
            email: "ines@x.be",
            consent: "yes",
            consentLabel: "Accepte",
            consentDetail: "depuis le 1 mai",
            orders: 2,
            tickets: 3,
            spent: "45 €",
            spentMinor: 4500,
            last: "1 mai",
            lastAt: 1,
          },
        ]}
      />,
    );
    expect(within(table()).getByText("Accepte")).toBeTruthy();
    // nouvelle charte (maquette, écran Marketing) : la date en gris sous la pastille, plus d'initiales
    expect(within(table()).getByText("depuis le 1 mai")).toBeTruthy();
    expect(within(table()).queryByText("IB")).toBeNull();
    unmount();
    draw(
      <CampaignsTable
        rows={[
          {
            id: "k1",
            name: "Rentrée",
            subjectLine: "Objet : On rouvre",
            status: "SENDING",
            statusLabel: "En cours",
            recipients: 100,
            opensPct: 42,
            opens: 42,
            clicksPct: null,
            day: "2 mai",
            time: "10:00",
            whenAt: 1,
            href: "/o/club/marketing/campaigns/k1",
          },
        ]}
      />,
    );
    const row = within(table()).getAllByRole("row")[1]!;
    expect(
      within(row)
        .getByRole("link", { name: /Rentrée/ })
        .getAttribute("href"),
    ).toBe("/o/club/marketing/campaigns/k1");
    expect(row.textContent).toContain("42\u00a0%");
    expect(row.querySelector(".evoly-state-pt")).toBeTruthy();
    expect(row.querySelector(".animate-ping")).toBeNull();
  });

  it("import des contacts dans une fenêtre", async () => {
    draw(
      <ImportDialog label="Importer des contacts">
        <p>Formulaire d'import</p>
      </ImportDialog>,
    );
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: "Importer des contacts" }),
        ),
    );
    expect(
      within(screen.getByRole("dialog")).getByText("Formulaire d'import"),
    ).toBeTruthy();
  });

  it("commandes : pastille du canal, pastilles de suivi, seule une commande Evoly mène à sa fiche", () => {
    const base = {
      email: "x@y.be",
      reference: "R1",
      extra: [],
      tickets: 1,
      total: "10 €",
      totalMinor: 1000,
      refunded: null,
      day: "1 mai",
      time: "10:00",
      dateAt: 1,
    };
    draw(
      <OrdersTable
        caption="Commandes"
        orgSlug="club"
        canManage={false}
        rows={[
          {
            ...base,
            id: "o1",
            kind: "order",
            name: "Léa Martin",
            event: "Gala",
            channel: "Evoly",
            statusLabel: "Payée",
            statusTone: "success",
            extra: [{ label: "Remboursement demandé", tone: "warning" }],
            href: "/o/club/orders/o1",
          },
          {
            ...base,
            id: "x1",
            kind: "network",
            name: "Fnac 1234",
            event: "Debout",
            channel: "Fnac",
            statusLabel: "Pas encore entré",
            statusTone: "neutral",
            href: null,
          },
        ]}
        footer={<nav aria-label="Pagination">…</nav>}
      />,
    );
    const rows = within(table()).getAllByRole("row").slice(1);
    const order = rows.find((r) => r.textContent!.includes("Léa"))!;
    const network = rows.find((r) => r.textContent!.includes("Fnac 1234"))!;
    expect(
      within(order)
        .getByRole("link", { name: /^Léa Martin/ })
        .getAttribute("href"),
    ).toBe("/o/club/orders/o1");
    expect(order.textContent).toContain("Remboursement demandé");
    expect(within(network).queryByRole("link")).toBeNull();
    expect(network.textContent).toContain("Fnac");
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeTruthy();
  });

  it("revente : transfert en pastille, point (sans pulsation) en vente ; événement : échec expliqué, annulation possible seulement en vente", () => {
    const { unmount } = draw(
      <ResaleTable
        rows={[
          {
            id: "l1",
            code: "AB12",
            type: "Adulte",
            event: "Gala",
            price: null,
            priceMinor: 0,
            status: "ACTIVE",
            statusLabel: "En vente",
            tone: "success",
            listed: "1 mai",
            listedAt: 1,
            href: "/o/club/events/e1/resale",
          },
        ]}
      />,
    );
    const r = within(table()).getAllByRole("row")[1]!;
    expect(r.textContent).toContain(all.resaleAdmin!.transfer);
    expect(r.querySelector(".evoly-state-pt")).toBeTruthy();
    expect(r.querySelector(".animate-ping")).toBeNull();
    unmount();
    const row = {
      code: "CD34",
      type: "Adulte",
      seller: "s@x.be",
      price: "20 €",
      priceMinor: 2000,
      face: "25 €",
      listed: "1 mai",
      listedAt: 1,
      sold: null,
      refund: null,
    };
    draw(
      <EventResaleTable
        orgSlug="club"
        eventId="e1"
        rows={[
          {
            ...row,
            id: "a",
            status: "FAILED",
            statusLabel: "Échouée",
            tone: "danger",
            cancellable: false,
          },
          {
            ...row,
            id: "b",
            code: "EF56",
            status: "ACTIVE",
            statusLabel: "En vente",
            tone: "success",
            cancellable: true,
          },
        ]}
      />,
    );
    const rows = within(table()).getAllByRole("row").slice(1);
    const failed = rows.find((x) => x.textContent!.includes("CD34"))!;
    expect(failed.textContent).toContain(all.resaleAdmin!.failedHint);
    expect(within(failed).queryByRole("button")).toBeNull();
    expect(
      within(rows.find((x) => x.textContent!.includes("EF56"))!).getByRole(
        "button",
      ),
    ).toBeTruthy();
  });
});

describe("billetterie et finances", () => {
  it("billets offerts : entrées en pastilles ; « Offrir des billets » ouvre la fenêtre avec le formulaire", async () => {
    const row = {
      email: "g@x.be",
      types: "2 × Adulte",
      sent: "1 mai",
      sentAt: 1,
      href: "/o/club/orders/c",
    };
    draw(
      <ComplimentaryTable
        orgSlug="club"
        eventId="e1"
        manage
        ticketTypes={[{ id: "t1", name: "Adulte" }]}
        rows={[
          { ...row, id: "c1", name: "Tous", tickets: 2, entered: 2 },
          { ...row, id: "c2", name: "Moitié", tickets: 2, entered: 1 },
          { ...row, id: "c3", name: "Aucun", tickets: 2, entered: 0 },
        ]}
      />,
    );
    const text = within(table())
      .getAllByRole("row")
      .slice(1)
      .map((r) => r.textContent!);
    expect(text.some((x) => x.includes(all.complimentary!.allIn!))).toBe(true);
    expect(text.some((x) => x.includes("1 sur 2 entrés"))).toBe(true);
    expect(text.some((x) => x.includes(all.complimentary!.notYet!))).toBe(true);
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: all.complimentary!.new }),
        ),
    );
    expect(
      within(screen.getByRole("dialog")).getByLabelText(
        all.complimentary!.recipients!,
      ),
    ).toBeTruthy();
  });

  it("options : jauge du stock ; ajouter, réglages et modifier ouvrent chacun leur fenêtre", async () => {
    draw(
      <OptionsTable
        orgSlug="club"
        eventId="e1"
        manage
        symbol="€"
        refundAfterStart={false}
        intro="Options et consommations"
        rows={[
          {
            id: "op1",
            name: "Vestiaire",
            description: "",
            price: "2 €",
            priceMinor: 200,
            sold: 25,
            stock: 100,
            redeemed: 3,
            maxPerOrder: 4,
            active: true,
            initial: {
              id: "op1",
              name: "Vestiaire",
              description: "",
              price: "2.00",
              stock: "100",
              maxPerOrder: "4",
              standalone: false,
            },
          },
          // produit de la boutique repris : pastille « Boutique », stock partagé (RG-SHOP-13)
          {
            id: "op2",
            name: "T-shirt",
            description: "",
            price: "25 €",
            priceMinor: 2500,
            sold: 2,
            stock: null,
            redeemed: 0,
            maxPerOrder: 4,
            active: true,
            fromShop: true,
            shopStock: 7,
            initial: {
              id: "op2",
              name: "T-shirt",
              description: "",
              price: "25.00",
              stock: "",
              maxPerOrder: "4",
              standalone: false,
              productId: "p1",
            },
          },
          {
            id: "op3",
            name: "Affiche",
            description: "",
            price: "15 €",
            priceMinor: 1500,
            sold: 0,
            stock: null,
            redeemed: 0,
            maxPerOrder: 4,
            active: true,
            fromShop: true,
            shopStock: null,
            initial: {
              id: "op3",
              name: "Affiche",
              description: "",
              price: "15.00",
              stock: "",
              maxPerOrder: "4",
              standalone: false,
              productId: "p2",
            },
          },
        ]}
        products={[{ id: "p1", name: "T-shirt", price: "25 €" }]}
      />,
    );
    expect(screen.getAllByText(all.options!.fromShop!).length).toBe(2);
    expect(screen.getByText(`7 · ${all.options!.sharedStock}`)).toBeTruthy();
    const row = within(table()).getAllByRole("row")[1]!;
    expect(
      row.querySelector<HTMLElement>('[style*="width"]')!.style.width,
    ).toBe("25%");
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: all.options!.newTitle }),
        ),
    );
    expect(
      screen.getByRole("dialog", { name: all.options!.newTitle }),
    ).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: all.options!.settings }),
        ),
    );
    expect(
      screen.getByRole("dialog", { name: all.options!.settings }),
    ).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    await act(
      async () =>
        void fireEvent.click(
          within(row).getByRole("button", {
            name: all.options!.rowActions!.replace("{name}", "Vestiaire"),
          }),
        ),
    );
    expect(screen.getByRole("dialog", { name: "Vestiaire" })).toBeTruthy();
    // comme pour un tarif : les actions de l'option sont dans sa fenêtre, plus dans la rangée
    expect(
      within(screen.getByRole("dialog", { name: "Vestiaire" })).getByRole(
        "button",
        { name: all.options!.deactivate },
      ),
    ).toBeTruthy();
    expect(
      within(row).queryByRole("button", { name: all.options!.deactivate }),
    ).toBeNull();
  });

  it("tarifs : complet, illimité, période de vente ; le nom ouvre l'édition complète ; d'un brouillon, rien n'est en vente", async () => {
    const tt = (over: Partial<TicketTypeRow>): TicketTypeRow => ({
      id: "t1",
      name: "Adulte",
      description: "",
      price: "25",
      priceMinor: 2500,
      quantity: "100",
      quantitySold: 100,
      minPerOrder: 1,
      maxPerOrder: 10,
      maxPerBuyer: null,
      salesStartLocal: "",
      salesEndLocal: "",
      visibility: "VISIBLE",
      status: "ACTIVE",
      isNominative: false,
      requireHolderEmail: false,
      resaleAllowed: true,
      priceLocked: true,
      tiers: [],
      ...over,
    });
    draw(
      <TicketTypesTable
        orgSlug="club"
        eventId="e1"
        terms={EUR_TERMS.free}
        currency="EUR"
        tiersEnabled
        tiersLocked={false}
        manage
        rows={[
          tt({}),
          tt({
            id: "t2",
            name: "Enfant",
            quantity: "",
            quantitySold: 3,
            visibility: "CODE_ONLY",
            tiers: [
              {
                id: "p",
                name: "Prévente",
                price: "10",
                startsAtLocal: "",
                endsAtLocal: "",
                quantityLimit: "",
                sold: 0,
              },
            ],
          }),
        ]}
      />,
    );
    const rows = within(table()).getAllByRole("row").slice(1);
    // nouvelle charte (maquette « Tarifs ») : le nom et les places, le prix, les ventes sur leur jauge, la période, le
    // statut, puis « ··· » ; les paliers sont dans la fenêtre du tarif, qui s'ouvre d'un clic sur son nom ou sur « ··· »
    expect(rows[0]!.textContent).toContain(all.tickets!.tableSoldOut);
    expect(rows[1]!.textContent).toContain(all.tickets!.unlimited);
    expect(rows[1]!.textContent).toContain(all.tickets!.tableAlways);
    await act(
      async () =>
        void fireEvent.click(
          within(rows[0]!).getByRole("button", { name: /^Adulte/ }),
        ),
    );
    expect(
      within(screen.getByRole("dialog", { name: "Adulte" })).getByLabelText(
        new RegExp(all.tickets!.name!),
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Adulte" })).getByRole(
        "button",
        { name: all.common!.close },
      ),
    );
    await act(
      async () =>
        void fireEvent.click(
          within(rows[1]!).getByRole("button", {
            name: all.tickets!.rowActions!.replace("{name}", "Enfant"),
          }),
        ),
    );
    expect(screen.getByRole("dialog", { name: "Enfant" })).toBeTruthy();
    cleanup();
    // l'événement est encore un brouillon (RG-EVT-13) : jamais de pastille verte « En vente »
    draw(
      <TicketTypesTable
        orgSlug="club"
        eventId="e1"
        terms={EUR_TERMS.free}
        currency="EUR"
        tiersEnabled
        tiersLocked={false}
        manage
        draft
        rows={[
          tt({ quantitySold: 0 }),
          tt({ id: "t3", name: "Prévente", quantitySold: 0, status: "PAUSED" }),
        ]}
      />,
    );
    const [open, paused] = within(table()).getAllByRole("row").slice(1);
    expect(open!.textContent).toContain(all.dashboard!.notOnSale);
    expect(open!.textContent).not.toContain(all.tickets!.status_ACTIVE);
    expect(paused!.textContent).toContain(all.tickets!.status_PAUSED);
  });

  it("finances : remboursements avec un vrai signe moins, total de la ligne en graisse 500, ni commission ni frais bancaires, l'événement mène à sa vue d'ensemble ; comparer les offres dans une fenêtre", async () => {
    draw(
      <>
        <FinanceEventsTable
          rows={[
            {
              id: "e1",
              title: "Gala",
              state: "terminé",
              startsAt: new Date("2026-10-24T18:00:00Z"),
              timezone: "Europe/Brussels",
              free: false,
              tickets: 10,
              gross: "250 €",
              refunded: "25 €",
              refundedMinor: 2500,
              net: "225 €",
              href: "/o/club/events/e1",
            },
          ]}
          total={{
            label: "Total de la période",
            tickets: 10,
            gross: "250 €",
            refunded: "25 €",
            refundedMinor: 2500,
            net: "225 €",
          }}
          labels={{
            caption: "Par événement",
            event: "Événement",
            tickets: "Billets",
            gross: "Ventes brutes",
            refunded: "Remboursements",
            net: "Net",
          }}
          locale="fr"
        />
        <CompareOffers label="Comparer les offres" title="Comparer">
          <p>Free et Pro</p>
        </CompareOffers>
      </>,
    );
    const row = within(table()).getAllByRole("row")[1]!;
    expect(row.textContent).toContain("−25 €");
    // nouvelle charte (maquette « Finances ») : le total de la ligne à l'encre, en graisse 500 ; plus de vert ni de rouge
    const cells = within(row).getAllByRole("cell");
    expect(cells.at(-1)!.textContent).toBe("225 €");
    expect(cells.at(-1)!.className).toContain("font-medium");
    expect(row.querySelector(".text-success, .text-minus")).toBeNull();
    // la feuille du calendrier est cachée aux lecteurs d'écran, qui lisent la date
    expect(row.querySelector(".sr-only")!.textContent).toMatch(/^24 oct/);
    // Evoly gratuit pour l'organisateur : billets, ventes brutes, remboursements et net, rien d'autre
    expect(
      within(table())
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual([
      "Événement",
      "Billets",
      "Ventes brutes",
      "Remboursements",
      "Net",
    ]);
    // refonte A3 (maquette « Finances ») : la feuille du calendrier, le titre et l'état, en lien vers l'événement
    expect(
      within(row).getByRole("link", { name: /Gala/ }).getAttribute("href"),
    ).toBe("/o/club/events/e1");
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: "Comparer les offres" }),
        ),
    );
    expect(
      within(screen.getByRole("dialog", { name: "Comparer" })).getByText(
        "Free et Pro",
      ),
    ).toBeTruthy();
  });
});
