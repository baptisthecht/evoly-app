import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET as cron } from "@/app/api/cron/publications/route";
import { db } from "@/lib/db";
import {
  finalizeOrder,
  releaseExpiredHolds,
  reserveOrder,
  submitBuyer,
} from "@/server/checkout";
import { findOrgContext } from "@/server/context";
import { emailTestHooks, retryFailedEmails } from "@/server/email/send";
import { sendEventChanges } from "@/server/eventChangeEmails";
import { eventChangeState } from "@/server/eventChanges";
import { publishEvent, updateEventSettings } from "@/server/events";
import { cancelEvent, requestRefund } from "@/server/refunds";

// RG-EVT-05 : la date, l'heure ou le lieu change, les acheteurs l'apprennent une fois, dix minutes après
const rid = () => Math.random().toString(36).slice(2, 10);
const MIN = 60_000;
const DAY = 86_400_000;
const later = (minutes: number) => new Date(Date.now() + minutes * MIN);

const settings = {
  title: "Concert acoustique",
  startsAtLocal: "2027-10-09T20:00",
  endsAtLocal: "2027-10-09T23:00",
  timezone: "Europe/Paris",
  locationType: "PHYSICAL" as const,
  locationName: "La Grange",
  addressLine1: "12 rue des Lilas",
  postalCode: "69003",
  city: "Lyon",
  country: "FR",
  maxTicketsPerOrder: 10,
  visibility: "PUBLIC" as const,
  refundPolicy: "NON_REFUNDABLE" as const,
  resaleEnabled: false,
  resaleCutoffMinutes: 120,
  showResaleSection: false,
};

/** Un événement en ligne, avec son tarif gratuit et son tarif payant. */
async function published() {
  const id = rid();
  const owner = await db.user.create({
    data: {
      name: "Camille Durand",
      email: `own.${id}@exemple.fr`,
      emailVerified: true,
    },
  });
  const role = await db.role.findFirstOrThrow({
    where: { systemKey: "OWNER" },
  });
  const org = await db.organization.create({
    data: {
      name: `La Grange ${id}`,
      slug: `grange-${id}`,
      subdomain: `grange-${id}`,
      country: "FR",
      currency: "EUR",
      timezone: "Europe/Paris",
      locale: "fr",
      members: {
        create: { userId: owner.id, roleId: role.id, status: "ACTIVE" },
      },
    },
  });
  const ctx = {
    ...(await findOrgContext(owner.id, org.slug))!,
    user: { id: owner.id, name: owner.name ?? "", email: owner.email },
  };
  const { id: eventId } = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `concert-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: settings.title,
      currency: "EUR",
      timezone: "Europe/Paris",
      startsAt: new Date("2027-10-09T18:00:00Z"),
      endsAt: new Date("2027-10-09T21:00:00Z"),
      locationType: "PHYSICAL",
      locationName: settings.locationName,
      addressLine1: settings.addressLine1,
      postalCode: settings.postalCode,
      city: settings.city,
      country: "FR",
      refundPolicy: "NON_REFUNDABLE",
      ticketTypes: {
        create: [0, 1800].map((priceMinor) => ({
          name: priceMinor ? "Fosse" : "Invitation",
          priceMinor,
          currency: "EUR",
          quantity: 100,
        })),
      },
    },
  });
  await publishEvent(ctx, eventId);
  const types = await db.ticketType.findMany({ where: { eventId } });
  const typeFor = (paid: boolean) =>
    types.find((t) => t.priceMinor > 0 === paid)!.id;
  const save = (change: Partial<typeof settings> | Record<string, unknown>) =>
    updateEventSettings(ctx, eventId, { ...settings, ...change });

  const reserve = ({ locale = "fr", quantity = 1, paid = false } = {}) =>
    reserveOrder({
      eventId,
      lines: [{ ticketTypeId: typeFor(paid), quantity }],
      locale,
    });
  /** Le paiement d'une réservation, sans passer par Mollie. */
  const pay = async (
    orderId: string,
    email = `lea.${rid()}@exemple.fr`,
  ): Promise<string> => {
    const o = await db.order.update({
      where: { id: orderId },
      data: {
        buyerFirstName: "Léa",
        buyerLastName: "Martin",
        buyerEmail: email,
      },
    });
    await finalizeOrder(orderId, {
      molliePaymentId: `tr_${rid()}`,
      amountMinor: o.totalMinor + o.serviceFeeMinor,
      currency: "EUR",
      paymentMethodType: "creditcard",
    });
    return email;
  };
  /** Une commande terminée, gratuite ou payée. */
  const buy = async ({
    locale = "fr",
    quantity = 1,
    paid = false,
    email = `lea.${rid()}@exemple.fr`,
  } = {}) => {
    const r = await reserve({ locale, quantity, paid });
    if (paid) await pay(r.orderId, email);
    else
      await submitBuyer(r.token, {
        firstName: "Léa",
        lastName: "Martin",
        email,
        marketingOptIn: false,
      });
    const tickets = await db.ticket.findMany({ where: { orderId: r.orderId } });
    return { id: r.orderId, token: r.token, email, tickets };
  };
  return { ctx, org, eventId, save, reserve, pay, buy };
}

const mails = (orderId: string) =>
  db.emailMessage.findMany({
    where: { orderId, template: "event.changed" },
    orderBy: { queuedAt: "asc" },
  });
const notices = (eventId: string) =>
  db.eventChangeNotice.findMany({
    where: { eventId },
    orderBy: { createdAt: "asc" },
  });
const majorAt = async (eventId: string) =>
  (await db.event.findUniqueOrThrow({ where: { id: eventId } }))
    .lastMajorChangeAt;
/** Le contenu du dernier e-mail de changement reçu par une adresse, ou d'un plus ancien. */
async function read(to: string, back = 0) {
  const dir = process.env.EMAIL_OUTBOX_DIR!;
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  for (const f of files.reverse()) {
    const m = JSON.parse(await readFile(path.join(dir, f), "utf8"));
    if (m.to === to && m.template === "event.changed" && back-- === 0)
      return m as {
        from: string;
        subject: string;
        text: string;
        html: string;
      };
  }
  throw new Error(`aucun e-mail de changement pour ${to}`);
}

describe("prévenir les acheteurs d'un changement (RG-EVT-05)", () => {
  it("une date et un lieu changés en plusieurs fois : un seul e-mail par commande, dix minutes après la dernière modification, avec les anciennes et les nouvelles valeurs", async () => {
    const { org, eventId, save, buy } = await published();
    const free = await buy({ quantity: 2 });
    const paid = await buy({ paid: true, locale: "nl" });
    await save({
      startsAtLocal: "2027-10-16T20:00",
      endsAtLocal: "2027-10-16T23:00",
    });
    await save({
      startsAtLocal: "2027-10-16T20:30",
      endsAtLocal: "2027-10-16T23:00",
      locationName: "Le Hangar",
      addressLine1: "3 quai du Port",
      postalCode: "69007",
    });
    const [waiting, ...more] = await notices(eventId);
    expect(more).toHaveLength(0);
    expect(waiting).toMatchObject({
      startedAt: null,
      sentAt: null,
      before: {
        startsAt: "2027-10-09T18:00:00.000Z",
        locationName: "La Grange",
      },
    });

    await sendEventChanges(later(9));
    expect(await mails(free.id)).toHaveLength(0);

    await sendEventChanges(later(10.1));
    const [mail, ...others] = await mails(free.id);
    expect(others).toHaveLength(0);
    expect(mail).toMatchObject({
      status: "SENT",
      toEmail: free.email,
      locale: "fr",
      category: "TRANSACTIONAL",
      organizationId: org.id,
      eventChangeId: waiting!.id,
    });
    const text = (await read(free.email)).text;
    expect(text).toContain(
      "Nouvelle date : Samedi 16 octobre 2027, 20:30 (au lieu du samedi 9 octobre 2027, 20:00)",
    );
    expect(text).toContain(
      "Nouveau lieu : Le Hangar, 3 quai du Port, 69007 Lyon (au lieu de La Grange, 12 rue des Lilas, 69003 Lyon)",
    );
    expect((await read(free.email)).from).toContain(org.name);
    // l'acheteur néerlandophone, dans sa langue
    expect(await mails(paid.id)).toMatchObject([{ locale: "nl" }]);
    expect((await read(paid.email)).text).toContain("16 oktober 2027");

    const [done] = await notices(eventId);
    expect(done).toMatchObject({ buyers: 2 });
    expect(done!.sentAt).not.toBeNull();
    expect(
      await db.auditLog.count({
        where: { targetId: eventId, action: "event.change_announced" },
      }),
    ).toBe(1);
    // un passage de plus ne renvoie rien
    await sendEventChanges(later(30));
    expect(await mails(free.id)).toHaveLength(1);
  });

  it("l'ancienne valeur remise à temps : rien ne part, et le délai pour rendre ses billets revient à ce qu'il était", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    expect(await majorAt(eventId)).not.toBeNull();
    await save({});
    expect(await eventChangeState(eventId)).toBeNull();
    expect(await majorAt(eventId)).toBeNull();
    await expect(
      requestRefund(o.token, [o.tickets[0]!.id], null),
    ).rejects.toThrow("REFUND_NOT_ALLOWED");

    // un premier changement annoncé, un second repris : le délai du premier reste
    await save({ startsAtLocal: "2027-10-10T20:00", endsAtLocal: "" });
    const first = await majorAt(eventId);
    await sendEventChanges(later(11));
    await save({ startsAtLocal: "2027-10-11T20:00", endsAtLocal: "" });
    expect(await majorAt(eventId)).not.toEqual(first);
    await save({ startsAtLocal: "2027-10-10T20:00", endsAtLocal: "" });
    expect(await majorAt(eventId)).toEqual(first);
    await sendEventChanges(later(30));
    expect(await mails(o.id)).toHaveLength(1);
  });

  it("commandé pendant que la page affichait une autre date, puis l'ancienne remise : cette personne-là est prévenue, et peut être remboursée", async () => {
    const { eventId, save, reserve, pay, buy } = await published();
    const before = await buy({ paid: true });
    const between = await reserve({ paid: true });
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const during = await buy({ paid: true });
    // réservée avant, payée pendant : sa confirmation dit le 16
    const email = await pay(between.orderId);
    // l'ancienne date revient, avec un détail en plus
    await save({ startsAtLocal: "2027-10-09T20:00", postalCode: "69 003" });
    expect(await majorAt(eventId)).toBeNull();
    expect(await eventChangeState(eventId)).toMatchObject({
      kind: "waiting",
      buyers: 2,
      paid: true,
      change: null,
    });
    await sendEventChanges(later(11));
    for (const to of [during.email, email])
      expect((await read(to)).text).toContain(
        "Nouvelle date : Samedi 9 octobre 2027, 20:00 (au lieu du samedi 16 octobre 2027, 20:00)",
      );
    expect(await mails(before.id)).toHaveLength(0);
    expect(await eventChangeState(eventId)).toBeNull();
    // les autres n'ont rien vu changer : la règle de l'événement reste la leur
    await expect(
      requestRefund(before.token, [before.tickets[0]!.id], null),
    ).rejects.toThrow("REFUND_NOT_ALLOWED");
    expect(
      await requestRefund(during.token, [during.tickets[0]!.id], null),
    ).toMatchObject({ automatic: true });
  });

  it("plusieurs dates l'une après l'autre : à chacun celle qu'il connaissait", async () => {
    const { save, buy } = await published();
    const first = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const second = await buy();
    await save({ startsAtLocal: "2027-10-23T20:00", endsAtLocal: "" });
    const third = await buy();
    await sendEventChanges(later(11));
    expect((await read(first.email)).text).toContain("(au lieu du samedi 9 ");
    expect((await read(second.email)).text).toContain("(au lieu du samedi 16 ");
    expect(await mails(third.id)).toHaveLength(0);
  });

  it("réservé avant le changement, encore en paiement quand l'annonce part : prévenu une fois payé ; abandonné, l'annonce se termine", async () => {
    const { eventId, save, reserve, pay, buy } = await published();
    const told = await buy();
    const slow = await reserve({ paid: true });
    await reserve({ paid: true }); // jamais payée
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await sendEventChanges(later(11));
    expect(await mails(told.id)).toHaveLength(1);
    expect((await notices(eventId))[0]!.sentAt).toBeNull();
    const email = await pay(slow.orderId);
    await sendEventChanges(later(12));
    expect((await read(email)).text).toContain("(au lieu du samedi 9 ");
    expect((await notices(eventId))[0]!.sentAt).toBeNull();
    await releaseExpiredHolds(later(40));
    await sendEventChanges(later(41));
    expect((await notices(eventId))[0]).toMatchObject({ buyers: 2 });
    expect((await notices(eventId))[0]!.sentAt).not.toBeNull();
    expect(await mails(told.id)).toHaveLength(1);
  });

  it("une faute corrigée ou un titre changé : aucun e-mail, et la politique de remboursement ne change pas", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ title: "Concert acoustique d'automne" });
    expect(await notices(eventId)).toHaveLength(0);
    await save({ addressLine1: "12, Rue des lilas" });
    expect(await majorAt(eventId)).toBeNull();
    await sendEventChanges(later(11));
    expect(await notices(eventId)).toHaveLength(0);
    expect(await mails(o.id)).toHaveLength(0);
  });

  it("le nom du lieu tapé avant son adresse : l'e-mail dit bien l'ancien lieu en entier", async () => {
    const { save, buy } = await published();
    const o = await buy();
    // même adresse, autre nom : encore le même endroit
    await save({ locationName: "Le Hangar" });
    await save({ locationName: "Le Hangar", addressLine1: "3 quai du Port" });
    await sendEventChanges(later(11));
    const { text } = await read(o.email);
    expect(text).toContain("3 quai du Port");
    expect(text).toContain("La Grange, 12 rue des Lilas");
  });

  it("payé ou gratuit : le remboursement ou l'annulation, jusqu'au quatorzième jour, accepté d'office", async () => {
    const { save, buy } = await published();
    const free = await buy();
    const paid = await buy({ paid: true });
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await sendEventChanges(later(11));
    expect((await read(paid.email)).text).toContain(
      "Demandez le remboursement depuis la page de vos billets",
    );
    const { text } = await read(free.email);
    expect(text).toContain("Annulez votre place depuis la page de vos billets");
    expect(text).not.toContain("remboursement");
    expect(
      await requestRefund(free.token, [free.tickets[0]!.id], null),
    ).toMatchObject({ automatic: true });
  });

  it("à qui : ni un acheteur d'après le changement, ni une commande rendue, sans adresse ou anonymisée", async () => {
    const { eventId, save, buy } = await published();
    const told = await buy();
    const door = await buy();
    const gone = await buy();
    const refunded = await buy();
    await db.order.update({ where: { id: door.id }, data: { buyerEmail: "" } });
    await db.order.update({
      where: { id: gone.id },
      data: { buyerEmail: `anonyme+${gone.id}@evoly.invalid` },
    });
    await db.ticket.updateMany({
      where: { orderId: refunded.id },
      data: { status: "REFUNDED" },
    });
    // la même personne, deux commandes : deux e-mails, chacun avec ses billets, un seul acheteur compté
    const again = await buy({ email: told.email.toUpperCase() });
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const after = await buy();
    expect(await eventChangeState(eventId)).toMatchObject({
      kind: "waiting",
      buyers: 1,
    });
    await sendEventChanges(later(11));
    for (const o of [told, again]) expect(await mails(o.id)).toHaveLength(1);
    for (const o of [door, gone, refunded, after])
      expect(await mails(o.id)).toHaveLength(0);
    expect((await notices(eventId))[0]).toMatchObject({ buyers: 1 });
  });

  it("un envoi interrompu reprend où il en était, sans rien renvoyer", async () => {
    const { eventId, save, buy } = await published();
    const orders = [await buy(), await buy(), await buy()];
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const [n] = await notices(eventId);
    // deux e-mails par passage : le troisième au passage suivant
    await expect
      .poll(async () => {
        await sendEventChanges(later(11), 2);
        return (await Promise.all(orders.map((o) => mails(o.id)))).flat()
          .length;
      })
      .toBe(3);
    // le serveur s'est arrêté pendant l'envoi : l'annonce est prise, un e-mail est resté en file
    await db.emailMessage.updateMany({
      where: { orderId: orders[2]!.id, template: "event.changed" },
      data: { status: "QUEUED" },
    });
    await db.eventChangeNotice.update({
      where: { id: n!.id },
      data: { sentAt: null, buyers: null, lockedUntil: later(16) },
    });
    await sendEventChanges(later(12));
    expect(await mails(orders[2]!.id)).toHaveLength(1); // encore prise
    await sendEventChanges(later(17));
    expect(await mails(orders[2]!.id)).toHaveLength(2);
    expect(await mails(orders[0]!.id)).toHaveLength(1);
    expect((await notices(eventId))[0]).toMatchObject({ buyers: 3 });
  });

  it("deux passages en même temps : une seule annonce, un seul e-mail", async () => {
    const { save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await Promise.all([
      sendEventChanges(later(11)),
      sendEventChanges(later(11)),
    ]);
    expect(await mails(o.id)).toHaveLength(1);
  });

  it("un changement fait pendant l'envoi : une autre annonce, qui part quand la première est finie", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const [first] = await notices(eventId);
    // l'envoi a commencé, un autre serveur le tient
    await db.eventChangeNotice.update({
      where: { id: first!.id },
      data: {
        startedAt: new Date(),
        after: snap("2027-10-16"),
        lockedUntil: later(40),
      },
    });
    await save({ startsAtLocal: "2027-10-23T20:00", endsAtLocal: "" });
    expect(await notices(eventId)).toHaveLength(2);
    await sendEventChanges(later(30));
    expect(await mails(o.id)).toHaveLength(0);
    await sendEventChanges(later(41));
    expect(await mails(o.id)).toHaveLength(2);
    // ce que dit la première est figé ; la seconde part de là
    expect((await read(o.email, 1)).text).toContain(
      "Samedi 16 octobre 2027, 20:00 (au lieu du samedi 9 octobre 2027, 20:00)",
    );
    expect((await read(o.email)).text).toContain(
      "Samedi 23 octobre 2027, 20:00 (au lieu du samedi 16 octobre 2027, 20:00)",
    );
  });

  it("une panne du fournisseur d'e-mails : l'annonce se termine, l'e-mail est gardé et renvoyé par sa tâche", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    // les annonces laissées par les autres tests d'abord, pour que la panne tombe sur celle-ci
    await db.eventChangeNotice.updateMany({
      where: { eventId: { not: eventId }, sentAt: null },
      data: { changedAt: later(60 * 24) },
    });
    emailTestHooks.failNext = 1;
    await sendEventChanges(later(11));
    emailTestHooks.failNext = 0;
    const [m, ...more] = await mails(o.id);
    expect(more).toHaveLength(0);
    expect(m).toMatchObject({ status: "FAILED", attempts: 1 });
    expect(m!.retryPayload).not.toBeNull();
    expect((await notices(eventId))[0]!.sentAt).not.toBeNull();
    await sendEventChanges(later(12));
    expect(await mails(o.id)).toHaveLength(1);
  });

  it("un e-mail en échec devenu faux ne repart pas : annulé, ou changé encore depuis", async () => {
    const failed = async () => {
      const e = await published();
      const o = await e.buy();
      await e.save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
      await db.eventChangeNotice.updateMany({
        where: { eventId: { not: e.eventId }, sentAt: null },
        data: { changedAt: later(60 * 24) },
      });
      emailTestHooks.failNext = 1;
      await sendEventChanges(later(11));
      emailTestHooks.failNext = 0;
      return { ...e, o };
    };
    const cancelled = await failed();
    const { title } = await db.event.findUniqueOrThrow({
      where: { id: cancelled.eventId },
    });
    await cancelEvent(
      cancelled.ctx,
      cancelled.eventId,
      "Salle indisponible",
      title,
    );
    const again = await failed();
    await again.save({ startsAtLocal: "2027-10-23T20:00", endsAtLocal: "" });
    await sendEventChanges(later(22));
    const still = await failed();
    await retryFailedEmails(later(30));
    expect(await mails(cancelled.o.id)).toMatchObject([
      { status: "SUPPRESSED", retryPayload: null, nextAttemptAt: null },
    ]);
    expect(await mails(again.o.id)).toMatchObject([
      { status: "SUPPRESSED" },
      { status: "SENT" },
    ]);
    // toujours vrai : il repart
    expect(await mails(still.o.id)).toMatchObject([{ status: "SENT" }]);
  });

  it("la base refuse d'écrire un e-mail : il repart à la minute suivante, les autres sont partis", async () => {
    const { eventId, save, buy } = await published();
    const refused = await buy({ email: `refus.${rid()}@exemple.fr` });
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const name = `refus_${rid()}`;
    await db.$executeRawUnsafe(
      `ALTER TABLE "EmailMessage" ADD CONSTRAINT "${name}" CHECK ("toEmail" <> '${refused.email}' OR "template" <> 'event.changed')`,
    );
    await sendEventChanges(later(11));
    await db.$executeRawUnsafe(
      `ALTER TABLE "EmailMessage" DROP CONSTRAINT "${name}"`,
    );
    expect(await mails(o.id)).toHaveLength(1);
    expect(await mails(refused.id)).toHaveLength(0);
    expect((await notices(eventId))[0]!.sentAt).toBeNull();
    await sendEventChanges(later(12));
    expect(await mails(refused.id)).toMatchObject([{ status: "SENT" }]);
    expect((await notices(eventId))[0]).toMatchObject({ buyers: 2 });
  });

  it("repris trop tard, l'événement terminé : l'annonce s'arrête sans écrire", async () => {
    const { eventId, save, buy } = await published();
    const orders = [await buy(), await buy()];
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await db.eventChangeNotice.updateMany({
      where: { eventId: { not: eventId }, sentAt: null },
      data: { changedAt: new Date("2028-01-01T00:00:00Z") },
    });
    await sendEventChanges(later(11), 1);
    expect((await notices(eventId))[0]!.sentAt).toBeNull();
    await sendEventChanges(new Date("2027-10-18T10:00:00Z"));
    expect(
      (await Promise.all(orders.map((o) => mails(o.id)))).flat(),
    ).toHaveLength(1);
    expect((await notices(eventId))[0]).toMatchObject({ buyers: 1 });
    expect((await notices(eventId))[0]!.sentAt).not.toBeNull();
  });

  it("à l'enregistrement : un import de billets en cours ne le retient pas ; une réservation passée avant lui compte", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    // une transaction qui écrit des lignes de l'événement en garde la clé jusqu'au bout
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR KEY SHARE`;
      await save({ title: "Concert acoustique d'automne" });
    });
    // une réservation tient l'événement quand la date change : elle a été faite avant
    let changing: Promise<unknown> | undefined;
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
      changing = save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
      await new Promise((r) => setTimeout(r, 300));
      await tx.order.update({
        where: { id: o.id },
        data: { createdAt: new Date(), paidAt: new Date() },
      });
    });
    await changing;
    await sendEventChanges(later(11));
    expect(await mails(o.id)).toHaveLength(1);
  });

  it("annulé avant le départ : seul l'e-mail d'annulation part", async () => {
    const { ctx, eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    const { title } = await db.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    await cancelEvent(ctx, eventId, "Salle indisponible", title);
    expect(await eventChangeState(eventId)).toBeNull();
    await sendEventChanges(later(11));
    expect(await notices(eventId)).toHaveLength(0);
    expect(await mails(o.id)).toHaveLength(0);
  });

  it("organisation suspendue : l'annonce attend ; oubliée après un mois", async () => {
    const { org, eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await db.organization.update({
      where: { id: org.id },
      data: { status: "SUSPENDED" },
    });
    await sendEventChanges(later(11));
    expect(await notices(eventId)).toHaveLength(1);
    await sendEventChanges(later(31 * 24 * 60));
    expect(await notices(eventId)).toHaveLength(0);
    expect(await mails(o.id)).toHaveLength(0);
  });

  it("une année mal tapée : rien ne part tant que la date est passée ; un événement déjà terminé n'annonce rien", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2026-10-16T20:00", endsAtLocal: "" });
    expect(await eventChangeState(eventId)).toMatchObject({
      kind: "past",
      buyers: 1,
    });
    await sendEventChanges(later(11));
    expect(await mails(o.id)).toHaveLength(0);
    // la fin laissée : l'événement semble finir en 2027, la date reste passée
    await save({ startsAtLocal: "2026-10-16T20:00" });
    expect(await eventChangeState(eventId)).toMatchObject({ kind: "past" });
    await sendEventChanges(later(11));
    expect(await mails(o.id)).toHaveLength(0);
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await sendEventChanges(later(11));
    expect((await read(o.email)).text).toContain("samedi 9 octobre 2027");

    // terminé hier : la date corrigée après coup ne réveille personne, la règle de remboursement reste la même
    const over = await published();
    const p = await over.buy();
    await db.event.update({
      where: { id: over.eventId },
      data: {
        startsAt: new Date(Date.now() - DAY),
        endsAt: new Date(Date.now() - DAY + 3 * 60 * MIN),
      },
    });
    await over.save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    expect(await notices(over.eventId)).toHaveLength(0);
    expect(await majorAt(over.eventId)).not.toBeNull();
    await sendEventChanges(later(11));
    expect(await mails(p.id)).toHaveLength(0);
  });

  it("terminé pendant l'attente : l'annonce disparaît, l'écran n'en parle plus", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ locationName: "Le Hangar", addressLine1: "3 quai du Port" });
    const end = new Date("2027-10-10T00:00:00Z");
    expect(await eventChangeState(eventId, end)).toBeNull();
    // l'attente ne dépasse pas un mois : la même chose, avec une annonce de ce soir-là
    await db.eventChangeNotice.updateMany({
      where: { eventId },
      data: { changedAt: new Date("2027-10-09T20:55:00Z") },
    });
    await sendEventChanges(end);
    expect(await notices(eventId)).toHaveLength(0);
    expect(await mails(o.id)).toHaveLength(0);
  });
});

describe("ce que l'organisateur en voit (RG-EVT-05)", () => {
  it("sans acheteur, rien ; puis l'heure du départ et ce qu'il faut remettre ; puis l'annonce partie, tant que les billets se rendent", async () => {
    const { eventId, save, buy } = await published();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    expect(await eventChangeState(eventId)).toBeNull();
    await sendEventChanges(later(11));
    expect((await notices(eventId))[0]).toMatchObject({ buyers: 0 });
    expect(await eventChangeState(eventId)).toBeNull();

    await buy({ paid: true });
    await buy();
    await save({ startsAtLocal: "2027-10-23T20:00", endsAtLocal: "" });
    const { changedAt } = (await notices(eventId))[1]!;
    const waiting = await eventChangeState(eventId);
    expect(waiting).toMatchObject({
      kind: "waiting",
      buyers: 2,
      paid: true,
      change: { start: "date", end: null, place: false },
    });
    expect(waiting!.at.getTime()).toBe(changedAt.getTime() + 10 * MIN);
    expect(waiting!.before.startsAt.toISOString()).toBe(
      "2027-10-16T18:00:00.000Z",
    );
    // la tâche a du retard : jamais une heure déjà passée
    const late = later(20);
    expect((await eventChangeState(eventId, late))!.at).toEqual(late);

    await db.eventChangeNotice.updateMany({
      where: { eventId, sentAt: null },
      data: { startedAt: new Date(), after: snap("2027-10-23") },
    });
    expect(await eventChangeState(eventId)).toMatchObject({
      kind: "sending",
      buyers: 2,
    });
    await sendEventChanges(later(11));
    // un détail corrigé ensuite ne la remplace pas à l'écran
    await save({
      startsAtLocal: "2027-10-23T20:00",
      endsAtLocal: "",
      postalCode: "69 003",
    });
    expect(await eventChangeState(eventId)).toMatchObject({
      kind: "sent",
      buyers: 2,
    });
    expect(await eventChangeState(eventId, later(15 * 24 * 60))).toBeNull();
  });
});

const snap = (day: string) => ({
  startsAt: `${day}T18:00:00.000Z`,
  endsAt: null,
  timezone: "Europe/Paris",
  locationType: "PHYSICAL",
  locationName: settings.locationName,
  addressLine1: settings.addressLine1,
  postalCode: settings.postalCode,
  city: settings.city,
});

describe("la tâche de chaque minute", () => {
  it("annonce les changements, avec les autres envois de la minute", async () => {
    const { eventId, save, buy } = await published();
    const o = await buy();
    await save({ startsAtLocal: "2027-10-16T20:00", endsAtLocal: "" });
    await db.eventChangeNotice.updateMany({
      where: { eventId },
      data: { changedAt: later(-11) },
    });
    // la commande est d'avant le changement, comme en vrai
    await db.order.update({
      where: { id: o.id },
      data: { createdAt: later(-30) },
    });
    const url = "http://localhost/api/cron/publications";
    expect((await cron(new Request(url))).status).toBe(401);
    const res = await cron(
      new Request(url, {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect((await res.json()).eventChanges).toBeGreaterThanOrEqual(1);
    expect(await mails(o.id)).toHaveLength(1);
  });
});
