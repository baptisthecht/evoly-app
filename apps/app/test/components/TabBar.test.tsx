import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { EventTab } from "@/components/shell/eventTabItems";
import { TabBar, TabBarExtras } from "@/components/shell/TabBar";
import {
  activeTab,
  eventTabBar,
  type TabBarSection,
  type TabBarTab,
} from "@/components/shell/tabBarItems";
import { CookieSettingsButton } from "@/components/tracking/CookieSettingsButton";
import { Fr } from "./intl";

// barre d'onglets du téléphone (refonte A3, maquette « Sur téléphone » : barre blanche, icône et libellé)
// jsdom n'a pas PointerEvent : celui du navigateur hérite de MouseEvent (position, bouton)
if (!("PointerEvent" in window))
  Object.defineProperty(window, "PointerEvent", {
    value: class extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.pointerType = init.pointerType ?? "touch";
      }
    },
  });
const nav = vi.hoisted(() => ({ path: "/o/club" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
const tabs: TabBarTab[] = [
  { key: "home", label: "Accueil", href: "/o/club", icon: "home", exact: true },
  {
    key: "events",
    label: "Événements",
    href: "/o/club/events",
    icon: "calendar",
  },
  {
    key: "orders",
    label: "Commandes",
    href: "/o/club/orders",
    icon: "receipt",
  },
];
const more: TabBarSection[] = [
  {
    label: "Organisation",
    items: [
      { label: "Paramètres", href: "/o/club/settings", icon: "gear" },
      {
        label: "Votre marque",
        href: "/o/club/brand",
        icon: "palette",
        pro: "Pro",
      },
    ],
  },
];
const view = () => (
  <Fr>
    <TabBar label="Navigation de l’organisation" tabs={tabs} more={more} />
  </Fr>
);

describe("barre d'onglets du téléphone", () => {
  it("chaque onglet avec son pictogramme et son libellé ; l'onglet de la page marqué, à l'encre et demi-gras", () => {
    nav.path = "/o/club/events/e1/tickets";
    render(view());
    const bar = screen.getByRole("navigation", {
      name: "Navigation de l’organisation",
    });
    const current = within(bar).getByRole("link", { current: "page" });
    expect([current.textContent, current.getAttribute("href")]).toEqual([
      "Événements",
      "/o/club/events",
    ]);
    expect(current.className).toContain("font-semibold");
    const home = within(bar).getByRole("link", { name: "Accueil" });
    expect([home.textContent, home.querySelector("svg") !== null]).toEqual([
      "Accueil",
      true,
    ]);
    expect(
      within(bar)
        .getByRole("button", { name: "Plus" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });

  it("« Plus » ouvre la feuille ; Échap, le fond ou un changement de page la ferment", async () => {
    nav.path = "/o/club";
    const r = render(view());
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Plus" }));
    const sheet = screen.getByRole("dialog", { name: "Plus" });
    expect(
      within(sheet)
        .getByRole("link", { name: "Paramètres" })
        .getAttribute("href"),
    ).toBe("/o/club/settings");
    expect(within(sheet).getByText("Pro")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Plus" }));
    await user.click(screen.getAllByRole("button", { name: "Fermer" })[0]!);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Plus" }));
    nav.path = "/o/club/settings";
    r.rerender(view());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("« Gérer les cookies », dans « Plus » : la feuille se ferme et laisse la place au bandeau, qui rendra le focus à « Plus »", async () => {
    nav.path = "/o/club";
    render(
      <Fr>
        <TabBarExtras.Provider
          value={{ top: null, bottom: <CookieSettingsButton /> }}
        >
          <TabBar label="Navigation" tabs={tabs} more={more} />
        </TabBarExtras.Provider>
      </Fr>,
    );
    const opened = vi.fn();
    window.addEventListener("evoly:consent-open", opened, { once: true });
    const user = userEvent.setup();
    const plus = screen.getByRole("button", { name: "Plus" });
    await user.click(plus);
    await user.click(screen.getByRole("button", { name: "Gérer les cookies" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect((opened.mock.calls[0]![0] as CustomEvent).detail).toBe(plus);
  });

  it("sa hauteur est connue du reste de la page (le bandeau des cookies, les barres d'enregistrement), tant qu'elle est là", () => {
    const height = () =>
      document.documentElement.style.getPropertyValue("--onglets");
    const tall = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockReturnValue(58);
    const r = render(view());
    expect(height()).toBe("58px");
    r.unmount();
    expect(height()).toBe("");
    tall.mockRestore();
  });

  it("page de « Plus » : « Plus » déployé, et la page marquée dans la feuille", async () => {
    nav.path = "/o/club/settings";
    render(view());
    const bar = screen.getByRole("navigation", {
      name: "Navigation de l’organisation",
    });
    expect(within(bar).queryByRole("link", { current: "page" })).toBeNull();
    const plus = within(bar).getByRole("button", { name: "Plus" });
    expect(plus.textContent).toBe("Plus");
    await userEvent.setup().click(plus);
    expect(
      within(screen.getByRole("dialog"))
        .getByRole("link", { name: "Paramètres" })
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  it("dans un événement : la barre de l'organisation, « Événements » marqué (maquette « Sur téléphone »)", () => {
    nav.path = "/o/club/events/e1";
    render(view());
    expect(
      screen.getByRole("link", { current: "page" }).getAttribute("href"),
    ).toBe("/o/club/events");
  });
});

describe("rangée au-dessus des onglets (RG-EVT-13)", () => {
  it("collée à la barre, avant la navigation ; sa hauteur suit, pour ce qu'une page pose juste au-dessus", () => {
    nav.path = "/o/club/events/e1";
    let measure!: () => void;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(seen: () => void) {
          measure = seen;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const r = render(
      <Fr>
        <TabBar
          label="Navigation de l’organisation"
          tabs={tabs}
          more={more}
          above={<p>Aperçu et Publier</p>}
        />
      </Fr>,
    );
    const above = screen.getByText("Aperçu et Publier");
    expect(above.nextElementSibling).toBe(screen.getByRole("navigation"));
    const height = () =>
      document.documentElement.style.getPropertyValue("--onglets");
    Object.defineProperty(above.parentElement!, "offsetHeight", {
      value: 141,
    });
    measure();
    expect(height()).toBe("141px");
    r.unmount();
    expect([height(), disconnect.mock.calls.length]).toEqual(["", 1]);
    vi.unstubAllGlobals();
  });
});

describe("feuille « Plus » : tuiles et poignée", () => {
  it("tirée lentement : elle suit le doigt, revient sous le seuil, se ferme au-delà ; un geste rapide la ferme aussi", async () => {
    nav.path = "/o/club";
    render(view());
    const user = userEvent.setup();
    const clock = vi.spyOn(performance, "now");
    const pull = (from: number, to: number, ms: number) => {
      const grab = screen.getByRole("dialog").querySelector("[data-grab]")!;
      clock.mockReturnValue(1000);
      fireEvent.pointerDown(grab, { clientY: from, pointerId: 1, button: 0 });
      clock.mockReturnValue(1000 + ms);
      fireEvent.pointerMove(grab, { clientY: to, pointerId: 1 });
      return () => fireEvent.pointerUp(grab, { clientY: to, pointerId: 1 });
    };
    await user.click(screen.getByRole("button", { name: "Plus" }));
    const sheet = screen.getByRole("dialog", { name: "Plus" });
    let release = pull(100, 140, 400);
    expect(sheet.style.transform).toBe("translateY(40px)"); // la feuille suit le doigt
    release();
    expect(sheet.style.transform).toBe("translateY(0px)"); // petit tirage lent : elle revient
    release = pull(100, 300, 400);
    release();
    expect(screen.queryByRole("dialog")).toBeNull(); // au-delà du seuil : fermée
    await user.click(screen.getByRole("button", { name: "Plus" }));
    release = pull(100, 160, 60);
    release();
    expect(screen.queryByRole("dialog")).toBeNull(); // geste rapide : fermée
    clock.mockRestore();
  });

  it("des lignes par groupe, comme la barre latérale : pictogramme, nom, badge Pro ; la page affichée est marquée", async () => {
    nav.path = "/o/club/brand";
    render(view());
    await userEvent.setup().click(screen.getByRole("button", { name: "Plus" }));
    const sheet = screen.getByRole("dialog", { name: "Plus" });
    const tiles = within(sheet).getAllByRole("listitem");
    expect(tiles.map((t) => t.textContent)).toEqual([
      "Paramètres",
      "Votre marquePro",
    ]);
    const brand = within(sheet).getByRole("link", { name: /Votre marque/ });
    expect([
      brand.getAttribute("aria-current"),
      brand.querySelector("svg") !== null,
    ]).toEqual(["page", true]);
  });
});

describe("modèle de la barre", () => {
  it("onglet actif : adresse exacte pour l'accueil, sinon l'adresse et ses pages", () => {
    expect([
      activeTab(tabs, "/o/club"),
      activeTab(tabs, "/o/club/"),
      activeTab(tabs, "/o/club/orders/o1"),
      activeTab(tabs, "/o/club/settings"),
    ]).toEqual(["home", "home", "orders", null]);
  });

  it("événement : Aperçu, Billetterie, Participants, Jour J en onglets ; le reste dans « Plus »", () => {
    const base = "/o/club/events/e1";
    const item = (label: string, path: string) => ({
      label,
      href: `${base}/${path}`,
    });
    const event: EventTab[] = [
      { key: "overview", label: "Vue d’ensemble", href: base, items: [] },
      {
        key: "ticketing",
        label: "Billetterie",
        href: `${base}/tickets`,
        items: [item("Tarifs", "tickets"), item("Plan de salle", "seating")],
      },
      {
        key: "attendees",
        label: "Participants",
        href: `${base}/orders`,
        items: [item("Commandes", "orders"), item("Revente", "resale")],
      },
      {
        key: "sales",
        label: "Vente et promotion",
        href: `${base}/promo`,
        items: [
          item("Codes promo", "promo"),
          item("Réseaux de vente", "distribution"),
        ],
      },
      {
        key: "dayOf",
        label: "Jour J",
        href: `${base}/entries`,
        items: [item("Entrées", "entries")],
      },
      {
        key: "settings",
        label: "Réglages",
        href: `${base}/settings`,
        items: [],
      },
    ];
    const r = eventTabBar(event, { overview: "Aperçu" });
    expect(r.tabs.map((t) => [t.key, t.label, t.href, t.icon])).toEqual([
      ["overview", "Aperçu", base, "grid"],
      ["ticketing", "Billetterie", `${base}/tickets`, "ticket"],
      ["attendees", "Participants", `${base}/orders`, "users"],
      ["dayOf", "Jour J", `${base}/entries`, "door"],
    ]);
    expect(r.more.map((s) => [s.label, s.items.map((i) => i.label)])).toEqual([
      ["Billetterie", ["Plan de salle"]],
      ["Participants", ["Revente"]],
      ["Vente et promotion", ["Codes promo", "Réseaux de vente"]],
      ["Réglages", ["Réglages"]],
    ]);
    expect(activeTab(r.tabs, `${base}/seating`)).toBe("ticketing");
    expect(activeTab(r.tabs, `${base}/promo`)).toBeNull();
  });
});
