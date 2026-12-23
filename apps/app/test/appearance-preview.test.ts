import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  appearancePreview,
  ownImage,
  type PreviewLook,
} from "@/server/appearancePreview";
import { findOrgContext } from "@/server/context";
import { publicFileUrl, putPublicFile } from "@/server/storage";

const rid = () => Math.random().toString(36).slice(2, 10);
const DAY = 86_400_000;

/** Un organisateur (formule Pro : la marque s'applique) et son contexte, celui des actions de l'espace organisateur. */
async function organisation() {
  const id = rid();
  const owner = await db.user.create({
    data: {
      name: "Camille Dupont",
      email: `apercu.${id}@exemple.be`,
      emailVerified: true,
    },
  });
  const org = await db.organization.create({
    data: {
      name: `Les Nuits ${id}`,
      slug: `nuits-${id}`,
      subdomain: `nuits-${id}`,
      country: "BE",
      currency: "EUR",
      timezone: "Europe/Brussels",
      locale: "fr",
    },
  });
  const ownerRole = await db.role.findFirstOrThrow({
    where: { systemKey: "OWNER" },
  });
  await db.organizationMember.create({
    data: {
      organizationId: org.id,
      userId: owner.id,
      roleId: ownerRole.id,
      status: "ACTIVE",
    },
  });
  await db.subscription.create({
    data: { organizationId: org.id, planId: "pro", status: "ACTIVE" },
  });
  const ctx = {
    ...(await findOrgContext(owner.id, org.slug))!,
    user: { id: owner.id, name: owner.name ?? "", email: owner.email },
  };
  return { org, ctx };
}

async function evenement(organizationId: string) {
  const id = rid();
  return db.event.create({
    data: {
      organizationId,
      slug: `bal-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Bal folk ${id}`,
      locationName: "Salle des fêtes",
      city: "Wépion",
      currency: "EUR",
      timezone: "Europe/Brussels",
      startsAt: new Date(Date.now() + 20 * DAY),
      status: "PUBLISHED",
      ticketTypes: {
        create: {
          name: "Prévente",
          priceMinor: 1800,
          currency: "EUR",
          quantity: 50,
        },
      },
    },
  });
}

const look = (over: Partial<PreviewLook> = {}): PreviewLook => ({
  layout: null,
  colorStyle: null,
  primaryColor: null,
  accentColor: null,
  backgroundColor: null,
  radius: null,
  headingFont: null,
  ...over,
});

describe("aperçus de l'Apparence : l'e-mail, le billet et le pass avec les réglages pas encore enregistrés (RG-BRD-04)", () => {
  it("une image de l'aperçu : un fichier importé dans Evoly ou celle déjà enregistrée, jamais une adresse quelconque", () => {
    const own = publicFileUrl("orgs/o1/logo-1.png");
    const foreign = "https://exemple.com/logo.png";
    expect(ownImage(own, null)).toBe(own);
    expect(ownImage(foreign, null)).toBeNull();
    expect(ownImage(foreign, foreign)).toBe(foreign);
    expect(ownImage(`${publicFileUrl("orgs")}/../secret.png`, null)).toBeNull();
    expect(ownImage(null, own)).toBeNull();
    expect(ownImage(undefined, own)).toBeNull();
  });

  it("l'e-mail de commande : la couleur pas encore enregistrée, l'événement, l'expéditeur et les pièces jointes ; rien n'est enregistré", async () => {
    const { org, ctx } = await organisation();
    const e = await evenement(org.id);
    const r = await appearancePreview(ctx, {
      kind: "email",
      mode: "event",
      eventId: e.id,
      look: look({ primaryColor: "#1B4D8C" }),
    });
    if (r.kind !== "email") throw new Error(r.kind);
    expect(r.html.toLowerCase()).toContain("#1b4d8c");
    expect(r.html).toContain(e.title);
    expect(r.subject).toContain(e.title);
    expect(r.fromName).toBe(org.name);
    expect(r.mark).toMatchObject({ color: "#1B4D8C", logoUrl: null });
    expect(r.attachments).toEqual([
      "billets-EVO-KQW8-M2PA.pdf",
      `${e.slug}.ics`,
    ]);
    // les frais de service ne sont jamais montrés à l'organisateur
    expect(r.html).not.toMatch(/frais de service/i);
    const saved = await db.event.findUniqueOrThrow({ where: { id: e.id } });
    expect(saved.primaryColor).toBeNull();
  });

  it("la marque : le nom et la couleur pas encore enregistrés ; sans événement, l'exemple de l'aperçu", async () => {
    const { ctx } = await organisation();
    const r = await appearancePreview(ctx, {
      kind: "email",
      mode: "brand",
      eventId: null,
      look: look({ accentColor: "#C2185B" }),
      displayName: "Nuits Mosanes",
      logoUrl: "https://exemple.com/logo.png",
    });
    if (r.kind !== "email") throw new Error(r.kind);
    expect(r.fromName).toBe("Nuits Mosanes");
    expect(r.mark).toMatchObject({
      initials: "NM",
      color: "#C2185B",
      // une adresse quelconque n'est jamais lue par le serveur
      logoUrl: null,
    });
    expect(r.html).toContain("Bal folk des Rois");
    expect(r.attachments[1]).toBe("evenement.ics");
  });

  it("le billet PDF : sa première page en SVG, avec le bandeau, les textes en tracés et le QR code", async () => {
    const { org, ctx } = await organisation();
    const e = await evenement(org.id);
    const logo = await putPublicFile(
      `orgs/${org.id}/logo-${rid()}.png`,
      // un logo sombre sur fond transparent : il se pose sur sa pastille blanche
      await sharp(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="100"><rect x="20" y="20" width="280" height="60" fill="#121216"/></svg>',
        ),
      )
        .png()
        .toBuffer(),
      "image/png",
    );
    await db.organizationBrand.create({
      data: { organizationId: org.id, logoUrl: logo },
    });
    const r = await appearancePreview(ctx, {
      kind: "ticket",
      mode: "event",
      eventId: e.id,
      look: look({ primaryColor: "#1B4D8C" }),
    });
    if (r.kind !== "ticket") throw new Error(r.kind);
    expect(r.src.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const svg = Buffer.from(r.src.split(",")[1]!, "base64").toString("utf8");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('viewBox="0 0 794 1123"');
    expect(svg).toContain("data:image/jpeg;base64,");
    expect(svg).toContain("data:image/png;base64,");
    // aucun texte de l'organisateur n'y est écrit tel quel
    expect(svg).not.toContain(e.title);
    expect(svg).not.toContain("<text");
    expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(20);
    // le même dessin que le PDF : sa conversion en image passe
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    expect((await sharp(png).metadata()).width).toBe(794);
  });

  it("le pass Apple : ses couleurs, ses images, ses champs et son QR code, d'un événement d'une autre organisation jamais", async () => {
    const { org, ctx } = await organisation();
    const e = await evenement(org.id);
    const other = await organisation();
    const foreign = await evenement(other.org.id);
    const r = await appearancePreview(ctx, {
      kind: "wallet",
      mode: "event",
      eventId: e.id,
      look: look({ primaryColor: "#1B4D8C" }),
    });
    if (r.kind !== "wallet") throw new Error(r.kind);
    expect(r.colors.background).toMatch(/^rgb\(/);
    expect(r.primary[0]?.value).toBe(e.title);
    expect(r.images.thumbnail.startsWith("data:image/png;base64,")).toBe(true);
    expect(r.images.background.startsWith("data:image/png;base64,")).toBe(true);
    expect(r.qr.size).toBeGreaterThan(20);
    expect(r.qr.d.startsWith("M")).toBe(true);
    // le code groupé, ses espaces insécables comme sur le pass
    expect(r.altText.replace(/\s/g, " ")).toBe("KQW8 M2PA");
    const values = [...r.secondary, ...r.auxiliary].map((f) => f.value);
    expect(values.join(" ")).toContain("Wépion");
    expect(values.join(" ")).toContain("Camille Dupont");
    // l'événement d'un autre organisateur : l'exemple, jamais ses données
    const x = await appearancePreview(ctx, {
      kind: "wallet",
      mode: "event",
      eventId: foreign.id,
      look: look(),
    });
    if (x.kind !== "wallet") throw new Error(x.kind);
    expect(x.primary[0]?.value).toBe("Bal folk des Rois");
  });
});
