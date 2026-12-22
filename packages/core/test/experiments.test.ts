import { describe, expect, it } from "vitest";
import {
  assignArm,
  EXPERIMENTS,
  experimentBucket,
  isDraftId,
  isExperimentKey,
} from "../src";

describe("tests A/B (RG-RGPD-06)", () => {
  it("place fixe par unité, de 0 à 99", () => {
    expect(experimentBucket("voir-ma-page", "abc")).toBe(
      experimentBucket("voir-ma-page", "abc"),
    );
    // valeurs de référence : le site vitrine tire avec la même empreinte (apps/web/test_site.py)
    expect(experimentBucket("voir-ma-page", "abcdefghijklmnop")).toBe(48);
    expect(experimentBucket("trois-lignes", "cm4org0000000000000000001")).toBe(
      86,
    );
    for (let i = 0; i < 500; i++) {
      const b = experimentBucket("trois-lignes", `unite-${i}`);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(100);
    }
  });

  it("moitié-moitié, le même bras pour la même unité, indépendant d'un test à l'autre", () => {
    const n = 4000;
    let lignes = 0;
    let deux = 0;
    for (let i = 0; i < n; i++) {
      const id = `org${i.toString(36).padStart(8, "0")}`;
      const a = assignArm("trois-lignes", id);
      expect(EXPERIMENTS["trois-lignes"].arms).toContain(a);
      expect(assignArm("trois-lignes", id)).toBe(a);
      if (a === "lignes") lignes++;
      if (a === "lignes" && assignArm("voir-ma-page", id) === "avec") deux++;
    }
    expect(lignes / n).toBeGreaterThan(0.46);
    expect(lignes / n).toBeLessThan(0.54);
    // un bras dans un test ne dit rien du bras dans l'autre
    expect(deux / lignes).toBeGreaterThan(0.44);
    expect(deux / lignes).toBeLessThan(0.56);
  });

  it("le premier bras est celui gardé après essai", () => {
    expect(EXPERIMENTS["trois-lignes"].arms[0]).toBe("lignes");
    expect(EXPERIMENTS["voir-ma-page"].arms[0]).toBe("avec");
    const ids = Array.from({ length: 200 }, (_, i) => `brouillon-${i}-xxxxxx`);
    expect(
      ids
        .filter((id) => experimentBucket("voir-ma-page", id) < 50)
        .every((id) => assignArm("voir-ma-page", id) === "avec"),
    ).toBe(true);
  });

  it("clés et identifiants de brouillon", () => {
    expect(isExperimentKey("trois-lignes")).toBe(true);
    expect(isExperimentKey("toString")).toBe(false);
    expect(isExperimentKey("autre")).toBe(false);
    expect(isDraftId("a1B2c3D4e5F6g7H8")).toBe(true);
    expect(isDraftId("a".repeat(64))).toBe(true);
    expect(isDraftId("court")).toBe(false);
    expect(isDraftId("a".repeat(65))).toBe(false);
    expect(isDraftId("abc def ghi jkl mno")).toBe(false);
    expect(isDraftId(42)).toBe(false);
  });
});
