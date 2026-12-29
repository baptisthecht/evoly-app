import "server-only";
import { venueShort } from "@evoly/core";
import type { Prisma } from "@evoly/db";
import { formatEventWhen, formatMoney } from "@evoly/i18n";
import { findCountry } from "@/lib/countries";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { safeError } from "@/lib/redact";
import { storedAcquisition } from "./acquisitionReport";
import { EVOLY_REPLY_TO } from "./email/kit";
import { sendEmail } from "./email/send";
import {
  type NewsStep,
  type TeamNews,
  teamNewsDigestEmail,
  teamNewsEmail,
} from "./email/teamMails";
import type { RenderedEmail } from "./email/templates";
import { signUpMethodName } from "./platform";
import { isTestAccount, TEST_ACCOUNT } from "./productAnalytics";

/*
 * RG-ADM-05 : les administrateurs d'Evoly apprennent par e-mail, en une minute environ, chaque compte, organisation et
 * événement créé, chaque publication et chaque première vente. Tout se lit dans la base, chaque minute : aucune création
 * n'attend cet e-mail ni ne peut échouer à cause de lui.
 */

/** Le temps de finir : la création rapide fait le compte, puis l'organisation et l'événement à la requête suivante. */
const SETTLE_MS = 20_000;
/** Au-delà en une seule fois, un seul e-mail avec les nombres : une vague de robots ne remplit pas la boîte de l'équipe. */
const MAX_MAILS = 10;

const PERSON = {
  id: true,
  name: true,
  email: true,
  ...TEST_ACCOUNT,
  accounts: {
    select: { providerId: true },
    orderBy: { createdAt: "asc" },
    take: 1,
  },
} satisfies Prisma.UserSelect;
const ORGANIZATION = {
  id: true,
  name: true,
  namePending: true,
  country: true,
  acquisition: true,
  members: {
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
    select: { user: { select: PERSON } },
    take: 1,
  },
} satisfies Prisma.OrganizationSelect;
const EVENT = {
  id: true,
  title: true,
  startsAt: true,
  startTimePending: true,
  timezone: true,
  locationType: true,
  locationName: true,
  city: true,
  currency: true,
  createdAt: true,
  publishedAt: true,
  publishAt: true,
  ticketTypes: {
    where: { status: { not: "ARCHIVED" } },
    select: { priceMinor: true },
  },
  createdBy: { select: PERSON },
  organization: { select: ORGANIZATION },
} satisfies Prisma.EventSelect;

type Person = Prisma.UserGetPayload<{ select: typeof PERSON }>;
type Organization = Prisma.OrganizationGetPayload<{
  select: typeof ORGANIZATION;
}>;
type Event = Prisma.EventGetPayload<{ select: typeof EVENT }>;
type Sale = Awaited<ReturnType<typeof firstSales>>[number];
type Window = { gt: Date; lte: Date };

/** Ce qu'une même personne vient de faire, tel qu'il est dans la base. */
interface News {
  steps: NewsStep[];
  person: Person | null;
  organization?: Organization;
  event?: Event;
  sale?: Sale;
}

/** Une vraie vente, en ligne ou sur place : ni billet offert, ni importé, ni revendu. */
const SOLD = {
  source: { in: ["ONLINE", "BOX_OFFICE"] },
  status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
} satisfies Prisma.OrderWhereInput;

/** Les organisations qui viennent de vendre pour la première fois, avec cette première commande. */
async function firstSales(at: Window) {
  const selling = await db.order.groupBy({
    by: ["organizationId"],
    where: { ...SOLD, paidAt: at },
  });
  if (selling.length === 0) return [];
  const before = await db.order.groupBy({
    by: ["organizationId"],
    where: {
      ...SOLD,
      paidAt: { lte: at.gt },
      organizationId: { in: selling.map((o) => o.organizationId) },
    },
  });
  const known = new Set(before.map((o) => o.organizationId));
  return db.order.findMany({
    where: {
      ...SOLD,
      paidAt: at,
      organizationId: {
        in: selling.map((o) => o.organizationId).filter((id) => !known.has(id)),
      },
    },
    orderBy: [{ paidAt: "asc" }, { id: "asc" }],
    distinct: ["organizationId"],
    select: {
      eventId: true,
      totalMinor: true,
      currency: true,
      _count: { select: { tickets: true } },
    },
  });
}

/**
 * Ce qui s'est passé entre deux instants, sans les comptes de test (RG-RGPD-07). Une nouvelle par événement ; le compte et
 * l'organisation nés en même temps que lui sont dits avec le premier, jamais une deuxième fois.
 */
async function newsBetween(at: Window): Promise<News[]> {
  const oldest = [{ createdAt: "asc" }, { id: "asc" }] as const;
  const sales = await firstSales(at);
  const [users, organizations, events] = await Promise.all([
    db.user.findMany({
      where: { createdAt: at, deletedAt: null },
      orderBy: [...oldest],
      select: PERSON,
    }),
    db.organization.findMany({
      where: { createdAt: at, deletedAt: null },
      orderBy: [...oldest],
      select: ORGANIZATION,
    }),
    db.event.findMany({
      where: {
        deletedAt: null,
        organization: { deletedAt: null },
        OR: [
          { createdAt: at },
          { publishedAt: at },
          { id: { in: sales.map((s) => s.eventId) } },
        ],
      },
      orderBy: [...oldest],
      select: EVENT,
    }),
  ]);
  const accounts = new Map(users.map((u) => [u.id, u]));
  const fresh = new Map(organizations.map((o) => [o.id, o]));
  const within = (d: Date | null) => !!d && d > at.gt && d <= at.lte;
  /** Le compte et l'organisation, une seule fois ; l'organisation seulement avec la personne qui l'a créée. */
  const born = (person: Person | null, organization?: Organization) => {
    const steps: NewsStep[] = [];
    if (person && accounts.delete(person.id)) steps.push("account");
    if (
      organization &&
      creatorOf(organization)?.id === person?.id &&
      fresh.delete(organization.id)
    )
      steps.push("organization");
    return steps;
  };
  const news: News[] = [];
  for (const event of events) {
    const { organization } = event;
    const person = event.createdBy ?? creatorOf(organization);
    const sale = sales.find((s) => s.eventId === event.id);
    const steps = born(person, organization);
    if (within(event.createdAt)) steps.push("event");
    if (within(event.publishedAt))
      steps.push(
        event.publishAt && event.publishAt > at.lte ? "scheduled" : "published",
      );
    if (sale) steps.push("sale");
    news.push({ steps, person, organization, event, sale });
  }
  for (const organization of [...fresh.values()]) {
    const person = creatorOf(organization);
    news.push({ steps: born(person, organization), person, organization });
  }
  for (const person of [...accounts.values()])
    news.push({ steps: ["account"], person });
  return news.filter((n) => !n.person || !isTestAccount(n.person));
}

const creatorOf = (o: Organization) => o.members[0]?.user ?? null;

const money = (minor: number, currency: string) =>
  formatMoney(minor, currency, "fr", { trimZeroCents: true });

/** « 12 € », « De 8 € à 15 € », « Gratuit », ou « Aucun tarif » tant que l'événement n'en a pas. */
function priceOf({ ticketTypes, currency }: Event): string {
  if (ticketTypes.length === 0) return "Aucun tarif";
  const prices = ticketTypes.map((t) => t.priceMinor);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (max === 0) return "Gratuit";
  return min === max
    ? money(min, currency)
    : `De ${money(min, currency)} à ${money(max, currency)}`;
}

/** « 2 billets, 24 € », « 1 billet gratuit » ; une commande d'options seules n'a que son montant. */
function saleOf({ totalMinor, currency, _count: { tickets } }: Sale): string {
  const many = tickets > 1 ? "s" : "";
  if (totalMinor === 0) return `${tickets} billet${many} gratuit${many}`;
  const amount = money(totalMinor, currency);
  return tickets > 0 ? `${tickets} billet${many}, ${amount}` : amount;
}

/** L'organisation qui a invité cette adresse, pour un compte seul : la personne rejoint une équipe. */
async function invitedBy(email: string): Promise<string | null> {
  const invitation = await db.invitation.findFirst({
    where: { email: email.toLowerCase() },
    orderBy: { createdAt: "desc" },
    select: { organization: { select: { name: true } } },
  });
  return invitation?.organization.name ?? null;
}

async function describe(
  { steps, person, organization: o, event: e, sale }: News,
  admin: string,
): Promise<TeamNews> {
  const from = o && storedAcquisition(o.acquisition);
  return {
    steps,
    account: person && {
      // un compte créé sans nom porte son adresse
      name: person.name && !person.name.includes("@") ? person.name : null,
      email: person.email,
      method: steps.includes("account")
        ? signUpMethodName(person.accounts[0]?.providerId)
        : null,
      invitedBy: o ? null : await invitedBy(person.email),
    },
    organization: o
      ? {
          name: o.name,
          namePending: o.namePending,
          country: findCountry(o.country)?.name.fr ?? o.country,
          // les mots de la page Acquisition, où la même ligne se retrouve
          origin: from
            ? [from.source, from.medium === "none" ? null : from.medium]
                .concat(from.campaign)
                .filter(Boolean)
                .join(", ")
            : null,
        }
      : null,
    event: e
      ? {
          title: e.title,
          when: formatEventWhen(
            e.startsAt,
            e.timezone,
            "fr",
            e.startTimePending,
          ),
          where:
            e.locationType === "ONLINE"
              ? "En ligne"
              : (venueShort(e) ?? "Lieu à préciser"),
          price: priceOf(e),
        }
      : null,
    sale: sale ? saleOf(sale) : null,
    url: o ? `${admin}/organisations/${o.id}` : `${admin}/comptes`,
  };
}

/**
 * Tâche planifiée (chaque minute, avec la publication programmée) : un e-mail aux administrateurs pour chaque nouveauté
 * depuis la dernière fois. La fenêtre est prise une seule fois, même si deux exécutions se croisent ; un envoi en échec est
 * gardé et renvoyé par la tâche des e-mails (RG-ARC-06).
 */
export async function sendTeamNews(now = new Date()) {
  const until = new Date(now.getTime() - SETTLE_MS);
  // la migration a posé la ligne ; sans elle, on part de maintenant, sans annoncer ce qui existe déjà
  const { seenUntil } = await db.teamNewsCursor.upsert({
    where: { id: 1 },
    create: { seenUntil: until },
    update: {},
  });
  if (until <= seenUntil) return { news: 0, sent: 0 };
  const news = await newsBetween({ gt: seenUntil, lte: until });
  const { count } = await db.teamNewsCursor.updateMany({
    where: { id: 1, seenUntil },
    data: { seenUntil: until },
  });
  if (count === 0 || news.length === 0) return { news: 0, sent: 0 };

  const team = await db.user.findMany({
    where: { platformRole: "ADMIN", emailVerified: true, deletedAt: null },
    select: { email: true },
  });
  const admin = `${env().NEXT_PUBLIC_APP_URL}/admin`;
  let sent = 0;
  const tell = async (mail: RenderedEmail) => {
    for (const { email } of team)
      await sendEmail({
        to: email,
        ...mail,
        category: "SERVICE",
        template: "team.news",
        locale: "fr",
        replyTo: EVOLY_REPLY_TO,
      }).then(
        () => (sent += 1),
        (err) => console.error("nouveauté non envoyée", safeError(err)),
      );
  };
  if (news.length > MAX_MAILS) {
    const count = (step: NewsStep) =>
      news.filter((n) => n.steps.includes(step)).length;
    await tell(
      teamNewsDigestEmail({
        total: news.length,
        accounts: count("account"),
        organizations: count("organization"),
        events: count("event"),
        url: `${admin}/comptes`,
      }),
    );
  } else
    for (const n of news) await tell(teamNewsEmail(await describe(n, admin)));
  return { news: news.length, sent };
}
