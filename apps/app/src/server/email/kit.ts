import "server-only";
import {
  applyMergeTags,
  emailDocIsEmpty,
  safeEmailColor,
  toEmailDoc,
  type EmailBlock,
  type EmailDoc,
  type EmailInline,
} from "@evoly/core";
import { EMAIL_MESSAGES, formatEventWhen, type Locale } from "@evoly/i18n";
import { createTranslator } from "next-intl";
import { buyerSiteLink, type BuyerPlace } from "@/lib/siteLinks";
import { ticketCopy } from "../ticketDesign/copy";
import { esc, type MailBlock, type MailLine } from "./render";
import { sanitizeEmailHtml } from "./sanitize";

/*
 * Les outils communs des e-mails du gabarit (nouvelle charte) : les textes de `packages/i18n/emails` dans la langue du
 * destinataire, les liens, les pieds de page et les lignes de l'événement, comme dans la maquette validée
 * (`UIUX/emails.html`).
 */

/** La typographie française de la maquette : espace insécable avant « : ; ! ? » et après « « », dans « 20 h 30 » et
 *  entre un nombre et « h », « € » ou « % » ; espace fine insécable entre les milliers. */
export const frenchSpacing = (s: string) =>
  s
    .replace(/(\d) h (\d\d)/g, "$1\u00a0h\u00a0$2")
    .replace(/(\d) (h|€|%)(?![\wà-ÿ])/g, "$1\u00a0$2")
    .replace(/(\d) (\d{3})(?!\d)/g, "$1\u202f$2")
    .replace(/ ([:;!?»])/g, "\u00a0$1")
    .replace(/« /g, "«\u00a0");

type Values = Record<string, string | number | Date | null | undefined>;

/** Un lien du corps (encre) ou du pied (gris doux), soulignés comme dans la maquette. */
export function link(href: string, html: string, soft = false): string {
  return (
    '<a href="' +
    esc(href) +
    '" class="' +
    (soft ? "es" : "ei") +
    '" style="color:' +
    (soft ? "#55555f" : "#121216") +
    ';text-decoration:underline">' +
    html +
    "</a>"
  );
}

/** Le lien de secours d'un e-mail d'accès : l'adresse entière, qui se coupe n'importe où plutôt que d'élargir
 *  l'e-mail. */
export function fullLink(url: string): string {
  return (
    '<a href="' +
    esc(url) +
    '" class="es" style="color:#55555f;text-decoration:underline;word-break:break-all">' +
    esc(url) +
    "</a>"
  );
}

export interface MailText {
  locale: Locale;
  /** Le texte seul : objet, aperçu, titre, montants. */
  t(key: string, values?: Values): string;
  /**
   * Le texte en HTML sûr : les valeurs échappées ; chaque balise du message (`<link>`, `<create>`...) devient un lien
   * vers l'adresse donnée sous son nom (discret avec `soft`, dans le pied) ; `<b>` met en gras.
   */
  h(
    key: string,
    values?: Values,
    links?: Record<string, string>,
    soft?: boolean,
  ): string;
}

/** Les textes des e-mails dans une langue (format ICU, comme ceux de l'application). */
export function mailText(locale: Locale): MailText {
  const tr = createTranslator({
    locale,
    messages: EMAIL_MESSAGES[locale] as unknown as Record<string, unknown>,
  }) as unknown as {
    (key: string, values?: Record<string, unknown>): string;
    markup(key: string, values?: Record<string, unknown>): string;
  };
  const fix = (s: string) => (locale === "fr" ? frenchSpacing(s) : s);
  const clean = (v?: Values) =>
    Object.fromEntries(
      Object.entries(v ?? {}).map(([k, x]) => [k, x ?? ""]),
    ) as Record<string, string | number | Date>;
  return {
    locale,
    t: (key, values) => fix(tr(key, clean(values))),
    h: (key, values, links, soft) => {
      const safe = Object.fromEntries(
        Object.entries(clean(values)).map(([k, x]) => [
          k,
          typeof x === "string" ? esc(x) : x,
        ]),
      );
      const tags = Object.fromEntries(
        Object.entries(links ?? {}).map(([name, href]) => [
          name,
          (chunks: string) => link(href, chunks, soft),
        ]),
      );
      return fix(
        tr.markup(key, {
          ...safe,
          b: (chunks: string) => "<strong>" + chunks + "</strong>",
          ...tags,
        }),
      );
    },
  };
}

/* ---------- Les pieds de page ---------- */

/**
 * Le pied : qui écrit, pourquoi, comment ne plus rien recevoir, puis la mention d'Evoly sous les e-mails aux
 * acheteurs (RG-BRD-03) et, dans l'e-mail des billets seulement, « Créez votre billetterie » (jamais sans la mention).
 *
 * - `event` : l'organisateur d'un événement ; `org` : sa billetterie ; `reminders` : un rappel (adresse et
 *   désinscription des rappels) ; `marketing` : une campagne (désinscription et adresse) ; `waitlist` et `alert` ;
 *   `shop` : le vendeur d'une commande de la boutique ;
 * - `evoly`, `admin`, `owner`, `draft`, `news`, `internal` : les e-mails d'Evoly (`draft` : le rappel d'un événement pas
 *   encore publié, avec le lien qui les arrête).
 */
export type FooterKind =
  | "event"
  | "org"
  | "reminders"
  | "marketing"
  | "waitlist"
  | "alert"
  | "shop"
  | "evoly"
  | "admin"
  | "owner"
  | "draft"
  | "news"
  | "internal";

export interface FooterOptions {
  organization?: string;
  /** L'adresse e-mail de contact de l'organisateur. */
  contact?: string | null;
  /** L'adresse postale de l'organisateur. */
  address?: string | null;
  /** Les licences de spectacle d'une campagne (RG-ORG-09, RG-EVT-17). */
  licence?: string | null;
  event?: string;
  /** Le lien de désinscription (rappels, campagnes, liste d'attente, alerte, événement pas encore publié, lettre). */
  unsubscribeUrl?: string;
  /** La page des e-mails reçus d'un administrateur. */
  preferencesUrl?: string;
  /** La mention d'Evoly (RG-BRD-03) ; sans elle, jamais « Créez votre billetterie ». */
  mention?: boolean;
  /** « Créez votre billetterie » (e-mail des billets). */
  create?: boolean;
}

export function footer(
  x: MailText,
  kind: FooterKind,
  o: FooterOptions = {},
): string[] {
  const k = (key: string) => "common.footer." + key;
  const v = {
    organization: o.organization,
    contact: o.contact,
    address: o.address,
    event: o.event,
  };
  /* Une phrase, puis la question à l'organisateur s'il a une adresse de contact. */
  const two = (who: string, ask: string) =>
    x.h(k(who), v) + (o.contact ? " " + x.h(k(ask), v) : "");
  const by = (withAddress: boolean) =>
    two(withAddress && o.address ? "byAddress" : "by", "askEvent");
  const off = (key: string, url?: string) =>
    x.h(k(key), v, { link: url ?? "#" }, true);
  const lines: string[] = (() => {
    switch (kind) {
      case "event":
        return [by(false)];
      case "org":
        return [two("ticketing", "ask")];
      case "reminders":
        return [by(true), off("reminders", o.unsubscribeUrl)];
      case "marketing":
        return [
          off("marketing", o.unsubscribeUrl),
          x.h(k(o.address ? "orgAddress" : "orgName"), v),
          // un numéro n'est jamais coupé à la ligne : l'ancienne forme a trois tirets
          ...(o.licence
            ? [
                `${ticketCopy(x.locale).licence} ${o.licence
                  .split(", ")
                  .map(
                    (n) => `<span style="white-space:nowrap">${esc(n)}</span>`,
                  )
                  .join(", ")}.`,
              ]
            : []),
        ];
      case "waitlist":
        return [by(false), off("waitlist", o.unsubscribeUrl)];
      case "alert":
        return [by(false), off("alert", o.unsubscribeUrl)];
      case "shop":
        return [two(o.address ? "soldByAddress" : "soldBy", "askOrder")];
      case "evoly":
        return [x.h(k("evoly"))];
      case "admin":
        return [off("admin", o.preferencesUrl), x.h(k("evoly"))];
      case "owner":
        return [x.h(k("owner"), v), x.h(k("evoly"))];
      case "draft":
        return [off("draft", o.unsubscribeUrl), x.h(k("evoly"))];
      case "news":
        return [off("news", o.unsubscribeUrl), x.h(k("evolyLegal"))];
      case "internal":
        return [x.h(k("internal"))];
    }
  })();
  const buyer = ![
    "evoly",
    "admin",
    "owner",
    "draft",
    "news",
    "internal",
  ].includes(kind);
  if (!buyer || !o.mention) return lines;
  const site = (place: BuyerPlace) => ({
    link: buyerSiteLink(place, x.locale),
  });
  const mention =
    x.h(k("poweredBy"), {}, site("email-mention"), true) +
    (o.create ? " " + x.h(k("create"), {}, site("email-billets"), true) : "");
  return lines.concat(mention);
}

/* ---------- L'événement ---------- */

/** Les lignes de l'événement sous son nom : la date, puis le lieu ou le lien de l'événement en ligne. */
export function eventLines(
  x: MailText,
  o: { when: string; where?: string | null; online?: string | null },
): MailLine[] {
  const lines: MailLine[] = [o.when];
  if (o.where) lines.push(o.where);
  if (o.online)
    lines.push({
      html: x.h(
        "common.online",
        { url: o.online.replace(/^https?:\/\//, "") },
        { link: o.online },
      ),
    });
  return lines;
}

/** La date et l'heure d'un événement, comme dans l'application (« Samedi 9 janvier 2027, 20:00 »). */
export const eventWhen = (date: Date, timeZone: string, locale: Locale) =>
  formatEventWhen(date, timeZone, locale);

/* ---------- Le contenu libre d'un organisateur ---------- */

/** Une carte d'événement d'un contenu libre (bloc « événement » de l'éditeur). */
export interface DocEventCard {
  name: string;
  when: string;
  where: string;
  href: string;
  cover: string | null;
}

function inline(nodes: EmailInline[] | undefined, firstName: string): string {
  return (nodes ?? [])
    .map((n) => {
      if (n.type === "hardBreak") return "<br>";
      if (n.type === "mergeTag") return esc(firstName);
      let html = esc(n.text);
      for (const m of n.marks ?? []) {
        if (m.type === "bold") html = "<strong>" + html + "</strong>";
        else if (m.type === "italic") html = "<em>" + html + "</em>";
        else if (m.type === "underline") html = "<u>" + html + "</u>";
        else if (m.type === "strike") html = "<s>" + html + "</s>";
        else if (m.type === "link") html = link(m.attrs.href, html);
        else {
          const color = safeEmailColor(m.attrs.color);
          if (color)
            html = '<span style="color:' + color + '">' + html + "</span>";
        }
      }
      return html;
    })
    .join("");
}

/** Les balises du prénom tapées dans le texte ({{prenom}}, {{firstName}}...), remplacées comme la balise insérée par
 *  l'éditeur (contenu des billets, des rappels, des campagnes). */
function withMergeTags(doc: EmailDoc, firstName?: string | null): EmailDoc {
  const vars = { firstName };
  const inline = (n: EmailInline): EmailInline =>
    n.type === "text" ? { ...n, text: applyMergeTags(n.text, vars) } : n;
  const block = (b: EmailBlock): EmailBlock => {
    switch (b.type) {
      case "paragraph":
      case "heading":
        return b.content ? { ...b, content: b.content.map(inline) } : b;
      case "bulletList":
      case "orderedList":
        return {
          ...b,
          content: b.content.map((li) => ({
            ...li,
            content: li.content.map(block),
          })),
        };
      case "blockquote":
        return { ...b, content: b.content.map(block) };
      case "button":
        return {
          ...b,
          attrs: { ...b.attrs, label: applyMergeTags(b.attrs.label, vars) },
        };
      default:
        return b;
    }
  };
  return { ...doc, content: doc.content.map(block) };
}

/**
 * Le contenu libre d'un organisateur (éditeur visuel : texte des billets, des rappels, campagnes) en blocs du
 * gabarit : il prend la charte des e-mails (titres, listes, citations, images, boutons, cartes d'événement). Les
 * espaces de l'éditeur sont remplacés par ceux du gabarit.
 */
export function docBlocks(
  content: unknown,
  o: {
    firstName?: string | null;
    /** Les événements des cartes, par identifiant ; une carte sans événement connu est retirée. */
    events?: Map<string, DocEventCard>;
    /** Le bouton des cartes d'événement. */
    cardCta?: string;
  } = {},
): MailBlock[] {
  if (!content) return [];
  const doc: EmailDoc = withMergeTags(
    toEmailDoc(content, { sanitizeHtml: sanitizeEmailHtml }),
    o.firstName,
  );
  if (emailDocIsEmpty(doc)) return [];
  const first = o.firstName ?? "";
  const items = (list: Array<{ content: EmailBlock[] }>) =>
    list.map((li) =>
      li.content
        .map((b) =>
          b.type === "paragraph" || b.type === "heading"
            ? inline(b.content, first)
            : "",
        )
        .filter(Boolean)
        .join("<br>"),
    );
  const out: MailBlock[] = [];
  const walk = (b: EmailBlock) => {
    switch (b.type) {
      case "paragraph": {
        const html = inline(b.content, first);
        if (!html) return;
        const align = b.attrs?.textAlign;
        out.push(
          align === "center" || align === "right"
            ? { t: "p", html, align }
            : { t: "p", html },
        );
        return;
      }
      case "heading": {
        const text = (b.content ?? [])
          .map((n) =>
            n.type === "text" ? n.text : n.type === "mergeTag" ? first : " ",
          )
          .join("")
          .trim();
        if (text) out.push({ t: "h2", text });
        return;
      }
      case "bulletList":
      case "orderedList": {
        const list = items(b.content).filter(Boolean);
        if (list.length)
          out.push(
            b.type === "orderedList"
              ? { t: "list", items: list, ordered: true }
              : { t: "list", items: list },
          );
        return;
      }
      case "blockquote": {
        const html = b.content
          .map((c) =>
            c.type === "paragraph" || c.type === "heading"
              ? inline(c.content, first)
              : "",
          )
          .filter(Boolean)
          .join("<br>");
        if (html) out.push({ t: "quote", html });
        return;
      }
      case "horizontalRule":
        out.push({ t: "rule" });
        return;
      case "image":
        out.push({ t: "img", src: b.attrs.src, alt: b.attrs.alt ?? "" });
        return;
      case "button":
        out.push({ t: "btn", label: b.attrs.label, href: b.attrs.href });
        return;
      case "eventCard": {
        const e = o.events?.get(b.attrs.eventId);
        if (e)
          out.push({
            t: "card",
            cover: e.cover,
            name: e.name,
            when: e.when,
            where: e.where,
            cta: o.cardCta ?? "",
            href: e.href,
          });
        return;
      }
      case "spacer":
        return;
      case "rawHtml":
        out.push({ t: "raw", html: b.attrs.html });
        return;
    }
  };
  doc.content.forEach(walk);
  return out;
}

/* ---------- Petits blocs communs ---------- */

/** L'adresse de réponse des e-mails d'Evoly (ils invitent à répondre : la réponse arrive au support). */
export const EVOLY_REPLY_TO = "hello@evoly.me";

/** Le prénom à saluer : le premier mot du nom du compte, s'il y en a un (jamais une adresse e-mail). */
export const firstNameOf = (name: string | null | undefined) => {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first && !first.includes("@") ? first : null;
};

/** « Bonjour Léa, », ou « Bonjour, » sans prénom. */
export function hello(x: MailText, firstName?: string | null): MailBlock {
  const name = firstName?.trim();
  return {
    t: "p",
    html: name ? x.h("common.hello", { name }) : x.h("common.helloAnonymous"),
  };
}

/** Le lien de secours d'un e-mail d'accès, en petit : l'adresse entière, sous le bouton. */
export function linkFallback(x: MailText, url: string): MailBlock {
  return {
    t: "small",
    /* L'adresse entière, qui se coupe n'importe où, à la place de {url}. */
    html: x
      .h("common.linkFallback", { url: "\u0000" })
      .replace("\u0000", fullLink(url)),
  };
}
