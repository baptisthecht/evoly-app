import "server-only";
import { orgInitials } from "@/components/shell/initials";
import { env } from "@/lib/env";
import type { EmailBrand } from "./brand";
import { frenchSpacing } from "./kit";
import {
  type Mail,
  type MailBrand,
  type RenderOptions,
  renderMailHtml,
  renderMailText,
  type TitleFont,
} from "./render";
import type { RenderedEmail } from "./templates";

/** Les images et polices des e-mails, servies par l'application (`public/email`, `public/fonts`) à une adresse
 *  stable : le logo blanc d'Evoly, son symbole blanc à 10 % coupé comme dans l'en-tête, et Stack Sans pour Apple Mail
 *  (les autres messageries prennent la police du système). */
export function mailAssets(): RenderOptions {
  const base = env().NEXT_PUBLIC_APP_URL;
  const face = (family: string, file: string) =>
    `@font-face{font-family:'${family}';src:url(${base}/fonts/stack-sans/${file}.woff2) format('woff2');font-weight:200 700;font-display:swap}`;
  return {
    logos: {
      white: `${base}/email/evoly-logo-blanc.png`,
      symbol: `${base}/email/evoly-symbole.png`,
    },
    fontFaces:
      face("Stack Sans Headline", "stack-sans-headline") +
      face("Stack Sans Text", "stack-sans-text") +
      face("Stack Sans Notch", "stack-sans-notch"),
  };
}

/* Les arrondis de bouton de la charte pour les messageries : 0, 6, 12 et 18 px, jamais la pilule. */
const RADIUS: Record<string, number> = { "0px": 0, "6px": 6, "10px": 12 };

/** Polices de titres des marques : l'interlettrage, la graisse et l'échelle de la page de vente, et la police proche que
 *  montrent Gmail et Outlook (seul Apple Mail charge une police web). */
const SERIF = "Georgia,'Times New Roman',serif";
const SANS =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
function titleFontOf(family: string | null): TitleFont | null {
  if (!family) return null;
  const face = family.split(",")[0]!.trim().replace(/"/g, "'");
  const near =
    /serif/i.test(family) && !/sans-serif/i.test(family) ? SERIF : SANS;
  /* Les polices d'affichage étroites (Bebas Neue) grandissent, comme sur la page de vente. */
  const narrow = /Bebas/i.test(face);
  return {
    face,
    near,
    weight: /Black|Bebas/i.test(face) ? 400 : 600,
    ls: "0",
    scale: narrow ? 1.3 : 1,
    upper: false,
  };
}

/**
 * La marque dans le gabarit (RG-BRD-02) : celle de l'organisateur pour ses acheteurs, sinon le thème d'Evoly
 * (RG-BRD-03). La couleur de l'événement passe avant celle de la marque, comme sur la page de vente et le billet.
 */
export function mailBrand(
  brand: EmailBrand | null | undefined,
  o: { organizationName: string; eventColor?: string | null },
): MailBrand {
  /* La marque lue avec l'événement (`look`) porte déjà ses couleurs, réglage par réglage (RG-BRD-05). */
  const color = brand
    ? ((brand.look ? null : o.eventColor) ??
      brand.accent ??
      brand.primary ??
      null)
    : null;
  /* Sans logo ni couleur, le thème d'Evoly entier (maquette : « Aucune marque »), sauf si l'organisateur a retiré la
   * mention d'Evoly : alors ses initiales, jamais le logo d'Evoly. */
  if (!brand || (brand.showPoweredBy && !brand.logoUrl && !color))
    return brand?.look
      ? { kind: "evoly", look: brand.look }
      : { kind: "evoly" };
  const name = brand.fromName || o.organizationName;
  return {
    kind: "org",
    name,
    initials: orgInitials(name),
    color,
    radius: RADIUS[brand.buttonRadius] ?? null,
    logo: brand.logoUrl
      ? { src: brand.logoUrl, ...(brand.logoSize ? brand.logoSize : {}) }
      : null,
    font: brand.titleFont ?? titleFontOf(brand.headingFont),
    ...(brand.look ? { look: brand.look } : {}),
  };
}

/** La typographie française sur tous les textes d'un e-mail (données comprises), comme dans la maquette ; les
 *  adresses, les images et les types de blocs n'y passent pas. */
function french<T>(v: T): T {
  if (typeof v === "string") return frenchSpacing(v) as T;
  if (Array.isArray(v)) return v.map(french) as T;
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [
        k,
        [
          "t",
          "kind",
          "cover",
          "coverH",
          "src",
          "href",
          "dark",
          "lang",
          "poster",
        ].includes(k)
          ? x
          : french(x),
      ]),
    ) as T;
  return v;
}

/**
 * RG-BRD-05 : l'e-mail d'un événement montre en haut ce que montre sa page : sa photo seulement en bannière ou en plein
 * écran, dans les e-mails qui ont la place d'une image ; son affiche en vignette, à côté de l'événement.
 */
function withLook(mail: Mail): Mail {
  const look = mail.brand.look;
  if (!look) return mail;
  return {
    ...mail,
    image: mail.image === undefined ? undefined : look.image,
    poster: look.poster,
  };
}

/** L'e-mail prêt à partir : objet, HTML du gabarit et version texte. */
export function renderEmail(mail: Mail): RenderedEmail {
  const shown = withLook(mail);
  const m =
    shown.lang === "fr" ? { ...french(shown), brand: shown.brand } : shown;
  const assets = mailAssets();
  const face = m.brand.kind === "org" ? m.brand.font?.css : undefined;
  return {
    subject: m.subject,
    html: renderMailHtml(
      m,
      face ? { ...assets, fontFaces: (assets.fontFaces ?? "") + face } : assets,
    ),
    text: renderMailText(m),
  };
}

/** La marque de l'organisateur, la mention d'Evoly et l'adresse de contact, telles que les e-mails les montrent. */
export const buyerSide = (
  brand: EmailBrand | null | undefined,
  organizationName: string,
  eventColor?: string | null,
) => ({
  brand: mailBrand(brand, { organizationName, eventColor }),
  mention: brand ? brand.showPoweredBy : true,
  contact: brand?.replyTo ?? null,
});
