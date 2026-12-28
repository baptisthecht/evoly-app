import { createVerify, generateKeyPairSync } from "node:crypto";
import { LOCALES } from "@evoly/i18n";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buyerSiteLink } from "@/lib/siteLinks";
import { appleRgb, ticketColors } from "@/server/ticketDesign/colors";
import { ticketCopy } from "@/server/ticketDesign/copy";
import type { WalletTicket } from "@/server/wallet/ticket";

const conf = vi.hoisted(() => ({
  extra: {} as Record<string, string | undefined>,
}));
vi.mock("@/lib/env", async (original) => {
  const real = (await original()) as { env: () => Record<string, unknown> };
  return { env: () => ({ ...real.env(), ...conf.extra }) };
});
const { appleCredentials, applePassToken, passJson } =
  await import("@/server/wallet/apple");
const { googleCredentials, googleSaveUrl, googleWalletClaims } =
  await import("@/server/wallet/google");

const b64 = (s: string) => Buffer.from(s).toString("base64");
const nb = "\u00a0";
const ticket = (over: Partial<WalletTicket> = {}): WalletTicket => ({
  ticketId: "t1",
  code: "CODE-QR",
  shortCode: "AB12CD34",
  typeName: "Table VIP",
  priceMinor: 2200,
  currency: "EUR",
  holder: "Léa Martin",
  seat: { row: "C", label: "12" },
  table: null,
  reference: "EVO-ABC",
  eventId: "e1",
  title: "Gala",
  startsAt: new Date("2026-11-20T19:00:00Z"),
  endsAt: new Date("2026-11-21T01:00:00Z"),
  doorsOpenAt: new Date("2026-11-20T18:30:00Z"),
  timezone: "Europe/Brussels",
  venue: {
    locationType: "PHYSICAL",
    locationName: "Salle des fêtes",
    addressLine1: "Rue Haute 1",
    postalCode: "1000",
    city: "Bruxelles",
    country: "BE",
  },
  refund: `Remboursable jusqu’au 13${nb}novembre 2026.`,
  organizationId: "org1",
  locale: "fr",
  brand: {
    name: "Club",
    logo: null,
    initial: "C",
    evoly: false,
    iconUrl: null,
    colors: ticketColors("#1B4D8C", null),
    headingFont: null,
    contact: "contact@club.example",
    poweredBy: true,
    photo: null,
  },
  valid: true,
  void: null,
  ...over,
});
const licensed: WalletTicket["brand"] = {
  ...ticket().brand,
  licence: {
    numbers: "2-123456, 2-654321",
    organizer: "Club (SAS Club & Co)",
  },
};
const dayAfter = (d: Date) =>
  new Date(d.getTime() + 24 * 3_600_000).toISOString();
const keys = (fields: Array<{ key: string }>) => fields.map((f) => f.key);
const field = (fields: Array<{ key: string }>, key: string) =>
  fields.find((f) => f.key === key) as
    { label?: string; value: string; textAlignment?: string } | undefined;
const creds = {
  passTypeIdentifier: "pass.me.evoly.ticket",
  teamIdentifier: "TEAM123",
};
beforeEach(() => {
  conf.extra = {
    APPLE_PASS_TYPE_ID: undefined,
    APPLE_TEAM_ID: undefined,
    APPLE_PASS_CERT_PEM: undefined,
    APPLE_PASS_KEY_PEM: undefined,
    APPLE_WWDR_PEM: undefined,
    GOOGLE_WALLET_ISSUER_ID: undefined,
    GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL: undefined,
    GOOGLE_WALLET_PRIVATE_KEY: undefined,
  };
});

describe("certificats des portefeuilles", () => {
  it("Apple : sans tous les certificats, pas de carte ; présents, ils sont décodés", () => {
    expect(appleCredentials()).toBeNull();
    Object.assign(conf.extra, {
      APPLE_PASS_TYPE_ID: "pass.me.evoly",
      APPLE_TEAM_ID: "TEAM",
      APPLE_PASS_CERT_PEM: b64("CERT"),
      APPLE_PASS_KEY_PEM: b64("KEY"),
      APPLE_PASS_KEY_PASSPHRASE: "secret",
    });
    expect(appleCredentials()).toBeNull(); // il manque le certificat intermédiaire
    conf.extra.APPLE_WWDR_PEM = b64("WWDR");
    expect(appleCredentials()).toEqual({
      passTypeIdentifier: "pass.me.evoly",
      teamIdentifier: "TEAM",
      certPem: "CERT",
      keyPem: "KEY",
      passphrase: "secret",
      wwdrPem: "WWDR",
    });
  });

  it("Google : sans compte de service, pas de carte ; présent, la clé est décodée", () => {
    expect(googleCredentials()).toBeNull();
    Object.assign(conf.extra, {
      GOOGLE_WALLET_ISSUER_ID: "3388",
      GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL: "wallet@evoly.iam",
      GOOGLE_WALLET_PRIVATE_KEY: b64("CLE"),
    });
    expect(googleCredentials()).toEqual({
      issuerId: "3388",
      serviceAccountEmail: "wallet@evoly.iam",
      privateKeyPem: "CLE",
    });
  });
});

describe("carte Apple Wallet (US-POST-03, RG-POST-04)", () => {
  it("jeton de mise à jour : propre à chaque billet, toujours le même pour un billet", () => {
    expect(applePassToken("t1")).toMatch(/^[0-9a-f]{64}$/);
    expect(applePassToken("t1")).toBe(applePassToken("t1"));
    expect(applePassToken("t2")).not.toBe(applePassToken("t1"));
  });

  it("billet complet (maquette `UIUX/billets-wallet.html`) : la date en tête, le nom, l'heure, la ville et la place, puis le tarif, le prix et le titulaire", () => {
    const p = passJson(ticket(), creds);
    const e = p.eventTicket;
    expect(e.headerFields).toEqual([
      { key: "date", label: "Date", value: `20${nb}nov.` },
    ]);
    expect(e.primaryFields).toEqual([{ key: "event", value: "Gala" }]);
    expect(e.secondaryFields).toEqual([
      { key: "time", label: "Heure", value: `20${nb}h` },
      { key: "venue", label: "Lieu", value: "Bruxelles" },
      {
        key: "seat",
        label: "Place",
        value: "C · 12",
        textAlignment: "PKTextAlignmentRight",
      },
    ]);
    expect(e.auxiliaryFields).toEqual([
      { key: "type", label: "Tarif", value: "Table VIP" },
      { key: "price", label: "Prix", value: `22,00${nb}€` },
      {
        key: "holder",
        label: "Titulaire",
        value: "Léa Martin",
        textAlignment: "PKTextAlignmentRight",
      },
    ]);
    expect(p).toMatchObject({
      serialNumber: "t1",
      passTypeIdentifier: creds.passTypeIdentifier,
      teamIdentifier: creds.teamIdentifier,
      description: "Gala · Table VIP",
      relevantDate: "2026-11-20T19:00:00.000Z",
      expirationDate: dayAfter(ticket().endsAt),
      authenticationToken: applePassToken("t1"),
    });
    // le code groupé par quatre, comme sur le PDF
    expect(p.barcodes![0]).toMatchObject({
      message: "CODE-QR",
      altText: `AB12${nb}CD34`,
      format: "PKBarcodeFormatQR",
    });
    expect(p.webServiceURL).toMatch(/\/api\/wallet\/apple$/);
    expect("voided" in p).toBe(false);
  });

  it("le dos : tout en entier, dans l'ordre de la maquette, de l'événement à la mention d'Evoly", () => {
    const back = passJson(ticket({ table: "Table 4" }), creds).eventTicket
      .backFields;
    expect(keys(back)).toEqual([
      "event-back",
      "when",
      "doors",
      "address",
      "seat-back",
      "table",
      "type-back",
      "holder-back",
      "code",
      "order",
      "entrance",
      "refund",
      "organizer",
      "evoly",
    ]);
    expect(field(back, "when")!.value).toBe(
      `Vendredi 20${nb}novembre 2026, 20${nb}h`,
    );
    expect(field(back, "doors")!.value).toBe(`19${nb}h${nb}30`);
    expect(field(back, "address")!.value).toBe(
      "Salle des fêtes, Rue Haute 1, 1000 Bruxelles",
    );
    expect(field(back, "seat-back")!.value).toBe("Rang C · Place 12");
    expect(field(back, "type-back")!.value).toBe(`Table VIP · 22,00${nb}€`);
    expect(field(back, "code")!.value).toBe(`AB12${nb}CD34`);
    expect(field(back, "refund")!.value).toBe(ticket().refund);
    expect(back.find((f) => f.key === "organizer")).toEqual({
      key: "organizer",
      label: "Organisé par",
      value: "Club · contact@club.example",
      attributedValue:
        'Club · <a href="mailto:contact@club.example">contact@club.example</a>',
    });
  });

  it("RG-ORG-09 : le numéro de licence au dos, après l'organisateur et sa raison sociale", () => {
    const back = passJson(ticket({ brand: licensed }), creds).eventTicket
      .backFields;
    expect(keys(back).slice(-3)).toEqual(["organizer", "licence", "evoly"]);
    expect(field(back, "organizer")).toMatchObject({
      value: "Club (SAS Club & Co) · contact@club.example",
      attributedValue:
        'Club (SAS Club &amp; Co) · <a href="mailto:contact@club.example">contact@club.example</a>',
    });
    expect(field(back, "licence")).toEqual({
      key: "licence",
      label: "N° de licence",
      value: "2-123456, 2-654321",
    });
  });

  it("billet minimal : sans lieu, place, titulaire, portes ni conditions, ces lignes n'apparaissent pas ; gratuit, sans remboursement", () => {
    const p = passJson(
      ticket({
        venue: {
          locationType: "PHYSICAL",
          locationName: null,
          addressLine1: null,
          postalCode: null,
          city: null,
          country: null,
        },
        seat: null,
        holder: null,
        doorsOpenAt: null,
        priceMinor: 0,
        brand: { ...ticket().brand, contact: null },
      }),
      creds,
    );
    const e = p.eventTicket;
    expect(keys(e.secondaryFields)).toEqual(["time"]);
    expect(e.secondaryFields[0]).not.toHaveProperty("textAlignment");
    expect(keys(e.auxiliaryFields)).toEqual(["type", "price"]);
    expect(field(e.auxiliaryFields, "price")!.value).toBe("Gratuit");
    expect(keys(e.backFields)).toEqual([
      "event-back",
      "when",
      "type-back",
      "code",
      "order",
      "entrance",
      "organizer",
      "evoly",
    ]);
    expect(field(e.backFields, "organizer")).toEqual({
      key: "organizer",
      label: "Organisé par",
      value: "Club",
    });
  });

  it("lieu : la ville, sinon le nom du lieu ; en ligne, pas de lieu ; au dos, l'adresse ou le lieu", () => {
    const v = ticket().venue;
    const sansVille = passJson(
      ticket({ venue: { ...v, city: null } }),
      creds,
    ).eventTicket;
    expect(field(sansVille.secondaryFields, "venue")!.value).toBe(
      "Salle des fêtes",
    );
    const enLigne = passJson(
      ticket({ venue: { ...v, locationType: "ONLINE" } }),
      creds,
    ).eventTicket;
    expect(keys(enLigne.secondaryFields)).toEqual(["time", "seat"]);
  });

  it("billet désactivé : pass annulé, en gris, sans QR code, son état à la place du tarif et en tête du dos", () => {
    const p = passJson(ticket({ valid: false, void: "RESOLD" }), creds);
    expect(p).toMatchObject({ voided: true });
    expect("barcodes" in p || "barcode" in p).toBe(false);
    expect(p.eventTicket.auxiliaryFields).toEqual([
      { key: "state", label: "État", value: "Billet désactivé · Revendu" },
    ]);
    expect(keys(p.eventTicket.backFields)[0]).toBe("state-back");
    expect(keys(p.eventTicket.backFields)).not.toContain("entrance");
    expect(keys(p.eventTicket.backFields)).not.toContain("refund");
    // gris : rouge, vert et bleu égaux
    const [r, g, b] = p.backgroundColor.match(/\d+/g)!.map(Number);
    expect(r === g && g === b).toBe(true);
    expect(
      passJson(ticket({ valid: false, void: "MANUAL" }), creds).eventTicket
        .auxiliaryFields[0]!.value,
    ).toBe("Billet désactivé");
    expect("voided" in passJson(ticket({ valid: true }), creds)).toBe(false);
  });

  it("marque (RG-BRD-02) : nom de l'organisateur, sa couleur en fond, libellés lisibles ; rien à côté de son logo, son nom sinon", () => {
    const withLogo = passJson(
      ticket({
        brand: {
          ...ticket().brand,
          name: "Ondes Nocturnes",
          logo: {
            url: "https://files.evoly.me/orgs/cmorg0000001/logo-a.png",
            chip: true,
            opaque: false,
            onGoogle: false,
          },
          colors: ticketColors("#0E4D3A", "#E8C15A"),
          poweredBy: false,
        },
      }),
      creds,
    );
    expect(withLogo).toMatchObject({
      organizationName: "Ondes Nocturnes",
      backgroundColor: appleRgb(ticketColors("#0E4D3A", "#E8C15A").from),
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(232, 193, 90)", // l'accent de la marque, assez contrasté
    });
    expect("logoText" in withLogo).toBe(false);
    expect(keys(withLogo.eventTicket.backFields)).not.toContain("evoly");
    expect(passJson(ticket(), creds)).toMatchObject({
      organizationName: "Club",
      logoText: "Club",
    });
    // sans marque : l'encre d'Evoly et les libellés en rose
    expect(
      passJson(
        ticket({
          brand: { ...ticket().brand, colors: ticketColors(null, null) },
        }),
        creds,
      ),
    ).toMatchObject({ labelColor: "rgb(255, 61, 139)" });
  });

  it("chaque libellé contraste à 4,5:1 au moins avec le fond, dans toutes les couleurs", () => {
    const lum = (rgb: string) => {
      const [r, g, b] = rgb
        .match(/\d+/g)!
        .map(Number)
        .map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return (x! + 0.05) / (y! + 0.05);
    };
    for (const color of [
      null,
      "#1B4D8C",
      "#FFD43B",
      "#FFFFFF",
      "#000000",
      "#FF3D8B",
      "#7C4DFF",
      "#2E7D32",
    ]) {
      const p = passJson(
        ticket({
          brand: { ...ticket().brand, colors: ticketColors(color, null) },
        }),
        creds,
      );
      expect(ratio(p.labelColor, p.backgroundColor)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        ratio(p.foregroundColor, p.backgroundColor),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("mention « Propulsée par Evoly » au dos, comme sur la page et le PDF : dans les 7 langues, avec un lien", () => {
    const mentions = LOCALES.map(
      (locale) =>
        passJson(ticket({ locale }), creds).eventTicket.backFields.find(
          (f) => f.key === "evoly",
        ) as { value: string; attributedValue: string },
    );
    // le site dans la langue du billet, avec l'étiquette de l'endroit, la même pour tous (RG-BRD-08)
    mentions.forEach((m, i) => {
      expect(m.value).toMatch(/Evoly.* · evoly\.me$/);
      const href = m.attributedValue.match(/<a href="([^"]+)">evoly\.me<\/a>$/);
      expect(href?.[1]?.replace(/&amp;/g, "&")).toBe(
        buyerSiteLink("pass", LOCALES[i]!),
      );
    });
    expect(mentions.map((m) => m.value)).toEqual(
      LOCALES.map((l) => `${ticketCopy(l).poweredBy} · evoly.me`),
    );
    expect(mentions[0]!.value).toBe("Propulsée par Evoly · evoly.me");
    // « Con Evoly » se dit pareil en espagnol et en italien
    expect(new Set(mentions.map((m) => m.value)).size).toBe(LOCALES.length - 1);
  });

  it("libellés dans la langue de l'acheteur, dans les 7 langues, sans capitales forcées", () => {
    const labels = LOCALES.map((locale) =>
      passJson(ticket({ locale }), creds).eventTicket.secondaryFields.map(
        (f) => f.label,
      ),
    );
    expect(labels[1]).toEqual(["Time", "Venue", "Seat"]);
    for (const l of labels) {
      expect(l.every((x) => typeof x === "string" && x.length > 0)).toBe(true);
      expect(l.some((x) => x === x!.toUpperCase())).toBe(false);
    }
    expect(new Set(labels.map((l) => l.join())).size).toBeGreaterThan(4);
  });

  it("pass de démonstration : sans service de mise à jour", () => {
    const p = passJson(ticket(), creds, { webService: false });
    expect("webServiceURL" in p).toBe(false);
    expect("authenticationToken" in p).toBe(false);
  });
});

describe("carte Google Wallet (US-POST-03)", () => {
  const g = { issuerId: "3388", serviceAccountEmail: "wallet@evoly.iam" };
  const now = new Date("2026-10-18T12:00:00Z");

  it("billet complet : lieu, adresse, portes, titulaire, place, QR code, détails et expiration", () => {
    const c = googleWalletClaims(ticket(), g, "https://club.evoly.me", now);
    const cls = c.payload.eventTicketClasses[0]!;
    const obj = c.payload.eventTicketObjects[0]!;
    expect(c).toMatchObject({
      iss: g.serviceAccountEmail,
      aud: "google",
      typ: "savetowallet",
      iat: Math.floor(now.getTime() / 1000),
      origins: ["https://club.evoly.me"],
    });
    expect(cls).toMatchObject({
      id: "3388.evoly_event_e1",
      issuerName: "Club",
      hexBackgroundColor: ticketColors("#1B4D8C", null).google.background,
      eventName: { defaultValue: { language: "fr", value: "Gala" } },
      // heures locales de l'événement : Google les affiche telles quelles
      dateTime: {
        start: "2026-11-20T20:00:00+01:00",
        end: "2026-11-21T02:00:00+01:00",
        doorsOpen: "2026-11-20T19:30:00+01:00",
      },
    });
    expect(cls.venue).toMatchObject({
      name: { defaultValue: { value: "Salle des fêtes, Bruxelles" } },
      address: {
        defaultValue: { value: "Salle des fêtes, Rue Haute 1, 1000 Bruxelles" },
      },
    });
    expect(obj).toMatchObject({
      id: "3388.evoly_ticket_t1",
      classId: "3388.evoly_event_e1",
      state: "ACTIVE",
      ticketHolderName: "Léa Martin",
      ticketType: { defaultValue: { value: "Table VIP" } },
      seatInfo: {
        row: { defaultValue: { value: "C" } },
        seat: { defaultValue: { value: "12" } },
      },
      barcode: {
        type: "QR_CODE",
        value: "CODE-QR",
        alternateText: `AB12${nb}CD34`,
      },
      reservationInfo: { confirmationCode: "EVO-ABC" },
      validTimeInterval: { end: { date: dayAfter(ticket().endsAt) } },
    });
    expect(obj.textModulesData).toEqual([
      { id: "type", header: "Tarif", body: `Table VIP · 22,00${nb}€` },
      {
        id: "entrance",
        header: "À l’entrée",
        body: `Chaque QR code n’est accepté qu’une fois${nb}: ne le partagez pas.`,
      },
      { id: "refund", header: "Remboursement", body: ticket().refund },
      {
        id: "organizer",
        header: "Organisé par",
        body: "Club · contact@club.example",
      },
    ]);
  });

  it("RG-ORG-09 : le numéro de licence dans les détails, après l'organisateur et sa raison sociale", () => {
    const { textModulesData } = googleWalletClaims(
      ticket({ brand: licensed }),
      g,
      "https://club.evoly.me",
      now,
    ).payload.eventTicketObjects[0]!;
    expect(textModulesData.slice(-2)).toEqual([
      {
        id: "organizer",
        header: "Organisé par",
        body: "Club (SAS Club & Co) · contact@club.example",
      },
      { id: "licence", header: "N° de licence", body: "2-123456, 2-654321" },
    ]);
  });

  it("adresse incomplète : ce qui est connu ; sans lieu, pas de lieu ; gratuit, sans remboursement", () => {
    const v = ticket().venue;
    const partial = googleWalletClaims(
      ticket({ venue: { ...v, addressLine1: null } }),
      g,
      "https://x",
      now,
    );
    expect(
      partial.payload.eventTicketClasses[0]!.venue!.address.defaultValue.value,
    ).toBe("Salle des fêtes, 1000 Bruxelles");
    const none = googleWalletClaims(
      ticket({
        venue: {
          locationType: "PHYSICAL",
          locationName: null,
          addressLine1: null,
          postalCode: null,
          city: null,
          country: null,
        },
        priceMinor: 0,
        doorsOpenAt: null,
      }),
      g,
      "https://x",
      now,
    ).payload;
    expect("venue" in none.eventTicketClasses[0]!).toBe(false);
    expect("doorsOpen" in none.eventTicketClasses[0]!.dateTime).toBe(false);
    expect(
      none.eventTicketObjects[0]!.textModulesData.map((m) => m.id),
    ).toEqual(["type", "entrance", "organizer"]);
  });

  it("billet désactivé : carte grise et inactive (Google la range dans ses passes expirées), sans QR code, son état en tête des détails", () => {
    const obj = googleWalletClaims(
      ticket({ valid: false, void: "REFUNDED" }),
      g,
      "https://x",
      now,
    ).payload.eventTicketObjects[0]! as Record<string, unknown> & {
      textModulesData: Array<{ id: string; body: string }>;
      hexBackgroundColor?: string;
    };
    expect("barcode" in obj).toBe(false);
    expect(obj.state).toBe("INACTIVE");
    expect(
      googleWalletClaims(ticket(), g, "https://x", now).payload
        .eventTicketObjects[0]!.state,
    ).toBe("ACTIVE");
    expect(obj.hexBackgroundColor).toMatch(/^#([0-9a-f]{2})\1\1$/);
    expect(obj.textModulesData[0]).toMatchObject({
      id: "state",
      body: "Billet désactivé · Remboursé",
    });
    expect(obj.textModulesData.map((m) => m.id)).not.toContain("entrance");
    expect(obj.textModulesData.map((m) => m.id)).not.toContain("refund");
  });

  it("marque (RG-BRD-02) : nom, couleur et logo rond de l'organisateur (son favicon, sinon son initiale) ; sans marque, l'anneau d'Evoly", () => {
    const cls = (over: Partial<WalletTicket>) =>
      googleWalletClaims(ticket(over), g, "https://x", now).payload
        .eventTicketClasses[0]!;
    const initial = cls({});
    expect(initial).toMatchObject({
      issuerName: "Club",
      logo: {
        contentDescription: { defaultValue: { language: "fr", value: "Club" } },
      },
    });
    expect(initial.logo.sourceUri.uri).toMatch(
      new RegExp(
        `/api/wallet/images/initial-43-${ticketColors("#1B4D8C", null).chipInk.slice(1).toLowerCase()}\\.png$`,
      ),
    );
    expect("wideLogo" in initial).toBe(false);
    expect(
      cls({
        brand: {
          ...ticket().brand,
          evoly: true,
          colors: ticketColors(null, null),
        },
      }).logo.sourceUri.uri,
    ).toMatch(/\/api\/wallet\/images\/evoly\.png$/);
    const pro = cls({
      organizationId: "cmorg0000001",
      brand: {
        ...ticket().brand,
        name: "Ondes Nocturnes",
        logo: {
          url: "https://files.evoly.me/orgs/cmorg0000001/logo-a.png",
          chip: true,
          opaque: false,
          onGoogle: false,
        },
        iconUrl: "https://files.evoly.me/orgs/cmorg0000001/favicon-b.png",
        colors: ticketColors("#0E4D3A", null),
      },
    });
    expect(pro).toMatchObject({
      issuerName: "Ondes Nocturnes",
      hexBackgroundColor: "#0e4d3a", // la couleur exacte, assez sombre pour le texte blanc de Google
    });
    expect(pro.logo.sourceUri.uri).toMatch(
      /\/api\/wallet\/images\/cmorg0000001-logo-[0-9a-f]{12}\.png$/,
    );
    // sans favicon, le logo dans le disque, comme sur sa pastille : blanc, son propre fond s'il est opaque, l'aplat de
    // la carte pour un logo blanc qui s'y lit ; sinon l'initiale
    const sansFavicon = (
      logo: Partial<NonNullable<WalletTicket["brand"]["logo"]>>,
    ) =>
      cls({
        organizationId: "cmorg0000001",
        brand: {
          ...ticket().brand,
          logo: {
            url: "https://files.evoly.me/orgs/cmorg0000001/logo-a.png",
            chip: true,
            opaque: false,
            onGoogle: false,
            ...logo,
          },
          colors: ticketColors("#0E4D3A", null),
        },
      }).logo.sourceUri.uri;
    expect(sansFavicon({})).toMatch(
      /\/cmorg0000001-disque-[0-9a-f]{12}-ffffff\.png$/,
    );
    expect(sansFavicon({ opaque: true })).toMatch(
      /\/cmorg0000001-disque-[0-9a-f]{12}-fond\.png$/,
    );
    expect(sansFavicon({ chip: false, onGoogle: true })).toMatch(
      /\/cmorg0000001-disque-[0-9a-f]{12}-0e4d3a\.png$/,
    );
    expect(sansFavicon({ chip: false })).toMatch(/\/initial-[0-9a-f]+-/);
  });

  it("mention Evoly dans le détail du billet, dans la langue de l'acheteur ; liste vide sans mention", () => {
    const links = (over: Partial<WalletTicket>) =>
      googleWalletClaims(ticket(over), g, "https://x", now).payload
        .eventTicketObjects[0]!.linksModuleData.uris;
    expect(links({})).toEqual([
      {
        id: "evoly",
        uri: buyerSiteLink("pass", "fr"),
        description: "Propulsée par Evoly · evoly.me",
      },
    ]);
    expect(links({ locale: "nl" })[0]!.description).toMatch(
      /Evoly · evoly\.me$/,
    );
    expect(links({ brand: { ...ticket().brand, poweredBy: false } })).toEqual(
      [],
    );
  });

  it("sans titulaire ni place : ces champs n'apparaissent pas", () => {
    const obj = googleWalletClaims(
      ticket({ holder: null, seat: null }),
      g,
      "https://x",
      now,
    ).payload.eventTicketObjects[0]!;
    expect("ticketHolderName" in obj).toBe(false);
    expect("seatInfo" in obj).toBe(false);
  });

  it("lien « Enregistrer dans Google Wallet » : jeton RS256 signé par le compte de service, contenu intact", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });
    const full = {
      ...g,
      privateKeyPem: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
    };
    const url = googleSaveUrl(ticket(), full, "https://club.evoly.me", now);
    expect(url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);
    const [head, body, sig] = url.split("/save/")[1]!.split(".");
    expect(JSON.parse(Buffer.from(head!, "base64url").toString())).toEqual({
      alg: "RS256",
      typ: "JWT",
    });
    expect(
      createVerify("RSA-SHA256")
        .update(`${head}.${body}`)
        .verify(publicKey, Buffer.from(sig!, "base64url")),
    ).toBe(true);
    expect(JSON.parse(Buffer.from(body!, "base64url").toString())).toEqual(
      JSON.parse(
        JSON.stringify(
          googleWalletClaims(ticket(), full, "https://club.evoly.me", now),
        ),
      ),
    );
  });
});
