import { render, screen, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { Fr } from "./intl";

// prochaines étapes d'un événement publié (RG-EVT-15) : composant serveur, rendu ici avec les vrais textes français
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) =>
    createTranslator({
      locale: "fr",
      messages: fr,
      namespace: namespace as "overview",
    }),
}));
const { NextSteps } = await import("@/components/events/overview/NextSteps");

const all = fr as unknown as Record<string, Record<string, string>>;
const o = all.overview!;
const base = "/o/club/events/e1";
const url = "https://gala.evoly.me";
type Props = Parameters<typeof NextSteps>[0];
const draw = async (steps: Props["steps"], publishAt: Date | null = null) =>
  render(
    <Fr>
      {await NextSteps({
        steps,
        base,
        paymentsHref: "/o/club/finances/payments",
        url,
        publishAt,
        timezone: "Europe/Brussels",
        locale: "fr",
      })}
    </Fr>,
  );
const lines = () =>
  screen
    .getAllByRole("listitem")
    .map((li) => [
      li.querySelector("span:not([aria-hidden])")!.textContent,
      !!li.querySelector("svg"),
    ]);
const main = (el: HTMLElement) => el.className.includes("--btn-primary-bg");

describe("prochaines étapes d'un événement publié (RG-EVT-15)", () => {
  it("page à personnaliser : l'action principale ; le lien se copie déjà, en second", async () => {
    await draw({ customized: false, mollie: false });
    expect(screen.getByRole("heading", { name: o.nextTitle })).toBeTruthy();
    expect(lines()).toEqual([
      [o.nextOnline, true],
      [o.nextCustomize, false],
      [o.nextShare, false],
    ]);
    const page = screen.getByRole("link", { name: all.nav!.viewPage });
    expect([page.getAttribute("href"), page.getAttribute("target")]).toEqual([
      url,
      "_blank",
    ]);
    expect(page.className).toContain("lg:hidden"); // sur ordinateur, l'en-tête a déjà « Voir la page »
    const customize = screen.getByRole("link", {
      name: all.events!.customize,
    });
    expect([customize.getAttribute("href"), main(customize)]).toEqual([
      `${base}/appearance`,
      true,
    ]);
    expect(main(screen.getByRole("button", { name: all.nav!.copyLink }))).toBe(
      false,
    );
  });

  it("personnalisée : cochée, et copier le lien devient l'action principale", async () => {
    await draw({ customized: true, mollie: false });
    expect(lines()[1]).toEqual([o.nextCustomize, true]);
    expect(
      screen.queryByRole("link", { name: all.events!.customize }),
    ).toBeNull();
    expect(main(screen.getByRole("button", { name: all.nav!.copyLink }))).toBe(
      true,
    );
  });

  it("billets payants sans Mollie : une étape de plus ; publication programmée : sa date, et le lien pour la changer", async () => {
    await draw(
      { customized: false, mollie: true },
      new Date("2027-01-04T09:00:00Z"),
    );
    const [online, , mollie] = screen.getAllByRole("listitem");
    expect(lines().map(([label]) => label)).toEqual([
      expect.stringContaining("4 janvier 2027"),
      o.nextCustomize,
      o.nextMollie,
      o.nextShare,
    ]);
    // pas encore en ligne : pas de coche, et rien ne mène à une page que personne ne voit
    expect(online!.querySelector("svg")).toBeNull();
    expect(
      within(online!)
        .getByRole("link", { name: o.nextChangeDate })
        .getAttribute("href"),
    ).toBe(`${base}/launch`);
    expect(
      within(mollie!)
        .getByRole("link", { name: all.dashboard!.mollieMissingCta })
        .getAttribute("href"),
    ).toBe("/o/club/finances/payments");
  });
});
