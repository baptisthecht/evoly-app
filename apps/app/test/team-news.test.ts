import { acquisitionFromVisit } from "@evoly/core";
import { readFile, readdir } from "node:fs/promises";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// evoly.me/start rejoué sans navigateur : aucun cookie, donc aucune origine connue (RG-RGPD-08)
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
const cron = await import("@/app/api/cron/publications/route");
const { reserveOrder, submitBuyer } = await import("@/server/checkout");
const { findOrgContext } = await import("@/server/context");
const { emailTestHooks, retryFailedEmails } =
  await import("@/server/email/send");
const { teamNewsDigestEmail, teamNewsEmail } =
  await import("@/server/email/teamMails");
const {
  createEvent,
  duplicateEvent,
  publishEvent,
  publishOrSave,
  updateEventSettings,
} = await import("@/server/events");
const { createOrganization } = await import("@/server/onboarding");
const { inviteMember } = await import("@/server/team");
const { sendTeamNews } = await import("@/server/teamNews");
const { expectSame, maquette } = await import("./helpers/maquette");

const FICHE = "https://app.evoly.me/admin/organisations/org1";
const COMPTES = "https://app.evoly.me/admin/comptes";
const camille = {
  name: "Camille Martin",
  email: "camille@exemple.fr",
  method: null,
  invitedBy: null,
};
const jazz = {
  name: "Le club de jazz",
  namePending: false,
  country: "France",
  origin: "google, organic",
};
const concert = {
  title: "Concert acoustique",
  when: "Vendredi 12 mars 2027, 20:00",
  where: "Salle des fêtes",
  price: "De 8 € à 15 €",
};
const rien = { account: null, organization: null, event: null, sale: null };

describe("RG-ADM-05 : l'e-mail à l'équipe, conforme à la maquette (UIUX/emails.html, « Interne »)", () => {
  const same = (n: number, mail: { html: string }) =>
    expectSame(mail.html, maquette("nouveautes", n, { brand: "none" }));

  it("un événement créé avec le compte et l'organisation : une phrase, une fiche, un bouton", () => {
    const mail = teamNewsEmail({
      steps: ["account", "organization", "event"],
      account: { ...camille, method: "Google" },
      organization: { ...jazz, name: concert.title, namePending: true },
      event: { ...concert, price: "12 €" },
      sale: null,
      url: FICHE,
    });
    same(0, mail);
    expect(mail.subject).toBe("Nouvel événement\u00a0: Concert acoustique");
    expect(mail.text).toContain(
      "Compte : Camille Martin (camille@exemple.fr, Inscription\u00a0: Google)",
    );
    expect(mail.html).toContain('href="mailto:camille@exemple.fr"');
    expect(mail.html).toContain(`href="${FICHE}"`);
  });

  it("une organisation dont l'origine n'est pas connue ; un compte seul, invité par une équipe", () => {
    const organization = teamNewsEmail({
      ...rien,
      steps: ["organization"],
      account: camille,
      organization: { ...jazz, origin: null },
      url: FICHE,
    });
    same(1, organization);
    expect(organization.subject).toBe(
      "Nouvelle organisation\u00a0: Le club de jazz",
    );
    const account = teamNewsEmail({
      ...rien,
      steps: ["account"],
      account: {
        ...camille,
        name: null,
        method: "Code par e-mail",
        invitedBy: jazz.name,
      },
      url: COMPTES,
    });
    same(2, account);
    // l'objet reste au journal des e-mails : jamais le nom ni l'adresse de la personne
    expect(account.subject).toBe("Nouveau compte sur Evoly");
  });

  it("un événement publié, une première vente, et beaucoup de nouveautés d'un coup", () => {
    const o = { account: camille, organization: jazz, event: concert };
    same(3, teamNewsEmail({ ...o, steps: ["published"], sale: null, url: "" }));
    same(
      4,
      teamNewsEmail({
        ...o,
        steps: ["sale"],
        sale: "2 billets, 24 €",
        url: "",
      }),
    );
    const many = teamNewsDigestEmail({
      total: 37,
      accounts: 35,
      organizations: 6,
      events: 4,
      url: COMPTES,
    });
    same(5, many);
    expect(many.subject).toBe("37 nouveautés d’un coup");
  });

  it("publié ou programmé dans la foulée de la création : une deuxième phrase", () => {
    const text = (steps: Parameters<typeof teamNewsEmail>[0]["steps"]) =>
      teamNewsEmail({
        account: camille,
        organization: jazz,
        event: concert,
        sale: null,
        steps,
        url: FICHE,
      }).text;
    expect(text(["event", "published"])).toContain(
      "Camille Martin vient de créer un événement. Il est en ligne.",
    );
    expect(text(["scheduled"])).toContain(
      "L’événement sera en ligne à la date choisie.",
    );
  });

  it("un nom d'événement ne peut rien glisser dans l'e-mail", () => {
    const mail = teamNewsEmail({
      steps: ["event"],
      account: { ...camille, name: "<b>Camille</b>" },
      organization: { ...jazz, name: "<img src=x>" },
      event: { ...concert, title: "<script>1</script>" },
      sale: null,
      url: FICHE,
    });
    expect(mail.html).not.toMatch(/<script>1|<img src=x>|<b>Camille/);
  });
});

/* ---------- La tâche de chaque minute ---------- */

let admin: string;
/** Ce qui arrive à l'administrateur quand la tâche passe, 20 secondes après la dernière création. */
async function annonces(now = new Date(Date.now() + 20_001)) {
  const before = new Set(
    (await db.emailMessage.findMany({ where: { toEmail: admin } })).map(
      (m) => m.id,
    ),
  );
  await sendTeamNews(now);
  const messages = await db.emailMessage.findMany({
    where: { toEmail: admin, id: { notIn: [...before] } },
    orderBy: [{ queuedAt: "asc" }, { id: "asc" }],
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
      };
      expect(m).toMatchObject({ template: "team.news", organizationId: null });
      return { ...mail, subject: mail.subject.replace(/\u00a0/g, " ") };
    }),
  );
}
const objets = async () => (await annonces()).map((m) => m.subject);

const compte = (
  data: {
    name?: string;
    email?: string;
    isTest?: boolean;
    platformRole?: "ADMIN" | "SUPPORT";
    emailVerified?: boolean;
  } = {},
) =>
  db.user.create({
    data: {
      name: "Camille Martin",
      email: `nouveau.${rid()}@exemple.fr`,
      emailVerified: true,
      ...data,
    },
  });
async function organisation(
  user: { id: string; name: string; email: string },
  acquisition: Parameters<typeof createOrganization>[2] = null,
) {
  const name = `Le club ${rid()}`;
  const org = await createOrganization(
    user.id,
    {
      name,
      subdomain: `club-${rid()}`,
      country: "FR",
      type: "COMPANY",
    } as never,
    acquisition,
  );
  const ctx = {
    ...(await findOrgContext(user.id, org.slug))!,
    user: { id: user.id, name: user.name, email: user.email },
  };
  return { org, ctx, name };
}
const essentials = (title: string) => ({
  title,
  startsAtLocal: "2027-09-17T20:00",
  endsAtLocal: "2027-09-18T01:00",
  timezone: "Europe/Paris",
  locationType: "PHYSICAL" as const,
  locationName: "Salle des fêtes",
  city: "Tours",
  country: "FR",
});
const reglages = (title: string) => ({
  ...essentials(title),
  maxTicketsPerOrder: 10,
  visibility: "PUBLIC" as const,
  refundPolicy: "ON_REQUEST" as const,
  resaleEnabled: false,
  resaleCutoffMinutes: 120,
  showResaleSection: false,
});
const tarif = (price: string) => ({ name: "Entrée", price, quantity: 100 });

describe("RG-ADM-05 : chaque nouveauté annoncée aux administrateurs, une seule fois", () => {
  beforeAll(async () => {
    admin = (await compte({ platformRole: "ADMIN" })).email;
  });
  beforeEach(async () => {
    // rien de ce que les autres tests ont créé ; sans migration (intégration continue), la ligne n'est pas encore posée
    const seenUntil = new Date();
    await db.teamNewsCursor.upsert({
      where: { id: 1 },
      create: { seenUntil },
      update: { seenUntil },
    });
    await new Promise((r) => setTimeout(r, 5));
  });

  it("une inscription par la création rapide fait un seul e-mail, après 20 secondes, jamais deux", async () => {
    const { cookie, email } = await signedIn();
    const titre = `Concert ${rid()}`;
    const res = await creer.POST(
      new Request(`${APP}/api/start/creer`, {
        method: "POST",
        headers: { ...browserHeaders(SITE, "fr"), cookie },
        body: JSON.stringify({
          titre,
          date: "2027-05-08",
          heure: null,
          lieu: null,
          prixCentimes: 1250,
        }),
      }),
    );
    expect(res.status).toBe(200);
    // tout de suite : la personne est peut-être encore en train de créer
    expect(await annonces(new Date())).toEqual([]);

    const [mail, ...rest] = await annonces();
    expect(rest).toEqual([]);
    expect(mail!.subject).toBe(`Nouvel événement : ${titre}`);
    const text = mail!.text.replace(/[\u00a0\u202f]/g, " ");
    // sans nom, l'adresse le remplace
    expect(text).toContain(
      `${email} vient de créer un compte, une organisation et un événement.`,
    );
    expect(text).toContain("Samedi 8 mai 2027, Lieu à préciser");
    expect(text).toContain("Prix : 12,50 €");
    expect(text).toContain("Nom à confirmer");
    expect(text).toContain("Inscription : Code par e-mail");
    expect(text).toContain("Origine : Inconnue");
    const org = await db.organization.findFirstOrThrow({
      where: { members: { some: { user: { email } } } },
    });
    expect(mail!.html).toContain(`/admin/organisations/${org.id}"`);
    expect(await objets()).toEqual([]);
  });

  it("un compte, puis son organisation, puis son événement et sa copie : un e-mail chacun, avec l'origine", async () => {
    const user = await compte();
    const [account] = await annonces();
    expect(account!.subject).toBe("Nouveau compte sur Evoly");
    expect(account!.text).toContain(user.email);
    expect(account!.html).toContain("/admin/comptes");

    const { ctx, name } = await organisation(
      user,
      acquisitionFromVisit({
        url: "https://evoly.me/?utm_source=chatgpt.com",
        referrer: "",
        baseDomain: "evoly.me",
        adsAllowed: false,
      }),
    );
    const [organization] = await annonces();
    expect(organization!.subject).toBe(`Nouvelle organisation : ${name}`);
    expect(organization!.text).toContain("Origine : chatgpt.com");
    expect(organization!.text).not.toContain("Inscription");

    const event = await createEvent(ctx, essentials("Bal"), tarif("0"));
    const [first] = await annonces();
    expect(first!.subject).toBe("Nouvel événement : Bal");
    expect(first!.text).toContain("Vendredi 17 septembre 2027, 20:00");
    expect(first!.text).toContain("Salle des fêtes, Tours");
    expect(first!.text).toContain("Prix : Gratuit");
    await duplicateEvent(ctx, event.id);
    expect(await objets()).toEqual(["Nouvel événement : Bal (copie)"]);
  });

  it("deux événements d'un coup : le compte et l'organisation sont dits avec le premier seulement", async () => {
    const user = await compte();
    const { ctx } = await organisation(user);
    const paying = await createEvent(ctx, essentials("Un"), tarif("8"));
    await db.ticketType.create({
      data: {
        eventId: paying.id,
        name: "Soutien",
        priceMinor: 1500,
        currency: "EUR",
      },
    });
    await createEvent(ctx, essentials("Deux"), null);
    const mails = await annonces();
    expect(mails.map((m) => m.subject)).toEqual([
      "Nouvel événement : Un",
      "Nouvel événement : Deux",
    ]);
    const [un, deux] = mails.map((m) => m.text.replace(/[\u00a0\u202f]/g, " "));
    expect(un).toContain("un compte, une organisation et un événement.");
    expect(un).toContain("Prix : De 8 € à 15 €");
    expect(deux).toContain("Camille Martin vient de créer un événement.");
    expect(deux).toContain("Prix : Aucun tarif");
  });

  it("l'événement d'un collègue : l'organisation reste à la personne qui l'a créée", async () => {
    const owner = await compte({ name: "Dominique Petit" });
    const colleague = await compte();
    const { ctx, name } = await organisation(owner);
    await createEvent(
      { ...ctx, user: { ...ctx.user, id: colleague.id } },
      {
        ...essentials("Répétition"),
        locationType: "ONLINE" as const,
        onlineUrl: "https://exemple.fr/direct",
      },
      null,
    );
    const mails = await annonces();
    expect(mails.map((m) => m.subject)).toEqual([
      "Nouvel événement : Répétition",
      `Nouvelle organisation : ${name}`,
    ]);
    expect(mails[0]!.text).toContain(
      "Camille Martin vient de créer un compte et un événement.",
    );
    expect(mails[0]!.text).toContain("En ligne");
    expect(mails[1]!.text).toContain(
      "Dominique Petit vient de créer un compte et une organisation.",
    );
  });

  it("publié, programmé, puis la première vente, et elle seule", async () => {
    const { ctx, name } = await organisation(await compte());
    const event = await createEvent(ctx, essentials("Soirée"), tarif("0"));
    await updateEventSettings(ctx, event.id, reglages("Soirée"));
    const later = await createEvent(ctx, essentials("Plus tard"), tarif("0"));
    await updateEventSettings(ctx, later.id, reglages("Plus tard"));
    await annonces();

    await publishEvent(ctx, event.id);
    await publishOrSave(ctx, later.id, {
      publishLocal: "2027-09-01T10:00",
      mode: "HIDDEN",
      teaserText: null,
    });
    expect((await objets()).sort()).toEqual([
      "Publication programmée : Plus tard",
      "Événement publié : Soirée",
    ]);

    const ticketTypeId = (
      await db.ticketType.findFirstOrThrow({ where: { eventId: event.id } })
    ).id;
    const buy = async (quantity: number) => {
      const r = await reserveOrder({
        eventId: event.id,
        lines: [{ ticketTypeId, quantity }],
        locale: "fr",
      });
      await submitBuyer(r.token, {
        firstName: "Daan",
        lastName: "Peeters",
        email: `acheteur.${rid()}@exemple.fr`,
        marketingOptIn: false,
      });
      return db.order.findFirstOrThrow({
        where: { eventId: event.id },
        orderBy: { createdAt: "desc" },
      });
    };
    // un billet offert n'est pas une vente
    const offert = await buy(1);
    await db.order.update({
      where: { id: offert.id },
      data: { source: "COMPLIMENTARY" },
    });
    expect(await objets()).toEqual([]);

    await buy(2);
    const [sale] = await annonces();
    expect(sale!.subject).toBe("Première vente : Soirée");
    expect(sale!.text).toContain(`${name} vient de faire sa première vente.`);
    expect(sale!.text).toContain("Vente : 2 billets gratuits");
    // jamais une donnée de l'acheteur
    expect(sale!.html).not.toMatch(/Peeters|acheteur/);
    const paid = await buy(1);
    expect(await objets()).toEqual([]);

    // une vente payante, puis des options seules, dites en euros
    const montant = async (tickets: number) => {
      await db.order.updateMany({
        where: { eventId: event.id, id: { not: paid.id } },
        data: { source: "IMPORT" },
      });
      await db.order.update({
        where: { id: paid.id },
        data: {
          subtotalMinor: 1250,
          totalMinor: 1250,
          paidAt: new Date(Date.now() + 25_000),
        },
      });
      if (tickets === 0)
        await db.ticket.deleteMany({ where: { orderId: paid.id } });
      await db.teamNewsCursor.update({
        where: { id: 1 },
        data: { seenUntil: new Date() },
      });
      const [m] = await annonces(new Date(Date.now() + 60_000));
      return m!.text.replace(/[\u00a0\u202f]/g, " ");
    };
    expect(await montant(1)).toContain("Vente : 1 billet, 12,50 €");
    expect(await montant(0)).toContain("Vente : 12,50 €");
  });

  it("une personne invitée dans une équipe : son compte dit par qui", async () => {
    const { ctx, name } = await organisation(await compte());
    const role = await db.role.findFirstOrThrow({
      where: { systemKey: "ADMIN" },
    });
    const email = `invitation.${rid()}@exemple.fr`;
    await inviteMember(ctx, email, role.id);
    await annonces();
    await compte({ email });
    const [mail] = await annonces();
    expect(mail!.subject).toBe("Nouveau compte sur Evoly");
    expect(mail!.text.replace(/\u00a0/g, " ")).toContain(
      `Invitation : ${name}`,
    );
  });

  it("comptes de test et de l'équipe : rien (RG-RGPD-07) ; seuls les administrateurs vérifiés reçoivent", async () => {
    const support = await compte({ platformRole: "SUPPORT" });
    const unverified = await compte({
      platformRole: "ADMIN",
      emailVerified: false,
    });
    const essai = await compte({ isTest: true });
    const { ctx } = await organisation(essai);
    await createEvent(ctx, essentials("Essai"), null);
    expect(await objets()).toEqual([]);
    await compte();
    expect(await objets()).toEqual(["Nouveau compte sur Evoly"]);
    expect(
      await db.emailMessage.count({
        where: { toEmail: { in: [support.email, unverified.email] } },
      }),
    ).toBe(0);
  });

  it("deux exécutions qui se croisent : une seule annonce ; une vague : un seul e-mail avec les nombres", async () => {
    await compte();
    const now = new Date(Date.now() + 20_001);
    const runs = await Promise.all([sendTeamNews(now), sendTeamNews(now)]);
    expect(runs.map((r) => r.news).sort()).toEqual([0, 1]);

    await db.teamNewsCursor.update({
      where: { id: 1 },
      data: { seenUntil: new Date() },
    });
    await new Promise((r) => setTimeout(r, 5));
    for (let n = 0; n < 10; n++) await compte();
    await createEvent(
      (await organisation(await compte())).ctx,
      essentials("Le onzième"),
      null,
    );
    const [mail, ...rest] = await annonces();
    expect(rest).toEqual([]);
    expect(mail!.subject).toBe("11 nouveautés d’un coup");
    const text = mail!.text.replace(/\u00a0/g, " ");
    expect(text).toContain("Comptes créés : 11");
    expect(text).toContain("Organisations créées : 1");
    expect(text).toContain("Événements créés : 1");
  });

  it("un envoi en échec est gardé, puis renvoyé par la tâche des e-mails (RG-ARC-06)", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await compte();
    // une panne pour chaque administrateur de la base, ceux des autres tests compris
    emailTestHooks.failNext = await db.user.count({
      where: { platformRole: "ADMIN", emailVerified: true, deletedAt: null },
    });
    expect(await sendTeamNews(new Date(Date.now() + 20_001))).toEqual({
      news: 1,
      sent: 0,
    });
    expect(err).toHaveBeenCalledWith(
      "nouveauté non envoyée",
      expect.anything(),
    );
    err.mockRestore();
    const last = () =>
      db.emailMessage.findFirstOrThrow({
        where: { toEmail: admin },
        orderBy: { queuedAt: "desc" },
      });
    expect(await last()).toMatchObject({
      status: "FAILED",
      template: "team.news",
    });
    await retryFailedEmails(new Date(Date.now() + 6 * 60_000));
    expect(await last()).toMatchObject({ status: "SENT", retryPayload: null });
  });

  it("part avec la publication programmée, chaque minute ; sans sa ligne, la tâche repart de maintenant", async () => {
    await db.teamNewsCursor.deleteMany();
    await compte();
    const res = await cron.GET(
      new Request(`${APP}/api/cron/publications`, {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect((await res.json()).teamNews).toEqual({ news: 0, sent: 0 });
    expect(await db.teamNewsCursor.findMany()).toMatchObject([{ id: 1 }]);
  });
});
