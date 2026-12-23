import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/server/session", () => session);

import { GET } from "@/app/(auth)/verify-email/suite/route";
import { addressTag } from "@/lib/addressTag";

/** Où mène la suite du lien de confirmation. */
const follow = async (query = "") => {
  const res = await GET(
    new NextRequest(`https://app.evoly.me/verify-email/suite${query}`),
  );
  expect(res.status).toBe(303);
  expect(res.headers.get("cache-control")).toBe("no-store");
  return res.headers.get("location");
};
const signedIn = (emailVerified = true, email = "lea@exemple.be") =>
  session.getSession.mockResolvedValue({ user: { emailVerified, email } });

describe("suite du lien de confirmation de l'adresse (US-AUTH-01, RG-AUTH-15)", () => {
  beforeEach(() => session.getSession.mockReset().mockResolvedValue(null));

  it("premier passage : la session est ouverte, la personne continue", async () => {
    signedIn();
    expect(await follow()).toBe("/onboarding");
    expect(await follow("?next=%2F")).toBe("/");
  });

  it("lien déjà passé, sans session : la connexion dit que l'adresse est confirmée, puis reprend la suite", async () => {
    expect(await follow()).toBe("/login?verified=1&next=%2Fonboarding");
    expect(await follow("?next=%2F")).toBe("/login?verified=1&next=%2F");
    signedIn(false);
    expect(await follow()).toBe("/login?verified=1&next=%2Fonboarding");
  });

  it("lien expiré ou invalide : la demande d'un nouveau lien, sauf si la personne est déjà connectée", async () => {
    expect(await follow("?error=TOKEN_EXPIRED")).toBe("/verify-email?error=1");
    signedIn();
    expect(await follow("?error=TOKEN_EXPIRED")).toBe("/onboarding");
  });

  it("un autre compte ouvert dans ce navigateur : jamais la suite dans le sien", async () => {
    const pour = `?pour=${addressTag("Lea@Exemple.be ")}`;
    signedIn();
    expect(await follow(pour)).toBe("/onboarding");
    signedIn(true, "tom@exemple.be");
    expect(await follow(pour)).toBe("/login?verified=1&next=%2Fonboarding");
    expect(await follow(`${pour}&error=TOKEN_EXPIRED`)).toBe(
      "/verify-email?error=1",
    );
    expect(pour).not.toMatch(/lea|exemple/i);
  });

  it("jamais une adresse d'un autre site", async () => {
    signedIn();
    expect(await follow("?next=%2F%2Fexemple.be")).toBe("/onboarding");
    expect(await follow("?next=https%3A%2F%2Fexemple.be")).toBe("/onboarding");
  });
});
