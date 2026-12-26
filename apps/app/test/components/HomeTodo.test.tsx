import { render, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { Fr } from "./intl";

// « À faire » de l'accueil : composant serveur, rendu ici avec les vrais textes français
vi.mock("next-intl/server", () => ({
  getLocale: async () => "fr",
  getTranslations: async (namespace: string) =>
    createTranslator({
      locale: "fr",
      messages: fr,
      namespace: namespace as "dashboard",
    }),
}));
vi.mock("@/app/o/[orgSlug]/events/actions", () => ({}));
const { TodoList } = await import("@/app/o/[orgSlug]/HomeWidgets");

const t = (fr as unknown as Record<string, Record<string, string>>).dashboard!;
type Todo = Parameters<typeof TodoList>[0]["todo"];
const none: Todo = { plain: [], noCover: [], noPlace: [], drafts: [] };
const event = (id: string) => ({ id, title: `Loto ${id}` });
const hrefOf = async (plain: Todo["plain"], canBrand: boolean) => {
  const { unmount } = render(
    <Fr>
      {await TodoList({ todo: { ...none, plain }, base: "/o/club", canBrand })}
    </Fr>,
  );
  const href = screen
    .getByRole("link", { name: new RegExp(t.todoActionLook!) })
    .getAttribute("href");
  unmount();
  return href;
};

describe("accueil : personnaliser ce qui est en ligne (RG-EVT-15)", () => {
  it("une page : la sienne ; plusieurs : la marque, ou la liste des événements sans ce droit", async () => {
    expect(await hrefOf([event("e1")], true)).toBe(
      "/o/club/events/e1/appearance",
    );
    expect(await hrefOf([event("e1"), event("e2")], true)).toBe(
      "/o/club/brand",
    );
    expect(await hrefOf([event("e1"), event("e2")], false)).toBe(
      "/o/club/events",
    );
  });
});
