import { describe, expect, it } from "vitest";
import {
  addressCandidates,
  assertTransition,
  canTransition,
  checkSubdomain,
  CoreError,
  EVENT_TRANSITIONS,
  eventPublicCode,
  HUMAN_ALPHABET,
  humanCode,
  normalizeDomain,
  ORDER_TRANSITIONS,
  orderReference,
  resaleLinkCode,
  RESALE_TRANSITIONS,
  secretToken,
  sha256Hex,
  slugify,
  TICKET_TRANSITIONS,
  ticketShortCode,
} from "../src";

describe("sous-domaines et domaines (RG-SDM-01, RG-DOM-02)", () => {
  it("valides", () => {
    expect(checkSubdomain("Mon-Asso")).toEqual({ ok: true, value: "mon-asso" });
    expect(checkSubdomain("nuit2026")).toEqual({ ok: true, value: "nuit2026" });
  });
  it("refusés", () => {
    expect(checkSubdomain("ab")).toEqual({ ok: false, reason: "LENGTH" });
    expect(checkSubdomain("a".repeat(51))).toEqual({
      ok: false,
      reason: "LENGTH",
    });
    expect(checkSubdomain("-asso")).toEqual({ ok: false, reason: "FORMAT" });
    expect(checkSubdomain("mon--asso")).toEqual({
      ok: false,
      reason: "FORMAT",
    });
    expect(checkSubdomain("mon_asso")).toEqual({ ok: false, reason: "FORMAT" });
    expect(checkSubdomain("scanner")).toEqual({
      ok: false,
      reason: "RESERVED",
    });
  });
  it("slugify", () => {
    expect(slugify("Les Soirées Lumière")).toBe("les-soirees-lumiere");
    expect(slugify("  Rock & Roll !! ")).toBe("rock-et-roll");
    expect(slugify("Été", 2)).toBe("et");
    // ligatures et lettres que la décomposition ne simplifie pas
    expect(slugify("Œnologie & Cœur")).toBe("oenologie-et-coeur");
    expect(slugify("Ægir Æsthetics")).toBe("aegir-aesthetics");
    expect(slugify("Straßenfest ẞ")).toBe("strassenfest-ss");
    expect(slugify("Øresund Łódź Đakovo")).toBe("oresund-lodz-dakovo");
  });
  it("adresses réservées à l'infrastructure (RG-DOM-02)", () => {
    for (const r of ["start", "files", "domains", "app", "e", "r"])
      expect(checkSubdomain(r).ok).toBe(false);
  });
  it("adresses d'un événement créé en un geste (RG-ONB-05)", () => {
    expect(addressCandidates("Bal des Lumières", 2027)).toEqual([
      "bal-des-lumieres",
      "bal-des-lumieres-2027",
      ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `bal-des-lumieres-${n}`),
    ]);
    // sans année valable : les numéros seuls
    expect(addressCandidates("Gala", 1999)[1]).toBe("gala-2");
    expect(addressCandidates("Gala")).toHaveLength(9);
    // nom trop court ou réservé : directement les variantes
    expect(addressCandidates("TD", 2027)[0]).toBe("td-2027");
    expect(addressCandidates("Start", 2027)[0]).toBe("start-2027");
    expect(addressCandidates("!!!")[0]).toBe("evenement");
    // 40 caractères au plus pour le nom : la variante tient dans les 50 de RG-SDM-01
    const long = addressCandidates("a".repeat(80), 2027);
    expect(long[0]).toHaveLength(40);
    expect(long.every((s) => checkSubdomain(s).ok)).toBe(true);
  });
  it("normalisation d'un domaine personnalisé", () => {
    expect(normalizeDomain("https://Tickets.MonSite.com/billets")).toBe(
      "tickets.monsite.com",
    );
    expect(normalizeDomain("tickets.monsite.com.")).toBe("tickets.monsite.com");
    expect(normalizeDomain("localhost")).toBeNull();
    expect(normalizeDomain("-bad.com")).toBeNull();
    expect(normalizeDomain("site.c0m")).toBeNull();
  });
});

describe("codes aléatoires", () => {
  it("formats", () => {
    expect(ticketShortCode()).toMatch(new RegExp(`^[${HUMAN_ALPHABET}]{8}$`));
    expect(eventPublicCode()).toHaveLength(6);
    expect(orderReference()).toMatch(/^EVO-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    expect(resaleLinkCode("nuit-electrique")).toMatch(/^nuit-[2-9A-Z]{4}$/);
    expect(resaleLinkCode("")).toMatch(/^billet-/);
    expect(humanCode(20, "AB")).toMatch(/^[AB]{20}$/);
  });
  it("jetons secrets de 128 bits en base64url, uniques", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => secretToken()));
    expect(tokens.size).toBe(200);
    for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
  it("hachage SHA-256", async () => {
    expect(await sha256Hex("evoly")).toMatch(/^[0-9a-f]{64}$/);
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("cycles de vie (section 8.4)", () => {
  it("transitions autorisées et interdites", () => {
    expect(canTransition(EVENT_TRANSITIONS, "DRAFT", "PUBLISHED")).toBe(true);
    expect(canTransition(EVENT_TRANSITIONS, "CANCELLED", "PUBLISHED")).toBe(
      false,
    );
    expect(canTransition(ORDER_TRANSITIONS, "EXPIRED", "PAID")).toBe(true);
    expect(canTransition(ORDER_TRANSITIONS, "REFUNDED", "PAID")).toBe(false);
    expect(canTransition(TICKET_TRANSITIONS, "VOID", "VALID")).toBe(false);
    expect(canTransition(RESALE_TRANSITIONS, "RESERVED", "ACTIVE")).toBe(true);
  });
  it("assertTransition lève une erreur métier", () => {
    expect(() =>
      assertTransition(TICKET_TRANSITIONS, "REFUNDED", "VALID", "billet"),
    ).toThrow(CoreError);
    expect(() =>
      assertTransition(TICKET_TRANSITIONS, "VALID", "CHECKED_IN"),
    ).not.toThrow();
  });
});
