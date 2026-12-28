import { beforeEach, describe, expect, it, vi } from "vitest";
import sample from "./fixtures-photon.json";
import {
  clearPlacesCache,
  placesFromGeoapify,
  placesFromPhoton,
  searchPlaces,
} from "@/server/places";

beforeEach(() => {
  clearPlacesCache();
  delete process.env.GEOAPIFY_API_KEY;
});
const ok = (body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
const feature = (p: Record<string, unknown>, coords = [4.35, 50.85]) => ({
  properties: p,
  geometry: { coordinates: coords },
});

describe("recherche d'adresses (Photon, via notre serveur)", () => {
  it("vraie réponse : lieu nommé, adresse à la belge, code postal, ville et pays", () => {
    const [first, , street] = placesFromPhoton(sample, "BE");
    expect(first).toMatchObject({
      kind: "venue",
      name: "La Madeleine",
      addressLine1: "Rue Duquesnoy",
      postalCode: "1000",
      city: "Bruxelles",
      country: "BE",
      detail: "Rue Duquesnoy, 1000 Bruxelles",
    });
    expect(street).toMatchObject({
      kind: "street",
      name: "Rue de la Madeleine",
      addressLine1: "Rue de la Madeleine",
      city: "Bruxelles",
    });
  });

  it("adresse avec numéro, dans l'ordre du pays ; ville seule ; pays étranger affiché ; sans pays ou sans coordonnées : ignoré ; doublons retirés", () => {
    const answer = {
      features: [
        feature({
          type: "house",
          street: "Rue Royale",
          housenumber: "236",
          postcode: "1210",
          city: "Saint-Josse-ten-Noode",
          countrycode: "be",
          osm_key: "building",
        }),
        feature({
          type: "city",
          name: "Namur",
          countrycode: "BE",
          postcode: "5000",
        }),
        feature({
          type: "house",
          name: "Le Zénith",
          street: "Avenue Jean Jaurès",
          housenumber: "211",
          postcode: "75019",
          city: "Paris",
          country: "France",
          countrycode: "FR",
          osm_key: "amenity",
        }),
        feature({ type: "house", name: "Sans pays", city: "Nulle part" }),
        {
          properties: {
            type: "city",
            name: "Sans coordonnées",
            countrycode: "BE",
          },
        },
        feature({
          type: "city",
          name: "Namur",
          countrycode: "BE",
          postcode: "5000",
        }),
      ],
    };
    expect(
      placesFromPhoton(answer, "BE").map((p) => [
        p.kind,
        p.name,
        p.addressLine1,
        p.city,
        p.country,
        p.detail,
      ]),
    ).toEqual([
      [
        "address",
        "Rue Royale 236",
        "Rue Royale 236",
        "Saint-Josse-ten-Noode",
        "BE",
        "1210 Saint-Josse-ten-Noode",
      ],
      ["city", "Namur", "", "Namur", "BE", "5000 Namur"],
      [
        "venue",
        "Le Zénith",
        "211 Avenue Jean Jaurès",
        "Paris",
        "FR",
        "211 Avenue Jean Jaurès, 75019 Paris, France",
      ],
    ]);
    // en France, le pays ne s'écrit que pour un lieu à l'étranger
    expect(placesFromPhoton(answer).at(-1)!.detail).toBe(
      "211 Avenue Jean Jaurès, 75019 Paris",
    );
    expect(placesFromPhoton(null)).toEqual([]);
  });

  it("recherche : 3 caractères au moins, l'Europe seulement, d'abord autour de Paris, langue de Photon ; résultat gardé en cache", async () => {
    const f = ok(sample);
    const find = (q: string, country?: string) =>
      searchPlaces(q, "nl", country, f as unknown as typeof fetch);
    expect(await find("la")).toEqual([]);
    expect(f).not.toHaveBeenCalled();
    await find("La  Madeleine ");
    await find("la madeleine", "FR");
    await find("la madeleine", "XX"); // pays inconnu d'Evoly : la France
    expect(f).toHaveBeenCalledTimes(1);
    const asked = (n: number) =>
      new URL(String((f.mock.calls[n] as unknown as [string])[0])).searchParams;
    expect(
      ["q", "lang", "bbox", "lat", "lon"].map((k) => asked(0).get(k)),
    ).toEqual(["La Madeleine", "default", "-25,34,45,72", "48.8566", "2.3522"]);
    // un organisateur belge : autour de Bruxelles, et sa propre réponse en cache (son pays n'y est pas écrit)
    const [place] = await find("La Madeleine", "BE");
    expect(f).toHaveBeenCalledTimes(2);
    expect([asked(1).get("lat"), asked(1).get("lon")]).toEqual([
      "50.8467",
      "4.3525",
    ]);
    expect(place!.detail).toBe("Rue Duquesnoy, 1000 Bruxelles");
    expect((await find("La Madeleine"))[0]!.detail).toMatch(
      /^Rue Duquesnoy, 1000 Bruxelles, Belg/,
    );
  });

  it("panne ou réponse en erreur : aucune suggestion, et rien de gardé en cache", async () => {
    const down = vi.fn(async () => {
      throw new Error("réseau");
    });
    expect(
      await searchPlaces("Namur", "fr", "BE", down as unknown as typeof fetch),
    ).toEqual([]);
    const err = vi.fn(async () => new Response("", { status: 503 }));
    expect(
      await searchPlaces("Namur", "fr", "BE", err as unknown as typeof fetch),
    ).toEqual([]);
    const f = ok({
      features: [feature({ type: "city", name: "Namur", countrycode: "BE" })],
    });
    expect(
      (
        await searchPlaces("Namur", "fr", "BE", f as unknown as typeof fetch)
      ).map((p) => p.name),
    ).toEqual(["Namur"]);
  });

  it("Geoapify, si une clé est configurée : utilisé à la place de Photon ; réponse lue de la même façon", async () => {
    process.env.GEOAPIFY_API_KEY = "cle-test";
    const body = {
      features: [
        {
          properties: {
            result_type: "amenity",
            name: "La Madeleine",
            street: "Rue Duquesnoy",
            housenumber: "14",
            postcode: "1000",
            city: "Bruxelles",
            country: "Belgique",
            country_code: "be",
            lat: 50.846,
            lon: 4.355,
          },
        },
        {
          properties: {
            result_type: "street",
            name: "Rue Royale",
            street: "Rue Royale",
            postcode: "1000",
            city: "Bruxelles",
            country_code: "be",
            lat: 50.85,
            lon: 4.36,
          },
        },
        {
          properties: {
            result_type: "city",
            name: "Namur",
            city: "Namur",
            country_code: "be",
            lat: 50.46,
            lon: 4.87,
          },
        },
        {
          properties: {
            result_type: "amenity",
            name: "Sans coordonnées",
            country_code: "be",
          },
        },
      ],
    };
    expect(
      placesFromGeoapify(body).map((p) => [
        p.kind,
        p.name,
        p.addressLine1,
        p.city,
        p.country,
      ]),
    ).toEqual([
      ["venue", "La Madeleine", "Rue Duquesnoy 14", "Bruxelles", "BE"],
      ["street", "Rue Royale", "Rue Royale", "Bruxelles", "BE"],
      ["city", "Namur", "", "Namur", "BE"],
    ]);
    const f = ok(body);
    const places = await searchPlaces(
      "La Madeleine",
      "nl",
      "FR",
      f as unknown as typeof fetch,
    );
    const url = new URL(String((f.mock.calls[0] as unknown as [string])[0]));
    expect([
      url.host,
      url.searchParams.get("text"),
      url.searchParams.get("lang"),
      url.searchParams.get("apiKey"),
      url.searchParams.get("filter"),
      url.searchParams.get("bias"),
    ]).toEqual([
      "api.geoapify.com",
      "La Madeleine",
      "nl",
      "cle-test",
      "rect:-25,34,45,72",
      // autour de Paris : sans ce point, Geoapify cherche autour de l'adresse IP de notre serveur
      "proximity:2.3522,48.8566",
    ]);
    expect(places[0]).toMatchObject({
      name: "La Madeleine",
      detail: "Rue Duquesnoy 14, 1000 Bruxelles, Belgique",
    });
  });
});
