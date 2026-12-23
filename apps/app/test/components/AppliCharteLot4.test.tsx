import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { groupEvents, eventTabHref } from "@/components/events/eventGroups";
import { chartStep, SalesChart } from "@/components/events/overview/SalesChart";
import { CopyLinkButton } from "@/components/shell/CopyLinkButton";
import { EventTabs } from "@/components/shell/EventTabs";
import { PageHeader } from "@/components/shell/PageHeader";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { Badge } from "@/components/ui/Card";
import { SearchField } from "@/components/ui/Controls";
import { Fr } from "./intl";

const nav = vi.hoisted(() => ({ path: "/o/club/events", search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

// nouvelle charte, lot 4 (maquette UIUX/appli-charte : « Événements », « Bal folk des Rois »)

const labels = {
  summary: (v: { from: string; to: string; total: number; today: number }) =>
    `Billets vendus par jour, du ${v.from} au ${v.to} : ${v.total} au total ; aujourd'hui, ${v.today}.`,
  caption: (v: { from: string; to: string }) =>
    `Billets vendus par jour, du ${v.from} au ${v.to}`,
  day: "Jour",
  tickets: "Billets",
  today: "aujourd'hui",
  bar: (v: { count: number; date: string; today: boolean }) =>
    `${v.count} billets le ${v.date}${v.today ? " (aujourd'hui)" : ""}`,
};
// les ventes de la maquette, du 9 au 22 décembre
const MOCKUP = [6, 4, 9, 12, 5, 7, 8, 9, 6, 11, 14, 8, 10, 13];
const fortnight = MOCKUP.map((tickets, i) => ({
  day: `2026-12-${String(9 + i).padStart(2, "0")}`,
  tickets,
}));

describe("billets vendus par jour (graphique de la vue d'ensemble)", () => {
  it("échelle : 1, 2 ou 5 fois une puissance de dix, trois traits au plus", () => {
    expect(chartStep(1)).toBe(1);
    expect(chartStep(2)).toBe(1);
    expect(chartStep(7)).toBe(5);
    expect(chartStep(14)).toBe(5);
    expect(chartStep(100)).toBe(50);
    expect(chartStep(1234)).toBe(500);
  });

  it("14 jours comme la maquette : échelle 0 à 15, barres arrondies, aujourd'hui en rose avec son chiffre, un jour sur deux", () => {
    const { container } = render(
      <SalesChart days={fortnight} locale="fr" labels={labels} />,
    );
    const chart = screen.getByRole("img");
    expect(chart.getAttribute("aria-label")).toBe(
      "Billets vendus par jour, du 9 au 22 décembre : 122 au total ; aujourd'hui, 13.",
    );
    // les textes sont en HTML, à 12 px quelle que soit la largeur ; seules les barres s'étirent
    const texts = [...container.querySelectorAll("[data-chart-label]")].map(
      (t) => t.textContent,
    );
    expect(
      container.querySelector("svg")!.getAttribute("preserveAspectRatio"),
    ).toBe("none");
    expect(container.querySelector("svg text")).toBeNull();
    // l'échelle (0, 5, 10, 15), les jours nommés (9, 11, …, 19 déc.), jamais le 21 sous « aujourd'hui »
    for (const v of ["0", "5", "10", "15", "9 déc.", "19 déc.", "13"])
      expect(texts).toContain(v);
    expect(texts).not.toContain("21 déc.");
    expect(texts.at(-1)).toBe("aujourd'hui");
    // la barre du 9 décembre (6 billets) : la même que la maquette
    const bars = container.querySelectorAll("svg path");
    expect(bars).toHaveLength(14);
    expect(bars[0]!.getAttribute("d")).toBe(
      "M50 186V126A4 4 0 0 1 54 122H70A4 4 0 0 1 74 126V186Z",
    );
    expect(bars[13]!.getAttribute("class")).toContain("chart-now");
    expect(container.querySelector("svg g title")!.textContent).toBe(
      "6 billets le 9 décembre",
    );
    // le tableau des jours, pour les lecteurs d'écran
    const table = screen.getByRole("table");
    expect(
      within(table).getByText(
        "Billets vendus par jour, du 9 au 22 décembre 2026",
      ),
    ).toBeTruthy();
    expect(within(table).getAllByRole("row")).toHaveLength(15);
  });

  it("7 jours sur deux mois, aujourd'hui sans vente : « aujourd'hui » sous sa barre, 0 au-dessus, pas de barre vide", () => {
    const week = [
      { day: "2026-11-28", tickets: 2 },
      { day: "2026-11-29", tickets: 0 },
      { day: "2026-11-30", tickets: 1 },
      { day: "2026-12-01", tickets: 3 },
      { day: "2026-12-02", tickets: 0 },
      { day: "2026-12-03", tickets: 4 },
      { day: "2026-12-04", tickets: 0 },
    ];
    const { container } = render(
      <SalesChart days={week} locale="fr" labels={labels} />,
    );
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
      "du 28 novembre au 4 décembre",
    );
    expect(container.querySelectorAll("svg path")).toHaveLength(4);
    const last = [...container.querySelectorAll("[data-chart-label]")].at(-1)!;
    expect(last.textContent).toBe("aujourd'hui");
    expect(last.getAttribute("data-anchor")).toBe("middle");
    expect(
      [...container.querySelectorAll("svg g title")].at(-1)!.textContent,
    ).toBe("0 billets le 4 décembre (aujourd'hui)");
  });

  it("aucune journée : rien", () => {
    const { container } = render(
      <SalesChart days={[]} locale="fr" labels={labels} />,
    );
    expect(container.innerHTML).toBe("");
  });
});

describe("liste des événements : onglets", () => {
  const ev = (status: string, days: number) => ({
    status,
    startsAt: new Date(Date.UTC(2027, 0, 1) + days * 86_400_000),
  });
  it("« À venir » : publiés à venir et brouillons dans l'ordre des dates ; passés et archivés du plus récent au plus ancien", () => {
    const now = Date.UTC(2027, 0, 1);
    const list = [
      ev("ENDED", -30),
      ev("PUBLISHED", -10),
      ev("ARCHIVED", -60),
      ev("ARCHIVED", -40),
      ev("PUBLISHED", 5),
      ev("DRAFT", 9),
      ev("SALES_PAUSED", 12),
      ev("CANCELLED", 20),
    ];
    const g = groupEvents(list, now);
    expect(g.upcoming.map((e) => e.status)).toEqual([
      "PUBLISHED",
      "DRAFT",
      "SALES_PAUSED",
    ]);
    expect(g.drafts).toHaveLength(1);
    expect(g.past.map((e) => e.status)).toEqual([
      "CANCELLED",
      "PUBLISHED",
      "ENDED",
    ]);
    expect(g.archived.map((e) => e.startsAt.getTime())).toEqual([
      list[3]!.startsAt.getTime(),
      list[2]!.startsAt.getTime(),
    ]);
    expect(eventTabHref("/o/club", "upcoming")).toBe("/o/club/events");
    expect(eventTabHref("/o/club", "drafts")).toBe("/o/club/events?tab=drafts");
  });

  it("chaque onglet porte son nombre dans une pastille ; l'onglet sans événement n'en a pas", () => {
    nav.path = "/o/club/events";
    nav.search = "tab=past";
    render(
      <SectionTabs
        label="Événements à afficher"
        tabs={[
          { label: "À venir", href: "/o/club/events", count: 5 },
          { label: "Passés", href: "/o/club/events?tab=past", count: 2 },
          { label: "Archivés", href: "/o/club/events?tab=archived" },
        ]}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "À venir5",
      "Passés2",
      "Archivés",
    ]);
    expect(links[1]!.getAttribute("aria-current")).toBe("page");
  });
});

describe("en-tête d'une fiche et d'un événement", () => {
  it("le fil au-dessus du titre, le statut après lui, la ligne d'informations, des onglets construits ailleurs", () => {
    render(
      <PageHeader
        eyebrow={<a href="/o/club/events">Événements</a>}
        title="Bal folk des Rois"
        badge={<Badge dot>En vente</Badge>}
        meta={<p>Mardi 5 janvier 2027, 20:00</p>}
        actions={<button type="button">Copier le lien</button>}
        tabsNode={<nav aria-label="Sections de l'événement" />}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Bal folk des Rois" }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Événements" })).toBeTruthy();
    expect(screen.getByText("En vente")).toBeTruthy();
    expect(screen.getByText("Mardi 5 janvier 2027, 20:00")).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Sections de l'événement" }),
    ).toBeTruthy();
  });

  it("onglets d'un événement : « Participants » avec le nombre de billets vendus", () => {
    nav.path = "/o/club/events/e1";
    render(
      <Fr>
        <EventTabs
          hidden={[]}
          tabs={[
            {
              key: "overview",
              label: "Vue d’ensemble",
              href: "/o/club/events/e1",
              items: [],
            },
            {
              key: "attendees",
              label: "Participants",
              href: "/o/club/events/e1/orders",
              items: [],
              count: 312,
            },
          ]}
        />
      </Fr>,
    );
    expect(screen.getByRole("link", { name: /Participants/ }).textContent).toBe(
      "Participants312",
    );
  });

  it("« Copier le lien » en bouton principal dans l'en-tête d'un événement", () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(
      <Fr>
        <CopyLinkButton url="https://club.evoly.me/bal" variant="primary" />
      </Fr>,
    );
    const button = screen.getByRole("button", { name: "Copier le lien" });
    expect(button.className).toContain("btn-primary-bg");
    fireEvent.click(button);
    expect(writeText).toHaveBeenCalledWith("https://club.evoly.me/bal");
  });
});

describe("pastilles et champs", () => {
  it("« Épuisé » porte la pastille pleine de son état, sans le point", () => {
    const { container } = render(
      <Badge tone="success" icon="s-ok" dot>
        Épuisé
      </Badge>,
    );
    expect(container.querySelector("svg")).toBeTruthy();
    expect(container.querySelector(".evoly-state-pt")).toBeNull();
  });

  it("recherche de 42 px : la loupe de la charte, l'invite tant que le champ est vide", () => {
    const { container } = render(
      <SearchField
        label="Rechercher un événement"
        placeholder="Rechercher un événement"
        name="q"
      />,
    );
    expect(container.querySelector("label")!.className).toContain("h-m");
    expect(
      screen.getByRole("searchbox", { name: "Rechercher un événement" }),
    ).toBeTruthy();
  });
});
