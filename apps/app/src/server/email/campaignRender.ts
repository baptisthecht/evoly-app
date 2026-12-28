import "server-only";
import { applyMergeTags, joinLicences, type EmailDoc } from "@evoly/core";
import { formatEventWhen, type Locale } from "@evoly/i18n";
import type { EmailBrand } from "./brand";
import { titledContent } from "./eventMails";
import { type DocEventCard, footer, mailText } from "./kit";
import { mailBrand, renderEmail } from "./mail";
import type { MailBlock } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails marketing d'un organisateur, à sa marque (RG-BRD-02) : les campagnes (section 9.18, modèles `campaign` et
 * `campaign.test`) et les e-mails automatiques d'un événement (US-MKT-02 et dernières places, `automation.marketing`).
 * Le contenu vient de l'éditeur visuel ; le pied obligatoire porte la désinscription et l'adresse de l'organisateur
 * (RG-MKT-02). Maquette validée : `UIUX/emails.html` (« Rappels et campagnes »).
 */

export interface CampaignEventCard {
  title: string;
  startsAt: Date;
  timezone: string;
  place: string;
  url: string;
  coverImageUrl: string | null;
  /** Licence d'un producteur invité (RG-EVT-17). */
  producerLicence?: string | null;
}

/** Un e-mail automatique d'un événement, rendu comme une campagne avec l'événement dans l'en-tête. */
export interface CampaignAutomation {
  type: "POST_EVENT" | "LAST_TICKETS";
  /** L'événement de l'e-mail (l'événement passé, ou celui qui se remplit). */
  event: {
    title: string;
    startsAt: Date;
    timezone: string;
    place: string | null;
    producerLicence?: string | null;
  };
  /** Dernières places : la page de l'événement, derrière « Réserver ma place ». */
  url?: string | null;
  /** La couleur de l'événement, qui passe avant celle de la marque. */
  color?: string | null;
  /** L'image de l'événement, assombrie pour l'en-tête (`eventImage` de `cover.ts`). */
  image?: { dark: string } | null;
}

/**
 * Une campagne (ou un e-mail automatique) : l'objet et l'aperçu avec le prénom, le titre qui ouvre le contenu dans
 * l'en-tête (sinon l'objet, ou le titre de l'e-mail automatique), le contenu, ses cartes d'événement, puis le pied.
 */
export function renderCampaign(o: {
  subject: string;
  previewText?: string | null;
  doc: EmailDoc;
  brand: EmailBrand;
  organizationName: string;
  organizationAddress: string;
  /** Licences de spectacle de l'organisation (RG-ORG-09). */
  organizationLicences?: string | null;
  firstName?: string | null;
  locale: Locale;
  unsubscribeUrl: string;
  events: Map<string, CampaignEventCard>;
  automation?: CampaignAutomation | null;
}): RenderedEmail {
  const x = mailText(o.locale);
  const a = o.automation ?? null;
  const tag = (s: string) => applyMergeTags(s, { firstName: o.firstName });
  const events = new Map<string, DocEventCard>(
    [...o.events].map(([id, e]) => [
      id,
      {
        name: e.title,
        when: formatEventWhen(e.startsAt, e.timezone, o.locale),
        where: e.place,
        href: e.url,
        cover: e.coverImageUrl,
      },
    ]),
  );
  const { title, blocks } = titledContent(o.doc, {
    firstName: o.firstName,
    events,
    cardCta: x.t(a ? "automation.cardCta" : "campaign.cardCta"),
  });
  /* Dernières places : l'événement est dans l'en-tête ; un bouton suffit pour réserver. */
  const book: MailBlock[] =
    a?.type === "LAST_TICKETS" && a.url
      ? [
          {
            t: "btn",
            label: x.t("automation.LAST_TICKETS.cta"),
            href: a.url,
          },
        ]
      : [];
  /* L'aperçu d'un e-mail automatique : après l'événement, la prochaine date s'il y en a une. */
  const preheader = o.previewText
    ? tag(o.previewText)
    : a
      ? x.t(
          a.type === "POST_EVENT" && !blocks.some((b) => b.t === "card")
            ? "automation.POST_EVENT.preheaderAlone"
            : "automation." + a.type + ".preheader",
        )
      : undefined;
  return renderEmail({
    lang: o.locale,
    subject: tag(o.subject),
    preheader,
    brand: mailBrand(o.brand, {
      organizationName: o.organizationName,
      eventColor: a?.color,
    }),
    image: a?.image ?? null,
    event: a
      ? {
          name: a.event.title,
          lines: [
            formatEventWhen(a.event.startsAt, a.event.timezone, o.locale),
            ...(a.event.place ? [a.event.place] : []),
          ],
        }
      : null,
    blocks: [
      {
        t: "title",
        text:
          title ??
          (a ? x.t("automation." + a.type + ".title") : tag(o.subject)),
      },
      ...blocks,
      ...book,
    ],
    footer: footer(x, "marketing", {
      organization: o.organizationName,
      address: o.organizationAddress || null,
      // avec celles des producteurs invités des événements annoncés
      licence: joinLicences(
        o.organizationLicences,
        a?.event.producerLicence,
        ...[...o.events.values()].map((e) => e.producerLicence),
      ),
      unsubscribeUrl: o.unsubscribeUrl,
      mention: o.brand.showPoweredBy,
    }),
  });
}
