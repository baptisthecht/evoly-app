import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { reserveOrder, submitBuyer } from "@/server/checkout";
import { findOrgContext } from "@/server/context";
import {
  createEvent,
  publishEvent,
  updateEventSettings,
  type EventSettingsInput,
  type SettingsSection,
} from "@/server/events";

// réglages d'un événement (RG-EVT-01, 05 et 10) : jauge, dates des ventes, verrouillage, changement important, modification simultanée
const rid = () => Math.random().toString(36).slice(2, 10);
const essentials = {
  title: "Gala de printemps",
  startsAtLocal: "2027-04-17T20:00",
  endsAtLocal: "2027-04-18T02:00",
  timezone: "Europe/Brussels",
  locationType: "PHYSICAL" as const,
  locationName: "Salle des fêtes",
  city: "Mouscron",
  country: "BE",
};
const settings = {
  ...essentials,
  maxTicketsPerOrder: 10,
  visibility: "PUBLIC" as const,
  refundPolicy: "ON_REQUEST" as const,
  resaleEnabled: false,
  resaleCutoffMinutes: 120,
  showResaleSection: false,
};
async function organizer() {
  const id = rid();
  const owner = await db.user.create({
    data: {
      name: "Camille Dupont",
      email: `own.${id}@exemple.be`,
      emailVerified: true,
    },
  });
  const org = await db.organization.create({
    data: {
      name: `Club ${id}`,
      slug: `club-${id}`,
      subdomain: `club-${id}`,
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
  return {
    ...(await findOrgContext(owner.id, org.slug))!,
    user: { id: owner.id, name: owner.name ?? "", email: owner.email },
  };
}
async function setup() {
  const ctx = await organizer();
  const event = await createEvent(ctx, essentials, {
    name: "Entrée",
    price: "0",
    quantity: 100,
  });
  const ticketTypeId = (
    await db.ticketType.findFirstOrThrow({ where: { eventId: event.id } })
  ).id;
  return { ctx, event, ticketTypeId };
}
const refused = (code: string) => expect.objectContaining({ code });
const audits = (organizationId: string, action: string) =>
  db.auditLog.count({ where: { organizationId, action } });

describe("réglages d'un événement", () => {
  it("jauge : refusée sous les billets vendus et retenus, acceptée quand elle leur est égale", async () => {
    const { ctx, event, ticketTypeId } = await setup();
    await publishEvent(ctx, event.id);
    const sold = await reserveOrder({
      eventId: event.id,
      lines: [{ ticketTypeId, quantity: 3 }],
      locale: "fr",
    });
    await submitBuyer(sold.token, {
      firstName: "Léa",
      lastName: "Martin",
      email: `lea.${rid()}@exemple.be`,
      marketingOptIn: false,
    });
    await reserveOrder({
      eventId: event.id,
      lines: [{ ticketTypeId, quantity: 2 }],
      locale: "fr",
    }); // panier en cours : 2 billets retenus
    await expect(
      updateEventSettings(ctx, event.id, { ...settings, capacity: 4 }),
    ).rejects.toEqual(refused("CAPACITY_BELOW_SOLD"));
    await updateEventSettings(ctx, event.id, { ...settings, capacity: 5 });
    expect(
      (await db.event.findUniqueOrThrow({ where: { id: event.id } })).capacity,
    ).toBe(5);
  });

  it("dates : fin des ventes avant leur ouverture refusée ; remboursement jusqu'à une date sans date refusé", async () => {
    const { ctx, event } = await setup();
    await expect(
      updateEventSettings(ctx, event.id, {
        ...settings,
        salesStartLocal: "2027-03-10T10:00",
        salesEndLocal: "2027-03-01T10:00",
      }),
    ).rejects.toEqual(refused("SALES_END_BEFORE_START"));
    await expect(
      updateEventSettings(ctx, event.id, {
        ...settings,
        refundPolicy: "UNTIL_DEADLINE",
        refundDeadlineLocal: null,
      }),
    ).rejects.toEqual(refused("REFUND_DEADLINE_REQUIRED"));
    await updateEventSettings(ctx, event.id, {
      ...settings,
      refundPolicy: "UNTIL_DEADLINE",
      refundDeadlineLocal: "2027-04-10T23:59",
    });
    expect(
      (await db.event.findUniqueOrThrow({ where: { id: event.id } }))
        .refundDeadlineAt,
    ).not.toBeNull();
  });

  it("terminé, annulé ou archivé : réglages verrouillés ; événement d'un autre organisateur : introuvable", async () => {
    const { ctx, event } = await setup();
    for (const status of ["ENDED", "CANCELLED", "ARCHIVED"] as const) {
      await db.event.update({ where: { id: event.id }, data: { status } });
      await expect(
        updateEventSettings(ctx, event.id, settings),
      ).rejects.toEqual(refused("EVENT_LOCKED"));
    }
    const other = await organizer();
    await expect(
      updateEventSettings(other, event.id, settings),
    ).rejects.toEqual(refused("NOT_FOUND"));
  });

  it("changement important (date ou lieu) après publication : noté et inscrit à l'historique ; brouillon ou titre seul : rien", async () => {
    const { ctx, event } = await setup();
    await updateEventSettings(ctx, event.id, {
      ...settings,
      startsAtLocal: "2027-04-18T20:00",
      endsAtLocal: "2027-04-19T02:00",
    }); // brouillon
    expect(
      (await db.event.findUniqueOrThrow({ where: { id: event.id } }))
        .lastMajorChangeAt,
    ).toBeNull();
    await publishEvent(ctx, event.id);
    await updateEventSettings(ctx, event.id, {
      ...settings,
      startsAtLocal: "2027-04-18T20:00",
      endsAtLocal: "2027-04-19T02:00",
      title: "Gala 2027",
    }); // titre seul
    expect(await audits(ctx.organization.id, "event.major_change")).toBe(0);
    await updateEventSettings(ctx, event.id, {
      ...settings,
      startsAtLocal: "2027-04-24T20:00",
      endsAtLocal: "2027-04-25T02:00",
    }); // nouvelle date
    expect(
      (await db.event.findUniqueOrThrow({ where: { id: event.id } }))
        .lastMajorChangeAt,
    ).not.toBeNull();
    expect(await audits(ctx.organization.id, "event.major_change")).toBe(1);
    await updateEventSettings(ctx, event.id, {
      ...settings,
      startsAtLocal: "2027-04-24T20:00",
      endsAtLocal: "2027-04-25T02:00",
      city: "Tournai",
    }); // nouveau lieu
    expect(await audits(ctx.organization.id, "event.major_change")).toBe(2);
  });

  it("modification simultanée : enregistrée quand même, et signalée", async () => {
    const { ctx, event } = await setup();
    const stale = new Date(Date.now() - 60_000).toISOString();
    await updateEventSettings(ctx, event.id, {
      ...settings,
      title: "Première version",
    });
    const late = await updateEventSettings(ctx, event.id, {
      ...settings,
      title: "Seconde version",
      version: stale,
    });
    expect(late.concurrent).toBe(true);
    expect(late.title).toBe("Seconde version");
    const fresh = await updateEventSettings(ctx, event.id, {
      ...settings,
      title: "Troisième version",
      version: late.updatedAt.toISOString(),
    });
    expect(fresh.concurrent).toBe(false);
  });
});

describe("licence d'un producteur invité (RG-EVT-17)", () => {
  it("nettoyée ; gardée quand le champ n'est pas montré, effacée quand il est vidé ; un numéro de dossier refusé", async () => {
    const { ctx, event } = await setup();
    const save = async (producerLicence?: string | null) =>
      (
        await updateEventSettings(ctx, event.id, {
          ...settings,
          producerLicence,
        })
      ).producerLicence;
    expect(await save("n° 2 \u2013 654321")).toBe("2-654321");
    expect(await save(undefined)).toBe("2-654321");
    await expect(save("0001234567")).rejects.toEqual(
      refused("LICENCE_NUMBER_INVALID"),
    );
    expect(await save(null)).toBeNull();
  });
});

describe("réglages en parties : chacune n'enregistre que la sienne (RG-EVT-01)", () => {
  const first: EventSettingsInput = {
    ...settings,
    summary: "Une soirée",
    producerLicence: "2-654321",
    addressLine1: "Grand-Place 1",
    postalCode: "7700",
    capacity: 200,
    maxTicketsPerBuyer: 8,
    presaleMaxTicketsPerBuyer: 2,
    refundPolicy: "UNTIL_DEADLINE",
    refundDeadlineLocal: "2027-04-10T12:00",
    refundFeeMode: "FULL",
    salesStartLocal: "2027-02-01T10:00",
    salesEndLocal: "2027-04-17T18:00",
    resaleEnabled: true,
    resaleCutoffMinutes: 60,
    resaleWaitlistFirst: true,
    resaleWaitlistMinutes: 30,
    showResaleSection: true,
  };
  /** Tout change, sauf ce que la partie ouverte ne montre pas. */
  const other: EventSettingsInput = {
    title: "Bal du printemps",
    summary: "Un bal",
    producerLicence: "2-765432",
    startsAtLocal: "2027-05-01T21:00",
    endsAtLocal: "2027-05-02T03:00",
    timezone: "Europe/Lisbon",
    locationType: "HYBRID",
    locationName: "Halle aux draps",
    addressLine1: "Rue Neuve 2",
    postalCode: "7500",
    city: "Tournai",
    country: "FR",
    onlineUrl: "https://exemple.be/direct",
    capacity: 300,
    maxTicketsPerOrder: 4,
    maxTicketsPerBuyer: 5,
    presaleMaxTicketsPerBuyer: 1,
    visibility: "UNLISTED",
    refundPolicy: "ALWAYS",
    refundDeadlineLocal: null,
    refundFeeMode: "MINUS_FEES",
    salesStartLocal: "2027-03-01T10:00",
    salesEndLocal: "2027-04-30T18:00",
    resaleEnabled: false,
    resaleCutoffMinutes: 0,
    resaleWaitlistFirst: false,
    resaleWaitlistMinutes: 10,
    showResaleSection: false,
  };
  const columns: Record<SettingsSection, string[]> = {
    // les dates de vente et de remboursement gardent leur heure affichée dans le nouveau fuseau
    general: [
      "capacity",
      "endsAt",
      "producerLicence",
      "refundDeadlineAt",
      "salesEndAt",
      "salesStartAt",
      "startsAt",
      "summary",
      "timezone",
      "title",
      "visibility",
    ],
    venue: [
      "addressLine1",
      "city",
      "country",
      "locationName",
      "locationType",
      "onlineUrl",
      "postalCode",
    ],
    sales: [
      "maxTicketsPerBuyer",
      "maxTicketsPerOrder",
      "presaleMaxTicketsPerBuyer",
      "refundDeadlineAt",
      "refundFeeMode",
      "refundPolicy",
      "resaleCutoffMinutes",
      "resaleEnabled",
      "resaleWaitlistFirst",
      "resaleWaitlistMinutes",
      "salesEndAt",
      "salesStartAt",
      "showResaleSection",
    ],
  };

  it("Général, Lieu ou Vente : ses champs changent, aucun autre ne bouge", async () => {
    const { ctx, event } = await setup();
    const row = async () =>
      (await db.event.findUniqueOrThrow({
        where: { id: event.id },
      })) as unknown as Record<string, unknown>;
    for (const section of Object.keys(columns) as SettingsSection[]) {
      await updateEventSettings(ctx, event.id, first);
      const before = await row();
      await updateEventSettings(ctx, event.id, { ...other, section });
      const after = await row();
      const changed = Object.keys(after).filter(
        (k) =>
          k !== "updatedAt" &&
          JSON.stringify(after[k]) !== JSON.stringify(before[k]),
      );
      expect(changed.sort(), section).toEqual(columns[section]);
    }
    expect(
      (
        await updateEventSettings(ctx, event.id, {
          ...other,
          section: "general",
        })
      ).salesStartAt,
    ).toEqual(new Date("2027-03-01T10:00:00Z")); // toujours 10 h, à Lisbonne
  });

  it("l'heure donnée dans « Général » reste quand le lieu est tapé dans « Lieu », ouvert avant la fin de l'enregistrement (RG-ONB-06)", async () => {
    const { ctx, event } = await setup();
    await db.event.update({
      where: { id: event.id },
      data: {
        startsAt: new Date("2027-04-16T22:00:00Z"), // minuit à Bruxelles, en attendant l'heure
        endsAt: null,
        startTimePending: true,
        placePending: true,
        locationName: null,
        city: null,
      },
    });
    // ce que portent les champs des pages ouvertes avant l'enregistrement
    const stale: EventSettingsInput = {
      ...settings,
      startsAtLocal: "2027-04-17T00:00",
      startTimePending: true,
      endsAtLocal: null,
      locationName: null,
      city: null,
    };
    await updateEventSettings(ctx, event.id, {
      ...stale,
      section: "general",
      title: "Gala d'été",
      startsAtLocal: "2027-04-17T20:00",
      startTimePending: false,
    });
    await updateEventSettings(ctx, event.id, {
      ...stale,
      section: "venue",
      locationName: "La Madeleine",
    });
    const given = {
      startsAt: new Date("2027-04-17T18:00:00Z"),
      startTimePending: false,
      locationName: "La Madeleine",
      placePending: false,
    };
    expect(
      await updateEventSettings(ctx, event.id, {
        ...stale,
        section: "sales",
        maxTicketsPerOrder: 6,
      }),
    ).toMatchObject({ ...given, title: "Gala d'été", maxTicketsPerOrder: 6 });
    // une page restée sur « Heure à choisir » : le titre change, l'heure donnée ailleurs reste
    expect(
      await updateEventSettings(ctx, event.id, {
        ...stale,
        section: "general",
        title: "Gala",
      }),
    ).toMatchObject({ ...given, title: "Gala" });
  });
});
