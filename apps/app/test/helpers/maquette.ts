import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { expect } from "vitest";
import { orgInitials } from "@/components/shell/initials";
import type { EmailBrand } from "@/server/email/brand";
import { mailAssets } from "@/server/email/mail";

/*
 * La maquette validée des e-mails (`UIUX/emails.html`, 22 décembre 2026) pour les tests : son moteur et son catalogue,
 * exécutés tels quels, rendent chaque variante avec les données fictives de la maquette (le Cercle des étudiants en
 * droit et son Bal des Lumières) ; `expectSame` compare le HTML d'un gabarit de l'application à celui de la maquette,
 * au caractère près, les adresses des liens mises à part (« # » dans la maquette).
 */

const page = fs.readFileSync(
  path.resolve(__dirname, "../../../../UIUX/emails.html"),
  "utf8",
);
const script = (id: string) =>
  page.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))![1]!;
type Maquette = {
  EvolyMail: {
    sent(msg: unknown, o: unknown): string;
  };
  Catalogue: {
    EMAILS: Array<{
      id: string;
      brand: string;
      variants: Array<{
        subject: string;
        preheader: string;
        foot: string;
        create?: boolean;
        event?: unknown;
        blocks: unknown[];
      }>;
    }>;
    footer(kind: string, s: object, create?: boolean): string[];
  };
};
const g = {} as Maquette & { window?: unknown };
g.window = g;
vm.createContext(g);
vm.runInContext(script("moteur"), g);
vm.runInContext(script("catalogue"), g);

/* La typographie française que la maquette applique à ses textes. */
const fr = (s: unknown) =>
  typeof s !== "string"
    ? s
    : s
        .replace(/(\d) h (\d\d)/g, "$1\u00a0h\u00a0$2")
        .replace(/(\d) (h|€|%)(?![\wà-ÿ])/g, "$1\u00a0$2")
        .replace(/(\d) (\d{3})(?!\d)/g, "$1\u202f$2")
        .replace(/ ([:;!?»])/g, "\u00a0$1")
        .replace(/« /g, "«\u00a0");
const deep = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(deep)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.entries(v).map(([k, x]) => [
            k,
            ["t", "kind", "cover", "coverH", "src"].includes(k) ? x : deep(x),
          ]),
        )
      : fr(v);

export const ORG = "Cercle des étudiants en droit";
export const CONTACT = "cercle@exemple.be";
export const LOGO = "https://exemple.be/logo-cercle.png";
export const WHEN = "Samedi 9 janvier 2027, 20 h";
export const WHERE = "Salle des fêtes, Namur";
export const EV = "Bal des Lumières";

export type Setting = {
  brand: "none" | "logo" | "color";
  color?: string;
  mention?: "off";
  create?: "on";
  /** « Image de l'événement » : l'adresse de l'image assombrie, pour les e-mails d'un événement. */
  image?: string;
};

/** La marque de l'organisateur telle que l'application la lit, pour un réglage de la maquette. */
export function brandOf(s: Setting): EmailBrand {
  return {
    fromName: ORG,
    replyTo: CONTACT,
    logoUrl: s.brand === "logo" ? LOGO : null,
    logoSize: s.brand === "logo" ? { w: 40, h: 40 } : null,
    accent: s.brand === "none" ? null : (s.color ?? "#1e6bff"),
    accentInk: null,
    primary: null,
    primaryInk: null,
    showPoweredBy: s.mention !== "off",
    buttonRadius: "999px",
    headingFont: null,
  };
}

/** L'e-mail de la maquette, tel qu'envoyé, pour une variante et un réglage. */
export function maquette(id: string, v: number, s: Setting): string {
  const e = g.Catalogue.EMAILS.find((x) => x.id === id)!;
  const variant = e.variants[v]!;
  const org = e.brand === "org" && s.brand !== "none";
  const brand = org
    ? {
        kind: "org",
        name: ORG,
        /* Les initiales de l'application (la maquette montre « CD ») */
        initials: orgInitials(ORG),
        color: s.color ?? "#1e6bff",
        radius: null,
        logo: s.brand === "logo" ? { src: LOGO, w: 40, h: 40 } : null,
      }
    : { kind: "evoly" };
  const mention =
    e.brand !== "org" || s.brand === "none" || s.mention !== "off";
  const msg = {
    lang: "fr",
    subject: fr(variant.subject),
    preheader: fr(variant.preheader),
    brand,
    image:
      s.image &&
      (variant.event ||
        variant.blocks.some(
          (b) =>
            (b as { t?: string; event?: unknown }).t === "sum" &&
            !!(b as { event?: unknown }).event,
        ))
        ? { dark: s.image }
        : null,
    event: variant.event ? deep(variant.event) : undefined,
    blocks: deep(variant.blocks),
    footer: g.Catalogue.footer(
      variant.foot,
      { mention, create: s.create === "on" },
      variant.create,
    ).map(fr),
  };
  return g.EvolyMail.sent(msg, mailAssets());
}

/** Les adresses des liens mises à part (« # » dans la maquette). */
export const links = (html: string) =>
  html.replace(/href="[^"]*"/g, 'href="#"');

/** Le HTML de l'application contre celui de la maquette ; en cas d'écart, l'endroit où il commence. */
export function expectSame(app: string, model: string) {
  const a = links(app);
  const b = links(model);
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  if (k < Math.max(a.length, b.length))
    console.log(
      "ÉCART à " +
        k +
        " : " +
        a.charCodeAt(k) +
        " / " +
        b.charCodeAt(k) +
        " " +
        JSON.stringify(a.slice(k, k + 30)) +
        " / " +
        JSON.stringify(b.slice(k, k + 30)),
      JSON.stringify(a.slice(k - 60, k + 80)),
      "\nmaquette :",
      JSON.stringify(b.slice(k - 60, k + 80)),
    );
  expect(a.slice(Math.max(0, k - 120), k + 160)).toBe(
    b.slice(Math.max(0, k - 120), k + 160),
  );
  expect(a.length).toBe(b.length);
}
