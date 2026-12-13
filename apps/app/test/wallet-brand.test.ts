import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locale } from "@evoly/i18n";
import { contrastRatio, readableAgainst } from "@evoly/ui";
import { strFromU8, unzipSync } from "fflate";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as walletImage } from "@/app/api/wallet/images/[file]/route";
import { db } from "@/lib/db";
import { reserveOrder, submitBuyer } from "@/server/checkout";
import { putPublicFile } from "@/server/storage";
import { buildPkpass } from "@/server/wallet/apple";
import { ICON, ICON_2X, ICON_3X, LOGO } from "@/server/wallet/assets";
import { googleImages, googleWalletClaims } from "@/server/wallet/google";
import {
  logoVisibleShare,
  walletBrandInput,
  walletIdentity,
  type WalletBrandInput,
} from "@/server/wallet/identity";
import { imageVersion } from "@/server/wallet/images";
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
const rgb = (hex: string) =>
  `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;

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
  it("sans marque réglée (Free) : nom de l'organisation en texte, icône d'Evoly, couleurs par défaut ; la marque d'une organisation Free s'applique comme en Pro (formule unique)", async () => {
    // aucun réglage de marque : pas de logo sur le pass, le nom en texte, l'icône et les couleurs par défaut d'Evoly
    const nu = await organisateur();
    const t0 = await billet(nu.id);
    const sans = await pkpass(t0);
    expect(Object.keys(sans.files).sort()).toEqual([
      "icon.png",
      "icon@2x.png",
      "icon@3x.png",
      "manifest.json",
      "pass.json",
      "signature",
    ]);
    expect(Buffer.from(sans.files["icon.png"]!).equals(ICON)).toBe(true);
    expect(Buffer.from(sans.files["icon@2x.png"]!).equals(ICON_2X)).toBe(true);
    expect(Buffer.from(sans.files["icon@3x.png"]!).equals(ICON_3X)).toBe(true);
    expect(sans.pass).toMatchObject({
      organizationName: nu.name,
      logoText: nu.name,
      backgroundColor: "rgb(34, 34, 34)",
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(255, 184, 232)",
    });
    const cls0 = googleWalletClaims(t0, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls0).toMatchObject({
      issuerName: nu.name,
      hexBackgroundColor: "#222222",
    });
    expect(cls0.logo.sourceUri.uri).toMatch(/\/evoly\.png$/);
    expect("wideLogo" in cls0).toBe(false);

    // marque réglée, sans abonnement Pro : nom affiché, logo, favicon et couleurs sont repris
    const org = await organisateur({
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        primaryColor: "#0E4D3A",
        logoUrl: await stored(id, "logo", await image(400, 100, "#FFFFFF")),
        faviconUrl: await stored(id, "favicon", await image(64, 64, "#FF8A3D")),
        hideEvolyBranding: false,
      }),
    });
    const t = await billet(org.id, { primaryColor: "#2B2F8F" });
    const { files, pass } = await pkpass(t);
    expect(Object.keys(files).sort()).toEqual([
      "icon.png",
      "icon@2x.png",
      "icon@3x.png",
      "logo.png",
      "logo@2x.png",
      "logo@3x.png",
      "manifest.json",
      "pass.json",
      "signature",
    ]);
    expect(await size(files["logo.png"]!)).toEqual([160, 40]);
    expect(Buffer.from(files["logo.png"]!).equals(LOGO)).toBe(false);
    expect((await pixel(files["icon@2x.png"]!, 29, 29)).color).toBe("#FF8A3D");
    expect(pass).toMatchObject({
      organizationName: "Ondes Nocturnes",
      backgroundColor: "rgb(43, 47, 143)", // la couleur propre à l'événement
      foregroundColor: "rgb(255, 255, 255)",
    });
    expect("logoText" in pass).toBe(false);
    // mention gardée par l'organisateur : au verso
    expect(pass.eventTicket.backFields.at(-1)).toMatchObject({
      key: "evoly",
      value: "Billetterie Evoly · evoly.me",
    });
    const cls = googleWalletClaims(t, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls).toMatchObject({
      issuerName: "Ondes Nocturnes",
      hexBackgroundColor: "#2B2F8F",
    });
    expect(cls.logo.sourceUri.uri).not.toMatch(/\/evoly\.png$/);
    expect("wideLogo" in cls).toBe(true);
  });

  it("marque (Pro) : nom affiché, logo et favicon réduits aux tailles d'Apple, couleur principale, libellés dans l'accent, mention retirée", async () => {
    const org = await organisateur({
      pro: true,
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        emailFromName: "L'équipe Ondes Nocturnes",
        logoUrl: await stored(id, "logo", await image(400, 100, "#FFFFFF")),
        faviconUrl: await stored(id, "favicon", await image(64, 64, "#FF8A3D")),
        primaryColor: "#2B2F8F",
        accentColor: "#FF8A3D",
      }),
    });
    const t = await billet(org.id);
    const { files, pass } = await pkpass(t);
    expect(pass).toMatchObject({
      organizationName: "Ondes Nocturnes", // le nom affiché, pas le nom d'expéditeur des e-mails
      backgroundColor: "rgb(43, 47, 143)",
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(255, 138, 61)",
    });
    expect("logoText" in pass).toBe(false); // le logo porte déjà le nom
    expect(
      pass.eventTicket.backFields.some(
        (f: { key: string }) => f.key === "evoly",
      ),
    ).toBe(false);
    // logo de la marque : 160 × 50 points au plus, proportions gardées, en 1x, 2x et 3x
    expect(await size(files["logo.png"]!)).toEqual([160, 40]);
    expect(await size(files["logo@2x.png"]!)).toEqual([320, 80]);
    expect(await size(files["logo@3x.png"]!)).toEqual([480, 120]);
    expect((await pixel(files["logo@2x.png"]!, 160, 40)).color).toBe("#FFFFFF");
    expect(Buffer.from(files["logo.png"]!).equals(LOGO)).toBe(false);
    // icône : le favicon
    expect(await size(files["icon.png"]!)).toEqual([29, 29]);
    expect(await size(files["icon@3x.png"]!)).toEqual([87, 87]);
    expect((await pixel(files["icon@2x.png"]!, 29, 29)).color).toBe("#FF8A3D");
    // carte Google : même nom, même couleur, logos de la marque servis par Evoly aux tailles de Google
    const cls = googleWalletClaims(t, google, "https://x").payload
      .eventTicketClasses[0]!;
    expect(cls).toMatchObject({
      issuerName: "Ondes Nocturnes",
      hexBackgroundColor: "#2B2F8F",
    });
    const round = await image$(cls.logo.sourceUri.uri.split("/").at(-1)!);
    expect(round.status).toBe(200);
    expect(round.headers.get("content-type")).toBe("image/png");
    const roundPng = new Uint8Array(await round.arrayBuffer());
    expect(await size(roundPng)).toEqual([660, 660]);
    expect((await pixel(roundPng, 330, 330)).color).toBe("#FF8A3D");
    const wide = await image$(cls.wideLogo!.sourceUri.uri.split("/").at(-1)!);
    expect(wide.status).toBe(200);
    expect(await size(new Uint8Array(await wide.arrayBuffer()))).toEqual([
      1280, 400,
    ]);
  });

  it("style propre de l'événement (Pro) : ses couleurs remplacent celles de la marque, réglage par réglage ; le logo reste celui de l'organisation", async () => {
    const org = await organisateur({
      pro: true,
      brand: async (id) => ({
        displayName: "Ondes Nocturnes",
        logoUrl: await stored(id, "logo", await image(400, 100, "#FFFFFF")),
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
      backgroundColor: "rgb(14, 77, 58)",
      labelColor: "rgb(232, 193, 90)",
    });
    expect(await size(files["logo.png"]!)).toEqual([160, 40]);
    // mention gardée par l'organisateur : au verso, comme sur sa page
    expect(pass.eventTicket.backFields.at(-1)).toMatchObject({ key: "evoly" });
    expect(
      googleWalletClaims(gala, google, "https://x").payload
        .eventTicketClasses[0],
    ).toMatchObject({ hexBackgroundColor: "#0E4D3A" });
    // seule la couleur principale est propre à l'événement : l'accent de la marque, ajusté pour rester lisible sur ce fond
    const soiree = await billet(org.id, { primaryColor: "#0E4D3A" });
    const accent = readableAgainst("#FF8A3D", "#0E4D3A", 4.5);
    expect(accent).not.toBe("#FF8A3D");
    expect((await pkpass(soiree)).pass.labelColor).toBe(rgb(accent));
    // icône : sans favicon, celle d'Evoly
    expect(Buffer.from(files["icon.png"]!).equals(ICON)).toBe(true);
    expect(googleImages(gala).logo).toMatch(/\/evoly\.png$/);
  });

  it("logo qui se voit mal sur la couleur principale : le fond de la page, où il ressort ; texte et libellés lisibles", async () => {
    const org = await organisateur({
      pro: true,
      brand: async (id) => ({
        displayName: "Atelier Cobalt",
        logoUrl: await stored(id, "logo", await image(300, 100, "#1F3FBF", 10)),
        primaryColor: "#1F3FBF", // proposée à partir du logo
        accentColor: "#FF6B5A",
      }),
    });
    const t = await billet(org.id);
    const { files, pass } = await pkpass(t);
    expect(pass).toMatchObject({
      backgroundColor: "rgb(255, 246, 240)", // le crème Evoly : la page n'a pas de fond propre
      foregroundColor: "rgb(34, 34, 34)",
    });
    expect("logoText" in pass).toBe(false);
    expect(files["logo.png"]).toBeDefined();
    const label = t.brand.label;
    expect(contrastRatio(label, "#FFF6F0")).toBeGreaterThanOrEqual(4.5);
    expect(pass.labelColor).toBe(rgb(label));
    expect(
      googleWalletClaims(t, google, "https://x").payload.eventTicketClasses[0],
    ).toMatchObject({ hexBackgroundColor: "#FFF6F0" });
    // fond de page propre à l'événement : celui-là
    const clair = await billet(org.id, { backgroundColor: "#F4F1EA" });
    expect((await pkpass(clair)).pass.backgroundColor).toBe(rgb("#F4F1EA"));
  });

  it("Pro sans logo, ou logo illisible : le nom affiché en texte, jamais le logo d'Evoly", async () => {
    const org = await organisateur({
      pro: true,
      brand: async () => ({ displayName: "Ondes Nocturnes" }),
    });
    const { files, pass } = await pkpass(await billet(org.id));
    expect(pass).toMatchObject({
      logoText: "Ondes Nocturnes",
      backgroundColor: "rgb(34, 34, 34)",
      labelColor: "rgb(255, 184, 232)",
    });
    expect(files["logo.png"]).toBeUndefined();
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
    expect(t.brand).toMatchObject({
      logoUrl: null,
      logoText: "Ondes Nocturnes",
    });
    expect((await pkpass(t)).files["logo.png"]).toBeUndefined();
  });

  it("langue de l'acheteur, comme ses billets en PDF (7 langues)", async () => {
    // mention gardée par l'organisateur, pour la lire dans la langue de l'acheteur
    const org = await organisateur({
      brand: async () => ({ hideEvolyBranding: false }),
    });
    const { pass } = await pkpass(await billet(org.id, {}, "de"));
    expect(pass.eventTicket.primaryFields[0].label).toBe("VERANSTALTUNG");
    expect(pass.eventTicket.backFields.at(-1).value).toBe(
      "Ticketing von Evoly · evoly.me",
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
      poweredBy: false,
    });
  });
});

describe("images Google Wallet servies par Evoly", () => {
  it("logo rond d'Evoly : 660 × 660, gardé en cache par Google", async () => {
    const res = await image$("evoly.png");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("immutable");
    const png = new Uint8Array(await res.arrayBuffer());
    expect(await size(png)).toEqual([660, 660]);
    expect((await pixel(png, 5, 5)).color).toBe("#222222");
  });

  it("logo large calé à gauche, servi aussi pour une organisation en Free (formule unique) ; version périmée, organisation inconnue ou nom invalide : introuvable", async () => {
    let logo = "";
    const org = await organisateur({
      pro: true,
      brand: async (id) => {
        logo = await stored(id, "logo", await image(200, 100, "#2B2F8F"));
        return { logoUrl: logo };
      },
    });
    const wide = await image$(`${org.id}-wide-${imageVersion(logo)}.png`);
    const png = new Uint8Array(await wide.arrayBuffer());
    expect(await size(png)).toEqual([1280, 400]);
    expect(await pixel(png, 10, 200)).toEqual({ color: "#2B2F8F", alpha: 255 });
    expect((await pixel(png, 1200, 200)).alpha).toBe(0);
    expect((await image$(`${org.id}-wide-${"0".repeat(12)}.png`)).status).toBe(
      404,
    );
    expect(
      (await image$(`${org.id}-logo-${imageVersion(logo)}.png`)).status,
    ).toBe(404); // pas de favicon
    const free = await organisateur({
      brand: async () => ({ logoUrl: logo }),
    });
    const freeWide = await image$(`${free.id}-wide-${imageVersion(logo)}.png`);
    expect(freeWide.status).toBe(200);
    expect(await size(new Uint8Array(await freeWide.arrayBuffer()))).toEqual([
      1280, 400,
    ]);
    expect(
      (await image$(`inconnue${rid()}-wide-${imageVersion(logo)}.png`)).status,
    ).toBe(404);
    expect((await image$("../../etc/passwd")).status).toBe(404);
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
    poweredBy: false,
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

  it("logo invisible sur la couleur principale et sur la page : la couleur principale reste ; sans accent, une teinte lisible de la principale", () => {
    const gris = px([128, 128, 128, 255]);
    const id = walletIdentity(input({ page: "#7A7A7A" }), gris);
    expect(id.background).toBe("#777777");
    expect(id.label).not.toBe("#777777");
    expect(contrastRatio(id.label, "#777777")).toBeGreaterThanOrEqual(4.5);
    // logo entièrement transparent : comme sans logo
    expect(walletIdentity(input(), px([0, 0, 0, 0]))).toMatchObject({
      logoUrl: null,
      logoText: "Ondes Nocturnes",
    });
  });
});
