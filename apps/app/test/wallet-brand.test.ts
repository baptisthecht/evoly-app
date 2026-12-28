import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locale } from "@evoly/i18n";
import { strFromU8, unzipSync } from "fflate";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as walletImage } from "@/app/api/wallet/images/[file]/route";
import { db } from "@/lib/db";
import { reserveOrder, submitBuyer } from "@/server/checkout";
import { ticketsPdfFor } from "@/server/orders";
import { putPublicFile } from "@/server/storage";
import { buildPkpass } from "@/server/wallet/apple";
import { PHOTO_VEIL } from "@/server/ticketDesign/art";
import {
  appleRgb,
  contrast,
  hexOf,
  mix,
  photoColors,
  rgbOf,
  ticketColors,
} from "@/server/ticketDesign/colors";
import { evolyIcon } from "@/server/wallet/assets";
import { googleImages, googleWalletClaims } from "@/server/wallet/google";
import {
  logoPlacement,
  logoVisibleShare,
  walletBrandInput,
  walletIdentity,
  type WalletBrandInput,
} from "@/server/wallet/identity";
import { imageVersion } from "@/server/wallet/images";
import { appleThumbnail } from "@/server/wallet/passArt";
import { walletTicket } from "@/server/wallet/ticket";

const rid = () => Math.random().toString(36).slice(2, 10);
const dir = mkdtempSync(join(tmpdir(), "wallet-marque-"));
execFileSync(
  "openssl",
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    join(dir, "key.pem"),
    "-out",
    join(dir, "cert.pem"),
    "-days",
    "1",
    "-subj",
    "/CN=Pass Type ID: pass.me.evoly.test",
  ],
  { stdio: "ignore" },
);
const apple = {
  passTypeIdentifier: "pass.me.evoly.test",
  teamIdentifier: "TEAM123456",
  certPem: readFileSync(join(dir, "cert.pem"), "utf8"),
  keyPem: readFileSync(join(dir, "key.pem"), "utf8"),
  wwdrPem: readFileSync(join(dir, "cert.pem"), "utf8"),
};
const google = { issuerId: "3388", serviceAccountEmail: "wallet@evoly.iam" };
afterEach(() => vi.unstubAllGlobals());

/** Logo de test : un bandeau plein de la couleur voulue, sur fond transparent ou plein. */
const image = (w: number, h: number, color: string, margin = 0) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="${margin}" y="${margin}" width="${w - 2 * margin}" height="${h - 2 * margin}" fill="${color}"/></svg>`,
    ),
  )
    .png()
    .toBuffer()
    .then((b) => new Uint8Array(b));
const stored = async (orgId: string, kind: string, bytes: Uint8Array) =>
  putPublicFile(`orgs/${orgId}/${kind}-${rid()}.png`, bytes, "image/png");
/** Couleur d'un pixel d'une image PNG, en #RRVVBB, et son opacité. */
async function pixel(png: Uint8Array, x: number, y: number) {
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * 4;
  const hex = [data[i]!, data[i + 1]!, data[i + 2]!]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return { color: `#${hex}`, alpha: data[i + 3]! };
}
const size = async (png: Uint8Array) => {
  const m = await sharp(png).metadata();
  return [m.width, m.height];
};
const same = (a: Uint8Array | undefined, b: Uint8Array) =>
  !!a && Buffer.from(a).equals(Buffer.from(b));
/** Fichiers d'un pass : toujours le fond, la date en grand, la pastille et l'icône, en 1x, 2x et 3x. */
const FILES = [
  "background.png",
  "background@2x.png",
  "background@3x.png",
  "icon.png",
  "icon@2x.png",
  "icon@3x.png",
  "logo.png",
  "logo@2x.png",
  "logo@3x.png",
  "manifest.json",
  "pass.json",
  "signature",
  "thumbnail.png",
  "thumbnail@2x.png",
  "thumbnail@3x.png",
];
const ROSE = "#FF3D8B";

/** Une organisation, en Pro ou non, avec sa marque. */
async function organisateur(
  opts: {
    pro?: boolean;
    brand?: (orgId: string) => Promise<Record<string, unknown>>;
  } = {},
) {
  const id = rid();
  const org = await db.organization.create({
    data: {
      name: `Collectif ${id}`,
      slug: `collectif-${id}`,
      subdomain: `collectif-${id}`,
      country: "FR",
      currency: "EUR",
      timezone: "Europe/Paris",
      locale: "fr",
    },
  });
  if (opts.pro)
    await db.subscription.create({
      data: { organizationId: org.id, planId: "pro", status: "ACTIVE" },
    });
  if (opts.brand)
    await db.organizationBrand.create({
      data: { organizationId: org.id, ...(await opts.brand(org.id)) },
    });
  return org;
}

/** Un billet gratuit payé par le vrai parcours d'achat, éventuellement d'un événement au style propre. */
async function billet(
  organizationId: string,
  theme: Record<string, string | null> = {},
  locale: Locale = "fr",
) {
  const id = rid();
  const event = await db.event.create({
    data: {
      organizationId,
      slug: `gala-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Gala ${id}`,
      locationName: "Le Hangar",
      city: "Nantes",
      currency: "EUR",
      timezone: "Europe/Paris",
      startsAt: new Date(Date.now() + 9 * 86_400_000),
      status: "PUBLISHED",
      ...theme,
      ticketTypes: {
        create: { name: "Fosse", priceMinor: 0, currency: "EUR", quantity: 10 },
      },
    },
    include: { ticketTypes: true },
  });
  const r = await reserveOrder({
    eventId: event.id,
    lines: [{ ticketTypeId: event.ticketTypes[0]!.id, quantity: 1 }],
    locale,
  });
  await submitBuyer(r.token, {
    firstName: "Camille",
    lastName: "Martin",
    email: `camille.${id}@exemple.fr`,
    marketingOptIn: false,
  });
  const ticket = await db.ticket.findFirstOrThrow({
    where: { orderId: r.orderId },
  });
  return (await walletTicket(r.token, ticket.id))!;
}

/** Le pass Apple d'un billet, ouvert : pass.json et images. */
async function pkpass(t: NonNullable<Awaited<ReturnType<typeof billet>>>) {
  const files = unzipSync(await buildPkpass(t, apple));
  return { files, pass: JSON.parse(strFromU8(files["pass.json"]!)) };
}
const image$ = (file: string) =>
  walletImage(new Request(`http://localhost/api/wallet/images/${file}`), {
    params: Promise.resolve({ file }),
  });

describe("pass Wallet aux couleurs de l'organisateur (RG-BRD-02, RG-BRD-03)", () => {
  it("aucune marque réglée : le thème d'Evoly (encre, libellés roses), l'anneau dans la pastille, l'icône d'Evoly, le nom de l'organisation à côté", async () => {
    const nu = await organisateur();
    const t0 = await billet(nu.id);
    expect(t0.brand).toMatchObject({ evoly: true, logo: null, iconUrl: null });
    const { files, pass } = await pkpass(t0);
    expect(Object.keys(files).sort()).toEqual(FILES);
    expect(same(files["icon.png"], await evolyIcon(29))).toBe(true);
    expect(same(files["icon@2x.png"], await evolyIcon(58))).toBe(true);
    expect(same(files["icon@3x.png"], await evolyIcon(87))).toBe(true);
    // la pastille blanche de 30 points, centrée dans la hauteur du haut du pass, avec l'anneau rose
    expect(await size(files["logo@3x.png"]!)).toEqual([90, 150]);
    expect((await pixel(files["logo@3x.png"]!, 4, 75)).color).toBe("#FFFFFF");
    expect((await pixel(files["logo@3x.png"]!, 26, 75)).color).toBe(ROSE);
    expect((await pixel(files["logo@3x.png"]!, 45, 10)).alpha).toBe(0);
    const evoly = ticketColors(null, null);
    expect(pass).toMatchObject({
      organizationName: nu.name,
      logoText: nu.name,
      backgroundColor: appleRgb(evoly.from),
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(255, 61, 139)",
    });
    // le fond du pass, à la taille d'Apple
    expect(await size(files["background@2x.png"]!)).toEqual([360, 440]);
    const cls = googleWalletClaims(t0, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls).toMatchObject({
      issuerName: nu.name,
      hexBackgroundColor: "#121216",
    });
    expect(cls.logo.sourceUri.uri).toMatch(/\/evoly\.png$/);
  });

  it("marque réglée sans abonnement (formule unique) : nom affiché, logo, favicon et couleur de l'événement repris ; un logo blanc ressort à même la couleur", async () => {
    const org = await organisateur({
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        primaryColor: "#0E4D3A",
        logoUrl: await stored(id, "logo", await image(400, 100, "#FFFFFF", 10)),
        faviconUrl: await stored(id, "favicon", await image(64, 64, "#FF8A3D")),
        hideEvolyBranding: false,
      }),
    });
    const t = await billet(org.id, { primaryColor: "#2B2F8F" });
    expect(t.brand).toMatchObject({
      evoly: false,
      logo: { chip: false }, // blanc : illisible sur la pastille blanche, lisible sur la couleur
    });
    const { files, pass } = await pkpass(t);
    expect(Object.keys(files).sort()).toEqual(FILES);
    // le logo à 22 points de haut, sans pastille : ses pixels blancs, rien autour
    expect(await size(files["logo.png"]!)).toEqual([88, 50]);
    expect(await size(files["logo@2x.png"]!)).toEqual([176, 100]);
    expect(await pixel(files["logo@2x.png"]!, 88, 50)).toEqual({
      color: "#FFFFFF",
      alpha: 255,
    });
    expect((await pixel(files["logo@2x.png"]!, 88, 10)).alpha).toBe(0);
    expect((await pixel(files["icon@2x.png"]!, 29, 29)).color).toBe("#FF8A3D");
    expect(pass).toMatchObject({
      organizationName: "Ondes Nocturnes",
      backgroundColor: appleRgb(ticketColors("#2B2F8F", null).from), // la couleur propre à l'événement
      foregroundColor: "rgb(255, 255, 255)",
    });
    expect("logoText" in pass).toBe(false);
    // mention gardée par l'organisateur : au dos
    expect(pass.eventTicket.backFields.at(-1)).toMatchObject({
      key: "evoly",
      value: "Propulsée par Evoly · evoly.me",
    });
    const cls = googleWalletClaims(t, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls).toMatchObject({
      issuerName: "Ondes Nocturnes",
      hexBackgroundColor: ticketColors("#2B2F8F", null).google.background,
    });
    expect(cls.logo.sourceUri.uri).toMatch(
      new RegExp(`/${org.id}-logo-[0-9a-f]{12}\\.png$`),
    );
    expect("wideLogo" in cls).toBe(false);
  });

  it("marque (Pro) : nom affiché, logo sur sa pastille blanche, favicon en icône, couleur principale en couleur profonde, libellés dans l'accent, mention retirée", async () => {
    const org = await organisateur({
      pro: true,
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        emailFromName: "L'équipe Ondes Nocturnes",
        logoUrl: await stored(id, "logo", await image(400, 100, "#1F3FBF", 10)),
        faviconUrl: await stored(id, "favicon", await image(64, 64, "#FF8A3D")),
        primaryColor: "#2B2F8F",
        accentColor: "#FFD43B",
      }),
    });
    const t = await billet(org.id);
    const c = ticketColors("#2B2F8F", "#FFD43B");
    expect(c.labelSolid).toBe("#ffd43b"); // l’accent se lit sur ce fond
    const { files, pass } = await pkpass(t);
    expect(pass).toMatchObject({
      organizationName: "Ondes Nocturnes", // le nom affiché, pas le nom d'expéditeur des e-mails
      backgroundColor: appleRgb(c.from),
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(255, 212, 59)",
    });
    expect("logoText" in pass).toBe(false); // le logo porte déjà le nom
    expect(
      pass.eventTicket.backFields.some(
        (f: { key: string }) => f.key === "evoly",
      ),
    ).toBe(false);
    // pastille blanche de 30 points, le logo à 22 points de haut et 7 points de marge, en 1x, 2x et 3x
    expect(await size(files["logo.png"]!)).toEqual([102, 50]);
    expect(await size(files["logo@2x.png"]!)).toEqual([204, 100]);
    expect(await size(files["logo@3x.png"]!)).toEqual([306, 150]);
    expect((await pixel(files["logo@2x.png"]!, 102, 50)).color).toBe("#1F3FBF");
    expect((await pixel(files["logo@2x.png"]!, 6, 50)).color).toBe("#FFFFFF");
    expect((await pixel(files["logo@2x.png"]!, 102, 10)).alpha).toBe(0);
    // icône : le favicon
    expect(await size(files["icon.png"]!)).toEqual([29, 29]);
    expect(await size(files["icon@3x.png"]!)).toEqual([87, 87]);
    expect((await pixel(files["icon@2x.png"]!, 29, 29)).color).toBe("#FF8A3D");
    // carte Google : même nom, couleur exacte, logo rond de la marque servi par Evoly à la taille de Google
    const cls = googleWalletClaims(t, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls).toMatchObject({
      issuerName: "Ondes Nocturnes",
      hexBackgroundColor: c.google.background,
    });
    const round = await image$(cls.logo.sourceUri.uri.split("/").at(-1)!);
    expect(round.status).toBe(200);
    expect(round.headers.get("content-type")).toBe("image/png");
    const roundPng = new Uint8Array(await round.arrayBuffer());
    expect(await size(roundPng)).toEqual([660, 660]);
    expect((await pixel(roundPng, 330, 330)).color).toBe("#FF8A3D");
  });

  it("style propre de l'événement (Pro) : ses couleurs remplacent celles de la marque, réglage par réglage ; le logo reste celui de l'organisation", async () => {
    const org = await organisateur({
      pro: true,
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        logoUrl: await stored(id, "logo", await image(400, 100, "#1F3FBF", 10)),
        primaryColor: "#2B2F8F",
        accentColor: "#FF8A3D",
        hideEvolyBranding: false,
      }),
    });
    const gala = await billet(org.id, {
      primaryColor: "#0E4D3A",
      accentColor: "#E8C15A",
    });
    const { files, pass } = await pkpass(gala);
    expect(pass).toMatchObject({
      organizationName: "Ondes Nocturnes",
      backgroundColor: appleRgb(ticketColors("#0E4D3A", "#E8C15A").from),
      labelColor: "rgb(232, 193, 90)",
    });
    expect(await size(files["logo.png"]!)).toEqual([102, 50]);
    // mention gardée par l'organisateur : au dos, comme sur sa page
    expect(pass.eventTicket.backFields.at(-1)).toMatchObject({ key: "evoly" });
    expect(
      googleWalletClaims(gala, google, "https://x").payload
        .eventTicketClasses[0],
    ).toMatchObject({
      hexBackgroundColor: ticketColors("#0E4D3A", null).google.background,
    });
    // seule la couleur principale est propre à l'événement : l'accent de la marque s'il se lit sur ce fond, sinon
    // un blanc adouci
    const soiree = await billet(org.id, { primaryColor: "#0E4D3A" });
    const c = ticketColors("#0E4D3A", "#FF8A3D");
    expect((await pkpass(soiree)).pass.labelColor).toBe(appleRgb(c.labelSolid));
    // icône : sans favicon, celle d'Evoly ; logo rond de Google : sans favicon, le logo dans le disque blanc, comme
    // sur sa pastille
    expect(same(files["icon.png"], await evolyIcon(29))).toBe(true);
    const disc = googleImages(gala).logo;
    expect(disc).toMatch(
      new RegExp(`/${org.id}-disque-[0-9a-f]{12}-ffffff\\.png$`),
    );
    const round = await image$(disc.split("/").at(-1)!);
    expect(round.status).toBe(200);
    const roundPng = new Uint8Array(await round.arrayBuffer());
    expect(await size(roundPng)).toEqual([660, 660]);
    expect((await pixel(roundPng, 330, 330)).color).toBe("#1F3FBF");
    expect((await pixel(roundPng, 330, 80)).color).toBe("#FFFFFF");
    expect(
      (
        await image$(
          disc
            .split("/")
            .at(-1)!
            .replace(/-ffffff/, "-fond"),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await image$(
          `${org.id}-disque-${"0".repeat(12)}-ffffff.png`, // version périmée
        )
      ).status,
    ).toBe(404);
  });

  it("logo opaque sur fond noir : il devient la pastille, son fond prolongé jusqu'aux coins arrondis, sans cadre blanc ; sur Google, le disque prolonge son fond", async () => {
    // un logo sans transparence : fond noir, contenu jaune au milieu
    const logo = new Uint8Array(
      await sharp({
        create: { width: 400, height: 100, channels: 3, background: "#000000" },
      })
        .composite([
          {
            input: Buffer.from(
              '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="40"><rect width="300" height="40" fill="#FFD43B"/></svg>',
            ),
            left: 50,
            top: 30,
          },
        ])
        .png()
        .toBuffer(),
    );
    const org = await organisateur({
      brand: async (id) => ({
        displayName: "Nuit Noire",
        primaryColor: "#2B2F8F",
        logoUrl: await stored(id, "logo", logo),
      }),
    });
    const t = await billet(org.id);
    expect(t.brand.logo).toMatchObject({ chip: true, opaque: true });
    const { files } = await pkpass(t);
    // pastille de 30 points : le noir du logo jusqu'à ses bords, coins arrondis, aucun blanc
    const at = (x: number, y: number) => pixel(files["logo@2x.png"]!, x, y);
    expect(await size(files["logo@2x.png"]!)).toEqual([204, 100]);
    expect((await at(4, 50)).color).toBe("#000000"); // marge de 7 points : le fond prolongé
    expect((await at(102, 50)).color).toBe("#FFD43B");
    expect((await at(0, 20)).alpha).toBe(0); // coin arrondi
    expect((await at(102, 10)).alpha).toBe(0); // au-dessus de la pastille
    // Google, sans favicon : le disque prolonge le fond du logo
    const disc = googleImages(t).logo;
    expect(disc).toMatch(
      new RegExp(`/${org.id}-disque-[0-9a-f]{12}-fond\\.png$`),
    );
    const round = new Uint8Array(
      await (await image$(disc.split("/").at(-1)!)).arrayBuffer(),
    );
    expect((await pixel(round, 330, 330)).color).toBe("#FFD43B");
    expect((await pixel(round, 330, 60)).color).toBe("#000000");
  });

  it("sans logo, ou logo introuvable : l'initiale du nom affiché dans la pastille, le nom à côté, jamais l'anneau d'Evoly", async () => {
    const org = await organisateur({
      pro: true,
      brand: async () => ({ displayName: "Ondes Nocturnes" }),
    });
    const sans = await billet(org.id);
    expect(sans.brand).toMatchObject({
      evoly: false,
      logo: null,
      initial: "O",
    });
    const { files, pass } = await pkpass(sans);
    expect(pass).toMatchObject({
      logoText: "Ondes Nocturnes",
      backgroundColor: appleRgb(ticketColors(null, null).from), // sans couleur réglée, l'encre d'Evoly
    });
    // pastille blanche sans anneau rose : l'initiale
    expect((await pixel(files["logo@3x.png"]!, 26, 75)).color).not.toBe(ROSE);
    expect(googleImages(sans).logo).toMatch(/\/initial-4f-[0-9a-f]{6}\.png$/);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("introuvable", { status: 404 })),
    );
    const perdu = await organisateur({
      pro: true,
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        logoUrl: `http://localhost:3001/files/orgs/${id}/logo-disparu.png`,
      }),
    });
    const t = await billet(perdu.id);
    expect(t.brand).toMatchObject({ logo: null, evoly: false, initial: "O" });
    const p = await pkpass(t);
    expect(p.pass.logoText).toBe("Ondes Nocturnes");
    expect(await size(p.files["logo.png"]!)).toEqual([30, 50]);
  });

  it("langue de l'acheteur, comme ses billets en PDF (7 langues)", async () => {
    // mention gardée par l'organisateur, pour la lire dans la langue de l'acheteur
    const org = await organisateur({
      brand: async () => ({ hideEvolyBranding: false }),
    });
    const { pass } = await pkpass(await billet(org.id, {}, "de"));
    expect(pass.eventTicket.secondaryFields[0]).toMatchObject({
      label: "Uhrzeit",
    });
    expect(pass.eventTicket.backFields.at(-1).value).toBe(
      "Bereitgestellt von Evoly · evoly.me",
    );
  });

  it("offre Pro terminée : la marque reste, comme sur la page, formule unique (RG-BRD-03)", async () => {
    const org = await organisateur({
      brand: async () => ({
        displayName: "Ondes Nocturnes",
        primaryColor: "#2B2F8F",
        hideEvolyBranding: true,
      }),
    });
    await db.subscription.create({
      data: {
        organizationId: org.id,
        planId: "pro",
        status: "CANCELED",
        currentPeriodEnd: new Date(Date.now() - 86_400_000),
      },
    });
    expect(await walletBrandInput(org.id, null)).toEqual({
      name: "Ondes Nocturnes",
      logoUrl: null,
      iconUrl: null,
      primary: "#2B2F8F",
      accent: null,
      page: null,
      branded: true,
      custom: true,
      poweredBy: false,
      headingFont: null,
      contact: null,
      photo: null,
    });
  });
});

describe("images Google Wallet servies par Evoly", () => {
  it("anneau d'Evoly sur un disque blanc : 660 × 660, gardé en cache par Google", async () => {
    const res = await image$("evoly.png");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("immutable");
    const png = new Uint8Array(await res.arrayBuffer());
    expect(await size(png)).toEqual([660, 660]);
    expect((await pixel(png, 5, 5)).color).toBe("#FFFFFF");
    expect((await pixel(png, 186, 330)).color).toBe(ROSE);
  });

  it("initiale sur un disque blanc, à la couleur demandée ; lettre invalide : introuvable", async () => {
    const res = await image$("initial-4f-0b1230.png");
    expect(res.status).toBe(200);
    const png = new Uint8Array(await res.arrayBuffer());
    expect(await size(png)).toEqual([660, 660]);
    expect((await pixel(png, 5, 5)).color).toBe("#FFFFFF");
    const { channels } = await sharp(png).stats();
    expect(channels[0]!.min).toBeLessThanOrEqual(0x0b + 2); // l'encre de la lettre
    expect((await image$("initial-20-0b1230.png")).status).toBe(404); // une espace
    expect((await image$("initial-110000-0b1230.png")).status).toBe(404);
    expect((await image$("initial-4f-0b12.png")).status).toBe(404);
    expect((await image$("initial-4f-0B1230.png")).status).toBe(404);
  });

  it("favicon de la marque sur un disque blanc (l'encre s'il ne se lit pas sur le blanc), aussi pour une organisation en Free (formule unique) ; version périmée, organisation inconnue ou nom invalide : introuvable", async () => {
    let favicon = "";
    const org = await organisateur({
      pro: true,
      brand: async (id) => {
        favicon = await stored(id, "favicon", await image(64, 64, "#2B2F8F"));
        return { faviconUrl: favicon };
      },
    });
    const ok = await image$(`${org.id}-logo-${imageVersion(favicon)}.png`);
    expect(ok.status).toBe(200);
    const png = new Uint8Array(await ok.arrayBuffer());
    expect(await size(png)).toEqual([660, 660]);
    expect((await pixel(png, 330, 330)).color).toBe("#2B2F8F");
    // sur un disque blanc, à 22 points dans 32 comme la maquette
    expect(await pixel(png, 90, 330)).toEqual({ color: "#FFFFFF", alpha: 255 });
    expect((await pixel(png, 110, 330)).color).toBe("#2B2F8F");
    expect((await image$(`${org.id}-logo-${"0".repeat(12)}.png`)).status).toBe(
      404,
    );
    // un favicon blanc, illisible sur le blanc : sur l'encre
    let blanc = "";
    const sombre = await organisateur({
      pro: true,
      brand: async (id) => {
        blanc = await stored(id, "favicon", await image(64, 64, "#FFFFFF", 8));
        return { faviconUrl: blanc };
      },
    });
    const surEncre = new Uint8Array(
      await (
        await image$(`${sombre.id}-logo-${imageVersion(blanc)}.png`)
      ).arrayBuffer(),
    );
    expect((await pixel(surEncre, 90, 330)).color).toBe("#121216");
    expect((await pixel(surEncre, 330, 330)).color).toBe("#FFFFFF");
    const free = await organisateur({
      brand: async () => ({ faviconUrl: favicon }),
    });
    expect(
      (await image$(`${free.id}-logo-${imageVersion(favicon)}.png`)).status,
    ).toBe(200);
    expect(
      (await image$(`inconnue${rid()}-logo-${imageVersion(favicon)}.png`))
        .status,
    ).toBe(404);
    expect(
      (await image$(`${org.id}-wide-${imageVersion(favicon)}.png`)).status,
    ).toBe(404); // plus de logo large
    expect((await image$("../../etc/passwd")).status).toBe(404);
  });
});

describe("billets et pass qui suivent la personnalisation (RG-BRD-05)", () => {
  const WHITE: [number, number, number] = [255, 255, 255];
  /** Écart le plus grand, canal par canal, entre deux couleurs #RRVVBB. */
  const gap = (a: string, b: string) =>
    Math.max(...rgbOf(a).map((v, i) => Math.abs(v - rgbOf(b)[i]!)));
  const rgbText = (css: string) =>
    css.match(/\d+/g)!.map(Number) as [number, number, number];

  it("style prêt sans couleur réglée : la teinte profonde de la maquette (Cobalt et Ciel, Nuit, Jaune, Lie-de-vin) ; une couleur réglée l'emporte ; Evoly garde son thème", async () => {
    const tints = {
      cobalt: ["#3b6dff", "#1a2a66", "#0b1230"],
      sky: ["#3b6dff", "#1a2a66", "#0b1230"],
      night: ["#55555f", "#26262c", "#0b0b0e"],
      yellow: ["#b29109", "#5a4a12", "#1f1a06"],
      wine: ["#c4405f", "#4d1222", "#1d060c"],
    };
    for (const [style, tint] of Object.entries(tints)) {
      const org = await organisateur({
        brand: async () => ({ colorStyle: style }),
      });
      const b = await walletBrandInput(org.id, null);
      expect(b.custom, style).toBe(true);
      const c = ticketColors(b.primary, b.accent);
      expect([c.glow, c.from, c.to], style).toEqual(tint);
    }
    const evoly = await organisateur({
      brand: async () => ({ colorStyle: "evoly" }),
    });
    expect(await walletBrandInput(evoly.id, null)).toMatchObject({
      custom: false,
      primary: null,
    });
    const org = await organisateur({
      brand: async () => ({ colorStyle: "cobalt", primaryColor: "#0E4D3A" }),
    });
    expect((await walletBrandInput(org.id, null)).primary).toBe("#0E4D3A");
    // le style de l'événement remplace celui de la marque, couleurs comprises
    const gala = await billet(org.id, { colorStyle: "wine" });
    expect([gala.brand.colors.from, gala.brand.colors.to]).toEqual([
      "#4d1222",
      "#1d060c",
    ]);
  });

  it("photo de l'événement : sur les billets en bannière et en plein écran ; en-tête de couleur, affiche ou sans photo : la couleur seule", async () => {
    const org = await organisateur({
      brand: async () => ({ layout: "banner" }),
    });
    const cover = await stored(
      org.id,
      "cover",
      await image(800, 400, "#336699"),
    );
    const poster = await stored(
      org.id,
      "poster",
      await image(400, 600, "#993366"),
    );
    const photoOf = async (theme: Record<string, string | null>) =>
      (await billet(org.id, theme)).brand.photo;
    expect(await photoOf({ coverImageUrl: cover })).toBe(cover);
    expect(await photoOf({ coverImageUrl: cover, layout: "full" })).toBe(cover);
    expect(await photoOf({ coverImageUrl: cover, layout: "color" })).toBeNull();
    expect(
      await photoOf({
        coverImageUrl: cover,
        posterImageUrl: poster,
        layout: "poster",
      }),
    ).toBeNull();
    // une affiche sans affiche : la disposition par défaut, sans photo
    expect(
      await photoOf({ coverImageUrl: cover, layout: "poster" }),
    ).toBeNull();
    expect(await photoOf({ layout: "full" })).toBeNull();
    // sans réglage : l'en-tête de couleur
    const plain = await organisateur();
    expect(
      (await billet(plain.id, { coverImageUrl: cover })).brand.photo,
    ).toBeNull();
  });

  it("pass Apple : la photo en fond sous la teinte profonde à 76 % (l'iPhone la floute), la vignette de la date gardée ; libellés lisibles même sur une photo blanche ; billet qui ne vaut plus : en gris", async () => {
    const org = await organisateur({
      brand: async () => ({ layout: "banner", colorStyle: "yellow" }),
    });
    const blanche = await stored(
      org.id,
      "cover",
      await image(1200, 600, "#FFFFFF"),
    );
    const t = await billet(org.id, { coverImageUrl: blanche });
    const { files, pass } = await pkpass(t);
    expect(Object.keys(files).sort()).toEqual(FILES);
    expect(await size(files["background.png"]!)).toEqual([180, 220]);
    expect(await size(files["background@3x.png"]!)).toEqual([540, 660]);
    const ground = hexOf(mix(rgbOf("#1f1a06"), WHITE, PHOTO_VEIL.apple));
    for (const [x, y] of [
      [5, 5],
      [180, 220],
      [355, 435],
    ] as const) {
      const p = await pixel(files["background@2x.png"]!, x, y);
      expect(gap(p.color, ground), `${x}, ${y}`).toBeLessThanOrEqual(2);
    }
    for (const color of [pass.labelColor, pass.foregroundColor])
      expect(
        contrast(rgbText(color), rgbOf(ground)),
        color,
      ).toBeGreaterThanOrEqual(4.5);
    // une photo foncée : elle transparaît sous la teinte
    const rouge = await stored(
      org.id,
      "cover",
      await image(1200, 600, "#C00000"),
    );
    const sombre = await pkpass(await billet(org.id, { coverImageUrl: rouge }));
    const red = await pixel(sombre.files["background.png"]!, 90, 110);
    expect(
      gap(red.color, hexOf(mix(rgbOf("#1f1a06"), rgbOf("#c00000"), 0.76))),
    ).toBeLessThanOrEqual(2);
    // billet qui ne vaut plus : la photo et sa teinte en gris
    const gris = await pkpass({ ...t, valid: false, void: "REFUNDED" });
    const g = rgbOf(
      (await pixel(gris.files["background.png"]!, 90, 110)).color,
    );
    expect(Math.max(...g) - Math.min(...g)).toBeLessThanOrEqual(1);
    // photo introuvable : le fond sans photo
    const perdue = await pkpass({
      ...t,
      brand: { ...t.brand, photo: `${blanche}-perdue.png` },
    });
    expect(same(perdue.files["background.png"], files["background.png"]!)).toBe(
      false,
    );
    expect(await size(perdue.files["background.png"]!)).toEqual([180, 220]);
  });

  it("billet PDF d'une vraie commande : la photo de l'événement en haut, sous la teinte du style ; la police prête sur son nom", async () => {
    const org = await organisateur({
      brand: async () => ({
        layout: "banner",
        colorStyle: "cobalt",
        headingFont: "gloock",
      }),
    });
    const rouge = await stored(
      org.id,
      "cover",
      await image(1600, 900, "#C00000"),
    );
    const t = await billet(org.id, { coverImageUrl: rouge });
    const order = await db.order.findFirstOrThrow({
      where: { eventId: t.eventId },
      include: {
        organization: { select: { name: true } },
        event: true,
        tickets: {
          include: { ticketType: { select: { name: true } } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        },
      },
    });
    const bytes = await ticketsPdfFor(order, "fr");
    const file = join(dir, `commande-${rid()}.pdf`);
    writeFileSync(file, bytes);
    expect(execFileSync("pdffonts", [file], { encoding: "utf8" })).toMatch(
      /Gloock/,
    );
    execFileSync("pdftoppm", [
      "-r",
      "96",
      "-png",
      "-singlefile",
      file,
      `${file}-p`,
    ]);
    const png = new Uint8Array(readFileSync(`${file}-p.png`));
    // au milieu du bandeau, au bord droit (sans texte) : le rouge sous la teinte profonde de Cobalt à 72 %
    let h = 0;
    while (h < 600 && (await pixel(png, 790, h)).color !== "#FFFFFF") h++;
    const mid = (await pixel(png, 790, Math.round(h / 2))).color;
    expect(
      gap(mid, hexOf(mix(rgbOf("#0b1230"), rgbOf("#c00000"), 0.72))),
    ).toBeLessThanOrEqual(8);
  });

  it("RG-ORG-09, RG-EVT-17 : billet PDF d'une vraie commande : les numéros de licence de l'organisation et du producteur invité, avec la raison sociale", async () => {
    const org = await organisateur({});
    await db.organization.update({
      where: { id: org.id },
      data: {
        legalName: "SAS Tilleul Production",
        licenceNumbers: "2-123456, 3-123457",
      },
    });
    const t = await billet(org.id, { producerLicence: "2-654321" });
    const order = await db.order.findFirstOrThrow({
      where: { eventId: t.eventId },
      include: {
        organization: { select: { name: true } },
        event: true,
        tickets: { include: { ticketType: { select: { name: true } } } },
      },
    });
    const file = join(dir, `licence-${rid()}.pdf`);
    writeFileSync(file, await ticketsPdfFor(order, "fr"));
    const text = execFileSync("pdftotext", [file, "-"], {
      encoding: "utf8",
    }).replace(/\s+/g, " ");
    expect(text).toContain("(SAS Tilleul Production)");
    expect(text).toContain("N° de licence 2-123456, 3-123457, 2-654321");
  });

  it("carte Google : la photo en bandeau, 1 032 × 336, servie à sa version ; version périmée, autre organisation ou sans photo : introuvable", async () => {
    const org = await organisateur({ brand: async () => ({ layout: "full" }) });
    const cover = await stored(
      org.id,
      "cover",
      await image(2000, 1000, "#336699"),
    );
    const t = await billet(org.id, { coverImageUrl: cover });
    const name = `${org.id}-photo-${t.eventId}-${imageVersion(cover)}.jpg`;
    const cls = googleWalletClaims(t, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls.heroImage?.sourceUri.uri).toMatch(
      new RegExp(`/api/wallet/images/${name}$`),
    );
    const res = await image$(name);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    const jpg = new Uint8Array(await res.arrayBuffer());
    expect(await size(jpg)).toEqual([1032, 336]);
    expect(
      gap((await pixel(jpg, 516, 168)).color, "#336699"),
    ).toBeLessThanOrEqual(3);
    expect(
      (await image$(name.replace(imageVersion(cover), "0".repeat(12)))).status,
    ).toBe(404);
    const other = await organisateur({
      brand: async () => ({ layout: "full" }),
    });
    expect((await image$(name.replace(org.id, other.id))).status).toBe(404);
    const sans = await billet(org.id);
    expect(
      googleWalletClaims(sans, google, "https://x").payload
        .eventTicketClasses[0]!.heroImage,
    ).toBeUndefined();
    expect(
      (
        await image$(
          `${org.id}-photo-${sans.eventId}-${imageVersion(cover)}.jpg`,
        )
      ).status,
    ).toBe(404);
  });

  it("photo voilée : libellés, mot du bandeau, date et texte à 4,5:1 au moins sur le fond le plus clair possible (une photo blanche sous le voile), pour chaque teinte", () => {
    const colors = [
      null,
      "#1e6bff",
      "#17171c",
      "#ffd43b",
      "#7a1f35",
      "#fff6b0",
      "#12b76a",
      "#ff5a1f",
      "#ffffff",
      "#777777",
    ];
    for (const color of colors)
      for (const accent of [null, "#FF8A3D", "#E8C15A", "#FFFFFF", "#000000"])
        for (const veil of [PHOTO_VEIL.band, PHOTO_VEIL.apple]) {
          const c = photoColors(ticketColors(color, accent), veil);
          const ground = mix(rgbOf(c.to), WHITE, veil);
          const at = `${color} ${accent} ${veil}`;
          expect(
            contrast(rgbOf(c.labelSolid), ground),
            at,
          ).toBeGreaterThanOrEqual(4.5);
          expect(
            contrast(mix(rgbOf(c.label), ground, c.labelOpacity), ground),
            at,
          ).toBeGreaterThanOrEqual(4.5);
          expect(contrast(rgbOf(c.day), ground), at).toBeGreaterThanOrEqual(
            4.5,
          );
          expect(contrast(rgbOf(c.text), ground), at).toBeGreaterThanOrEqual(
            4.5,
          );
        }
    // une couleur qui reste lisible garde sa place : l'accent clair d'un fond très profond
    const c = ticketColors("#7a1f35", "#FFFFFF");
    expect(photoColors(c, PHOTO_VEIL.band).label).toBe(c.label);
  });
});

describe("vignette de la date du pass Apple", () => {
  it("le jour et le mois calés à droite tiennent dans l'image : aucune encre dans la dernière colonne, l'encre à un point du bord", async () => {
    const c = ticketColors("#1E6BFF", null);
    const dates = [
      ["1", "janv."],
      ["9", "janv."],
      ["10", "déc."],
      ["11", "nov."],
      ["28", "févr."],
      ["31", "mai"],
    ] as const;
    for (const [day, month] of dates)
      for (const scale of [1, 2, 3]) {
        const png = await appleThumbnail(day, month, c, scale);
        const { data, info } = await sharp(Buffer.from(png))
          .raw()
          .toBuffer({ resolveWithObject: true });
        let right = -1;
        for (let y = 0; y < info.height; y++)
          for (let x = info.width - 1; x > right; x--)
            if (data[(y * info.width + x) * info.channels + 3]! > 8) {
              right = x;
              break;
            }
        const at = `${day} ${month} @${scale}x`;
        expect(right, at).toBeLessThan(info.width - 1);
        expect(right, at).toBeGreaterThanOrEqual(info.width - 1 - scale);
      }
  });
});

describe("règle de l'identité du pass", () => {
  const input = (over: Partial<WalletBrandInput> = {}): WalletBrandInput => ({
    name: "Ondes Nocturnes",
    logoUrl: "https://files.evoly.me/orgs/o/logo.png",
    iconUrl: null,
    primary: "#777777",
    accent: null,
    page: null,
    branded: true,
    custom: true,
    poweredBy: false,
    headingFont: null,
    contact: null,
    photo: null,
    ...over,
  });
  const px = (...colors: Array<[number, number, number, number]>) =>
    new Uint8Array(colors.flat());

  it("part du logo qui ressort : pixels opaques à 50 % au moins, contraste de 3:1 au moins ; aucun pixel visible : null", () => {
    const logo = px([255, 255, 255, 255], [0, 0, 0, 255], [255, 255, 255, 127]);
    expect(logoVisibleShare(logo, "#000000")).toBe(0.5);
    expect(logoVisibleShare(logo, "#FFFFFF")).toBe(0.5);
    expect(logoVisibleShare(px([200, 0, 0, 0]), "#000000")).toBeNull();
  });

  it("place du logo : sur la pastille blanche s'il s'y lit, à même la couleur s'il n'y ressort que là, nulle part sinon ; un logo opaque devient la pastille", () => {
    const vide: [number, number, number, number] = [0, 0, 0, 0];
    const blanc: [number, number, number, number] = [255, 255, 255, 255];
    const noir: [number, number, number, number] = [0, 0, 0, 255];
    const pastille = { chip: true, opaque: false };
    const couleur = { chip: false, opaque: false };
    expect(logoPlacement(px(noir, vide), "#1B2A66")).toEqual(pastille);
    expect(logoPlacement(px(blanc, vide), "#1B2A66")).toEqual(couleur);
    // à moitié lisible sur le blanc : la pastille, même s'il ressortait mieux sur la couleur
    expect(logoPlacement(px(noir, blanc, vide), "#1B2A66")).toEqual(pastille);
    // un logo blanc sur fond transparent garde la couleur
    expect(
      logoPlacement(px(blanc, blanc, blanc, noir, vide), "#1B2A66"),
    ).toEqual(couleur);
    // logo opaque (un JPEG) : il devient la pastille, son fond prolongé, blanc comme noir
    const opaque = { chip: true, opaque: true };
    expect(
      logoPlacement(px(blanc, blanc, blanc, noir, noir), "#1B2A66"),
    ).toEqual(opaque);
    expect(
      logoPlacement(px(noir, noir, noir, blanc, blanc), "#1B2A66"),
    ).toEqual(opaque);
    // rien de lisible : ni sur le blanc ni sur la couleur, rien sur son propre fond (une image unie), rien de visible
    expect(logoPlacement(px([240, 240, 240, 255], vide), "#DDDDDD")).toBeNull();
    expect(logoPlacement(px(noir, noir, noir), "#1B2A66")).toBeNull();
    expect(logoPlacement(px(vide), "#1B2A66")).toBeNull();
  });

  it("identité : couleur profonde de la couleur principale, logo s'il se lit, initiale, thème d'Evoly sans marque réglée", () => {
    const sombre = px([10, 10, 10, 255], [0, 0, 0, 0]);
    const id = walletIdentity(input({ accent: "#FFD43B" }), sombre);
    expect(id).toMatchObject({
      name: "Ondes Nocturnes",
      logo: {
        url: "https://files.evoly.me/orgs/o/logo.png",
        chip: true,
        opaque: false,
      },
      initial: "O",
      evoly: false,
      colors: ticketColors("#777777", "#FFD43B"),
    });
    // logo entièrement transparent : comme sans logo
    expect(walletIdentity(input(), px([0, 0, 0, 0]))).toMatchObject({
      logo: null,
      initial: "O",
    });
    // rien de réglé : le thème d'Evoly et son anneau ; favicon ignoré sans la marque
    expect(
      walletIdentity(
        input({
          primary: null,
          logoUrl: null,
          custom: false,
          iconUrl: "https://x/f.png",
          branded: false,
        }),
        null,
      ),
    ).toMatchObject({
      evoly: true,
      logo: null,
      iconUrl: null,
      colors: ticketColors(null, null),
    });
  });
});
