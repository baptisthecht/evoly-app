import "server-only";
import type { Locale } from "@evoly/i18n";
import type { EmailBrand } from "./brand";
import { footer, hello, link, mailText, type MailText } from "./kit";
import { mailBrand, renderEmail } from "./mail";
import { esc, type MailBlock } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails de la boutique d'un organisateur (section 9.35 du CDC), à ses acheteurs, à sa marque (RG-BRD-02) :
 * commande confirmée (reçu avec la TVA de chaque taux, RG-SHOP-10, et le droit de rétractation, RG-SHOP-11), prête à
 * retirer (RG-SHOP-09), expédiée (RG-SHOP-15), remboursée (RG-SHOP-12) et rétractation enregistrée (RG-SHOP-11).
 * Maquette validée : `UIUX/emails.html` (« Boutique »). Ce sont des ventes de l'organisateur : le pied nomme le
 * vendeur, son adresse et son contact.
 */

/** Ce que reçoit chaque e-mail de la boutique. */
interface ShopMailBase {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  firstName: string;
  reference: string;
  /** La page de la commande (lien magique). */
  url: string;
  /** L'adresse postale du vendeur (l'organisation), dans le pied : « Vendu par …, Rue des Lumières 12, 5000 Namur. » */
  address?: string | null;
}

/** L'e-mail à la marque de l'organisateur, avec le pied du vendeur et la mention d'Evoly (RG-BRD-03). */
function shopMail(
  o: ShopMailBase,
  x: MailText,
  m: { subject: string; preheader: string; blocks: MailBlock[] },
): RenderedEmail {
  return renderEmail({
    lang: o.locale,
    subject: m.subject,
    preheader: m.preheader,
    brand: mailBrand(o.brand, { organizationName: o.organizationName }),
    blocks: m.blocks,
    footer: footer(x, "shop", {
      organization: o.organizationName,
      address: o.address ?? null,
      contact: o.brand?.replyTo ?? null,
      mention: o.brand ? o.brand.showPoweredBy : true,
    }),
  });
}

/** Du texte sur plusieurs lignes (saisi par l'organisateur) en HTML sûr : une ligne par ligne non vide. */
const htmlLines = (parts: Array<string | null | undefined>) =>
  parts
    .flatMap((s) => (s ?? "").split(/\r?\n/))
    .map((s) => s.trim())
    .filter(Boolean)
    .map(esc)
    .join("<br>");

export interface PickupPlace {
  name: string;
  address: string;
  instructions: string | null;
}

/** Le lieu de retrait : son nom, son adresse et ses instructions (horaires, accès), une ligne chacun. */
const pickupHtml = (p: PickupPlace) =>
  htmlLines([p.name, p.address, p.instructions]);

export interface ShopReceipt {
  /** Chaque produit, avec son taux de TVA (« 21 ») sous son nom (RG-SHOP-10). */
  lines: Array<{
    name: string;
    quantity: number;
    total: string;
    vatRate: string;
  }>;
  subtotal: string;
  shipping: string | null;
  total: string;
  /** TVA comprise, par taux : « 21 », « 4,30 € » */
  vat: Array<{ rate: string; amount: string }>;
}

/** La TVA comprise de chaque taux, sous le total : « dont TVA 21 % : 7,12 € » (« et TVA 6 % : … » pour un second). */
function vatNote(x: MailText, vat: ShopReceipt["vat"]): string | undefined {
  if (!vat.length) return undefined;
  const list = new Intl.ListFormat(x.locale, { type: "conjunction" }).format(
    vat.map((v) => x.t("shop.vatRate", { rate: v.rate, amount: v.amount })),
  );
  return x.t("shop.vat", { list });
}

/**
 * Commande payée (modèle `shop.order_confirmed`) : le reçu (chaque produit, la livraison, le total et la TVA comprise
 * de chaque taux, RG-SHOP-10), le lieu de retrait ou l'adresse de livraison, le droit de rétractation (RG-SHOP-08,
 * RG-SHOP-11).
 */
export function shopOrderConfirmedEmail(
  o: ShopMailBase & {
    receipt: ShopReceipt;
    pickup: PickupPlace | null;
    shipping?: { method: string; address: string } | null;
  },
): RenderedEmail {
  const x = mailText(o.locale);
  const ship = o.shipping ?? null;
  const k = (key: string) => "shop.orderConfirmed." + key;
  const r = o.receipt;
  const rows: Array<[string, string | null, string?]> = r.lines.map((l) => [
    esc(x.t("shop.line", { quantity: l.quantity, name: l.name })),
    l.total,
    x.t("shop.lineVat", { rate: l.vatRate }),
  ]);
  if (r.shipping) rows.push([esc(x.t("shop.shipping")), r.shipping]);
  const blocks: MailBlock[] = [
    { t: "title", text: x.t(k("title")) },
    hello(x, o.firstName),
    {
      t: "p",
      html: x.h(k(ship ? "introShipping" : "introPickup"), {
        organization: o.organizationName,
      }),
    },
    { t: "btn", label: x.t("shop.cta"), href: o.url },
    {
      t: "sum",
      key: x.t("shop.order", { reference: o.reference }),
      rows,
      total: [x.t("shop.total"), r.total],
      totalNote: vatNote(x, r.vat),
    },
    ...(o.pickup
      ? [
          {
            t: "facts",
            rows: [[x.t("shop.pickup"), pickupHtml(o.pickup)]],
          } satisfies MailBlock,
        ]
      : []),
    /* L'adresse de livraison, et le mode de livraison choisi dessous, en petit. */
    ...(ship
      ? [
          {
            t: "facts",
            rows: [
              ship.method.trim()
                ? [
                    x.t("shop.deliverTo"),
                    htmlLines([ship.address]),
                    esc(ship.method.trim()),
                  ]
                : [x.t("shop.deliverTo"), htmlLines([ship.address])],
            ],
          } satisfies MailBlock,
        ]
      : []),
    { t: "small", html: x.h(k("withdrawal")) },
    { t: "small", html: x.h(k(ship ? "outroShipping" : "outroPickup")) },
  ];
  return shopMail(o, x, {
    subject: x.t(k("subject"), { organization: o.organizationName }),
    preheader: x.t(k("preheader"), { reference: o.reference, total: r.total }),
    blocks,
  });
}

/** Les instructions du lieu de retrait sur une seule ligne, avec leur point final (aperçu de l'e-mail). */
function oneLine(s: string): string {
  const t = s.replace(/\s+/g, " ").trim();
  return /[.!?…]$/.test(t) ? t : t + ".";
}
/** Après une virgule, la première lettre d'un mot ordinaire en minuscule (« Le mardi » : « le mardi ») ; un sigle
 *  (« UCL ») garde ses capitales. Chaque langue choisit dans son texte la forme qui lui va. */
const lowerFirst = (s: string, locale: Locale) =>
  /^\p{Lu}(?!\p{Lu})/u.test(s)
    ? s.charAt(0).toLocaleLowerCase(locale) + s.slice(1)
    : s;

/** Commande prête à retirer (modèle `shop.order_ready`, RG-SHOP-09) : le code de retrait et le lieu. */
export function shopOrderReadyEmail(
  o: ShopMailBase & { pickup: PickupPlace },
): RenderedEmail {
  const x = mailText(o.locale);
  const k = (key: string) => "shop.orderReady." + key;
  const said = o.pickup.instructions?.trim()
    ? oneLine(o.pickup.instructions)
    : null;
  const point = o.pickup.name.replace(/\s+/g, " ").trim();
  return shopMail(o, x, {
    subject: x.t(k("subject"), { organization: o.organizationName }),
    preheader: said
      ? x.t(k("preheader"), {
          point,
          instructions: said,
          instructionsLower: lowerFirst(said, o.locale),
        })
      : x.t(k("preheaderPoint"), { point }),
    blocks: [
      { t: "title", text: x.t(k("title")) },
      hello(x, o.firstName),
      { t: "p", html: x.h(k("intro")) },
      { t: "btn", label: x.t(k("cta")), href: o.url },
      {
        t: "facts",
        rows: [
          [x.t("shop.reference"), esc(o.reference)],
          [x.t("shop.pickup"), pickupHtml(o.pickup)],
        ],
      },
    ],
  });
}

/** Commande expédiée (modèle `shop.order_shipped`, RG-SHOP-15) : le bouton mène au suivi du transporteur. */
export function shopOrderShippedEmail(
  o: ShopMailBase & {
    carrier: string;
    trackingNumber: string;
    trackingUrl: string;
  },
): RenderedEmail {
  const x = mailText(o.locale);
  const k = (key: string) => "shop.orderShipped." + key;
  return shopMail(o, x, {
    subject: x.t(k("subject"), { organization: o.organizationName }),
    preheader: x.t(k("preheader"), { carrier: o.carrier }),
    blocks: [
      { t: "title", text: x.t(k("title")) },
      hello(x, o.firstName),
      {
        t: "p",
        html: x.h(k("intro"), {
          organization: o.organizationName,
          carrier: o.carrier,
        }),
      },
      { t: "btn", label: x.t(k("cta")), href: o.trackingUrl },
      {
        t: "facts",
        rows: [
          [x.t(k("tracking")), esc(o.trackingNumber)],
          [x.t(k("order")), link(o.url, esc(x.t("shop.cta")))],
        ],
      },
    ],
  });
}

/** Remboursement effectué (modèle `shop.order_refunded`, RG-SHOP-12). */
export function shopRefundEmail(
  o: ShopMailBase & {
    /** Le montant remboursé, déjà mis en forme (« 41,00 € »). */
    amount: string;
    /** Le même montant en unités (41 pour 41,00 €) : « 1,50 € remboursé », « 41,00 € remboursés ». */
    amountValue?: number;
  },
): RenderedEmail {
  const x = mailText(o.locale);
  const k = (key: string) => "shop.orderRefunded." + key;
  return shopMail(o, x, {
    subject: x.t(k("subject"), { reference: o.reference }),
    preheader: x.t(k("preheader"), {
      amount: o.amount,
      count: o.amountValue ?? 2,
    }),
    blocks: [
      { t: "title", text: x.t(k("title")) },
      hello(x, o.firstName),
      {
        t: "p",
        html: x.h(k("intro"), {
          organization: o.organizationName,
          amount: o.amount,
        }),
      },
      { t: "btn", label: x.t("shop.cta"), href: o.url, kind: "secondary" },
    ],
  });
}

/** Rétractation enregistrée (modèle `shop.withdrawal`, RG-SHOP-11) : ce qu'il reste à faire pour être remboursé. */
export function shopWithdrawalEmail(o: ShopMailBase): RenderedEmail {
  const x = mailText(o.locale);
  const k = (key: string) => "shop.withdrawal." + key;
  return shopMail(o, x, {
    subject: x.t(k("subject"), { reference: o.reference }),
    preheader: x.t(k("preheader")),
    blocks: [
      { t: "title", text: x.t(k("title")) },
      hello(x, o.firstName),
      {
        t: "p",
        html: x.h(k("intro"), { organization: o.organizationName }),
      },
      { t: "btn", label: x.t("shop.cta"), href: o.url },
    ],
  });
}
