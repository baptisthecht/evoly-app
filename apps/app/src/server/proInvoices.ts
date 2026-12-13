import "server-only";
import {
  commissionVat,
  statementNumber,
  utcToZonedLocal,
  vatIncluded,
  type VatMention,
} from "@evoly/core";
import { Prisma } from "@evoly/db";
import { formatDate, formatMoney, type Locale, toLocale } from "@evoly/i18n";
import { LOGO_PATHS, LOGO_VIEWBOX } from "@evoly/ui";
import { PDFDocument, type PDFFont, rgb } from "pdf-lib";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { safeError } from "@/lib/redact";
import { clean, MENTIONS } from "./finances";
import { embedTicketFonts } from "./pdfFonts";
import { notifyOwner } from "./subscriptionMail";

/** Client figé sur la facture au jour de l'émission. */
export interface InvoiceCustomer {
  name: string;
  address: string | null;
  country: string;
  vatNumber: string | null;
}

/**
 * Facture d'un paiement Pro reçu (docs/MOLLIE.md, lot 6) : émise une seule fois par paiement, avec un numéro de la même
 * série sans trou que les relevés de commissions, la TVA de la commission (RG-FEE-30) et le client du jour. Envoyée au
 * propriétaire, avec la date et le montant du prochain prélèvement s'il y en a un (préavis du prélèvement).
 */
export async function issueProInvoice(
  paymentId: string,
  next: { date: Date; amountMinor: number; method: string | null } | null,
  now = new Date(),
) {
  const existing = await db.proInvoice.findUnique({ where: { paymentId } });
  if (existing) return existing;
  const p = await db.subscriptionPayment.findUniqueOrThrow({
    where: { id: paymentId },
  });
  if (
    p.status !== "PAID" ||
    p.amountMinor <= 0 ||
    (!p.interval && p.kind !== "OFFER") ||
    !p.periodStart ||
    !p.periodEnd
  )
    return null;
  const org = await db.organization.findUniqueOrThrow({
    where: { id: p.organizationId },
  });
  const vat = commissionVat(org);
  const customer: InvoiceCustomer = {
    name: org.legalName ?? org.name,
    address:
      [
        org.addressLine1,
        org.addressLine2,
        [org.postalCode, org.city].filter(Boolean).join(" "),
      ]
        .filter(Boolean)
        .join(", ") || null,
    country: org.country,
    vatNumber: org.vatNumber?.trim() || null,
  };
  try {
    const invoice = await db.$transaction(async (tx) => {
      const seq = await tx.$queryRaw<
        Array<{ n: bigint }>
      >`SELECT nextval('commission_statement_number_seq') AS n`;
      return tx.proInvoice.create({
        data: {
          organizationId: org.id,
          paymentId,
          // année de l'émission en Belgique, siège d'Evoly
          number: statementNumber(
            Number(utcToZonedLocal(now, "Europe/Brussels").slice(0, 4)),
            Number(seq[0]!.n),
          ),
          issuedAt: now,
          interval: p.interval, // vide : offre payante
          periodStart: p.periodStart!,
          periodEnd: p.periodEnd!,
          currency: p.currency,
          totalMinor: p.amountMinor,
          vatRateBps: vat.rateBps || null,
          vatMinor: vatIncluded(p.amountMinor, vat.rateBps),
          vatMention: vat.mention,
          method: p.method,
          customer: customer as unknown as Prisma.InputJsonValue,
        },
      });
    });
    await mailProInvoice(invoice.id, next).catch((err) =>
      console.error("facture Pro non envoyée", invoice.id, safeError(err)),
    );
    return invoice;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    )
      return db.proInvoice.findUnique({ where: { paymentId } });
    throw err;
  }
}

async function mailProInvoice(
  invoiceId: string,
  next: { date: Date; amountMinor: number; method: string | null } | null,
) {
  const inv = await db.proInvoice.findUniqueOrThrow({
    where: { id: invoiceId },
  });
  const { bytes, number } = await proInvoicePdf(inv.id);
  await notifyOwner(inv.organizationId, "INVOICE", {
    vars: ({ locale, timezone }) => ({
      number,
      amount: formatMoney(inv.totalMinor, inv.currency, locale),
      ...(next
        ? {
            nextDate: formatDate(next.date, timezone, locale),
            nextAmount: formatMoney(next.amountMinor, inv.currency, locale),
            method: next.method,
          }
        : {}),
    }),
    attachments: [
      {
        filename: `${number}.pdf`,
        content: Buffer.from(bytes),
        contentType: "application/pdf",
      },
    ],
  });
}

/** Libellés de la facture Pro, dans la langue de l'organisation. */
const LABELS: Record<
  Locale,
  {
    title: string;
    number: string;
    date: string;
    client: string;
    issuer: string;
    vat: string;
    noVat: string;
    description: string;
    amount: string;
    line: Record<"MONTH" | "YEAR", string>;
    /** offre payante (docs/OFFRES.md) : sans périodicité */
    lineOffer: string;
    period: string;
    total: string;
    ofVat: string;
    totalExcl: string;
    payment: string;
    /** entre les deux dates de la période */
    to: string;
    settled: string;
    paidOn: (date: string, method: string | null) => string;
    methods: Record<string, string>;
  }
> = {
  fr: {
    title: "Facture",
    number: "Numéro",
    date: "Date d’émission",
    client: "Client",
    issuer: "Émetteur",
    vat: "TVA",
    noVat: "Numéro de TVA : à compléter",
    description: "Description",
    amount: "Montant",
    line: {
      MONTH: "Abonnement Evoly Pro, mensuel",
      YEAR: "Abonnement Evoly Pro, annuel",
    },
    lineOffer: "Evoly Pro, offre promotionnelle",
    period: "Période",
    total: "Total TTC",
    ofVat: "dont TVA",
    totalExcl: "Total hors TVA",
    payment: "Paiement",
    to: "au",
    settled: "Facture acquittée : rien à payer.",
    paidOn: (d, m) => `Payée le ${d}${m ? ` par ${m}` : ""}, via Mollie.`,
    methods: {
      creditcard: "carte bancaire",
      directdebit: "prélèvement SEPA",
    },
  },
  en: {
    title: "Invoice",
    number: "Number",
    date: "Issue date",
    client: "Customer",
    issuer: "Issuer",
    vat: "VAT",
    noVat: "VAT number: to be completed",
    description: "Description",
    amount: "Amount",
    line: {
      MONTH: "Evoly Pro subscription, monthly",
      YEAR: "Evoly Pro subscription, yearly",
    },
    lineOffer: "Evoly Pro, promotional offer",
    period: "Period",
    total: "Total incl. VAT",
    ofVat: "of which VAT",
    totalExcl: "Total excl. VAT",
    payment: "Payment",
    to: "to",
    settled: "Invoice settled: nothing to pay.",
    paidOn: (d, m) => `Paid on ${d}${m ? ` by ${m}` : ""}, via Mollie.`,
    methods: { creditcard: "card", directdebit: "SEPA Direct Debit" },
  },
  es: {
    title: "Factura",
    number: "Número",
    date: "Fecha de emisión",
    client: "Cliente",
    issuer: "Emisor",
    vat: "IVA",
    noVat: "Número de IVA: pendiente de completar",
    description: "Descripción",
    amount: "Importe",
    line: {
      MONTH: "Suscripción Evoly Pro, mensual",
      YEAR: "Suscripción Evoly Pro, anual",
    },
    lineOffer: "Evoly Pro, oferta promocional",
    period: "Periodo",
    total: "Total con IVA",
    ofVat: "de los cuales IVA",
    totalExcl: "Total sin IVA",
    payment: "Pago",
    to: "al",
    settled: "Factura pagada: no hay nada que pagar.",
    paidOn: (d, m) =>
      `Pagada el ${d}${m ? ` con ${m}` : ""}, a través de Mollie.`,
    methods: { creditcard: "tarjeta", directdebit: "adeudo directo SEPA" },
  },
  de: {
    title: "Rechnung",
    number: "Nummer",
    date: "Ausstellungsdatum",
    client: "Kunde",
    issuer: "Aussteller",
    vat: "USt.",
    noVat: "USt-IdNr.: noch zu ergänzen",
    description: "Beschreibung",
    amount: "Betrag",
    line: {
      MONTH: "Abo Evoly Pro, monatlich",
      YEAR: "Abo Evoly Pro, jährlich",
    },
    lineOffer: "Evoly Pro, Aktionsangebot",
    period: "Zeitraum",
    total: "Gesamt inkl. USt.",
    ofVat: "davon USt.",
    totalExcl: "Gesamt ohne USt.",
    payment: "Zahlung",
    to: "bis",
    settled: "Rechnung beglichen: nichts zu zahlen.",
    paidOn: (d, m) => `Bezahlt am ${d}${m ? ` per ${m}` : ""}, über Mollie.`,
    methods: { creditcard: "Karte", directdebit: "SEPA-Lastschrift" },
  },
  it: {
    title: "Fattura",
    number: "Numero",
    date: "Data di emissione",
    client: "Cliente",
    issuer: "Emittente",
    vat: "IVA",
    noVat: "Partita IVA: da completare",
    description: "Descrizione",
    amount: "Importo",
    line: {
      MONTH: "Abbonamento Evoly Pro, mensile",
      YEAR: "Abbonamento Evoly Pro, annuale",
    },
    lineOffer: "Evoly Pro, offerta promozionale",
    period: "Periodo",
    total: "Totale IVA inclusa",
    ofVat: "di cui IVA",
    totalExcl: "Totale IVA esclusa",
    payment: "Pagamento",
    to: "al",
    settled: "Fattura saldata: nulla da pagare.",
    paidOn: (d, m) => `Pagata il ${d}${m ? ` con ${m}` : ""}, tramite Mollie.`,
    methods: { creditcard: "carta", directdebit: "addebito diretto SEPA" },
  },
  pt: {
    title: "Fatura",
    number: "Número",
    date: "Data de emissão",
    client: "Cliente",
    issuer: "Emitente",
    vat: "IVA",
    noVat: "Número de IVA: a completar",
    description: "Descrição",
    amount: "Montante",
    line: {
      MONTH: "Subscrição Evoly Pro, mensal",
      YEAR: "Subscrição Evoly Pro, anual",
    },
    lineOffer: "Evoly Pro, oferta promocional",
    period: "Período",
    total: "Total com IVA",
    ofVat: "dos quais IVA",
    totalExcl: "Total sem IVA",
    payment: "Pagamento",
    to: "a",
    settled: "Fatura liquidada: nada a pagar.",
    paidOn: (d, m) => `Paga a ${d}${m ? ` por ${m}` : ""}, através da Mollie.`,
    methods: { creditcard: "cartão", directdebit: "débito direto SEPA" },
  },
  nl: {
    title: "Factuur",
    number: "Nummer",
    date: "Factuurdatum",
    client: "Klant",
    issuer: "Uitgever",
    vat: "Btw",
    noVat: "Btw-nummer: nog in te vullen",
    description: "Omschrijving",
    amount: "Bedrag",
    line: {
      MONTH: "Abonnement Evoly Pro, maandelijks",
      YEAR: "Abonnement Evoly Pro, jaarlijks",
    },
    lineOffer: "Evoly Pro, promotieaanbod",
    period: "Periode",
    total: "Totaal incl. btw",
    ofVat: "waarvan btw",
    totalExcl: "Totaal excl. btw",
    payment: "Betaling",
    to: "tot",
    settled: "Factuur voldaan: niets te betalen.",
    paidOn: (d, m) => `Betaald op ${d}${m ? ` met ${m}` : ""}, via Mollie.`,
    methods: { creditcard: "kaart", directdebit: "SEPA-incasso" },
  },
};

/** Moyen de paiement imprimé sur la facture : les noms de marque tels quels, les autres traduits. */
const BRANDS: Record<string, string> = {
  bancontact: "Bancontact",
  applepay: "Apple Pay",
  googlepay: "Google Pay",
  paypal: "PayPal",
  ideal: "iDEAL",
  belfius: "Belfius",
  kbc: "KBC/CBC",
  eps: "EPS",
};

/** Mesures de la maquette UIUX/facture.html, en pixels CSS (feuille A4 de 794 x 1123 px) : 1 px = 0,75 point. */
const PX = 0.75;
const SHEET = { width: 595.28, height: 841.89 };
const LEFT = 64;
const RIGHT = 730;
const COLUMN = 421;
const COLUMN_WIDTH = 309;

/**
 * PDF de la facture Pro (maquette UIUX/facture.html) : logo, émetteur et client figé, date et période, ligne
 * d'abonnement hors TVA, TVA et sa mention, total, paiement reçu. Polices de la charte quand elles couvrent tous les
 * caractères, sinon Helvetica.
 */
export async function proInvoicePdf(
  invoiceId: string,
): Promise<{ bytes: Uint8Array; number: string }> {
  const inv = await db.proInvoice.findUniqueOrThrow({
    where: { id: invoiceId },
    include: {
      organization: { select: { locale: true, timezone: true } },
      payment: { select: { paidAt: true } },
    },
  });
  const locale = toLocale(inv.organization.locale);
  const tz = inv.organization.timezone;
  const L = LABELS[locale];
  const c = inv.customer as unknown as InvoiceCustomer;
  const e = env();
  // espaces fines et insécables des montants et des dates : aucune police embarquée ne les dessine
  const plain = (s: string) => s.replace(/[   ]/g, " ");
  const money = (v: number) => plain(formatMoney(v, inv.currency, locale));
  const day = (d: Date) => plain(formatDate(d, tz, locale));
  const rate = `${(inv.vatRateBps ?? 0) / 100} %`;
  const mention =
    MENTIONS[locale][(inv.vatMention as VatMention) ?? "BE_VAT"]?.(rate) ?? "";
  const method = inv.method
    ? (L.methods[inv.method] ?? BRANDS[inv.method] ?? inv.method)
    : null;
  const withVat = inv.vatMinor > 0;
  const parties = [
    {
      x: LEFT,
      label: L.issuer,
      name: e.EVOLY_LEGAL_NAME,
      address: e.EVOLY_LEGAL_ADDRESS,
      vat: e.EVOLY_VAT_NUMBER ?? null,
      missing: L.noVat,
    },
    {
      x: COLUMN,
      label: L.client,
      name: c.name,
      address: [c.address, c.country].filter(Boolean).join(", "),
      vat: c.vatNumber,
      missing: null,
    },
  ];
  const dates = [
    { label: L.date, value: day(inv.issuedAt) },
    {
      label: L.period,
      value: `${day(inv.periodStart)} ${L.to} ${day(new Date(inv.periodEnd.getTime() - 1))}`,
    },
  ];
  const rows = [
    {
      label: inv.interval ? L.line[inv.interval] : L.lineOffer,
      amount: money(inv.totalMinor - inv.vatMinor),
      muted: false,
    },
    ...(withVat
      ? [
          {
            label: L.totalExcl,
            amount: money(inv.totalMinor - inv.vatMinor),
            muted: true,
          },
          { label: mention, amount: money(inv.vatMinor), muted: true },
        ]
      : []),
  ];
  const total = { label: L.total, amount: money(inv.totalMinor) };
  const paid = [
    L.paidOn(day(inv.payment.paidAt ?? inv.issuedAt), method),
    ...(withVat ? [] : [mention]),
  ].filter(Boolean);
  const footer = [e.EVOLY_LEGAL_NAME, e.EVOLY_LEGAL_ADDRESS].join(", ");

  const pdf = await PDFDocument.create();
  pdf.setTitle(clean(`${L.title} ${inv.number}`));
  pdf.setCreator("Evoly");
  const page = pdf.addPage([SHEET.width, SHEET.height]);
  const fonts = await embedTicketFonts(pdf, {}, [
    L.title,
    inv.number,
    L.vat,
    L.description,
    L.amount,
    L.payment,
    L.settled,
    total.label,
    total.amount,
    footer,
    e.NEXT_PUBLIC_BASE_DOMAIN,
    ...parties.flatMap((p) => [
      p.label,
      p.name,
      p.address,
      p.vat ?? "",
      p.missing ?? "",
    ]),
    ...dates.flatMap((d) => [d.label, d.value]),
    ...rows.flatMap((r) => [r.label, r.amount]),
    ...paid,
  ]);
  const shown = (s: string) => (fonts.custom ? s : clean(s));
  const ink = rgb(0x22 / 255, 0x22 / 255, 0x22 / 255);
  const grey = rgb(0.4, 0.4, 0.4);
  const rule = rgb(0xe6 / 255, 0xe6 / 255, 0xe6 / 255);
  const pill = rgb(0xf3 / 255, 0xf3 / 255, 0xf3 / 255);
  const width = (s: string, size: number, font: PDFFont) =>
    font.widthOfTextAtSize(shown(s), size * PX) / PX;
  /** Texte dont la boîte de ligne (interligne 1,5) commence à `top` : la ligne de base est à 1,1 corps plus bas. */
  const text = (
    s: string,
    x: number,
    top: number,
    size: number,
    o: { bold?: boolean; muted?: boolean; right?: boolean } = {},
  ) => {
    const font = o.bold ? fonts.bold : fonts.regular;
    page.drawText(shown(s), {
      x: (o.right ? x - width(s, size, font) : x) * PX,
      y: SHEET.height - (top + 1.1 * size) * PX,
      size: size * PX,
      font,
      color: o.muted ? grey : ink,
    });
  };
  /** Texte coupé aux mots dans `max` pixels ; rend le haut de la ligne suivante. */
  const wrapped = (
    s: string,
    x: number,
    top: number,
    size: number,
    max: number,
    o: { bold?: boolean; muted?: boolean } = {},
  ) => {
    const font = o.bold ? fonts.bold : fonts.regular;
    let line = "";
    for (const word of s.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && width(next, size, font) > max) {
        text(line, x, top, size, o);
        top += size * 1.5;
        line = word;
      } else line = next;
    }
    if (line) {
      text(line, x, top, size, o);
      top += size * 1.5;
    }
    return top;
  };
  const hairline = (top: number) =>
    page.drawLine({
      start: { x: LEFT * PX, y: SHEET.height - (top + 0.5) * PX },
      end: { x: RIGHT * PX, y: SHEET.height - (top + 0.5) * PX },
      color: rule,
      thickness: PX,
    });
  /** Pastille arrondie de 24 px de haut autour d'un libellé. */
  const badge = (s: string, x: number, top: number) => {
    const w = width(s, 12, fonts.bold) + 24;
    page.drawSvgPath(
      `M 12 0 H ${w - 12} A 12 12 0 0 1 ${w - 12} 24 H 12 A 12 12 0 0 1 12 0 Z`,
      { x: x * PX, y: SHEET.height - top * PX, scale: PX, color: pill },
    );
    text(s, x + 12, top + 3, 12, { bold: true });
  };

  // en-tête : titre, logo centré (56 px de haut), numéro
  text(L.title, LEFT, 82.3, 13, { muted: true });
  text(inv.number, RIGHT, 82.3, 13, { muted: true, right: true });
  const [vx, vy, vw, vh] = LOGO_VIEWBOX.split(" ").map(Number) as [
    number,
    number,
    number,
    number,
  ];
  const logoScale = 56 / vh;
  const logoLeft = (LEFT + RIGHT) / 2 - (vw * logoScale) / 2;
  for (const d of LOGO_PATHS)
    page.drawSvgPath(d, {
      x: (logoLeft - vx * logoScale) * PX,
      y: SHEET.height - (64 - vy * logoScale) * PX,
      scale: logoScale * PX,
      color: ink,
    });

  // émetteur et client
  let bottom = 0;
  for (const p of parties) {
    badge(p.label, p.x, 192);
    let top = wrapped(p.name, p.x, 234, 16, COLUMN_WIDTH, { bold: true }) + 2;
    if (p.address)
      top = wrapped(p.address, p.x, top, 13, COLUMN_WIDTH, { muted: true });
    if (p.vat) {
      text(L.vat, p.x, top + 12, 12, { bold: true });
      text(p.vat, p.x, top + 30, 13, { muted: true });
      top += 49.5;
    } else if (p.missing) {
      text(p.missing, p.x, top + 12, 13, { muted: true });
      top += 31.5;
    }
    bottom = Math.max(bottom, top);
  }

  // date d'émission et période
  let top = bottom + 40;
  let x = LEFT;
  for (const d of dates) {
    text(d.label, x, top, 12, { bold: true });
    text(d.value, x, top + 18, 13, { muted: true });
    x +=
      Math.max(
        width(d.label, 12, fonts.bold),
        width(d.value, 13, fonts.regular),
      ) + 48;
  }

  // tableau
  top += 77.5;
  text(L.description, LEFT, top, 13, { muted: true });
  text(L.amount, RIGHT, top, 13, { muted: true, right: true });
  hairline(top + 29);
  top += 30;
  for (const r of rows) {
    text(r.label, LEFT, top + 14, 13, { muted: r.muted });
    text(r.amount, RIGHT, top + 14, 13, { right: true });
    hairline(top + 47.5);
    top += 48.5;
  }
  text(total.label, LEFT, top + 18, 16, { bold: true });
  text(total.amount, RIGHT, top + 18, 16, { bold: true, right: true });
  top += 56.5;

  // paiement
  top += 48;
  badge(L.payment, LEFT, top);
  text(L.settled, LEFT, top + 40, 13, { bold: true });
  top += 63.5;
  for (const line of paid)
    top = wrapped(line, LEFT, top, 13, RIGHT - LEFT, { muted: true });

  // pied
  text(footer, LEFT, 1049, 12, { muted: true });
  text(e.NEXT_PUBLIC_BASE_DOMAIN, RIGHT, 1049, 12, {
    muted: true,
    right: true,
  });
  return { bytes: await pdf.save(), number: inv.number };
}
