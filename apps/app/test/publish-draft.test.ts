import { beforeEach, describe, expect, it, vi } from "vitest";
import { utcToZonedLocal } from "@evoly/core";

// publier depuis n'importe quelle page (RG-EVT-13), la page Publication (RG-EVT-14) et les prochaines étapes d'un
// événement publié (RG-EVT-15) : les vraies actions, avec une session simulée
const state: { session: unknown } = { session: null };
vi.mock("@/server/session", () => ({ getSession: async () => state.session }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
const revalidated = vi.hoisted(() => [] as unknown[][]);
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  revalidatePath: (...args: unknown[]) => void revalidated.push(args),
}));

const { db } = await import("@/lib/db");
const { findOrgContext } = await import("@/server/context");
const { nextSteps } = await import("@/server/nextSteps");
const { eventCommandAction, savePublicationAction } =
  await import("@/app/o/[orgSlug]/events/actions");

const rid = () => Math.random().toString(36).slice(2, 10);
const TZ = "Europe/Brussels";
const days = (n: number) => new Date(Date.now() + n * 86_400_000);
const local = (d: Date) => utcToZonedLocal(d, TZ);

/** Une organisation, son propriétaire connecté et un brouillon prêt à publier (gratuit, dans 30 jours). */
async function setup(
  event: {
    priceMinor?: number;
    placePending?: boolean;
    namePending?: boolean;
  } = {},
) {
  const id = rid();
  const owner = await db.user.create({
    data: { name: "Camille", email: `p.${id}@exemple.be`, emailVerified: true },
  });
  const role = (systemKey: "OWNER" | "VIEWER") =>
    db.role.findFirstOrThrow({ where: { systemKey } });
  const org = await db.organization.create({
    data: {
      name: `Club ${id}`,
      namePending: event.namePending ?? false,
      slug: `club-${id}`,
      subdomain: `club-${id}`,
      country: "BE",
      currency: "EUR",
      timezone: TZ,
      locale: "fr",
      members: {
        create: { userId: owner.id, roleId: (await role("OWNER")).id },
      },
    },
  });
  const draft = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `loto-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Loto ${id}`,
      currency: "EUR",
      timezone: TZ,
      startsAt: days(30),
      status: "DRAFT",
      visibility: "PUBLIC",
      placePending: event.placePending ?? false,
      ticketTypes: {
        create: [
          {
            name: "Entrée",
            priceMinor: event.priceMinor ?? 0,
            currency: "EUR",
            quantity: 50,
            sortOrder: 0,
          },
        ],
      },
    },
    include: { ticketTypes: true },
  });
  const as = (u: { id: string; name: string | null; email: string }) => {
    state.session = {
      user: {
        id: u.id,
        name: u.name ?? "",
        email: u.email,
        emailVerified: true,
      },
      session: { id: `s-${rid()}` },
    };
  };
  as(owner);
  const ctx = async (userId = owner.id) => ({
    ...(await findOrgContext(userId, org.slug))!,
    user: { id: userId, name: "Camille", email: owner.email },
  });
  const read = () => db.event.findUniqueOrThrow({ where: { id: draft.id } });
  const steps = async () => nextSteps(await ctx(), draft.id);
  const page = `/o/${org.slug}/events/${draft.id}`;
  return { org, owner, draft, role, as, ctx, read, steps, page };
}
beforeEach(() => {
  state.session = null;
  revalidated.length = 0;
});
const now = { publishLocal: null, mode: "HIDDEN" as const, teaserText: null };

describe("« Publier », depuis n'importe quelle page d'un brouillon (RG-EVT-13)", () => {
  it("publié : la vue d'ensemble, où sont ses prochaines étapes ; reprendre les ventes reste sur la page", async () => {
    const s = await setup();
    const command = (c: "publish" | "pause" | "resume") =>
      eventCommandAction(s.org.slug, s.draft.id, c, null);
    await expect(command("publish")).rejects.toThrow(`REDIRECT ${s.page}`);
    expect((await s.read()).status).toBe("PUBLISHED");
    expect(revalidated).toEqual([[s.page, "layout"]]);
    expect((await command("pause"))?.ok).toBe(true);
    expect((await command("resume"))?.ok).toBe(true);
    expect((await s.read()).status).toBe("PUBLISHED");
  });

  it("un détail manquant : le refus le nomme, sans quitter la page", async () => {
    const s = await setup({ placePending: true });
    expect(
      await eventCommandAction(s.org.slug, s.draft.id, "publish", null),
    ).toEqual({
      ok: false,
      error: "PUBLISH_PLACE_MISSING",
      details: ["PLACE_MISSING"],
    });
    expect((await s.read()).status).toBe("DRAFT");
  });

  it("plusieurs détails manquants : tous dits d'un coup, ici et sur la page Publication", async () => {
    const s = await setup({ placePending: true, namePending: true });
    const refused = {
      ok: false,
      error: "PUBLISH_ORGANIZATION_NAME_MISSING",
      details: ["ORGANIZATION_NAME_MISSING", "PLACE_MISSING"],
    };
    expect(
      await eventCommandAction(s.org.slug, s.draft.id, "publish", null),
    ).toEqual(refused);
    expect(await savePublicationAction(s.org.slug, s.draft.id, now)).toEqual(
      refused,
    );
  });
});

describe("la page Publication publie (RG-EVT-14)", () => {
  it("« Publier » maintenant : public aussitôt, puis la vue d'ensemble", async () => {
    const s = await setup();
    await expect(
      savePublicationAction(s.org.slug, s.draft.id, now),
    ).rejects.toThrow(`REDIRECT ${s.page}`);
    const e = await s.read();
    expect([e.status, e.publishAt]).toEqual(["PUBLISHED", null]);
    expect(e.publishedAt).toBeInstanceOf(Date);
  });

  it("« Programmer » à une date : publié, public à cette date seulement (une date sur un brouillon ne faisait rien)", async () => {
    const s = await setup();
    const at = days(5);
    await expect(
      savePublicationAction(s.org.slug, s.draft.id, {
        publishLocal: local(at),
        mode: "TEASER",
        teaserText: "Bientôt",
      }),
    ).rejects.toThrow(`REDIRECT ${s.page}`);
    const e = await s.read();
    expect([e.status, e.prePublishMode, e.teaserText]).toEqual([
      "PUBLISHED",
      "TEASER",
      "Bientôt",
    ]);
    expect(local(e.publishAt!)).toBe(local(at));
  });

  it("il manque un détail, ou la date dépasse le début : refusé, et rien n'est enregistré", async () => {
    const s = await setup({ placePending: true });
    const input = {
      publishLocal: local(days(5)),
      mode: "TEASER" as const,
      teaserText: "Bientôt",
    };
    expect(await savePublicationAction(s.org.slug, s.draft.id, input)).toEqual({
      ok: false,
      error: "PUBLISH_PLACE_MISSING",
      details: ["PLACE_MISSING"],
    });
    const untouched = { status: "DRAFT", publishAt: null, teaserText: null };
    expect(await s.read()).toMatchObject(untouched);
    await db.event.update({
      where: { id: s.draft.id },
      data: { placePending: false },
    });
    expect(
      await savePublicationAction(s.org.slug, s.draft.id, {
        ...input,
        publishLocal: local(days(40)),
      }),
    ).toEqual({ ok: false, error: "PUBLISH_AFTER_START" });
    expect(await s.read()).toMatchObject(untouched);
  });

  it("déjà publié : les réglages seuls, sans quitter la page ; sans le droit de publier : refusé", async () => {
    const s = await setup();
    await db.event.update({
      where: { id: s.draft.id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
    expect(
      await savePublicationAction(s.org.slug, s.draft.id, {
        ...now,
        publishLocal: local(days(3)),
      }),
    ).toEqual({ ok: true, data: false });
    expect(revalidated).toEqual([[s.page, "layout"]]);
    const viewer = await db.user.create({
      data: {
        name: "Lou",
        email: `v.${rid()}@exemple.be`,
        emailVerified: true,
      },
    });
    await db.organizationMember.create({
      data: {
        organizationId: s.org.id,
        userId: viewer.id,
        roleId: (await s.role("VIEWER")).id,
      },
    });
    s.as(viewer);
    expect(await savePublicationAction(s.org.slug, s.draft.id, now)).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
    // et pas de prochaines étapes pour qui ne peut pas modifier l'événement
    expect(await nextSteps(await s.ctx(viewer.id), s.draft.id)).toBeNull();
  });
});

describe("prochaines étapes d'un événement publié (RG-EVT-15)", () => {
  const publish = (id: string) =>
    db.event.update({
      where: { id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });

  it("dès la publication : personnaliser, jusqu'au premier réglage de l'événement ou de la marque ; Mollie si un tarif est payant", async () => {
    const s = await setup({ priceMinor: 1200 });
    expect(await s.steps()).toBeNull(); // un brouillon : « Avant de publier »
    await publish(s.draft.id);
    expect(await s.steps()).toEqual({ customized: false, mollie: true });
    await db.event.update({
      where: { id: s.draft.id },
      data: { coverImageUrl: "https://exemple.be/photo.webp" },
    });
    expect(await s.steps()).toEqual({ customized: true, mollie: true });
    await db.event.update({
      where: { id: s.draft.id },
      data: { coverImageUrl: null },
    });
    await db.organizationBrand.create({
      data: { organizationId: s.org.id, logoUrl: "https://exemple.be/l.webp" },
    });
    expect((await s.steps())!.customized).toBe(true);
    // Mollie prêt à encaisser : l'étape s'en va
    await db.mollieAccount.create({
      data: {
        organizationId: s.org.id,
        mollieOrganizationId: `org_${rid()}`,
        refreshToken: "jeton-chiffre",
        profileId: `pfl_${rid()}`,
        profileStatus: "verified",
        methods: ["bancontact"],
        onboardingStatus: "COMPLETED",
        canReceivePayments: true,
        canReceiveSettlements: true,
      },
    });
    expect(await s.steps()).toEqual({ customized: true, mollie: false });
  });

  it("jusqu'à la première vente ou réservation d'un acheteur : ni un billet offert, ni une liste importée ne les ferment ; passé, plus d'étapes", async () => {
    const s = await setup();
    await publish(s.draft.id);
    const order = (source: "COMPLIMENTARY" | "IMPORT" | "ONLINE") =>
      db.order.create({
        data: {
          organizationId: s.org.id,
          eventId: s.draft.id,
          reference: `EVO-${rid()}`,
          accessTokenHash: rid(),
          feeSnapshot: {},
          status: "PAID",
          source,
          currency: "EUR",
          subtotalMinor: 0,
          totalMinor: 0,
          buyerEmail: `a.${rid()}@exemple.be`,
          buyerFirstName: "Ana",
          buyerLastName: "Lopez",
          paidAt: new Date(),
        },
      });
    await order("COMPLIMENTARY");
    await order("IMPORT");
    expect(await s.steps()).toEqual({ customized: false, mollie: false });
    const sale = await order("ONLINE");
    expect(await s.steps()).toBeNull();
    await db.order.delete({ where: { id: sale.id } });
    expect(await s.steps()).not.toBeNull();
    await db.event.update({
      where: { id: s.draft.id },
      data: { startsAt: days(-1) },
    });
    expect(await s.steps()).toBeNull();
  });
});
