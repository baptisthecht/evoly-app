import { describe, expect, it } from "vitest";
import { venueFull, venueLines, venueShort } from "../src";

const salle = {
  locationName: "Salle des fêtes",
  addressLine1: "Rue de Fer 25",
  postalCode: "5000",
  city: "Namur",
};
const rue = { ...salle, locationName: "Rue de Fer 25" };

describe("lieu d'un événement, écrit sans répétition (RG-EVT-12)", () => {
  it("un lieu et son adresse : le nom, puis la rue et la ville", () => {
    expect(venueLines(salle)).toEqual({
      name: "Salle des fêtes",
      address: "Rue de Fer 25, 5000 Namur",
    });
    expect(venueLines(salle, "\u00a0").address).toBe(
      "Rue de Fer 25, 5000\u00a0Namur",
    );
    expect(venueShort(salle)).toBe("Salle des fêtes, Namur");
    expect(venueFull(salle)).toBe("Salle des fêtes, Rue de Fer 25, 5000 Namur");
  });

  it("le nom du lieu est aussi sa rue : écrite une seule fois", () => {
    expect(venueLines(rue)).toEqual({
      name: "Rue de Fer 25",
      address: "5000 Namur",
    });
    expect(venueShort(rue)).toBe("Rue de Fer 25, Namur");
    expect(venueFull(rue)).toBe("Rue de Fer 25, 5000 Namur");
    // majuscules, accents, ponctuation : la même rue
    expect(
      venueLines({ ...rue, locationName: "RUE DE FER, 25 " }).address,
    ).toBe("5000 Namur");
  });

  it("sans nom : la rue, puis la ville ; rien d'autre à dire : une seule ligne", () => {
    expect(venueLines({ ...salle, locationName: null })).toEqual({
      name: "Rue de Fer 25",
      address: "5000 Namur",
    });
    expect(venueLines({ postalCode: "5000", city: "Namur" })).toEqual({
      name: "5000 Namur",
      address: null,
    });
    expect(venueShort({ city: "Namur" })).toBe("Namur");
    expect(venueFull({ city: "Namur" })).toBe("Namur");
  });

  it("le nom du lieu est la ville, ou la donne déjà : jamais deux fois", () => {
    const ville = { ...salle, locationName: "Namur" };
    expect(venueLines({ ...ville, addressLine1: "" })).toEqual({
      name: "Namur",
      address: null,
    });
    expect(venueLines(ville).address).toBe("Rue de Fer 25, 5000 Namur");
    expect(venueShort(ville)).toBe("Namur");
    expect(venueShort({ ...salle, locationName: "Rue de Fer 25, Namur" })).toBe(
      "Rue de Fer 25, Namur",
    );
    // « Citadelle de Namur » est un nom : la ville suit
    expect(venueShort({ ...salle, locationName: "Citadelle de Namur" })).toBe(
      "Citadelle de Namur, Namur",
    );
  });

  it("le nom donne la rue et la ville : rien à ajouter", () => {
    const tout = { ...salle, locationName: "Rue de Fer 25, Namur" };
    expect(venueLines(tout)).toEqual({
      name: "Rue de Fer 25, Namur",
      address: null,
    });
    expect(venueFull(tout)).toBe("Rue de Fer 25, Namur");
    // la ville dans le nom, mais une rue à ajouter : l'adresse entière
    expect(
      venueFull({ ...salle, locationName: "Salle des fêtes, Namur" }),
    ).toBe("Salle des fêtes, Namur, Rue de Fer 25, 5000 Namur");
  });

  it("rien de renseigné : rien", () => {
    expect(venueLines({})).toEqual({ name: null, address: null });
    expect(venueShort({ locationName: "  " })).toBeNull();
    expect(venueFull({ locationName: null, city: undefined })).toBeNull();
  });
});
