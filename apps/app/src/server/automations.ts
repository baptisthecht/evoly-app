import "server-only";
import {
  CoreError,
  effectiveEnd,
  effectivePlan,
  eventCapacity,
  hasFeature,
  lastSeatsReached,
  postEventDue,
  postEventSendAt,
  remainingDailyQuota,
  reminderDue,
  reminderSendAt,
  utcToZonedLocal,
  zonedLocalToUtc,
  type ReminderType,
  blocksToEmailDoc,
  emailDocIsEmpty,
  toEmailDoc,
  validateEmailDoc,
  type EmailDoc,
} from "@evoly/core";
import { type Locale, toLocale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { audit } from "./audit";
import { orderAccessToken } from "./checkout";
import type { OrgContext } from "./context";
import { emailBrandFor } from "./email/brand";
import type { CampaignAutomation } from "./email/campaignRender";
import { eventImage } from "./email/cover";
import { eventFacts, eventPlace, reminderEmail } from "./email/eventMails";
import { sendEmail } from "./email/send";
import { getPlans } from "./plans";
import {
  mayReceive,
  oneClickUnsubscribeUrl,
  unsubscribeUrl,
} from "./unsubscribe";
import type { Prisma } from "@evoly/db";
import {
  campaignBase,
  draftWarnings,
  eventCards,
  renderCampaignDraft,
  renderWithBase,
} from "./campaigns";
import { sanitizeEmailHtml } from "./email/sanitize";
import { eventPublicUrl, organizationPublicUrl } from "./urls";
import { publiclyVisible } from "./publication";
import { safeError } from "@/lib/redact";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";

export const REMINDERS: ReminderType[] = [
  "REMINDER_J7",
  "REMINDER_J1",
  "REMINDER_J0",
];

/** Rappels d'un événement, créés à la première lecture, activés par défaut (section 9.18). */
export async function eventReminders(eventId: string) {
  const existing = await db.emailAutomation.findMany({
    where: { eventId, type: { in: REMINDERS } },
  });
  const missing = REMINDERS.filter((t) => !existing.some((a) => a.type === t));
  if (missing.length)
    await db.emailAutomation.createMany({
      data: missing.map((type) => ({
        eventId,
        type,
        enabled: true,
        subject: "",
        content: {},
      })),
      skipDuplicates: true,
    });
  return db.emailAutomation.findMany({
    where: { eventId, type: { in: REMINDERS } },
    orderBy: { type: "asc" },
  });
}

export async function setReminderEnabled(
  ctx: OrgContext,
  eventId: string,
  type: ReminderType,
  enabled: boolean,
) {
  if (!hasFeature(ctx.features, "EMAIL_MARKETING"))
    throw new CoreError("PRO_REQUIRED");
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId: ctx.organization.id },
    select: { id: true },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  await eventReminders(event.id);
  await db.emailAutomation.update({
    where: { eventId_type: { eventId: event.id, type } },
    data: { enabled },
  });
  await audit({
    action: "automation.toggled",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: event.id,
    metadata: { type, enabled },
  });
}

/**
 * US-MKT-01 : envoi des rappels dus (tâche toutes les 15 minutes). Un e-mail par commande avec au moins un billet valide ;
 * jamais deux fois ; jamais pour un événement annulé ou commencé (RG-MKT-06) ; désinscription de l'événement respectée.
 */
export async function runDueReminders(now = new Date()): Promise<number> {
  const events = await db.event.findMany({
    where: {
      deletedAt: null,
      status: { notIn: ["DRAFT", "CANCELLED", "ARCHIVED"] },
      startsAt: { gt: now, lt: new Date(now.getTime() + 8 * 86_400_000) },
      organization: { status: "ACTIVE" },
    },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          subdomain: true,
          slug: true,
          addressLine1: true,
          postalCode: true,
          city: true,
          subscription: { select: PLAN_SUBSCRIPTION_SELECT },
        },
      },
    },
  });
  const plans = await getPlans();
  let sent = 0;
  for (const event of events) {
    if (
      !hasFeature(
        plans[effectivePlan(event.organization.subscription, now)].features,
        "EMAIL_MARKETING",
      )
    )
      continue;
    for (const automation of await eventReminders(event.id)) {
      if (!automation.enabled) continue;
      const sendAt = reminderSendAt(
        event.startsAt,
        event.timezone,
        automation.type as ReminderType,
      );
      if (
        !reminderDue(sendAt, event.startsAt, now) ||
        (automation.lastRunAt && automation.lastRunAt >= sendAt)
      )
        continue;
      await db.emailAutomation.update({
        where: { id: automation.id },
        data: { lastRunAt: now },
      });
      const orders = await db.order.findMany({
        where: {
          eventId: event.id,
          status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
          tickets: { some: { status: "VALID" } },
        },
        select: {
          id: true,
          buyerEmail: true,
          buyerFirstName: true,
          buyerLocale: true,
          contactId: true,
          accessTokenVersion: true,
          _count: { select: { tickets: { where: { status: "VALID" } } } },
        },
      });
      const brand = await emailBrandFor(event.organizationId, event.id);
      const siteBase = organizationPublicUrl(
        event.organization.subdomain ?? event.organization.slug,
      );
      for (const o of orders) {
        if (
          await db.emailMessage.findFirst({
            where: { automationId: automation.id, orderId: o.id },
            select: { id: true },
          })
        )
          continue;
        if (
          !(await mayReceive(
            o.buyerEmail,
            "SERVICE",
            event.organizationId,
            event.id,
          ))
        )
          continue;
        const locale = toLocale(o.buyerLocale); // langue de l'acheteur : les rappels existent dans les 7 langues
        const facts = eventFacts(event, locale);
        const mail = reminderEmail({
          brand,
          custom: event.reminderEmailContent,
          locale,
          type: automation.type as ReminderType,
          organizationName: event.organization.name,
          organizationAddress: [
            event.organization.addressLine1,
            [event.organization.postalCode, event.organization.city]
              .filter(Boolean)
              .join(" "),
          ]
            .filter(Boolean)
            .join(", "),
          firstName: o.buyerFirstName,
          eventTitle: event.title,
          eventColor: facts.eventColor,
          image: eventImage(event),
          when: facts.when,
          where: facts.where,
          // les rappels vont aux détenteurs de billets : le lien d'un événement en ligne y figure, comme dans « Vos billets »
          online: event.locationType !== "PHYSICAL" ? event.onlineUrl : null,
          tickets: o._count.tickets,
          ticketsUrl: `${siteBase}/billets/${orderAccessToken(o.id, o.accessTokenVersion)}`,
          unsubscribeEventUrl: unsubscribeUrl(
            o.buyerEmail,
            event.organizationId,
            event.id,
          ),
        });
        await sendEmail({
          ...mail,
          locale,
          to: o.buyerEmail,
          template: `automation.${automation.type.toLowerCase()}`,
          category: "SERVICE",
          organizationId: event.organizationId,
          orderId: o.id,
          automationId: automation.id,
          contactId: o.contactId ?? undefined,
          fromName: brand.fromName,
          replyTo: brand.replyTo,
          unsubscribeUrl: oneClickUnsubscribeUrl(
            o.buyerEmail,
            event.organizationId,
            event.id,
          ),
        })
          .then(() => (sent += 1))
          .catch((err) =>
            console.error(
              "rappel non envoyé",
              automation.id,
              o.id,
              safeError(err),
            ),
          );
      }
    }
  }
  return sent;
}

export const MARKETING_AUTOMATIONS = ["POST_EVENT", "LAST_TICKETS"] as const;
export type MarketingAutomation = (typeof MARKETING_AUTOMATIONS)[number];

const DEFAULTS: Record<
  Locale,
  Record<
    MarketingAutomation,
    (title: string) => { subject: string; message: string }
  >
> = {
  fr: {
    POST_EVENT: (t) => ({
      subject: `Merci pour votre présence à ${t}`,
      message: `Bonjour {{prenom}},\n\nOn espère vous revoir très vite !`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Dernières places pour ${t}`,
      message: `Bonjour {{prenom}},\n\nIl ne reste que quelques places : réservez vite la vôtre.`,
    }),
  },
  en: {
    POST_EVENT: (t) => ({
      subject: `Thanks for being at ${t}`,
      message: `Hi {{prenom}},\n\nWe hope to see you again soon!`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Last seats for ${t}`,
      message: `Hi {{prenom}},\n\nOnly a few seats are left: book yours now.`,
    }),
  },
  es: {
    POST_EVENT: (t) => ({
      subject: `Gracias por tu asistencia a ${t}`,
      message: `Hola, {{nombre}}:\n\n¡Esperamos volver a verte muy pronto!`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Últimas plazas para ${t}`,
      message: `Hola, {{nombre}}:\n\nSolo quedan unas pocas plazas: reserva la tuya cuanto antes.`,
    }),
  },
  de: {
    POST_EVENT: (t) => ({
      subject: `Danke, dass Sie bei ${t} dabei waren`,
      message: `Hallo {{vorname}},\n\nwir hoffen, Sie bald wiederzusehen!`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Letzte Plätze für ${t}`,
      message: `Hallo {{vorname}},\n\nes sind nur noch wenige Plätze frei: Sichern Sie sich schnell Ihren.`,
    }),
  },
  it: {
    POST_EVENT: (t) => ({
      subject: `Grazie per la tua presenza a ${t}`,
      message: `Ciao {{nome}},\n\nsperiamo di rivederti molto presto!`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Ultimi posti per ${t}`,
      message: `Ciao {{nome}},\n\nrestano solo pochi posti: prenota subito il tuo.`,
    }),
  },
  pt: {
    POST_EVENT: (t) => ({
      subject: `Obrigado pela sua presença em ${t}`,
      message: `Olá {{nome}},\n\nesperamos voltar a vê-lo muito em breve!`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Últimos lugares para ${t}`,
      message: `Olá {{nome}},\n\nrestam poucos lugares: reserve já o seu.`,
    }),
  },
  nl: {
    POST_EVENT: (t) => ({
      subject: `Bedankt voor je komst naar ${t}`,
      message: `Hallo {{voornaam}},\n\nwe hopen je snel terug te zien!`,
    }),
    LAST_TICKETS: (t) => ({
      subject: `Laatste plaatsen voor ${t}`,
      message: `Hallo {{voornaam}},\n\ner zijn nog maar een paar plaatsen: reserveer de jouwe snel.`,
    }),
  },
};

/** Remerciement et dernières places d'un événement, désactivés par défaut (section 9.18). */
export async function eventMarketingAutomations(eventId: string) {
  const event = await db.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { title: true, organization: { select: { locale: true } } },
  });
  const existing = await db.emailAutomation.findMany({
    where: { eventId, type: { in: [...MARKETING_AUTOMATIONS] } },
  });
  const locale = toLocale(event.organization.locale);
  const missing = MARKETING_AUTOMATIONS.filter(
    (t) => !existing.some((a) => a.type === t),
  );
  if (missing.length)
    await db.emailAutomation.createMany({
      data: missing.map((type) => {
        const d = DEFAULTS[locale][type](event.title);
        return {
          eventId,
          type,
          enabled: false,
          subject: d.subject,
          content: { message: d.message },
        };
      }),
      skipDuplicates: true,
    });
  // ordre de déclaration de l'énumération : remerciement, puis dernières places
  return db.emailAutomation.findMany({
    where: { eventId, type: { in: [...MARKETING_AUTOMATIONS] } },
    orderBy: { type: "asc" },
  });
}

export async function saveMarketingAutomation(
  ctx: OrgContext,
  eventId: string,
  type: MarketingAutomation,
  input: { enabled: boolean; subject: string; content: unknown },
) {
  if (!hasFeature(ctx.features, "EMAIL_MARKETING"))
    throw new CoreError("PRO_REQUIRED");
  const doc = validateEmailDoc(input.content, {
    sanitizeHtml: sanitizeEmailHtml,
  }); // document riche, nettoyé
  if (emailDocIsEmpty(doc)) throw new CoreError("CAMPAIGN_CONTENT_INVALID");
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId: ctx.organization.id },
    select: { id: true },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  await eventMarketingAutomations(event.id);
  await db.emailAutomation.update({
    where: { eventId_type: { eventId: event.id, type } },
    data: {
      enabled: input.enabled,
      subject: input.subject.trim(),
      content: doc as unknown as Prisma.InputJsonValue,
    },
  });
  await audit({
    action: "automation.saved",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: event.id,
    metadata: { type, enabled: input.enabled },
  });
}

/** Contenu d'un e-mail automatique : document riche, ou ancien message texte (converti) ; à défaut, le texte de repli. */
export function automationDoc(content: unknown, fallback = ""): EmailDoc {
  const message = (content as { message?: unknown } | null)?.message;
  const doc =
    typeof message === "string"
      ? blocksToEmailDoc([{ type: "text", text: message.trim() }])
      : toEmailDoc(content ?? {}, { sanitizeHtml: sanitizeEmailHtml });
  return emailDocIsEmpty(doc) && fallback
    ? blocksToEmailDoc([{ type: "text", text: fallback }])
    : doc;
}

const withEventCards = (doc: EmailDoc, ids: string[]): EmailDoc => ({
  type: "doc",
  content: [
    ...doc.content,
    ...ids.map((eventId) => ({
      type: "eventCard" as const,
      attrs: { eventId },
    })),
  ],
});

async function marketingQuota(
  organizationId: string,
  timezone: string,
  cap: number,
  now: Date,
) {
  const start = zonedLocalToUtc(
    `${utcToZonedLocal(now, timezone).slice(0, 10)}T00:00`,
    timezone,
  );
  return remainingDailyQuota(
    cap,
    await db.emailMessage.count({
      where: {
        organizationId,
        category: "MARKETING",
        queuedAt: { gte: start },
      },
    }),
  );
}

async function sendAutomation(
  a: { id: string; subject: string; content: unknown },
  organizationId: string,
  blocks: EmailDoc,
  recipients: Array<{
    id: string;
    email: string;
    firstName: string | null;
    locale: string | null;
  }>,
  quota: number,
  eventId: string,
  automation: CampaignAutomation,
) {
  const done = new Set(
    (
      await db.emailMessage.findMany({
        where: { automationId: a.id },
        select: { contactId: true },
      })
    ).map((m) => m.contactId),
  );
  const pending: typeof recipients = [];
  for (const r of recipients)
    if (
      !done.has(r.id) &&
      (await mayReceive(r.email, "MARKETING", organizationId, eventId))
    )
      pending.push(r);
  let sent = 0;
  const campaignLike = {
    organizationId,
    subject: a.subject,
    previewText: null,
    content: blocks,
    automation, // l'événement dans l'en-tête, le titre et l'aperçu de l'e-mail automatique
  };
  const base = pending.length ? await campaignBase(campaignLike) : null; // une fois par automatisation
  for (const r of pending.slice(0, quota)) {
    const { mail, brand } = renderWithBase(base!, campaignLike, r);
    await sendEmail({
      ...mail,
      to: r.email,
      template: "automation.marketing",
      category: "MARKETING",
      organizationId,
      automationId: a.id,
      contactId: r.id,
      fromName: brand.fromName,
      replyTo: brand.replyTo,
      unsubscribeUrl: oneClickUnsubscribeUrl(r.email, organizationId, eventId),
    })
      .then(() => (sent += 1))
      .catch((err) =>
        console.error("automatisation marketing", a.id, r.id, safeError(err)),
      );
  }
  return { sent, complete: pending.length <= quota };
}

/** Ce que l'e-mail automatique prend de l'événement : son en-tête, sa page et l'événement suivant. */
type AutomationEvent = Prisma.EventGetPayload<{
  include: { organization: { select: { slug: true; subdomain: true } } };
}>;

/**
 * L'e-mail automatique tel qu'il part, pour l'envoi comme pour l'aperçu de l'organisateur : le message, l'événement
 * dans l'en-tête et, après l'événement, la carte de l'événement public suivant ; pour les dernières places,
 * « Réserver ma place » mène à sa page (adresse canonique, comme sa carte avant).
 */
async function automationMail(
  e: AutomationEvent,
  type: MarketingAutomation,
  body: EmailDoc,
  now: Date,
): Promise<{ blocks: EmailDoc; automation: CampaignAutomation }> {
  let blocks = body;
  let url: string | null = null;
  if (type === "POST_EVENT") {
    const next = await db.event.findFirst({
      where: {
        organizationId: e.organizationId,
        id: { not: e.id },
        deletedAt: null,
        status: { in: ["PUBLISHED", "SALES_PAUSED"] },
        visibility: "PUBLIC",
        ...publiclyVisible(now),
        startsAt: { gt: now },
      },
      orderBy: { startsAt: "asc" },
      select: { id: true },
    });
    blocks = withEventCards(body, next ? [next.id] : []);
  } else
    url =
      (await eventCards(e.organizationId, [e.id])).get(e.id)?.url ||
      eventPublicUrl(e.organization, e);
  return {
    blocks,
    automation: {
      type,
      event: {
        title: e.title,
        startsAt: e.startsAt,
        timezone: e.timezone,
        place: eventPlace(e),
        producerLicence: e.producerLicence,
      },
      url,
      color: e.accentColor ?? e.primaryColor,
      image: eventImage(e),
    },
  };
}

/**
 * Aperçu d'un e-mail automatique, sans rien enregistrer : le rendu de l'envoi (`automationMail`), adressé à la personne
 * connectée. Le remerciement montre l'événement suivant tel qu'il sera à son heure d'envoi, 2 heures après la fin.
 */
export async function previewMarketingAutomation(
  ctx: OrgContext,
  eventId: string,
  type: MarketingAutomation,
  input: { subject: string; content: unknown },
  now = new Date(),
) {
  const e = await db.event.findFirst({
    where: { id: eventId, organizationId: ctx.organization.id },
    include: { organization: { select: { slug: true, subdomain: true } } },
  });
  if (!e) throw new CoreError("NOT_FOUND");
  const sendAt = postEventSendAt(effectiveEnd(e.startsAt, e.endsAt));
  const at = type === "POST_EVENT" && sendAt > now ? sendAt : now;
  const { blocks, automation } = await automationMail(
    e,
    type,
    automationDoc(input.content, input.subject),
    at,
  );
  const mail = await renderCampaignDraft(
    ctx,
    { subject: input.subject, content: blocks },
    automation,
  );
  // le message rendu est déjà nettoyé : le HTML collé est jugé tel que saisi, comme pour une campagne
  return { ...mail, warnings: draftWarnings(input.content) };
}

/**
 * US-MKT-02 et dernières places : e-mails marketing automatiques (consentement exigé, RG-MKT-01), une fois par contact,
 * dans la limite du plafond quotidien (RG-MKT-07), jamais pour un événement annulé (RG-MKT-06).
 */
export async function runDueMarketingAutomations(
  now = new Date(),
): Promise<number> {
  const plans = await getPlans();
  let total = 0;
  const automations = await db.emailAutomation.findMany({
    where: {
      type: { in: [...MARKETING_AUTOMATIONS] },
      enabled: true,
      lastRunAt: null,
      event: {
        deletedAt: null,
        status: { notIn: ["DRAFT", "CANCELLED", "ARCHIVED"] },
        organization: { status: "ACTIVE" },
      },
    },
    include: {
      event: {
        include: {
          ticketTypes: {
            where: { status: { not: "ARCHIVED" } },
            select: { quantity: true, quantitySold: true },
          },
          organization: {
            select: {
              id: true,
              slug: true,
              subdomain: true,
              timezone: true,
              marketingDailyCap: true,
              subscription: { select: PLAN_SUBSCRIPTION_SELECT },
            },
          },
        },
      },
    },
  });
  for (const a of automations) {
    const e = a.event;
    if (
      !hasFeature(
        plans[effectivePlan(e.organization.subscription, now)].features,
        "EMAIL_MARKETING",
      )
    )
      continue;
    let recipients: Array<{
      id: string;
      email: string;
      firstName: string | null;
      locale: string | null;
    }> = [];
    if (a.type === "POST_EVENT") {
      if (!postEventDue(effectiveEnd(e.startsAt, e.endsAt), now)) continue;
      recipients = await db.contact.findMany({
        where: {
          organizationId: e.organizationId,
          marketingConsent: true,
          unsubscribedAt: null,
          orders: {
            some: {
              eventId: e.id,
              status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
            },
          },
        },
        select: { id: true, email: true, firstName: true, locale: true },
      });
    } else {
      const capacity = eventCapacity(
        e.capacity,
        e.ticketTypes.map((t) => t.quantity),
      );
      const sold = e.ticketTypes.reduce((n, t) => n + t.quantitySold, 0);
      if (e.startsAt <= now || !lastSeatsReached({ capacity, sold })) continue;
      recipients = await db.contact.findMany({
        where: {
          organizationId: e.organizationId,
          marketingConsent: true,
          unsubscribedAt: null,
          orders: {
            none: {
              eventId: e.id,
              status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
            },
          },
        },
        select: { id: true, email: true, firstName: true, locale: true },
      });
    }
    const { blocks, automation } = await automationMail(
      e,
      a.type as MarketingAutomation,
      automationDoc(a.content, a.subject),
      now,
    );
    const quota = await marketingQuota(
      e.organizationId,
      e.organization.timezone,
      e.organization.marketingDailyCap,
      now,
    );
    const { sent, complete } = await sendAutomation(
      a,
      e.organizationId,
      blocks,
      recipients,
      quota,
      e.id,
      automation,
    );
    total += sent;
    if (complete)
      await db.emailAutomation.update({
        where: { id: a.id },
        data: { lastRunAt: now },
      });
  }
  return total;
}
