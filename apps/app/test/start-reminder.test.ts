import { utcToZonedLocal } from "@evoly/core";
import { LOCALES } from "@evoly/i18n";
import { readFile, readdir } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

// appels du site vitrine (evoly.me/start) vers l'app, rejoués tels quels : requêtes avec leur origine, sans navigateur
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));

const { db } = await import("@/lib/db");
const { APP, SITE, browserHeaders, rid, signedIn } =
  await import("./start-session");
const creer = await import("@/app/api/start/creer/route");
const evenement = await import("@/app/api/start/evenement/[id]/route");
const publier = await import("@/app/api/start/evenement/[id]/publier/route");
const rappel = await import("@/app/api/start/evenement/[id]/rappel/route");
const unClic = await import("@/app/api/start/rappel/[token]/route");
const cron = await import("@/app/api/cron/publications/route");
const { sendStartReminders, startReminderByToken } =
  await import("@/server/start/reminder");
const { startMollieReminderEmail } =
  await import("@/server/start/reminderEmail");

const madeleine = {
  name: "La Madeleine",
  addressLine1: "Rue Duquesnoy 14",
  postalCode: "1000",
  city: "Bruxelles",
  country: "BE",
};
const req = (
  path: string,
  cookie: string | null,
  body: unknown,
  { method = "POST", origin = SITE, locale = "fr" } = {},
) =>
  new Request(`${APP}${path}`, {
    method,
    headers: {
      ...browserHeaders(origin, locale),
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const read = async (res: Response) => ({
  status: res.status,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: (await res.json()) as any,
});
const demander = (
  cookie: string | null,
  id: string,
  body: unknown = { fuseau: "Europe/Brussels" },
  opts: { origin?: string; locale?: string } = {},
) =>
  rappel.POST(
    req(`/api/start/evenement/${id}/rappel`, cookie, body, opts),
    params(id),
  );
const annuler = (cookie: string, id: string) =>
  rappel.DELETE(
    req(`/api/start/evenement/${id}/rappel`, cookie, {}, { method: "DELETE" }),
    params(id),
  );

/** Un événement créé depuis /start et publié avant Mollie : payant, ses billets sont « bientôt en vente ». */
async function enLigne(prixCentimes = 1500, publie = true) {
  const { cookie, email, user } = await signedIn();
  const titre = `Soirée ${rid()}`;
  const { body } = await read(
    await creer.POST(
      req("/api/start/creer", cookie, {
        titre,
        date: "2027-05-08",
        heure: "21:00",
        lieu: madeleine,
        prixCentimes,
      }),
    ),
  );
  const id = body.evenement.id as string;
  await evenement.POST(
    req(`/api/start/evenement/${id}`, cookie, {
      organisation: `Cercle ${rid()}`,
    }),
    params(id),
  );
  if (publie)
    expect(
      (
        await read(
          await publier.POST(
            req(`/api/start/evenement/${id}/publier`, cookie, {}),
            params(id),
          ),
        )
      ).body,
    ).toMatchObject({ venteOuverte: prixCentimes === 0 });
  return { cookie, email, user, id, titre };
}

const rappelDe = (eventId: string, userId: string) =>
  db.startReminder.findUnique({
    where: { eventId_userId: { eventId, userId } },
  });

/** Le dernier e-mail du rappel envoyé à une adresse, lu dans la boîte d'envoi locale. */
async function mailDuRappel(to: string) {
  const msg = await db.emailMessage.findFirstOrThrow({
    where: { toEmail: to, template: "start.mollie_reminder" },
    orderBy: { queuedAt: "desc" },
  });
  const dir = process.env.EMAIL_OUTBOX_DIR!;
  const file = (await readdir(dir)).find(
    (f) => f.includes(msg.id) && f.endsWith(".json"),
  )!;
  return {
    msg,
    mail: JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
      subject: string;
      text: string;
      html: string;
      headers: Record<string, string>;
    },
  };
}

describe("RG-ONB-07 : le rappel de la création rapide, « Me le rappeler demain à 18 h »", () => {
  it("demandé sur la page publiée d'un événement payant sans Mollie : demain à 18 h à l'heure de l'appareil, à l'adresse du compte ; redemandé, il se reprogramme ; annulé, il ne reste rien", async () => {
    const { cookie, email, user, id } = await enLigne();
    const res = await demander(cookie, id);
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    const { status, body } = await read(res);
    expect(status).toBe(200);
    expect(body.email).toBe(email);
    const demain = new Date(Date.now() + 86_400_000);
    const prevu = new Date(body.prevu);
    // le lendemain du jour de la demande, à Bruxelles (sauf à quelques secondes de minuit : la veille de ce lendemain)
    expect(utcToZonedLocal(prevu, "Europe/Brussels").slice(11)).toBe("18:00");
    expect(
      Math.abs(
        new Date(
          `${utcToZonedLocal(prevu, "Europe/Brussels").slice(0, 10)}T12:00Z`,
        ).getTime() -
          new Date(
            `${utcToZonedLocal(demain, "Europe/Brussels").slice(0, 10)}T12:00Z`,
          ).getTime(),
      ),
    ).toBeLessThanOrEqual(86_400_000);
    const r = await rappelDe(id, user.id);
    expect(r).toMatchObject({
      email,
      locale: "fr",
      sent: false,
      doneAt: null,
    });
    expect(r!.token).toMatch(/^[\w-]{24}$/);

    // redemandé depuis Lisbonne : le même rappel, à 18 h à Lisbonne
    const lisbonne = await read(
      await demander(cookie, id, { fuseau: "Europe/Lisbon" }),
    );
    expect(
      utcToZonedLocal(new Date(lisbonne.body.prevu), "Europe/Lisbon"),
    ).toMatch(/T18:00$/);
    expect((await rappelDe(id, user.id))!.id).toBe(r!.id);
    // un fuseau inconnu ou absent : l'heure de l'événement (Bruxelles)
    const sans = await read(await demander(cookie, id, {}));
    expect(
      utcToZonedLocal(new Date(sans.body.prevu), "Europe/Brussels"),
    ).toMatch(/T18:00$/);

    expect((await read(await annuler(cookie, id))).body).toEqual({
      annule: true,
    });
    expect(await rappelDe(id, user.id)).toBeNull();
    expect((await read(await annuler(cookie, id))).body).toEqual({
      annule: false,
    });
    // il se redemande, avec un nouveau lien d'annulation
    expect((await demander(cookie, id)).status).toBe(200);
    expect((await rappelDe(id, user.id))!.token).not.toBe(r!.token);
  });

  it("refusé quand il ne sert à rien ou n'est pas permis : billets gratuits, page pas encore publiée, autre compte, autre site, sans connexion", async () => {
    const gratuit = await enLigne(0);
    expect(
      (await read(await demander(gratuit.cookie, gratuit.id))).body,
    ).toEqual({ error: "REMINDER_NOT_NEEDED" });
    const brouillon = await enLigne(1500, false);
    expect(await read(await demander(brouillon.cookie, brouillon.id))).toEqual({
      status: 409,
      body: { error: "REMINDER_NOT_PUBLISHED" },
    });

    const { id, cookie } = await enLigne();
    const autre = await signedIn();
    expect(await read(await demander(autre.cookie, id))).toEqual({
      status: 403,
      body: { error: "FORBIDDEN" },
    });
    expect(
      await read(
        await demander(cookie, id, undefined, {
          origin: "https://pirate.example",
        }),
      ),
    ).toEqual({ status: 403, body: { error: "INVALID_ORIGIN" } });
    expect((await demander(null, id)).status).toBe(401);
    expect(await read(await demander(cookie, "inconnu"))).toEqual({
      status: 404,
      body: { error: "NOT_FOUND" },
    });
    expect(
      await db.startReminder.count({
        where: { eventId: { in: [gratuit.id, brouillon.id, id] } },
      }),
    ).toBe(0);
  });

  it("à l'heure dite, un seul e-mail, dans la langue de la demande : le lien vers Mollie, et l'annulation en un clic depuis la messagerie ; jamais deux fois", async () => {
    const { cookie, email, user, id, titre } = await enLigne();
    await demander(cookie, id, { fuseau: "Europe/Brussels" }, { locale: "nl" });
    const r = (await rappelDe(id, user.id))!;
    expect(r.locale).toBe("nl");

    // une minute avant l'heure : rien
    await sendStartReminders(new Date(r.dueAt.getTime() - 60_000));
    expect((await rappelDe(id, user.id))!.doneAt).toBeNull();

    const apres = new Date(r.dueAt.getTime() + 60_000);
    expect((await sendStartReminders(apres)).sent).toBeGreaterThanOrEqual(1);
    expect(await rappelDe(id, user.id)).toMatchObject({
      sent: true,
      doneAt: apres,
    });
    const { msg, mail } = await mailDuRappel(email);
    expect(msg).toMatchObject({ category: "SERVICE", locale: "nl" });
    expect(mail.subject).toBe(
      `Herinnering: open de ticketverkoop van ${titre}`,
    );
    const org = await db.event.findUniqueOrThrow({
      where: { id },
      select: { organization: { select: { slug: true, name: true } } },
    });
    expect(mail.text).toContain(
      `${APP}/o/${org.organization.slug}/settings/payments`,
    );
    expect(mail.text).toContain(`voor ${org.organization.name}`);
    expect(mail.text).toContain(`${APP}/rappel/${r.token}`);
    expect(mail.headers).toEqual({
      "List-Unsubscribe": `<${APP}/api/start/rappel/${r.token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });

    // une deuxième exécution, et une demande après coup : rien de plus
    await sendStartReminders(new Date(apres.getTime() + 60_000));
    expect(
      await db.emailMessage.count({
        where: { toEmail: email, template: "start.mollie_reminder" },
      }),
    ).toBe(1);
    expect(await read(await demander(cookie, id))).toEqual({
      status: 409,
      body: { error: "REMINDER_ALREADY_SENT" },
    });
    // le lien de l'e-mail : il était le seul ; le clic de la messagerie ne change plus rien
    expect(await startReminderByToken(r.token)).toEqual({
      done: true,
      title: titre,
    });
    expect(
      (
        await unClic.POST(
          new Request(`${APP}/api/start/rappel/${r.token}`, {
            method: "POST",
            body: "List-Unsubscribe=One-Click",
          }),
          { params: Promise.resolve({ token: r.token }) },
        )
      ).status,
    ).toBe(200);
    expect((await rappelDe(id, user.id))!.sent).toBe(true);
  });

  it("l'e-mail dans les 7 langues : le titre, la date, le lien vers Mollie et celui d'annulation, avec ou sans prénom ni organisation", async () => {
    const liens = {
      mollieUrl: `${APP}/o/cercle/settings/payments`,
      unsubscribeUrl: `${APP}/rappel/jeton`,
    };
    const sujets = new Set<string>();
    for (const locale of LOCALES) {
      const plein = startMollieReminderEmail({
        title: "Bal <Lumières> & co",
        date: "samedi 8 mai 2027, 21:00",
        organization: "Cercle des Lumières",
        firstName: "Camille",
        locale,
        ...liens,
      });
      const nu = startMollieReminderEmail({
        title: "Bal <Lumières> & co",
        date: "samedi 8 mai 2027, 21:00",
        organization: null,
        firstName: null,
        locale,
        ...liens,
      });
      sujets.add(plein.subject);
      expect(plein.subject, locale).toContain("Bal <Lumières> & co");
      for (const m of [plein, nu]) {
        expect(m.html, locale).toContain("Bal &lt;Lumières&gt; &amp; co");
        expect(m.html, locale).toContain("samedi 8 mai 2027, 21:00");
        for (const url of Object.values(liens)) {
          expect(m.html, locale).toContain(`href="${url}"`);
          expect(m.text, locale).toContain(`\n${url}`);
        }
        expect(m.text, locale).not.toMatch(/null|undefined/);
      }
      expect(plein.text, locale).toContain("Camille");
      expect(plein.text, locale).toContain("Cercle des Lumières");
      expect(nu.text, locale).not.toContain("Camille");
      expect(nu.text, locale).not.toContain("Cercle des Lumières");
    }
    // une langue, un sujet : aucune n'a gardé le français
    expect(sujets.size).toBe(LOCALES.length);
  });

  it("sans prénom connu (le nom du compte est une adresse) ni nom d'organisation confirmé : l'e-mail salue sans nom", async () => {
    const { cookie, email, user, id } = await enLigne();
    await demander(cookie, id);
    await db.user.update({ where: { id: user.id }, data: { name: email } });
    const { organizationId } = await db.event.findUniqueOrThrow({
      where: { id },
    });
    await db.organization.update({
      where: { id: organizationId },
      data: { namePending: true },
    });
    const due = (await rappelDe(id, user.id))!.dueAt;
    await sendStartReminders(new Date(due.getTime() + 60_000));
    const { mail } = await mailDuRappel(email);
    expect(mail.text.startsWith("Bonjour,\n")).toBe(true);
    expect(mail.text).toContain(
      "Vous avez demandé ce rappel sur evoly.me. Il n’y en aura pas d’autre.",
    );
  });

  it("inutile à l'heure dite : la vente ouverte entre-temps, ou l'événement annulé ; rien ne part", async () => {
    const ouverte = await enLigne();
    const annule = await enLigne();
    await demander(ouverte.cookie, ouverte.id);
    await demander(annule.cookie, annule.id);
    // des billets devenus gratuits : la vente n'attend plus Mollie
    await db.ticketType.updateMany({
      where: { eventId: ouverte.id },
      data: { priceMinor: 0 },
    });
    await db.event.update({
      where: { id: annule.id },
      data: { status: "CANCELLED" },
    });
    const due = (await rappelDe(ouverte.id, ouverte.user.id))!.dueAt;
    await sendStartReminders(new Date(due.getTime() + 60_000));
    for (const x of [ouverte, annule])
      expect(await rappelDe(x.id, x.user.id)).toMatchObject({
        sent: false,
        doneAt: expect.any(Date),
      });
    expect(
      await db.emailMessage.count({
        where: {
          toEmail: { in: [ouverte.email, annule.email] },
          template: "start.mollie_reminder",
        },
      }),
    ).toBe(0);
  });

  it("annulé depuis le lien de l'e-mail tant qu'il n'est pas parti : le clic de la messagerie annule, un antivirus qui ouvre le lien n'annule rien", async () => {
    const { cookie, user, id, titre } = await enLigne();
    await demander(cookie, id);
    const { token } = (await rappelDe(id, user.id))!;
    expect(await startReminderByToken(token)).toEqual({
      done: false,
      title: titre,
    });
    const ouvert = await unClic.GET(
      new Request(`${APP}/api/start/rappel/${token}`),
      { params: Promise.resolve({ token }) },
    );
    expect(ouvert.status).toBe(303);
    expect(ouvert.headers.get("location")).toBe(`${APP}/rappel/${token}`);
    expect(await rappelDe(id, user.id)).not.toBeNull();
    await unClic.POST(
      new Request(`${APP}/api/start/rappel/${token}`, {
        method: "POST",
        body: "List-Unsubscribe=One-Click",
      }),
      { params: Promise.resolve({ token }) },
    );
    expect(await rappelDe(id, user.id)).toBeNull();
    expect(await startReminderByToken(token)).toBeNull();
  });

  it("la tâche planifiée de la publication l'envoie (avec son secret seulement) ; les rappels traités s'effacent 30 jours après", async () => {
    expect(
      (await cron.GET(new Request(`${APP}/api/cron/publications`))).status,
    ).toBe(401);
    const ok = await cron.GET(
      new Request(`${APP}/api/cron/publications`, {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect(ok.status).toBe(200);
    expect((await ok.json()).startReminders).toEqual({
      sent: expect.any(Number),
      skipped: expect.any(Number),
    });

    const { cookie, user, id } = await enLigne();
    await demander(cookie, id);
    const r = (await rappelDe(id, user.id))!;
    const now = new Date(r.dueAt.getTime() + 60_000);
    await db.startReminder.update({
      where: { id: r.id },
      data: { doneAt: new Date(now.getTime() - 31 * 86_400_000) },
    });
    await sendStartReminders(now);
    expect(await rappelDe(id, user.id)).toBeNull();
  });
});
