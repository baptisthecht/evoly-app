import { utcToZonedLocal, zonedLocalToUtc } from "@evoly/core";
import { LOCALES } from "@evoly/i18n";
import { readFile, readdir } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

// evoly.me/start rejoué sans navigateur
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));

/** Ce que fait quelqu'un pendant que la tâche passe : au moment où un e-mail part vers une autre personne. */
const pendant = vi.hoisted(() => ({
  envoi: null as null | (() => Promise<unknown>),
}));
vi.mock("@/server/email/send", async (original) => {
  const reel = await original<typeof import("@/server/email/send")>();
  return {
    ...reel,
    sendEmail: async (input: Parameters<typeof reel.sendEmail>[0]) => {
      const geste = pendant.envoi;
      pendant.envoi = null;
      await geste?.();
      return reel.sendEmail(input);
    },
  };
});

const { db } = await import("@/lib/db");
const { APP, SITE, browserHeaders, rid, signedIn } =
  await import("./start-session");
const creer = await import("@/app/api/start/creer/route");
const cron = await import("@/app/api/cron/publications/route");
const cronEmails = await import("@/app/api/cron/emails/route");
const { stopDraftRemindersAction } =
  await import("@/app/arret-rappels/[token]/actions");
const unClic = await import("@/app/api/arret-rappels/[token]/route");
const { findOrgContext } = await import("@/server/context");
const {
  draftRemindersByToken,
  dropOutdatedDraftReminders,
  sendDraftReminders,
  stopDraftReminders,
} = await import("@/server/draftReminders");
const { titleLayout } = await import("@/server/email/render");
const { emailTestHooks, retryFailedEmails } =
  await import("@/server/email/send");
const { draftReminderEmail } = await import("@/server/email/templates");
const { applyResendEvent } = await import("@/server/emailEvents");
const { createEvent, publishEvent, deleteDraft, updateEventSettings } =
  await import("@/server/events");
const { createOrganization } = await import("@/server/onboarding");

/* ---------- Le temps, les personnes, leurs événements ---------- */

const PARIS = "Europe/Paris";
/** Dans n jours, à cette heure de Paris. */
const dans = (days: number, time = "10:00") =>
  zonedLocalToUtc(
    `${utcToZonedLocal(new Date(Date.now() + days * 86_400_000), PARIS).slice(0, 10)}T${time}`,
    PARIS,
  );
const jour = (days: number) => utcToZonedLocal(dans(days), PARIS).slice(0, 10);
// tout est créé maintenant : le premier rappel part demain, le dernier trois jours après
const DEMAIN = dans(1);
const ENSUITE = dans(4, "12:00");

async function personne(name = "Camille Martin") {
  const user = await db.user.create({
    data: {
      name,
      email: `brouillon.${rid()}@exemple.fr`,
      emailVerified: true,
      locale: "fr",
    },
  });
  const org = await createOrganization(
    user.id,
    {
      name: `Le club ${rid()}`,
      subdomain: `club-${rid()}`,
      country: "FR",
      type: "COMPANY",
    } as never,
    null,
  );
  return { user, org, ctx: await contexte(user, org.slug) };
}
type Personne = Awaited<ReturnType<typeof personne>>;
const contexte = async (
  user: { id: string; name: string; email: string },
  slug: string,
) => ({ ...(await findOrgContext(user.id, slug))!, user });

/** Un rôle qui crée et modifie les événements, sans pouvoir les publier. */
const redaction = async (organizationId: string) =>
  (
    await db.role.create({
      data: {
        organizationId,
        name: "Rédaction",
        permissions: ["EVENTS_CREATE", "EVENTS_EDIT"],
      },
    })
  ).id;

/** La personne entre dans une organisation de plus, propriétaire comme dans la sienne ou avec ce rôle. */
async function rejoint(p: Personne, org: Personne["org"], role?: string) {
  const { roleId } = await db.organizationMember.findFirstOrThrow({
    where: { userId: p.user.id },
  });
  await db.organizationMember.create({
    data: {
      organizationId: org.id,
      userId: p.user.id,
      roleId: role ?? roleId,
    },
  });
  return contexte(p.user, org.slug);
}

const essentials = (title: string) => ({
  title,
  startsAtLocal: `${jour(60)}T20:00`,
  endsAtLocal: `${jour(60)}T23:00`,
  timezone: PARIS,
  locationType: "PHYSICAL" as const,
  locationName: "Salle des fêtes",
  city: "Tours",
  country: "FR",
});
async function brouillon(
  p: Personne,
  over: Partial<Parameters<typeof createEvent>[1]> = {},
  price: string | null = "12",
) {
  const title = `Concert ${rid()}`;
  const { id } = await createEvent(
    p.ctx,
    { ...essentials(title), ...over },
    price === null ? null : { name: "Entrée", price, quantity: 100 },
  );
  return { id, title };
}

/** Les rappels partis vers une personne, dans l'ordre, tels qu'écrits dans la boîte d'envoi locale. */
async function rappels(to: string) {
  const messages = await db.emailMessage.findMany({
    where: { toEmail: to, template: { startsWith: "event.draft_" } },
    orderBy: { queuedAt: "asc" },
  });
  const dir = process.env.EMAIL_OUTBOX_DIR!;
  const files = await readdir(dir);
  return Promise.all(
    messages.map(async (m) => {
      const file = files.find((f) => f.includes(m.id) && f.endsWith(".json"));
      const mail = JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
        subject: string;
        text: string;
        html: string;
        headers: Record<string, string>;
      };
      const lisible = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
      return {
        ...mail,
        message: m,
        subject: lisible(mail.subject),
        text: lisible(mail.text),
      };
    }),
  );
}
const objets = async (to: string) => (await rappels(to)).map((m) => m.subject);
const ligne = (userId: string) =>
  db.draftReminder.findUniqueOrThrow({ where: { userId } });

/* ---------- Les règles d'envoi ---------- */

describe("RG-EVT-19 : l'événement resté en brouillon, rappelé deux fois au plus", () => {
  it("prêt à publier : un e-mail le lendemain vers l'aperçu, un dernier trois jours après, puis plus rien", async () => {
    const p = await personne();
    const { id, title } = await brouillon(p);
    const { email } = p.user;

    // tout de suite après, ou la nuit : la personne y travaille, ou dort
    await sendDraftReminders();
    await sendDraftReminders(dans(1, "08:30"));
    await sendDraftReminders(dans(1, "20:00"));
    expect(await objets(email)).toEqual([]);

    await sendDraftReminders(DEMAIN);
    await sendDraftReminders(DEMAIN);
    const [premier, ...rest] = await rappels(email);
    expect(rest).toEqual([]);
    expect(premier!.message).toMatchObject({
      template: "event.draft_reminder",
      category: "SERVICE",
      organizationId: p.org.id,
      locale: "fr",
    });
    expect(premier!.subject).toBe(`${title} n’est pas encore en ligne`);
    expect(premier!.text).toContain("Bonjour Camille,");
    expect(premier!.text).toContain("20:00\nSalle des fêtes, Tours");
    expect(premier!.text).toContain(
      `Voir et publier ma page : ${APP}/o/${p.org.slug}/events/${id}/preview`,
    );
    expect(premier!.text).toContain("relier un compte Mollie");
    // les rappels s'arrêtent en un clic, depuis l'e-mail ou la messagerie
    const { token } = await ligne(p.user.id);
    expect(premier!.text).toContain(`${APP}/arret-rappels/${token}`);
    expect(premier!.headers).toEqual({
      "List-Unsubscribe": `<${APP}/api/arret-rappels/${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });

    await sendDraftReminders(dans(3, "12:00"));
    expect(await rappels(email)).toHaveLength(1);
    await sendDraftReminders(ENSUITE);
    await sendDraftReminders(dans(8));
    const [, dernier, ...plus] = await rappels(email);
    expect(plus).toEqual([]);
    expect(dernier!.message.template).toBe("event.draft_last_reminder");
    expect(dernier!.subject).toBe(`Besoin d’aide pour ${title} ?`);
    expect(dernier!.text).toContain("c’est le dernier rappel.");
    expect(dernier!.text).not.toContain("Mollie");
  });

  it("deux exécutions qui se croisent n'envoient qu'un e-mail, au premier comme au dernier rappel", async () => {
    const p = await personne();
    await brouillon(p);
    for (const [now, total] of [
      [DEMAIN, 1],
      [ENSUITE, 2],
    ] as const) {
      await Promise.all([1, 2, 3].map(() => sendDraftReminders(now)));
      expect(await rappels(p.user.email)).toHaveLength(total);
    }
  });

  it("un tarif, une image ou l'apparence changés par la personne repoussent l'e-mail ; pas ce que fait un collègue", async () => {
    const [p, autre] = [await personne(), await personne()];
    await brouillon(p);
    const change = (actorUserId: string, minutes: number) =>
      db.auditLog.create({
        data: {
          organizationId: p.org.id,
          actorType: "USER",
          actorUserId,
          action: "ticket_type.updated",
          createdAt: new Date(DEMAIN.getTime() - minutes * 60_000),
        },
      });
    await change(autre.user.id, 5);
    await change(p.user.id, 60);
    await sendDraftReminders(DEMAIN);
    expect(await rappels(p.user.email)).toHaveLength(0);
    await sendDraftReminders(dans(1, "11:59"));
    expect(await rappels(p.user.email)).toHaveLength(0);
    await sendDraftReminders(dans(1, "12:00"));
    expect(await rappels(p.user.email)).toHaveLength(1);
  });

  it("créé depuis evoly.me/start sans heure, sans lieu ni nom d'organisation : l'e-mail dit ce qui manque et mène à l'événement ; complété, le dernier n'en parle plus", async () => {
    const { cookie, email, user } = await signedIn();
    await db.user.update({ where: { id: user.id }, data: { locale: "fr" } });
    const titre = `Tournoi ${rid()}`;
    const res = await creer.POST(
      new Request(`${APP}/api/start/creer`, {
        method: "POST",
        headers: { ...browserHeaders(SITE, "fr"), cookie },
        body: JSON.stringify({
          titre,
          date: jour(60),
          heure: null,
          lieu: null,
          prixCentimes: 1250,
        }),
      }),
    );
    const { id } = (await res.json()).evenement as { id: string };
    const { organization } = await db.event.findUniqueOrThrow({
      where: { id },
      select: { organization: { select: { id: true, slug: true } } },
    });
    const page = `${APP}/o/${organization.slug}/events/${id}`;

    await sendDraftReminders(DEMAIN);
    const [premier] = await rappels(email);
    expect(premier!.subject).toBe(`${titre} : il manque trois détails`);
    // le compte n'a pas de nom : l'adresse n'en tient pas lieu ; ni heure ni lieu inventés sous le titre
    expect(premier!.text).toMatch(/^Bonjour,$/m);
    expect(premier!.text).not.toMatch(/\d:\d\d|Mollie/);
    for (const detail of [
      "le nom de l’organisation",
      "l’heure de début",
      "le lieu",
    ])
      expect(premier!.text).toContain(detail);
    expect(premier!.text).toContain(`Compléter mon événement : ${page}\n`);

    await db.event.update({
      where: { id },
      data: { startTimePending: false, placePending: false },
    });
    await db.organization.update({
      where: { id: organization.id },
      data: { namePending: false },
    });
    await sendDraftReminders(ENSUITE);
    const [, dernier] = await rappels(email);
    expect(dernier!.text).toContain(
      `${titre} n’est toujours pas en ligne. Si quelque chose vous arrête`,
    );
    expect(dernier!.text).toContain(
      `Voir et publier ma page : ${page}/preview`,
    );
    expect(await ligne(user.id)).toMatchObject({ eventId: id });
  });

  it("Mollie n'est cité que pour un tarif payant, paliers compris, et tant qu'aucun compte n'est relié", async () => {
    const mollie = async (
      price: string | null,
      prepare?: (p: Personne, eventId: string) => Promise<unknown>,
    ) => {
      const p = await personne();
      const { id } = await brouillon(p, {}, price);
      await prepare?.(p, id);
      await sendDraftReminders(DEMAIN);
      const [mail] = await rappels(p.user.email);
      return mail!.text.includes("Mollie");
    };
    const compte = (disconnectedAt: Date | null) => (p: Personne) =>
      db.mollieAccount.create({
        data: {
          organizationId: p.org.id,
          mollieOrganizationId: `org_${rid()}`,
          refreshToken: rid(),
          disconnectedAt,
        },
      });
    expect(await mollie("12")).toBe(true);
    expect(await mollie("0")).toBe(false);
    expect(await mollie("12", compte(null))).toBe(false);
    expect(await mollie("12", compte(new Date()))).toBe(true);
    // gratuit au début, puis payant à partir d'une date
    expect(
      await mollie("0", async (_, eventId) => {
        const { id } = await db.ticketType.findFirstOrThrow({
          where: { eventId },
        });
        await db.priceTier.create({
          data: {
            ticketTypeId: id,
            name: "Jour J",
            priceMinor: 1500,
            startsAt: dans(30),
          },
        });
      }),
    ).toBe(true);
  });

  it("en ligne, sans lieu à montrer : la date seule sous le titre", async () => {
    const p = await personne();
    await brouillon(p, {
      locationType: "ONLINE",
      locationName: null,
      city: null,
      onlineUrl: "https://exemple.fr/direct",
    } as never);
    await sendDraftReminders(DEMAIN);
    const [mail] = await rappels(p.user.email);
    expect(mail!.text).not.toContain("exemple.fr/direct");
    expect(mail!.text).not.toMatch(/null|undefined/);
  });

  it("un seul événement à la fois : le dernier touché ; les autres brouillons d'avant ne sont jamais rappelés", async () => {
    const p = await personne();
    const ancien = await brouillon(p);
    await brouillon(p);
    // le premier créé vient d'être retouché : c'est lui que la personne a en tête
    await db.event.update({
      where: { id: ancien.id },
      data: { summary: "Avec deux invités" },
    });
    await sendDraftReminders(DEMAIN);
    await sendDraftReminders(dans(2));
    await sendDraftReminders(ENSUITE);
    await sendDraftReminders(dans(9));
    expect(await objets(p.user.email)).toEqual([
      `${ancien.title} n’est pas encore en ligne`,
      `Besoin d’aide pour ${ancien.title} ?`,
    ]);
  });

  it("un brouillon qu'elle ne peut pas publier ne cache pas le sien", async () => {
    const [p, collegue] = [await personne(), await personne()];
    const { title } = await brouillon(p);
    const role = await redaction(collegue.org.id);
    await brouillon({ ...p, ctx: await rejoint(p, collegue.org, role) });
    await sendDraftReminders(DEMAIN);
    expect(await objets(p.user.email)).toEqual([
      `${title} n’est pas encore en ligne`,
    ]);
  });

  it("à l'heure de l'événement : à 8 h 30 à Paris, il est 9 h 30 à Helsinki", async () => {
    const [paris, helsinki] = [await personne(), await personne()];
    await brouillon(paris);
    await brouillon(helsinki, { timezone: "Europe/Helsinki" });
    await sendDraftReminders(dans(1, "08:30"));
    expect(await rappels(paris.user.email)).toHaveLength(0);
    expect(await rappels(helsinki.user.email)).toHaveLength(1);
  });

  it("son seul tarif en pause : il manque un tarif pour publier", async () => {
    const p = await personne();
    const { id, title } = await brouillon(p);
    await db.ticketType.updateMany({
      where: { eventId: id },
      data: { status: "PAUSED" },
    });
    await sendDraftReminders(DEMAIN);
    expect(await objets(p.user.email)).toEqual([
      `${title} : il manque un tarif`,
    ]);
  });

  it("un événement créé depuis prend la place du précédent, avec ses deux rappels", async () => {
    const p = await personne();
    const premier = await brouillon(p);
    await sendDraftReminders(DEMAIN);
    const suivant = await brouillon(p);
    const cree = (days: number, time?: string) =>
      db.event.update({
        where: { id: suivant.id },
        data: { createdAt: dans(days, time), updatedAt: dans(days, time) },
      });
    await cree(2, "09:00");
    // trois jours après le premier rappel, c'est du nouvel événement qu'il s'agit
    await sendDraftReminders(dans(2, "12:00"));
    await sendDraftReminders(ENSUITE);
    await sendDraftReminders(dans(5, "14:00"));
    await sendDraftReminders(dans(9));
    expect(await objets(p.user.email)).toEqual([
      `${premier.title} n’est pas encore en ligne`,
      `${suivant.title} n’est pas encore en ligne`,
      `Besoin d’aide pour ${suivant.title} ?`,
    ]);
  });

  it("rien aux brouillons d'avant la mise en ligne ; leur auteur en reçoit s'il crée un autre événement", async () => {
    const p = await personne();
    await brouillon(p);
    // ce que la migration a posé pour chaque auteur d'un brouillon
    await db.draftReminder.create({ data: { userId: p.user.id } });
    await sendDraftReminders(DEMAIN);
    expect(await rappels(p.user.email)).toHaveLength(0);
    await new Promise((r) => setTimeout(r, 5));
    const { title } = await brouillon(p);
    await sendDraftReminders(DEMAIN);
    expect(await objets(p.user.email)).toEqual([
      `${title} n’est pas encore en ligne`,
    ]);
  });

  /** La messagerie d'Evoly est en panne au moment du rappel. */
  async function rappelEnEchec() {
    const p = await personne();
    const { id } = await brouillon(p);
    emailTestHooks.failNext = 1;
    const erreur = vi.spyOn(console, "error").mockImplementation(() => {});
    await sendDraftReminders(DEMAIN);
    expect(erreur).toHaveBeenCalled();
    erreur.mockRestore();
    return { ...p, id };
  }

  it("un envoi en échec est renvoyé par la tâche des e-mails, sans second rappel", async () => {
    const p = await rappelEnEchec();
    await sendDraftReminders(DEMAIN);
    expect(
      await db.emailMessage.findMany({
        where: { toEmail: p.user.email },
        select: { status: true, retryPayload: true },
      }),
    ).toEqual([
      {
        status: "FAILED",
        // une réponse arrive au support
        retryPayload: expect.objectContaining({ replyTo: "hello@evoly.me" }),
      },
    ]);
    await dropOutdatedDraftReminders();
    await retryFailedEmails(new Date(Date.now() + 3_600_000));
    const [renvoye] = await rappels(p.user.email);
    expect(renvoye!.message.status).toBe("SENT");
  });

  it("il n'est plus renvoyé si l'événement a été publié ou supprimé entre-temps, ou les rappels arrêtés", async () => {
    const suites: Array<
      (p: Awaited<ReturnType<typeof rappelEnEchec>>) => Promise<unknown>
    > = [
      (p) => publishEvent(p.ctx, p.id),
      (p) => deleteDraft(p.ctx, p.id),
      async (p) => stopDraftReminders((await ligne(p.user.id)).token),
    ];
    for (const suite of suites) {
      const p = await rappelEnEchec();
      await suite(p);
      const where = { toEmail: p.user.email };
      await db.emailMessage.updateMany({
        where,
        data: { nextAttemptAt: new Date(0) },
      });
      const res = await cronEmails.GET(
        new Request(`${APP}/api/cron/emails`, {
          headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
        }),
      );
      expect(res.status).toBe(200);
      expect(await db.emailMessage.findFirst({ where })).toMatchObject({
        status: "FAILED",
        attempts: 1,
        nextAttemptAt: null,
        retryPayload: null,
      });
    }
  });

  it("publié ou supprimé pendant que la tâche passe : rien ne part, et les autres reçoivent le leur", async () => {
    for (const geste of [publishEvent, deleteDraft]) {
      // du dernier brouillon touché au plus ancien : la tâche écrit à la troisième personne d'abord
      const [apres, p, avant] = [
        await personne(),
        await personne(),
        await personne(),
      ];
      await brouillon(apres);
      const { id } = await brouillon(p);
      await brouillon(avant);
      pendant.envoi = () => geste(p.ctx, id);
      await sendDraftReminders(DEMAIN);
      expect(pendant.envoi).toBeNull();
      const recus = [apres, p, avant].map(async ({ user }) =>
        (await rappels(user.email)).map((r) => r.message.status),
      );
      expect(await Promise.all(recus)).toEqual([["SENT"], [], ["SENT"]]);
    }
  });
});

describe("RG-EVT-19 : jamais à qui n'en a pas besoin", () => {
  /** Après cette préparation, aucun rappel ne part, ni demain ni ensuite. */
  const jamais: Array<
    [string, (p: Personne, eventId: string) => Promise<unknown>]
  > = [
    ["l'événement est publié", (p, id) => publishEvent(p.ctx, id)],
    [
      "sa publication est programmée",
      async (p, id) => {
        await db.event.update({
          where: { id },
          data: { publishAt: dans(20) },
        });
        await publishEvent(p.ctx, id);
      },
    ],
    [
      "la personne en a déjà publié un autre",
      async (p) => {
        const autre = await brouillon(p);
        await publishEvent(p.ctx, autre.id);
      },
    ],
    [
      "un collègue de la même organisation en a publié un",
      async (p) => {
        const collegue = await personne();
        const ctx = await rejoint(collegue, p.org);
        const autre = await brouillon({ ...p, ctx });
        await publishEvent(ctx, autre.id);
      },
    ],
    [
      "un collègue d'une autre de ses organisations en a publié un",
      async (p) => {
        const collegue = await personne();
        const autre = await brouillon(collegue);
        await publishEvent(collegue.ctx, autre.id);
        await rejoint(p, collegue.org);
      },
    ],
    [
      "la personne en a publié un dans une organisation qu'elle a quittée",
      async (p) => {
        const collegue = await personne();
        const ctx = await rejoint(p, collegue.org);
        const autre = await brouillon({ ...p, ctx });
        await publishEvent(ctx, autre.id);
        await db.organizationMember.deleteMany({
          where: { userId: p.user.id, organizationId: collegue.org.id },
        });
      },
    ],
    ["l'événement est supprimé", (p, id) => deleteDraft(p.ctx, id)],
    [
      "sa date est passée",
      (_, id) =>
        db.event.update({ where: { id }, data: { startsAt: new Date() } }),
    ],
    [
      "l'organisation est suspendue",
      (p) =>
        db.organization.update({
          where: { id: p.org.id },
          data: { status: "SUSPENDED" },
        }),
    ],
    [
      "l'organisation est supprimée",
      (p) =>
        db.organization.update({
          where: { id: p.org.id },
          data: { deletedAt: new Date() },
        }),
    ],
    [
      "c'est un compte de test",
      (p) =>
        db.user.update({ where: { id: p.user.id }, data: { isTest: true } }),
    ],
    [
      "c'est un compte de l'équipe d'Evoly",
      (p) =>
        db.user.update({
          where: { id: p.user.id },
          data: { platformRole: "SUPPORT" },
        }),
    ],
    [
      "l'adresse n'est pas confirmée",
      (p) =>
        db.user.update({
          where: { id: p.user.id },
          data: { emailVerified: false },
        }),
    ],
    [
      "le compte est supprimé",
      (p) =>
        db.user.update({
          where: { id: p.user.id },
          data: { deletedAt: new Date() },
        }),
    ],
    [
      "la personne n'est plus membre",
      (p) => db.organizationMember.deleteMany({ where: { userId: p.user.id } }),
    ],
    [
      "elle est suspendue de l'organisation",
      (p) =>
        db.organizationMember.updateMany({
          where: { userId: p.user.id },
          data: { status: "SUSPENDED" },
        }),
    ],
    [
      "elle n'a pas le droit de publier",
      async (p) => {
        await db.organizationMember.updateMany({
          where: { userId: p.user.id },
          data: { roleId: await redaction(p.org.id) },
        });
      },
    ],
  ];

  it.each(jamais)("%s", async (_, prepare) => {
    const p = await personne();
    const { id } = await brouillon(p);
    await prepare(p, id);
    await sendDraftReminders(DEMAIN);
    await sendDraftReminders(ENSUITE);
    expect(await rappels(p.user.email)).toHaveLength(0);
  });

  it("publié, supprimé ou avancé à une date passée après le premier rappel : le dernier ne part pas", async () => {
    const suites: Array<(p: Personne, id: string) => Promise<unknown>> = [
      (p, id) => publishEvent(p.ctx, id),
      (p, id) => deleteDraft(p.ctx, id),
      (p, id) =>
        updateEventSettings(p.ctx, id, {
          ...essentials("Avancé"),
          startsAtLocal: `${jour(2)}T20:00`,
          endsAtLocal: `${jour(2)}T23:00`,
          maxTicketsPerOrder: 10,
          visibility: "PUBLIC",
          refundPolicy: "ON_REQUEST",
          resaleEnabled: false,
          resaleCutoffMinutes: 120,
          showResaleSection: false,
        }),
    ];
    for (const suite of suites) {
      const p = await personne();
      const { id } = await brouillon(p);
      await sendDraftReminders(DEMAIN);
      await suite(p, id);
      await sendDraftReminders(ENSUITE);
      expect(await rappels(p.user.email)).toHaveLength(1);
    }
  });
});

/* ---------- L'arrêt ---------- */

describe("RG-EVT-19 : « Ne plus recevoir de rappels », pour toujours", () => {
  const rappele = async () => {
    const p = await personne();
    await brouillon(p);
    await sendDraftReminders(DEMAIN);
    expect(await rappels(p.user.email)).toHaveLength(1);
    return { ...p, token: (await ligne(p.user.id)).token };
  };
  const params = (token: string) => ({ params: Promise.resolve({ token }) });
  const adresse = (token: string) => `${APP}/api/arret-rappels/${token}`;

  it("un antivirus qui ouvre le lien n'arrête rien ; le clic de la messagerie arrête tout, un prochain événement compris", async () => {
    const p = await rappele();
    const { user, token } = p;
    const ouvert = await unClic.GET(new Request(adresse(token)), params(token));
    expect(ouvert.status).toBe(303);
    expect(ouvert.headers.get("location")).toBe(
      `${APP}/arret-rappels/${token}`,
    );
    expect(await draftRemindersByToken(token)).toEqual({ stopped: false });

    const clic = await unClic.POST(
      new Request(adresse(token), {
        method: "POST",
        body: "List-Unsubscribe=One-Click",
      }),
      params(token),
    );
    expect(clic.status).toBe(200);
    expect(await draftRemindersByToken(token)).toEqual({ stopped: true });
    const { stoppedAt } = await ligne(user.id);
    // une deuxième demande ne change pas la date de la première
    await stopDraftReminders(token, dans(2));
    expect((await ligne(user.id)).stoppedAt).toEqual(stoppedAt);

    const { id } = await brouillon(p);
    await db.event.update({
      where: { id },
      data: { createdAt: dans(2), updatedAt: dans(2) },
    });
    await sendDraftReminders(dans(3));
    await sendDraftReminders(dans(7));
    expect(await rappels(user.email)).toHaveLength(1);
  });

  it("le bouton de la page arrête, puis la page le dit", async () => {
    const { token } = await rappele();
    await expect(stopDraftRemindersAction(token)).rejects.toMatchObject({
      digest: expect.stringContaining(`/arret-rappels/${token}`),
    });
    expect(await draftRemindersByToken(token)).toEqual({ stopped: true });
  });

  it("un lien inconnu ne dit rien et n'arrête personne", async () => {
    const { user } = await rappele();
    expect(await draftRemindersByToken("inconnu")).toBeNull();
    expect(
      (
        await unClic.POST(
          new Request(adresse("inconnu"), { method: "POST" }),
          params("inconnu"),
        )
      ).status,
    ).toBe(200);
    expect((await ligne(user.id)).stoppedAt).toBeNull();
  });

  it("signalé comme indésirable, ou parti vers une adresse qui n'existe plus : arrêté ; pas pour une boîte pleine un moment, ni pour un autre e-mail", async () => {
    const retour = async (
      type: string,
      { bounce, template }: { bounce?: string; template?: string } = {},
    ) => {
      const p = await rappele();
      const [{ message }] = (await rappels(p.user.email)) as [
        Awaited<ReturnType<typeof rappels>>[number],
      ];
      const providerMessageId = `re_${rid()}`;
      await db.emailMessage.update({
        where: { id: message.id },
        data: { providerMessageId, ...(template && { template }) },
      });
      await applyResendEvent({
        type,
        data: {
          email_id: providerMessageId,
          ...(bounce && { bounce: { type: bounce } }),
        },
      });
      return !!(await ligne(p.user.id)).stoppedAt;
    };
    expect(await retour("email.complained")).toBe(true);
    expect(await retour("email.bounced", { bounce: "Permanent" })).toBe(true);
    expect(await retour("email.bounced", { bounce: "Transient" })).toBe(false);
    expect(await retour("email.delivered")).toBe(false);
    expect(
      await retour("email.complained", { template: "team.invitation" }),
    ).toBe(false);
  });

  it("la tâche de chaque minute l'envoie, avec son secret seulement", async () => {
    const appel = (headers: Record<string, string> = {}) =>
      cron.GET(new Request(`${APP}/api/cron/publications`, { headers }));
    expect((await appel()).status).toBe(401);
    const ok = await appel({
      authorization: `Bearer ${process.env.CRON_SECRET}`,
    });
    expect(ok.status).toBe(200);
    expect((await ok.json()).draftReminders).toEqual({
      first: expect.any(Number),
      last: expect.any(Number),
    });
  });
});

/* ---------- L'e-mail, dans les 7 langues ---------- */

describe("RG-EVT-19 : l'e-mail dans les 7 langues", () => {
  const DETAILS = [
    "ORGANIZATION_NAME_MISSING",
    "NO_TICKET_TYPE",
    "TIME_MISSING",
    "PLACE_MISSING",
  ] as const;
  /** Chaque réunion de détails qui peuvent manquer, de rien à tout. */
  const REUNIONS = Array.from({ length: 16 }, (_, n) =>
    DETAILS.filter((_, i) => n & (1 << i)),
  );
  const o = {
    title: "Bal <Lumières> & co",
    firstName: "Camille",
    when: "Samedi 9 octobre 2027, 20:00",
    where: "Grande salle",
    mollie: true,
    url: `${APP}/o/club/events/evt1/preview`,
    unsubscribeUrl: `${APP}/arret-rappels/jeton`,
  };

  it.each(LOCALES)(
    "%s : le titre tient dans l'en-tête, les liens y sont, rien d'échappé ni d'oublié",
    (locale) => {
      const problems: string[] = [];
      for (const last of [false, true])
        for (const missing of REUNIONS) {
          const mail = draftReminderEmail({ ...o, locale, last, missing });
          expect(mail.html).toContain("Bal &lt;Lumières&gt; &amp; co");
          expect(mail.subject).toContain("Bal <Lumières> & co");
          for (const url of [o.url, o.unsubscribeUrl]) {
            expect(mail.html).toContain(`href="${url}"`);
            expect(mail.text).toContain(url);
          }
          expect(mail.text).not.toMatch(
            /\b(null|undefined)\b|\{|MISSING|draft\./,
          );
          // Mollie : seulement quand il ne reste qu'à publier
          expect(mail.text.includes("Mollie")).toBe(!last && !missing.length);
          const text = /<h1[^>]*>([\s\S]*?)<\/h1>/
            .exec(mail.html)![1]!
            .replace(/<[^>]+>/g, "")
            .replace(/&nbsp;/g, "\u00a0");
          const l = titleLayout({
            lang: locale,
            subject: mail.subject,
            brand: { kind: "evoly" },
            blocks: [{ t: "title", text }],
            footer: [],
          });
          if (l.tooWide.length) problems.push(`${text} : mot trop large`);
          if (l.lonely.length) problems.push(`${text} : petit mot seul`);
          for (const lines of Object.values(l.lines))
            if (lines.length > 3) problems.push(`${text} : ${lines.length}`);
        }
      expect(problems).toEqual([]);
    },
  );

  it("aucune langue n'a gardé les mots d'une autre", () => {
    for (const last of [false, true])
      for (const missing of [[], ["TIME_MISSING"], [...DETAILS]] as const) {
        const textes = LOCALES.map(
          (locale) => draftReminderEmail({ ...o, locale, last, missing }).text,
        );
        expect(new Set(textes).size).toBe(LOCALES.length);
      }
  });

  it("sans prénom, sans lieu : « Bonjour, » et la date seule", () => {
    const { text } = draftReminderEmail({
      ...o,
      locale: "fr",
      last: false,
      missing: [],
      firstName: null,
      where: null,
    });
    expect(text).toMatch(/^Bonjour,$/m);
    expect(text).not.toMatch(/null|undefined|Grande salle/);
  });
});
