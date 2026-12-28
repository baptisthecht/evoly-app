import { describe, expect, it } from "vitest";
import {
  joinLicences,
  MAX_LICENCES,
  organizerName,
  parseLicences,
} from "../src";

const refus = (input: string) => {
  try {
    return parseLicences(input);
  } catch (e) {
    return (e as { code: string }).code;
  }
};

describe("numéros de licence de l'organisation (RG-ORG-09)", () => {
  it("rien de saisi : rien à écrire", () => {
    for (const v of [undefined, null, "", "  \n "])
      expect(parseLicences(v)).toBeNull();
  });

  it("les formes du ministère, depuis 2025 et avant", () => {
    for (const n of [
      "2-123456",
      "1-1234",
      "3-1234567",
      "PLATESV-D-2019-001172",
      "PLATESV-R-19-0839",
      "L-D-19-1172",
      "L-R-19-839",
    ])
      expect(parseLicences(n)).toBe(n);
  });

  it("nettoyés : espaces, casse, tirets d'un autre signe, mots recopiés avec", () => {
    expect(parseLicences("  2 - 123456 ")).toBe("2-123456");
    expect(parseLicences("2\u2013123456")).toBe("2-123456");
    expect(parseLicences("2\u2212123456")).toBe("2-123456");
    expect(parseLicences("platesv-r-2020-001234")).toBe(
      "PLATESV-R-2020-001234",
    );
    expect(parseLicences("Licence d’entrepreneur n°2-123456")).toBe("2-123456");
    expect(parseLicences("Licence nº2-123456")).toBe("2-123456");
  });

  it("plusieurs numéros, quel que soit le séparateur, chacun une seule fois", () => {
    const deux = "2-123456, 3-123457";
    for (const v of [
      "2-123456,3-123457",
      "2-123456 ; 3-123457",
      "2-123456/3-123457",
      "2-123456 - 3-123457",
      "2-123456 3-123457",
      "2-123456\n3-123457",
      "Licences n° 2-123456 et 3-123457",
      "2-123456, 3-123457, 2 - 123456",
    ])
      expect(parseLicences(v)).toBe(deux);
  });

  it("refusés : le numéro du dossier, un numéro incomplet, une autre forme, un mot seul", () => {
    for (const v of [
      "123456",
      "4-123456",
      "2-123",
      "2-12345678",
      "12-123456",
      "2-123456-7",
      "2-123 456",
      "2-123456, 789",
      "PLATESV-X-2020-001234",
      "PLATESV-D-2020",
      "L-20-1234",
      "FR-2-123456A",
      "aucune",
    ])
      expect(refus(v), v).toBe("LICENCE_NUMBER_INVALID");
  });

  it("six au plus, doublons non comptés", () => {
    const n = (i: number) => `2-${100000 + i}`;
    const six = Array.from({ length: MAX_LICENCES }, (_, i) => n(i));
    expect(parseLicences([...six, n(0)].join(", "))).toBe(six.join(", "));
    expect(refus([...six, n(6)].join(", "))).toBe("TOO_MANY_LICENCES");
  });

  it("une valeur enregistrée se relit à l'identique", () => {
    const stored = parseLicences("L-R-21-12 / platesv-d-2020-001234 / 1-1234")!;
    expect(stored).toBe("L-R-21-12, PLATESV-D-2020-001234, 1-1234");
    expect(parseLicences(stored)).toBe(stored);
  });
});

describe("numéros d'un événement (RG-EVT-17)", () => {
  it("ceux de l'organisation d'abord, puis ceux des producteurs, sans doublon", () => {
    expect(joinLicences("2-123456, 3-123457", "2-654321")).toBe(
      "2-123456, 3-123457, 2-654321",
    );
    expect(joinLicences("2-123456", "2-123456")).toBe("2-123456");
    expect(joinLicences(null, "2-654321", undefined)).toBe("2-654321");
    expect(joinLicences(null, undefined)).toBeNull();
    expect(joinLicences()).toBeNull();
  });
});

describe("l'organisateur sur un billet (RG-ORG-09)", () => {
  const nom = "Les Soirées du Tilleul";
  it("sa raison sociale entre parenthèses", () => {
    expect(organizerName(nom, " SAS Tilleul Production ")).toBe(
      "Les Soirées du Tilleul (SAS Tilleul Production)",
    );
  });
  it("jamais deux fois le même nom, ni de parenthèses vides", () => {
    for (const legal of [" LES SOIREES DU TILLEUL ", "  ", null, undefined])
      expect(organizerName(nom, legal)).toBe(nom);
  });
});
