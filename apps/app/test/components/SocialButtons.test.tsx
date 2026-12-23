import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";

const state = vi.hoisted(() => ({
  ua: "",
  env: {} as Record<string, string | undefined>,
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": state.ua }),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: "auth") => (key: string) =>
    (fr[ns] as Record<string, string>)[key],
}));
vi.mock("@/lib/env", () => ({ env: () => state.env }));
vi.mock("@/app/(auth)/actions", () => ({ socialSignInAction: vi.fn() }));

import { SocialButtons } from "@/app/(auth)/SocialButtons";

const show = async () => render(<>{await SocialButtons({})}</>);
const names = () =>
  screen.getAllByRole("button").map((b) => b.textContent!.trim());

describe("Google et Apple en haut de la connexion (US-AUTH-02)", () => {
  beforeEach(() => {
    state.ua = "Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537.36";
    state.env = {
      AUTH_GOOGLE_ID: "g",
      AUTH_GOOGLE_SECRET: "s",
      AUTH_APPLE_ID: "a",
      AUTH_APPLE_SECRET: "s",
    };
  });

  it("chaque bouton porte le logo de sa marque, exigé par ses consignes ; celui d'Apple est celui de /start", async () => {
    await show();
    expect(names()).toEqual(["Continuer avec Google", "Continuer avec Apple"]);
    const [google, apple] = screen.getAllByRole("button");
    expect(google!.querySelector("[data-google-logo]")).toBeTruthy();
    const path = apple!.querySelector("[data-apple-logo] path")!;
    expect(path.getAttribute("fill")).toBe("currentColor");
    const start = readFileSync(
      join(import.meta.dirname, "../../../web/sources/start/corps.html"),
      "utf8",
    );
    expect(start).toContain(path.getAttribute("d"));
  });

  it("Apple d'abord sur un iPhone ; sans identifiants, ni bouton ni « ou »", async () => {
    state.ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X)";
    const { unmount } = await show();
    expect(names()[0]).toBe("Continuer avec Apple");
    unmount();
    state.env = {};
    const { container } = await show();
    expect(container.innerHTML).toBe("");
  });
});
