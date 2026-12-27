import { describe, expect, it } from "vitest";
import { utcToZonedLocal } from "@evoly/core";
import { db } from "@/lib/db";
import { CartRejected, reserveOrder } from "@/server/checkout";
import type { OrgContext } from "@/server/context";
import {
  listPublicEvents,
  loadDraftPreview,
  loadPublicEvent,
} from "@/server/publicEvents";
import {
  createPreviewToken,
  notifyPublishedEvents,
  previewAllowed,
  revokePreviewToken,
  savePublication,
} from "@/server/publication";

const rid = () => Math.random().toString(36).slice(2, 10);
const days = (n: number) => new Date(Date.now() + n * 86_400_000);
const TZ = "Europe/Brussels";

async function setup() {
  const id = rid();
  const org = await db.organization.create({
    data: {
      name: `Club ${id}`,
      slug: `club-${id}`,
      subdomain: `club-${id}`,
      country: "BE",
      currency: "EUR",
      timezone: TZ,
      locale: "fr",
    },
  });
  for (const k of ["OWNER", "ADMIN"] as const) {
    const role = await db.role.findFirstOrThrow({ where: { systemKey: k } });
    const u = await db.user.create({
      data: {
        name: k,
        email: `${k.toLowerCase()}.${id}@exemple.be`,
        emailVerified: true,
      },
    });
    await db.organizationMember.create({
      data: { organizationId: org.id, userId: u.id, roleId: role.id },
    });
  }
  const event = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `gala-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Gala ${id}`,
      currency: "EUR",
      timezone: TZ,
      startsAt: days(30),
      status: "PUBLISHED",
      visibility: "PUBLIC",
      ticketTypes: {
        create: [
          {
            name: "Entrée",
            priceMinor: 0,
            currency: "EUR",
            quantity: 50,
            sortOrder: 0,
          },
        ],
      },
    },
    include: { ticketTypes: true },
  });
  return { org, event, ctx: { organization: org } as unknown as OrgContext };
}
const listed = async (orgId: string, eventId: string) => {
  const { upcoming, past } = await listPublicEvents(orgId);
  return [...upcoming, ...past].some((e) => e.id === eventId);
};

describe("publication programmée (RG-PRG-01 à 03)", () => {
  it("refuse une publication après le début de l'événement", async () => {
    const { event, ctx } = await setup();
    await expect(
      savePublication(ctx, event.id, {
        publishLocal: utcToZonedLocal(days(31), TZ),
        mode: "HIDDEN",
        teaserText: null,
      }),
    ).rejects.toMatchObject({
      code: "PUBLISH_AFTER_START",
    });
  });

  it("avant la date : hors de la liste, rien en vente, réservation refusée par le serveur ; à l'heure dite : public et en vente", async () => {
    const { org, event, ctx } = await setup();
    await savePublication(ctx, event.id, {
      publishLocal: utcToZonedLocal(days(2), TZ),
      mode: "TEASER",
      teaserText: "  Bientôt  ",
    });
    const before = await loadPublicEvent({
      organizationId: org.id,
      slug: event.slug,
    });
    expect(before!.prepublished).toBe(true);
    expect(before!.salesOpen).toBe(false);
    expect(before!.ticketTypes.every((t) => !t.onSale)).toBe(true);
    expect(before!.event.teaserText).toBe("Bientôt");
    expect(await listed(org.id, event.id)).toBe(false);
    await expect(
      reserveOrder({
        eventId: event.id,
        lines: [{ ticketTypeId: event.ticketTypes[0]!.id, quantity: 1 }],
        locale: "fr",
      }),
    ).rejects.toBeInstanceOf(CartRejected);
    await db.event.update({
      where: { id: event.id },
      data: { publishAt: new Date(Date.now() - 1000) },
    });
    const after = await loadPublicEvent({ id: event.id });
    expect(after!.prepublished).toBe(false);
    expect(after!.salesOpen).toBe(true);
    expect(await listed(org.id, event.id)).toBe(true);
    await expect(
      reserveOrder({
        eventId: event.id,
        lines: [{ ticketTypeId: event.ticketTypes[0]!.id, quantity: 1 }],
        locale: "fr",
      }),
    ).resolves.toBeTruthy();
  });

  it("lien d'aperçu : seul le jeton exact donne accès, et il se désactive", async () => {
    const { event, ctx } = await setup();
    const token = await createPreviewToken(ctx, event.id);
    expect(await createPreviewToken(ctx, event.id)).toBe(token);
    expect(previewAllowed({ previewToken: token }, token)).toBe(true);
    expect(
      previewAllowed(
        { previewToken: token },
        `${token.slice(0, -1)}${token.endsWith("x") ? "y" : "x"}`,
      ),
    ).toBe(false);
    expect(previewAllowed({ previewToken: token }, undefined)).toBe(false);
    await revokePreviewToken(ctx, event.id);
    expect(
      (await db.event.findUniqueOrThrow({ where: { id: event.id } }))
        .previewToken,
    ).toBeNull();
  });

  it("RG-EVT-03 : un brouillon ne s'ouvre qu'avec son lien d'aperçu, sans achat, et seulement tant qu'il est un brouillon", async () => {
    const { org, event, ctx } = await setup();
    const status = (s: "DRAFT" | "PUBLISHED" | "CANCELLED" | "ARCHIVED") =>
      db.event.update({ where: { id: event.id }, data: { status: s } });
    await status("DRAFT");
    const bySlug = { organizationId: org.id, slug: event.slug };
    const byId = { id: event.id };
    // sans lien d'aperçu créé, aucun jeton n'ouvre rien
    expect(await loadDraftPreview(bySlug, "nimporte")).toBeNull();
    const token = await createPreviewToken(ctx, event.id);
    for (const where of [bySlug, byId]) {
      const data = await loadDraftPreview(where, token);
      expect(data!.event.id).toBe(event.id);
      expect(data!.event.status).toBe("DRAFT");
      expect(data!.salesOpen).toBe(false);
      expect(data!.ticketTypes.map((t) => [t.name, t.onSale])).toEqual([
        ["Entrée", false],
      ]);
      expect(await loadDraftPreview(where, undefined)).toBeNull();
      expect(await loadDraftPreview(where, "")).toBeNull();
      expect(await loadDraftPreview(where, `${token}x`)).toBeNull();
    }
    // le chargement public, lui, l'ignore toujours, et le serveur refuse d'y vendre
    expect(await loadPublicEvent(bySlug)).toBeNull();
    await expect(
      reserveOrder({
        eventId: event.id,
        lines: [{ ticketTypeId: event.ticketTypes[0]!.id, quantity: 1 }],
        locale: "fr",
      }),
    ).rejects.toBeInstanceOf(CartRejected);
    // le jeton d'un autre brouillon n'ouvre pas celui-ci
    const other = await setup();
    await db.event.update({
      where: { id: other.event.id },
      data: { status: "DRAFT" },
    });
    const otherToken = await createPreviewToken(other.ctx, other.event.id);
    expect(await loadDraftPreview(bySlug, otherToken)).toBeNull();
    expect(
      await loadDraftPreview(
        { organizationId: other.org.id, slug: event.slug },
        token,
      ),
    ).toBeNull();
    // publié, annulé ou archivé : ce n'est plus un brouillon, le lien ne contourne rien
    for (const s of ["PUBLISHED", "CANCELLED", "ARCHIVED"] as const) {
      await status(s);
      expect(await loadDraftPreview(bySlug, token), s).toBeNull();
    }
    await status("DRAFT");
    expect(await loadDraftPreview(bySlug, token)).not.toBeNull();
    await db.event.update({
      where: { id: event.id },
      data: { deletedAt: new Date() },
    });
    expect(await loadDraftPreview(bySlug, token)).toBeNull();
    await db.event.update({
      where: { id: event.id },
      data: { deletedAt: null },
    });
    await revokePreviewToken(ctx, event.id);
    expect(await loadDraftPreview(bySlug, token)).toBeNull();
  });

  it("prévient l'organisation une seule fois à la publication, et pas quand elle publie elle-même tout de suite", async () => {
    const { org, event, ctx } = await setup();
    await savePublication(ctx, event.id, {
      publishLocal: utcToZonedLocal(days(1), TZ),
      mode: "HIDDEN",
      teaserText: null,
    });
    await db.event.update({
      where: { id: event.id },
      data: { publishAt: new Date(Date.now() - 1000) },
    });
    await notifyPublishedEvents();
    await notifyPublishedEvents();
    expect(
      await db.notification.count({
        where: { organizationId: org.id, type: "EVENT_PUBLISHED" },
      }),
    ).toBe(2);
    expect(
      await db.emailMessage.count({
        where: {
          organizationId: org.id,
          template: "notification.event_published",
        },
      }),
    ).toBe(2);
    const other = await setup();
    await savePublication(other.ctx, other.event.id, {
      publishLocal: utcToZonedLocal(new Date(Date.now() - 60_000), TZ),
      mode: "HIDDEN",
      teaserText: null,
    });
    await notifyPublishedEvents();
    expect(
      await db.notification.count({
        where: { organizationId: other.org.id, type: "EVENT_PUBLISHED" },
      }),
    ).toBe(0);
  });
});
