import { pick, type Locale } from "@evoly/i18n";
import type { EmailBrand } from "./brand";
import { eventBlockRows } from "./eventBlock";
import { palette } from "@evoly/ui";

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/** Cadre commun des e-mails système (thème Evoly) : fond, carte, nom d'Evoly et titre, puis les rangées `rows`. */
function frame(title: string, rows: string): string {
  return `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:22px;letter-spacing:-0.5px;padding-bottom:16px">evoly</td></tr>
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:26px;line-height:1.1;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(title)}</td></tr>
${rows}
</table></td></tr></table></body></html>`;
}

/** Mise en page commune des e-mails système (thème Evoly). */
function layout({
  title,
  intro,
  cta,
  url,
  outro,
}: {
  title: string;
  intro: string;
  cta: string;
  url: string;
  outro: string;
}): string {
  const u = escapeHtml(url);
  return frame(
    title,
    `<tr><td style="font-size:15px;line-height:1.6;padding-bottom:24px">${escapeHtml(intro)}</td></tr>
<tr><td style="padding-bottom:24px"><a href="${u}" style="display:inline-block;background:${palette.rose};color:${palette.charbon};text-decoration:none;font-weight:600;padding:14px 22px;border-radius:999px">${escapeHtml(cta)}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:#555">${escapeHtml(outro)}<br><a href="${u}" style="color:${palette.charbon};word-break:break-all">${u}</a></td></tr>`,
  );
}

const COPY = {
  verify: {
    fr: {
      subject: "Confirmez votre adresse e-mail",
      title: "Bienvenue sur Evoly",
      intro:
        "Confirmez votre adresse pour accéder à votre espace et créer votre premier événement.",
      cta: "Confirmer mon adresse",
      outro:
        "Ce lien est valable 24 heures. Si vous n'avez pas créé de compte, ignorez cet e-mail.",
    },
    en: {
      subject: "Confirm your email address",
      title: "Welcome to Evoly",
      intro:
        "Confirm your address to access your space and create your first event.",
      cta: "Confirm my address",
      outro:
        "This link is valid for 24 hours. If you didn't create an account, you can ignore this email.",
    },
    es: {
      subject: "Confirma tu dirección de e-mail",
      title: "Te damos la bienvenida a Evoly",
      intro:
        "Confirma tu dirección para acceder a tu espacio y crear tu primer evento.",
      cta: "Confirmar mi dirección",
      outro:
        "Este enlace es válido durante 24 horas. Si no has creado una cuenta, puedes ignorar este e-mail.",
    },
    de: {
      subject: "Bestätigen Sie Ihre E-Mail-Adresse",
      title: "Willkommen bei Evoly",
      intro:
        "Bestätigen Sie Ihre Adresse, um auf Ihren Bereich zuzugreifen und Ihre erste Veranstaltung zu erstellen.",
      cta: "Meine Adresse bestätigen",
      outro:
        "Dieser Link ist 24 Stunden gültig. Wenn Sie kein Konto erstellt haben, können Sie diese E-Mail ignorieren.",
    },
    it: {
      subject: "Conferma il tuo indirizzo e-mail",
      title: "Benvenuto su Evoly",
      intro:
        "Conferma il tuo indirizzo per accedere al tuo spazio e creare il tuo primo evento.",
      cta: "Conferma il mio indirizzo",
      outro:
        "Questo link è valido per 24 ore. Se non hai creato un account, puoi ignorare questa e-mail.",
    },
    pt: {
      subject: "Confirme o seu endereço de e-mail",
      title: "Bem-vindo à Evoly",
      intro:
        "Confirme o seu endereço para aceder ao seu espaço e criar o seu primeiro evento.",
      cta: "Confirmar o meu endereço",
      outro:
        "Este link é válido durante 24 horas. Se não criou uma conta, pode ignorar este e-mail.",
    },
    nl: {
      subject: "Bevestig je e-mailadres",
      title: "Welkom bij Evoly",
      intro:
        "Bevestig je adres om naar je ruimte te gaan en je eerste evenement te maken.",
      cta: "Mijn adres bevestigen",
      outro:
        "Deze link is 24 uur geldig. Heb je geen account aangemaakt? Dan kun je deze e-mail negeren.",
    },
  },
  reset: {
    fr: {
      subject: "Réinitialisez votre mot de passe",
      title: "Nouveau mot de passe",
      intro:
        "Vous avez demandé à réinitialiser votre mot de passe. Choisissez-en un nouveau avec le bouton ci-dessous.",
      cta: "Choisir un mot de passe",
      outro:
        "Ce lien est valable une heure et ne fonctionne qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.",
    },
    en: {
      subject: "Reset your password",
      title: "New password",
      intro:
        "You asked to reset your password. Choose a new one with the button below.",
      cta: "Choose a password",
      outro:
        "This link is valid for one hour and works only once. If you didn't ask for this, you can ignore this email.",
    },
    es: {
      subject: "Restablece tu contraseña",
      title: "Nueva contraseña",
      intro:
        "Has pedido restablecer tu contraseña. Elige una nueva con el botón de abajo.",
      cta: "Elegir una contraseña",
      outro:
        "Este enlace es válido durante una hora y solo funciona una vez. Si no lo has pedido tú, puedes ignorar este e-mail.",
    },
    de: {
      subject: "Setzen Sie Ihr Passwort zurück",
      title: "Neues Passwort",
      intro:
        "Sie haben das Zurücksetzen Ihres Passworts angefordert. Wählen Sie mit der Schaltfläche unten ein neues.",
      cta: "Passwort wählen",
      outro:
        "Dieser Link ist eine Stunde gültig und funktioniert nur einmal. Wenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren.",
    },
    it: {
      subject: "Reimposta la tua password",
      title: "Nuova password",
      intro:
        "Hai chiesto di reimpostare la tua password. Scegline una nuova con il pulsante qui sotto.",
      cta: "Scegli una password",
      outro:
        "Questo link è valido per un’ora e funziona una sola volta. Se non l’hai richiesto tu, puoi ignorare questa e-mail.",
    },
    pt: {
      subject: "Redefina a sua palavra-passe",
      title: "Nova palavra-passe",
      intro:
        "Pediu para redefinir a sua palavra-passe. Escolha uma nova com o botão abaixo.",
      cta: "Escolher uma palavra-passe",
      outro:
        "Este link é válido durante uma hora e só funciona uma vez. Se não foi você que pediu, pode ignorar este e-mail.",
    },
    nl: {
      subject: "Stel je wachtwoord opnieuw in",
      title: "Nieuw wachtwoord",
      intro:
        "Je hebt gevraagd om je wachtwoord opnieuw in te stellen. Kies een nieuw wachtwoord met de knop hieronder.",
      cta: "Wachtwoord kiezen",
      outro:
        "Deze link is een uur geldig en werkt maar één keer. Heb je dit niet gevraagd? Dan kun je deze e-mail negeren.",
    },
  },
} as const;

function build(
  kind: keyof typeof COPY,
  url: string,
  locale: Locale,
): RenderedEmail {
  const c = pick(COPY[kind], locale);
  return {
    subject: c.subject,
    html: layout({ ...c, url }),
    text: `${c.title}\n\n${c.intro}\n\n${c.cta} : ${url}\n\n${c.outro}`,
  };
}

export const verifyEmailEmail = ({
  url,
  locale,
}: {
  url: string;
  locale: Locale;
}) => build("verify", url, locale);
export const resetPasswordEmail = ({
  url,
  locale,
}: {
  url: string;
  locale: Locale;
}) => build("reset", url, locale);

/** Code de connexion du parcours /start : connexion sans mot de passe, six chiffres valables 10 minutes. */
const SIGN_IN_CODE_COPY = {
  fr: {
    subject: (c: string) => `${c} est votre code Evoly`,
    title: "Votre code",
    outro:
      "Il est valable 10 minutes. Si vous n’avez rien demandé, ignorez cet e-mail\u00a0: personne ne peut se connecter sans ce code.",
  },
  en: {
    subject: (c: string) => `${c} is your Evoly code`,
    title: "Your code",
    outro:
      "It is valid for 10 minutes. If you didn’t ask for it, ignore this email: no one can sign in without this code.",
  },
  es: {
    subject: (c: string) => `${c} es tu código de Evoly`,
    title: "Tu código",
    outro:
      "Es válido durante 10 minutos. Si no lo has pedido, ignora este e-mail: nadie puede iniciar sesión sin este código.",
  },
  de: {
    subject: (c: string) => `${c} ist Ihr Evoly-Code`,
    title: "Ihr Code",
    outro:
      "Er ist 10 Minuten gültig. Wenn Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail: Ohne diesen Code kann sich niemand anmelden.",
  },
  it: {
    subject: (c: string) => `${c} è il tuo codice Evoly`,
    title: "Il tuo codice",
    outro:
      "È valido per 10 minuti. Se non l’hai richiesto, ignora questa e-mail: nessuno può accedere senza questo codice.",
  },
  pt: {
    subject: (c: string) => `${c} é o seu código Evoly`,
    title: "O seu código",
    outro:
      "É válido durante 10 minutos. Se não o pediu, ignore este e-mail: ninguém pode iniciar sessão sem este código.",
  },
  nl: {
    subject: (c: string) => `${c} is je Evoly-code`,
    title: "Je code",
    outro:
      "Hij is 10 minuten geldig. Heb je hem niet aangevraagd? Negeer deze e-mail dan: niemand kan inloggen zonder deze code.",
  },
} as const;

/**
 * Code de connexion (modèle « account.sign_in_code », catégorie TRANSACTIONAL), envoyé par le parcours /start (connexion
 * sans mot de passe) : ni bouton ni lien, le code se tape. Six chiffres en deux groupes de trois ; dans le HTML, l'écart
 * entre les groupes est un interlettrage, pas un caractère : copié ou lu par le remplissage automatique, le code reste
 * d'un seul tenant.
 */
export function signInCodeEmail({
  code,
  locale,
}: {
  code: string;
  locale: Locale;
}): RenderedEmail {
  const c = pick(SIGN_IN_CODE_COPY, locale);
  const six = /^\d{6}$/.test(code);
  const spaced = six ? `${code.slice(0, 3)}\u00a0${code.slice(3)}` : code;
  const shown = six
    ? `${code.slice(0, 2)}<span style="letter-spacing:16px">${code[2]}</span>${code.slice(3)}`
    : escapeHtml(code);
  return {
    subject: c.subject(spaced),
    html: frame(
      c.title,
      `<tr><td style="padding-bottom:24px;font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:40px;line-height:1.2;letter-spacing:4px;white-space:nowrap">${shown}</td></tr>
<tr><td style="font-size:15px;line-height:1.6">${escapeHtml(c.outro)}</td></tr>`,
    ),
    text: `${c.title}\n\n${spaced}\n\n${c.outro}`,
  };
}

const ORDER_COPY = {
  fr: {
    subject: (t: string) => `Vos billets pour ${t}`,
    hello: (n: string) => `Bonjour ${n},`,
    intro: (o: string) =>
      `Merci pour votre commande auprès de ${o}. Vos billets sont prêts.`,
    cta: "Voir mes billets",
    when: "Quand",
    where: "Où",
    online: "En ligne",
    total: "Total payé",
    free: "Gratuit",
    tickets: "Billets",
    serviceFee: "Frais de service",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Billets vendus par ${org}. Frais de service vendus par ${evoly} : ${fee}${vat ? `, dont ${vat} de TVA (${rate})` : ""}. Non remboursables.`,
    reference: "Référence",
    refund: "Remboursement",
    refundPolicy: {
      NON_REFUNDABLE:
        "Billets non remboursables, sauf annulation de l’événement.",
      ON_REQUEST: "Remboursement sur demande, étudiée par l’organisateur.",
      ALWAYS: "Remboursables jusqu’au début de l’événement.",
      UNTIL_DEADLINE:
        "Remboursables jusqu’à la date limite fixée par l’organisateur.",
    },
    refundUntil: (d: string) => `Remboursables jusqu’au ${d}.`,
    refundFees: {
      FULL: "Le prix des billets est remboursé en entier.",
      MINUS_FEES: "Les frais de paiement et de service ne sont pas remboursés.",
    },
    outro:
      "Présentez le QR code de chaque billet à l’entrée, sur votre téléphone ou imprimé. Ce lien est personnel : ne le partagez pas.",
  },
  en: {
    subject: (t: string) => `Your tickets for ${t}`,
    hello: (n: string) => `Hi ${n},`,
    intro: (o: string) =>
      `Thanks for your order with ${o}. Your tickets are ready.`,
    cta: "View my tickets",
    when: "When",
    where: "Where",
    online: "Online",
    total: "Total paid",
    free: "Free",
    tickets: "Tickets",
    serviceFee: "Service fee",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Tickets sold by ${org}. Service fee sold by ${evoly}: ${fee}${vat ? `, including ${vat} VAT (${rate})` : ""}. Non-refundable.`,
    reference: "Reference",
    refund: "Refunds",
    refundPolicy: {
      NON_REFUNDABLE:
        "Tickets are non-refundable, unless the event is cancelled.",
      ON_REQUEST: "Refunds on request, reviewed by the organiser.",
      ALWAYS: "Refundable until the event starts.",
      UNTIL_DEADLINE: "Refundable until the deadline set by the organiser.",
    },
    refundUntil: (d: string) => `Refundable until ${d}.`,
    refundFees: {
      FULL: "The ticket price is refunded in full.",
      MINUS_FEES: "Payment and service fees are not refunded.",
    },
    outro:
      "Show each ticket’s QR code at the entrance, on your phone or printed. This link is personal: don’t share it.",
  },
  es: {
    subject: (t: string) => `Tus entradas para ${t}`,
    hello: (n: string) => `Hola, ${n}:`,
    intro: (o: string) =>
      `Gracias por tu pedido a ${o}. Tus entradas están listas.`,
    cta: "Ver mis entradas",
    when: "Cuándo",
    where: "Dónde",
    online: "Online",
    total: "Total pagado",
    free: "Gratis",
    tickets: "Entradas",
    serviceFee: "Gastos de gestión",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Entradas vendidas por ${org}. Gastos de gestión vendidos por ${evoly}: ${fee}${vat ? `, de los cuales ${vat} de IVA (${rate})` : ""}. No reembolsables.`,
    reference: "Referencia",
    refund: "Reembolso",
    refundPolicy: {
      NON_REFUNDABLE:
        "Entradas no reembolsables, salvo cancelación del evento.",
      ON_REQUEST: "Reembolso a petición, estudiado por el organizador.",
      ALWAYS: "Reembolsables hasta el inicio del evento.",
      UNTIL_DEADLINE:
        "Reembolsables hasta la fecha límite fijada por el organizador.",
    },
    refundUntil: (d: string) => `Reembolsables hasta el ${d}.`,
    refundFees: {
      FULL: "Se reembolsa el precio completo de las entradas.",
      MINUS_FEES: "Los gastos de pago y de servicio no se reembolsan.",
    },
    outro:
      "Muestra el código QR de cada entrada en el acceso, en el móvil o impreso. Este enlace es personal: no lo compartas.",
  },
  de: {
    subject: (t: string) => `Ihre Tickets für ${t}`,
    hello: (n: string) => `Hallo ${n},`,
    intro: (o: string) =>
      `Vielen Dank für Ihre Bestellung bei ${o}. Ihre Tickets sind bereit.`,
    cta: "Meine Tickets ansehen",
    when: "Wann",
    where: "Wo",
    online: "Online",
    total: "Bezahlt",
    free: "Kostenlos",
    tickets: "Tickets",
    serviceFee: "Servicegebühr",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Tickets verkauft von ${org}. Servicegebühr verkauft von ${evoly}: ${fee}${vat ? `, darin ${vat} MwSt. (${rate})` : ""}. Nicht erstattungsfähig.`,
    reference: "Referenz",
    refund: "Erstattung",
    refundPolicy: {
      NON_REFUNDABLE:
        "Tickets nicht erstattbar, außer bei Absage der Veranstaltung.",
      ON_REQUEST: "Erstattung auf Anfrage, vom Veranstalter geprüft.",
      ALWAYS: "Erstattbar bis zum Beginn der Veranstaltung.",
      UNTIL_DEADLINE:
        "Erstattbar bis zu der vom Veranstalter festgelegten Frist.",
    },
    refundUntil: (d: string) => `Erstattbar bis zum ${d}.`,
    refundFees: {
      FULL: "Der Ticketpreis wird vollständig erstattet.",
      MINUS_FEES: "Zahlungs- und Servicegebühren werden nicht erstattet.",
    },
    outro:
      "Zeigen Sie den QR-Code jedes Tickets am Eingang vor, auf dem Handy oder ausgedruckt. Dieser Link ist persönlich: Geben Sie ihn nicht weiter.",
  },
  it: {
    subject: (t: string) => `I tuoi biglietti per ${t}`,
    hello: (n: string) => `Ciao ${n},`,
    intro: (o: string) =>
      `Grazie per il tuo ordine presso ${o}. I tuoi biglietti sono pronti.`,
    cta: "Vedi i miei biglietti",
    when: "Quando",
    where: "Dove",
    online: "Online",
    total: "Totale pagato",
    free: "Gratuito",
    tickets: "Biglietti",
    serviceFee: "Commissioni di servizio",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Biglietti venduti da ${org}. Commissioni di servizio vendute da ${evoly}: ${fee}${vat ? `, di cui ${vat} di IVA (${rate})` : ""}. Non rimborsabili.`,
    reference: "Riferimento",
    refund: "Rimborso",
    refundPolicy: {
      NON_REFUNDABLE:
        "Biglietti non rimborsabili, salvo annullamento dell’evento.",
      ON_REQUEST: "Rimborso su richiesta, valutata dall’organizzatore.",
      ALWAYS: "Rimborsabili fino all’inizio dell’evento.",
      UNTIL_DEADLINE:
        "Rimborsabili fino alla data limite fissata dall’organizzatore.",
    },
    refundUntil: (d: string) => `Rimborsabili fino al ${d}.`,
    refundFees: {
      FULL: "Il prezzo dei biglietti viene rimborsato per intero.",
      MINUS_FEES: "Le spese di pagamento e di servizio non sono rimborsate.",
    },
    outro:
      "Mostra il codice QR di ogni biglietto all’ingresso, sul telefono o stampato. Questo link è personale: non condividerlo.",
  },
  pt: {
    subject: (t: string) => `Os seus bilhetes para ${t}`,
    hello: (n: string) => `Olá ${n},`,
    intro: (o: string) =>
      `Obrigado pela sua encomenda a ${o}. Os seus bilhetes estão prontos.`,
    cta: "Ver os meus bilhetes",
    when: "Quando",
    where: "Onde",
    online: "Online",
    total: "Total pago",
    free: "Grátis",
    tickets: "Bilhetes",
    serviceFee: "Taxa de serviço",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Bilhetes vendidos por ${org}. Taxa de serviço vendida por ${evoly}: ${fee}${vat ? `, dos quais ${vat} de IVA (${rate})` : ""}. Não reembolsável.`,
    reference: "Referência",
    refund: "Reembolso",
    refundPolicy: {
      NON_REFUNDABLE:
        "Bilhetes não reembolsáveis, salvo cancelamento do evento.",
      ON_REQUEST: "Reembolso a pedido, analisado pelo organizador.",
      ALWAYS: "Reembolsáveis até ao início do evento.",
      UNTIL_DEADLINE:
        "Reembolsáveis até à data-limite fixada pelo organizador.",
    },
    refundUntil: (d: string) => `Reembolsáveis até ${d}.`,
    refundFees: {
      FULL: "O preço dos bilhetes é reembolsado na totalidade.",
      MINUS_FEES: "As taxas de pagamento e de serviço não são reembolsadas.",
    },
    outro:
      "Apresente o código QR de cada bilhete à entrada, no telemóvel ou impresso. Este link é pessoal: não o partilhe.",
  },
  nl: {
    subject: (t: string) => `Je tickets voor ${t}`,
    hello: (n: string) => `Hallo ${n},`,
    intro: (o: string) =>
      `Bedankt voor je bestelling bij ${o}. Je tickets staan klaar.`,
    cta: "Mijn tickets bekijken",
    when: "Wanneer",
    where: "Waar",
    online: "Online",
    total: "Totaal betaald",
    free: "Gratis",
    tickets: "Tickets",
    serviceFee: "Servicekosten",
    feeSeller: (
      org: string,
      evoly: string,
      fee: string,
      vat: string | null,
      rate: string | null,
    ) =>
      `Tickets verkocht door ${org}. Servicekosten verkocht door ${evoly}: ${fee}${vat ? `, waarvan ${vat} btw (${rate})` : ""}. Niet terugbetaalbaar.`,
    reference: "Referentie",
    refund: "Terugbetaling",
    refundPolicy: {
      NON_REFUNDABLE:
        "Tickets worden niet terugbetaald, behalve als het evenement wordt geannuleerd.",
      ON_REQUEST: "Terugbetaling op aanvraag, beoordeeld door de organisator.",
      ALWAYS: "Terugbetaalbaar tot het begin van het evenement.",
      UNTIL_DEADLINE:
        "Terugbetaalbaar tot de uiterste datum van de organisator.",
    },
    refundUntil: (d: string) => `Terugbetaalbaar tot ${d}.`,
    refundFees: {
      FULL: "De ticketprijs wordt volledig terugbetaald.",
      MINUS_FEES: "Betaal- en servicekosten worden niet terugbetaald.",
    },
    outro:
      "Toon de QR-code van elk ticket aan de ingang, op je telefoon of afgedrukt. Deze link is persoonlijk: deel hem niet.",
  },
} as const;

export function orderConfirmationEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  when: string;
  where: string | null;
  online: string | null;
  lines: Array<{ name: string; quantity: number }>;
  total: string | null;
  reference: string;
  url: string;
  firstName: string;
  /** Bloc personnalisé de l'organisateur (éditeur visuel), déjà rendu et nettoyé. */
  custom?: { html: string; text: string } | null;
  /** RG-REF-11 : règle de remboursement rappelée (commandes payantes) ; date limite déjà mise en forme. */
  refund?: {
    policy: "NON_REFUNDABLE" | "UNTIL_DEADLINE" | "ON_REQUEST" | "ALWAYS";
    deadline: string | null;
    feeMode: "FULL" | "MINUS_FEES";
  } | null;
  /**
   * RG-FEE-23 : frais de service payés par l'acheteur, montants déjà mis en forme. Le total est alors détaillé (billets,
   * frais), et Evoly est nommé comme vendeur des frais, avec la TVA comprise.
   */
  serviceFee?: {
    tickets: string;
    fee: string;
    /** Nom, adresse et numéro de TVA d'Evoly. */
    seller: string;
    vat: string | null;
    rate: string | null;
  } | null;
}): RenderedEmail {
  const c = pick(ORDER_COPY, o.locale);
  const fee = o.serviceFee ?? null;
  const feeNote = fee
    ? c.feeSeller(o.organizationName, fee.seller, fee.fee, fee.vat, fee.rate)
    : null;
  const refund = o.refund
    ? [
        o.refund.policy === "UNTIL_DEADLINE" && o.refund.deadline
          ? c.refundUntil(o.refund.deadline)
          : c.refundPolicy[o.refund.policy],
        o.refund.policy === "NON_REFUNDABLE"
          ? ""
          : c.refundFees[o.refund.feeMode],
      ]
        .filter(Boolean)
        .join(" ")
    : null;
  const u = escapeHtml(o.url);
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#555;font-size:13px;width:110px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;font-size:15px">${escapeHtml(value)}</td></tr>`;
  const details = [
    row(c.when, o.when),
    o.where ? row(c.where, o.where) : "",
    o.online ? row(c.online, o.online) : "",
    ...o.lines.map((l) => row(`${l.quantity} ×`, l.name)),
    fee ? row(c.tickets, fee.tickets) : "",
    fee ? row(c.serviceFee, fee.fee) : "",
    row(c.total, o.total ?? c.free),
    row(c.reference, o.reference),
    refund ? row(c.refund, refund) : "",
  ].join("");
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:26px;line-height:1.1;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(o.eventTitle)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:16px">${escapeHtml(c.hello(o.firstName))}<br>${escapeHtml(c.intro(o.organizationName))}</td></tr>
<tr><td style="padding-bottom:20px"><a href="${u}" style="display:inline-block;${brandButton(o.brand)};text-decoration:none;font-weight:600;padding:14px 22px">${escapeHtml(c.cta)}</a></td></tr>
<tr><td style="border-top:1px solid #eee;padding-top:12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${details}</table></td></tr>
${feeNote ? `<tr><td style="font-size:12px;line-height:1.5;color:#555;padding-top:12px">${escapeHtml(feeNote)}</td></tr>` : ""}
${eventBlockRows(o.custom)}
<tr><td style="font-size:13px;line-height:1.6;color:#555;padding-top:16px">${escapeHtml(c.outro)}<br><a href="${u}" style="color:${palette.charbon};word-break:break-all">${u}</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    o.organizationName,
    o.eventTitle,
    "",
    c.hello(o.firstName),
    c.intro(o.organizationName),
    "",
    `${c.cta} : ${o.url}`,
    "",
    `${c.when} : ${o.when}`,
    o.where ? `${c.where} : ${o.where}` : "",
    o.online ? `${c.online} : ${o.online}` : "",
    ...o.lines.map((l) => `${l.quantity} × ${l.name}`),
    fee ? `${c.tickets} : ${fee.tickets}` : "",
    fee ? `${c.serviceFee} : ${fee.fee}` : "",
    `${c.total} : ${o.total ?? c.free}`,
    `${c.reference} : ${o.reference}`,
    refund ? `${c.refund} : ${refund}` : "",
    feeNote ?? "",
    "",
    c.outro,
  ]
    .filter((l) => l !== "")
    .join("\n");
  return {
    subject: c.subject(o.eventTitle),
    html,
    text: o.custom ? `${text}\n\n${o.custom.text}` : text,
  };
}

const LOOKUP_COPY = {
  fr: {
    subject: "Vos billets",
    title: "Vos billets",
    intro:
      "Voici les liens vers vos billets pour les événements à venir. Chaque lien est personnel.",
    cta: "Voir mes billets",
    outro:
      "Vous n’avez rien demandé ? Ignorez cet e-mail : personne d’autre n’a reçu ces liens.",
  },
  en: {
    subject: "Your tickets",
    title: "Your tickets",
    intro:
      "Here are the links to your tickets for upcoming events. Each link is personal.",
    cta: "View my tickets",
    outro:
      "Didn’t ask for this? Ignore this email: nobody else received these links.",
  },
  es: {
    subject: "Tus entradas",
    title: "Tus entradas",
    intro:
      "Aquí tienes los enlaces a tus entradas para los próximos eventos. Cada enlace es personal.",
    cta: "Ver mis entradas",
    outro:
      "¿No lo has pedido tú? Ignora este e-mail: nadie más ha recibido estos enlaces.",
  },
  de: {
    subject: "Ihre Tickets",
    title: "Ihre Tickets",
    intro:
      "Hier sind die Links zu Ihren Tickets für kommende Veranstaltungen. Jeder Link ist persönlich.",
    cta: "Meine Tickets ansehen",
    outro:
      "Sie haben das nicht angefordert? Ignorieren Sie diese E-Mail: Niemand sonst hat diese Links erhalten.",
  },
  it: {
    subject: "I tuoi biglietti",
    title: "I tuoi biglietti",
    intro:
      "Ecco i link ai tuoi biglietti per i prossimi eventi. Ogni link è personale.",
    cta: "Vedi i miei biglietti",
    outro:
      "Non l’hai richiesto tu? Ignora questa e-mail: nessun altro ha ricevuto questi link.",
  },
  pt: {
    subject: "Os seus bilhetes",
    title: "Os seus bilhetes",
    intro:
      "Eis os links para os bilhetes dos seus próximos eventos. Cada link é pessoal.",
    cta: "Ver os meus bilhetes",
    outro:
      "Não foi você que pediu? Ignore este e-mail: mais ninguém recebeu estes links.",
  },
  nl: {
    subject: "Je tickets",
    title: "Je tickets",
    intro:
      "Hier zijn de links naar je tickets voor komende evenementen. Elke link is persoonlijk.",
    cta: "Mijn tickets bekijken",
    outro:
      "Niet aangevraagd? Negeer deze e-mail: niemand anders heeft deze links ontvangen.",
  },
} as const;

/** RG-POST-02 : liens vers les commandes à venir d'une adresse. */
export function ticketsLookupEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  orders: Array<{ eventTitle: string; when: string; url: string }>;
}): RenderedEmail {
  const c = pick(LOOKUP_COPY, o.locale);
  const items = o.orders
    .map(
      (x) =>
        `<tr><td style="padding:12px 0;border-top:1px solid #eee"><div style="font-weight:600;font-size:15px">${escapeHtml(x.eventTitle)}</div><div style="font-size:13px;color:#555;padding-bottom:8px">${escapeHtml(x.when)}</div><a href="${escapeHtml(x.url)}" style="display:inline-block;${brandButton(o.brand)};text-decoration:none;font-weight:600;padding:10px 18px;font-size:14px">${escapeHtml(c.cta)}</a></td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:26px;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(c.title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:12px">${escapeHtml(c.intro)}</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}</table></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:#555;padding-top:16px">${escapeHtml(c.outro)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    o.organizationName,
    c.title,
    "",
    c.intro,
    "",
    ...o.orders.flatMap((x) => [`${x.eventTitle} (${x.when})`, x.url, ""]),
    c.outro,
  ].join("\n");
  return { subject: c.subject, html, text };
}

const RESALE_COPY = {
  fr: {
    SOLD: {
      subject: (e: string) => `Votre place pour ${e} est revendue`,
      body: (a: string | null) =>
        a
          ? `Votre place a trouvé preneur. ${a} vous sont remboursés sur votre moyen de paiement d’origine : comptez quelques jours selon votre banque. Votre ancien billet n’est plus valable.`
          : "Votre place a été transférée à son nouveau titulaire. Votre ancien billet n’est plus valable.",
    },
    CANCELLED: {
      subject: (e: string) => `Votre annonce de revente pour ${e} est retirée`,
      body: () =>
        "La revente a été retirée par l’organisateur. Votre billet reste valable : vous pouvez l’utiliser normalement.",
    },
    EXPIRED: {
      subject: (e: string) =>
        `La revente de votre place pour ${e} est terminée`,
      body: () =>
        "La période de revente est terminée sans que votre place ne trouve preneur. Votre billet reste valable.",
    },
    hello: (n: string) => `Bonjour ${n},`,
  },
  en: {
    SOLD: {
      subject: (e: string) => `Your spot for ${e} has been resold`,
      body: (a: string | null) =>
        a
          ? `Your spot found a buyer. ${a} is being refunded to your original payment method: allow a few days depending on your bank. Your old ticket is no longer valid.`
          : "Your spot has been transferred to its new holder. Your old ticket is no longer valid.",
    },
    CANCELLED: {
      subject: (e: string) => `Your resale listing for ${e} was withdrawn`,
      body: () =>
        "The organiser withdrew the resale. Your ticket is still valid: you can use it as usual.",
    },
    EXPIRED: {
      subject: (e: string) => `The resale of your spot for ${e} has ended`,
      body: () =>
        "The resale period ended without a buyer for your spot. Your ticket is still valid.",
    },
    hello: (n: string) => `Hi ${n},`,
  },
  es: {
    SOLD: {
      subject: (e: string) => `Tu plaza para ${e} se ha revendido`,
      body: (a: string | null) =>
        a
          ? `Tu plaza ha encontrado comprador. Se te reembolsan ${a} en tu método de pago original: cuenta unos días según tu banco. Tu entrada antigua ya no es válida.`
          : "Tu plaza se ha transferido a su nuevo titular. Tu entrada antigua ya no es válida.",
    },
    CANCELLED: {
      subject: (e: string) => `Tu anuncio de reventa para ${e} se ha retirado`,
      body: () =>
        "El organizador ha retirado la reventa. Tu entrada sigue siendo válida: puedes usarla con normalidad.",
    },
    EXPIRED: {
      subject: (e: string) => `La reventa de tu plaza para ${e} ha terminado`,
      body: () =>
        "El periodo de reventa ha terminado sin comprador para tu plaza. Tu entrada sigue siendo válida.",
    },
    hello: (n: string) => `Hola, ${n}:`,
  },
  de: {
    SOLD: {
      subject: (e: string) => `Ihr Platz für ${e} wurde weiterverkauft`,
      body: (a: string | null) =>
        a
          ? `Ihr Platz hat einen Käufer gefunden. ${a} werden auf Ihr ursprüngliches Zahlungsmittel erstattet: Je nach Bank dauert das einige Tage. Ihr altes Ticket ist nicht mehr gültig.`
          : "Ihr Platz wurde auf seinen neuen Inhaber übertragen. Ihr altes Ticket ist nicht mehr gültig.",
    },
    CANCELLED: {
      subject: (e: string) =>
        `Ihr Weiterverkaufsangebot für ${e} wurde zurückgezogen`,
      body: () =>
        "Der Veranstalter hat den Weiterverkauf zurückgezogen. Ihr Ticket bleibt gültig: Sie können es wie gewohnt nutzen.",
    },
    EXPIRED: {
      subject: (e: string) =>
        `Der Weiterverkauf Ihres Platzes für ${e} ist beendet`,
      body: () =>
        "Der Weiterverkaufszeitraum ist ohne Käufer für Ihren Platz zu Ende gegangen. Ihr Ticket bleibt gültig.",
    },
    hello: (n: string) => `Hallo ${n},`,
  },
  it: {
    SOLD: {
      subject: (e: string) => `Il tuo posto per ${e} è stato rivenduto`,
      body: (a: string | null) =>
        a
          ? `Il tuo posto ha trovato un acquirente. Ti vengono rimborsati ${a} sul metodo di pagamento originale: calcola qualche giorno a seconda della banca. Il tuo vecchio biglietto non è più valido.`
          : "Il tuo posto è stato trasferito al nuovo titolare. Il tuo vecchio biglietto non è più valido.",
    },
    CANCELLED: {
      subject: (e: string) =>
        `Il tuo annuncio di rivendita per ${e} è stato ritirato`,
      body: () =>
        "L’organizzatore ha ritirato la rivendita. Il tuo biglietto resta valido: puoi usarlo normalmente.",
    },
    EXPIRED: {
      subject: (e: string) => `La rivendita del tuo posto per ${e} è terminata`,
      body: () =>
        "Il periodo di rivendita è terminato senza acquirenti per il tuo posto. Il tuo biglietto resta valido.",
    },
    hello: (n: string) => `Ciao ${n},`,
  },
  pt: {
    SOLD: {
      subject: (e: string) => `O seu lugar para ${e} foi revendido`,
      body: (a: string | null) =>
        a
          ? `O seu lugar encontrou comprador. Vão ser-lhe reembolsados ${a} no seu meio de pagamento original: conte com alguns dias, consoante o seu banco. O seu bilhete antigo já não é válido.`
          : "O seu lugar foi transferido para o novo titular. O seu bilhete antigo já não é válido.",
    },
    CANCELLED: {
      subject: (e: string) => `O seu anúncio de revenda para ${e} foi retirado`,
      body: () =>
        "O organizador retirou a revenda. O seu bilhete continua válido: pode usá-lo normalmente.",
    },
    EXPIRED: {
      subject: (e: string) => `A revenda do seu lugar para ${e} terminou`,
      body: () =>
        "O período de revenda terminou sem comprador para o seu lugar. O seu bilhete continua válido.",
    },
    hello: (n: string) => `Olá ${n},`,
  },
  nl: {
    SOLD: {
      subject: (e: string) => `Je plaats voor ${e} is doorverkocht`,
      body: (a: string | null) =>
        a
          ? `Je plaats heeft een koper gevonden. ${a} wordt terugbetaald op je oorspronkelijke betaalmethode: reken op enkele dagen, afhankelijk van je bank. Je oude ticket is niet meer geldig.`
          : "Je plaats is overgedragen aan de nieuwe houder. Je oude ticket is niet meer geldig.",
    },
    CANCELLED: {
      subject: (e: string) => `Je doorverkoopaanbod voor ${e} is ingetrokken`,
      body: () =>
        "De organisator heeft de doorverkoop ingetrokken. Je ticket blijft geldig: je kunt het gewoon gebruiken.",
    },
    EXPIRED: {
      subject: (e: string) =>
        `De doorverkoop van je plaats voor ${e} is afgelopen`,
      body: () =>
        "De doorverkoopperiode is afgelopen zonder koper voor je plaats. Je ticket blijft geldig.",
    },
    hello: (n: string) => `Hallo ${n},`,
  },
} as const;

/** E-mails au vendeur : place revendue et montant remboursé, annonce retirée, revente terminée. */
export function resaleSellerEmail(o: {
  brand?: EmailBrand | null;
  kind: "SOLD" | "CANCELLED" | "EXPIRED";
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  firstName: string;
  amount: string | null;
}): RenderedEmail {
  const c = pick(RESALE_COPY, o.locale);
  const k = c[o.kind];
  const body = o.kind === "SOLD" ? c.SOLD.body(o.amount) : k.body(null);
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:24px;line-height:1.15;letter-spacing:-0.6px;padding-bottom:12px">${escapeHtml(k.subject(o.eventTitle))}</td></tr>
<tr><td style="font-size:15px;line-height:1.6">${escapeHtml(c.hello(o.firstName))}<br>${escapeHtml(body)}</td></tr>
</table></td></tr></table></body></html>`;
  return {
    subject: k.subject(o.eventTitle),
    html,
    text: [o.organizationName, "", c.hello(o.firstName), body].join("\n"),
  };
}

const REFUND_COPY = {
  fr: {
    PROCESSED: {
      subject: (e: string) => `Remboursement pour ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `Le remboursement de ${n > 1 ? `${n} billets` : "votre billet"} est en cours : ${a} sur votre moyen de paiement d’origine, sous quelques jours selon votre banque. Ces billets ne sont plus valables.`
          : `${n > 1 ? `Vos ${n} billets sont annulés` : "Votre billet est annulé"}. Ils ne sont plus valables.`,
    },
    REJECTED: {
      subject: (e: string) => `Votre demande de remboursement pour ${e}`,
      body: () =>
        "L’organisateur n’a pas accepté votre demande de remboursement. Vos billets restent valables.",
    },
    CANCELLED: {
      subject: (e: string) => `Événement annulé : ${e}`,
      body: (a: string | null) =>
        a
          ? `L’organisateur a annulé l’événement. Vous êtes remboursé intégralement, sans rien faire : ${a} sur votre moyen de paiement d’origine, sous quelques jours selon votre banque.`
          : "L’organisateur a annulé l’événement. Vos billets ne sont plus valables.",
    },
    hello: (n: string) => `Bonjour ${n},`,
    reason: "Message de l’organisateur :",
  },
  en: {
    PROCESSED: {
      subject: (e: string) => `Refund for ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `The refund for ${n > 1 ? `${n} tickets` : "your ticket"} is on its way: ${a} to your original payment method, within a few days depending on your bank. These tickets are no longer valid.`
          : `${n > 1 ? `Your ${n} tickets are cancelled` : "Your ticket is cancelled"}. They're no longer valid.`,
    },
    REJECTED: {
      subject: (e: string) => `Your refund request for ${e}`,
      body: () =>
        "The organiser didn’t accept your refund request. Your tickets are still valid.",
    },
    CANCELLED: {
      subject: (e: string) => `Event cancelled: ${e}`,
      body: (a: string | null) =>
        a
          ? `The organiser cancelled the event. You’re refunded in full with nothing to do: ${a} to your original payment method, within a few days depending on your bank.`
          : "The organiser cancelled the event. Your tickets are no longer valid.",
    },
    hello: (n: string) => `Hi ${n},`,
    reason: "Message from the organiser:",
  },
  es: {
    PROCESSED: {
      subject: (e: string) => `Reembolso de ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `El reembolso de ${n > 1 ? `tus ${n} entradas` : "tu entrada"} está en camino: ${a} en tu método de pago original, en unos días según tu banco. ${n > 1 ? "Estas entradas ya no son válidas." : "Esta entrada ya no es válida."}`
          : n > 1
            ? `Tus ${n} entradas se han cancelado. Ya no son válidas.`
            : "Tu entrada se ha cancelado. Ya no es válida.",
    },
    REJECTED: {
      subject: (e: string) => `Tu solicitud de reembolso para ${e}`,
      body: () =>
        "El organizador no ha aceptado tu solicitud de reembolso. Tus entradas siguen siendo válidas.",
    },
    CANCELLED: {
      subject: (e: string) => `Evento cancelado: ${e}`,
      body: (a: string | null) =>
        a
          ? `El organizador ha cancelado el evento. Se te reembolsa íntegramente sin que tengas que hacer nada: ${a} en tu método de pago original, en unos días según tu banco.`
          : "El organizador ha cancelado el evento. Tus entradas ya no son válidas.",
    },
    hello: (n: string) => `Hola, ${n}:`,
    reason: "Mensaje del organizador:",
  },
  de: {
    PROCESSED: {
      subject: (e: string) => `Erstattung für ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `Die Erstattung für ${n > 1 ? `Ihre ${n} Tickets` : "Ihr Ticket"} ist unterwegs: ${a} auf Ihr ursprüngliches Zahlungsmittel, je nach Bank innerhalb einiger Tage. ${n > 1 ? "Diese Tickets sind nicht mehr gültig." : "Dieses Ticket ist nicht mehr gültig."}`
          : n > 1
            ? `Ihre ${n} Tickets wurden storniert. Sie sind nicht mehr gültig.`
            : "Ihr Ticket wurde storniert. Es ist nicht mehr gültig.",
    },
    REJECTED: {
      subject: (e: string) => `Ihre Erstattungsanfrage für ${e}`,
      body: () =>
        "Der Veranstalter hat Ihre Erstattungsanfrage nicht angenommen. Ihre Tickets bleiben gültig.",
    },
    CANCELLED: {
      subject: (e: string) => `Veranstaltung abgesagt: ${e}`,
      body: (a: string | null) =>
        a
          ? `Der Veranstalter hat die Veranstaltung abgesagt. Sie erhalten den vollen Betrag zurück, ohne etwas tun zu müssen: ${a} auf Ihr ursprüngliches Zahlungsmittel, je nach Bank innerhalb einiger Tage.`
          : "Der Veranstalter hat die Veranstaltung abgesagt. Ihre Tickets sind nicht mehr gültig.",
    },
    hello: (n: string) => `Hallo ${n},`,
    reason: "Nachricht des Veranstalters:",
  },
  it: {
    PROCESSED: {
      subject: (e: string) => `Rimborso per ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `Il rimborso per ${n > 1 ? `i tuoi ${n} biglietti` : "il tuo biglietto"} è in arrivo: ${a} sul metodo di pagamento originale, entro qualche giorno a seconda della banca. ${n > 1 ? "Questi biglietti non sono più validi." : "Questo biglietto non è più valido."}`
          : n > 1
            ? `I tuoi ${n} biglietti sono stati annullati. Non sono più validi.`
            : "Il tuo biglietto è stato annullato. Non è più valido.",
    },
    REJECTED: {
      subject: (e: string) => `La tua richiesta di rimborso per ${e}`,
      body: () =>
        "L’organizzatore non ha accettato la tua richiesta di rimborso. I tuoi biglietti restano validi.",
    },
    CANCELLED: {
      subject: (e: string) => `Evento annullato: ${e}`,
      body: (a: string | null) =>
        a
          ? `L’organizzatore ha annullato l’evento. Vieni rimborsato per intero senza dover fare nulla: ${a} sul metodo di pagamento originale, entro qualche giorno a seconda della banca.`
          : "L’organizzatore ha annullato l’evento. I tuoi biglietti non sono più validi.",
    },
    hello: (n: string) => `Ciao ${n},`,
    reason: "Messaggio dell’organizzatore:",
  },
  pt: {
    PROCESSED: {
      subject: (e: string) => `Reembolso de ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `O reembolso ${n > 1 ? `dos seus ${n} bilhetes` : "do seu bilhete"} está a caminho: ${a} no seu meio de pagamento original, dentro de alguns dias, consoante o seu banco. ${n > 1 ? "Estes bilhetes já não são válidos." : "Este bilhete já não é válido."}`
          : n > 1
            ? `Os seus ${n} bilhetes foram cancelados. Já não são válidos.`
            : "O seu bilhete foi cancelado. Já não é válido.",
    },
    REJECTED: {
      subject: (e: string) => `O seu pedido de reembolso para ${e}`,
      body: () =>
        "O organizador não aceitou o seu pedido de reembolso. Os seus bilhetes continuam válidos.",
    },
    CANCELLED: {
      subject: (e: string) => `Evento cancelado: ${e}`,
      body: (a: string | null) =>
        a
          ? `O organizador cancelou o evento. É reembolsado na totalidade, sem ter nada a fazer: ${a} no seu meio de pagamento original, dentro de alguns dias, consoante o seu banco.`
          : "O organizador cancelou o evento. Os seus bilhetes já não são válidos.",
    },
    hello: (n: string) => `Olá ${n},`,
    reason: "Mensagem do organizador:",
  },
  nl: {
    PROCESSED: {
      subject: (e: string) => `Terugbetaling voor ${e}`,
      body: (a: string | null, n: number) =>
        a
          ? `De terugbetaling voor ${n > 1 ? `je ${n} tickets` : "je ticket"} is onderweg: ${a} op je oorspronkelijke betaalmethode, binnen enkele dagen afhankelijk van je bank. ${n > 1 ? "Deze tickets zijn niet meer geldig." : "Dit ticket is niet meer geldig."}`
          : n > 1
            ? `Je ${n} tickets zijn geannuleerd. Ze zijn niet meer geldig.`
            : "Je ticket is geannuleerd. Het is niet meer geldig.",
    },
    REJECTED: {
      subject: (e: string) => `Je aanvraag tot terugbetaling voor ${e}`,
      body: () =>
        "De organisator heeft je aanvraag tot terugbetaling niet aanvaard. Je tickets blijven geldig.",
    },
    CANCELLED: {
      subject: (e: string) => `Evenement geannuleerd: ${e}`,
      body: (a: string | null) =>
        a
          ? `De organisator heeft het evenement geannuleerd. Je krijgt alles terug zonder iets te hoeven doen: ${a} op je oorspronkelijke betaalmethode, binnen enkele dagen afhankelijk van je bank.`
          : "De organisator heeft het evenement geannuleerd. Je tickets zijn niet meer geldig.",
    },
    hello: (n: string) => `Hallo ${n},`,
    reason: "Bericht van de organisator:",
  },
} as const;

/** E-mails de remboursement (section 9.14) : remboursement envoyé, demande refusée, événement annulé. */
export function refundEmail(o: {
  brand?: EmailBrand | null;
  kind: "PROCESSED" | "REJECTED" | "CANCELLED";
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  firstName: string;
  amount: string | null;
  count: number;
  message?: string | null;
}): RenderedEmail {
  const c = pick(REFUND_COPY, o.locale);
  const subject = c[o.kind].subject(o.eventTitle);
  const body =
    o.kind === "PROCESSED"
      ? c.PROCESSED.body(o.amount, o.count)
      : o.kind === "CANCELLED"
        ? c.CANCELLED.body(o.amount)
        : c.REJECTED.body();
  const note = o.message
    ? `<tr><td style="font-size:14px;line-height:1.6;padding-top:12px;color:#555">${escapeHtml(c.reason)}<br>${escapeHtml(o.message)}</td></tr>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:24px;line-height:1.15;letter-spacing:-0.6px;padding-bottom:12px">${escapeHtml(subject)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6">${escapeHtml(c.hello(o.firstName))}<br>${escapeHtml(body)}</td></tr>${note}
</table></td></tr></table></body></html>`;
  return {
    subject,
    html,
    text: [
      o.organizationName,
      "",
      c.hello(o.firstName),
      body,
      o.message ? `\n${c.reason}\n${o.message}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

/** Valeurs des e-mails d'abonnement (facture, rappel de prélèvement, abonnement enregistré), déjà mises en forme dans la langue de l'organisation. */
export interface SubVars {
  number?: string;
  amount?: string;
  nextDate?: string;
  nextAmount?: string;
  method?: string | null;
}
type SubText = string | ((v: SubVars) => string);

const SUB_COPY = {
  fr: {
    STARTED: {
      subject: "Bienvenue dans Evoly Pro",
      body: "Votre organisation est passée en Pro : commission plafonnée à 1 € par billet, prix dynamiques, marque personnalisée et équipe. Vous pouvez gérer votre abonnement à tout moment.",
    },
    PAYMENT_FAILED: {
      subject: "Le paiement de votre abonnement Pro a échoué",
      body: "Une nouvelle tentative aura lieu automatiquement. Pour éviter le retour en Free, 7 jours après le premier échec, réglez ou changez de moyen de paiement depuis la page Abonnement.",
    },
    ENDED: {
      subject: "Votre organisation est repassée en Free",
      body: "Rien n’est supprimé : vos événements, vos réglages de marque et vos paliers de prix sont conservés. La commission est de nouveau plafonnée à 2,50 €, la marque Evoly s’affiche, les paliers des événements publiés restent appliqués sans modification possible, et les membres autres que le propriétaire n’ont plus accès. Tout revient en repassant en Pro.",
    },
    PRO_ENDING: {
      subject: "Votre Pro se termine dans 3 jours",
      body: "Pour garder Pro, abonnez-vous depuis la page Abonnement : votre première période payée commencera à la fin de celle-ci. Sinon, votre organisation repassera en Free, sans rien perdre.",
    },
    INVOICE: {
      subject: (v: SubVars) => `Votre facture Evoly Pro ${v.number}`,
      body: (v: SubVars) =>
        `Merci pour votre paiement de ${v.amount}. Votre facture est jointe à cet e-mail ; elle reste disponible sur la page Abonnement.${v.nextDate ? ` Prochain paiement le ${v.nextDate} : ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) =>
        `Votre abonnement Pro sera renouvelé le ${v.nextDate}`,
      body: (v: SubVars) =>
        `${v.nextAmount} seront prélevés le ${v.nextDate}${v.method ? ` (${v.method})` : ""}. Pour changer de périodicité ou résilier, rendez-vous sur la page Abonnement avant cette date.`,
    },
    SCHEDULED: {
      subject: "Votre abonnement Evoly Pro est enregistré",
      body: (v: SubVars) =>
        `Votre moyen de paiement est enregistré${v.method ? ` (${v.method})` : ""}. Rien à payer avant le ${v.nextDate} : ${v.nextAmount} seront prélevés ce jour-là, puis à chaque échéance. Les ${v.amount} de vérification vous sont remboursés. Vous pouvez changer de périodicité ou résilier à tout moment depuis la page Abonnement.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `Premier prélèvement Evoly Pro le ${v.nextDate}`,
      body: (v: SubVars) =>
        `Votre période en cours se termine le ${v.nextDate} : ${v.nextAmount} seront alors prélevés${v.method ? ` (${v.method})` : ""}, puis à chaque échéance. Pour changer de périodicité ou résilier, rendez-vous sur la page Abonnement avant cette date.`,
    },
    cta: "Gérer mon abonnement",
    hello: (n: string) => `Bonjour ${n},`,
  },
  en: {
    STARTED: {
      subject: "Welcome to Evoly Pro",
      body: "Your organisation is now on Pro: fee capped at €1 per ticket, dynamic pricing, custom branding and team. You can manage your subscription at any time.",
    },
    PAYMENT_FAILED: {
      subject: "Your Pro subscription payment failed",
      body: "We’ll try again automatically. To avoid returning to Free, 7 days after the first failure, pay or change your payment method from the Billing page.",
    },
    ENDED: {
      subject: "Your organisation is back on Free",
      body: "Nothing is deleted: your events, branding settings and price tiers are kept. The fee is capped at €2.50 again, the Evoly brand shows, tiers on published events keep applying but can't be edited, and members other than the owner lose access. Everything comes back when you return to Pro.",
    },
    PRO_ENDING: {
      subject: "Your Pro ends in 3 days",
      body: "To keep Pro, subscribe from the Billing page: your first paid period will start when this one ends. Otherwise your organisation returns to Free, without losing anything.",
    },
    INVOICE: {
      subject: (v: SubVars) => `Your Evoly Pro invoice ${v.number}`,
      body: (v: SubVars) =>
        `Thank you for your payment of ${v.amount}. Your invoice is attached to this email and stays available on the Billing page.${v.nextDate ? ` Next payment on ${v.nextDate}: ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) => `Your Pro subscription renews on ${v.nextDate}`,
      body: (v: SubVars) =>
        `${v.nextAmount} will be charged on ${v.nextDate}${v.method ? ` (${v.method})` : ""}. To switch billing period or cancel, go to the Billing page before that date.`,
    },
    SCHEDULED: {
      subject: "Your Evoly Pro subscription is set up",
      body: (v: SubVars) =>
        `Your payment method is saved${v.method ? ` (${v.method})` : ""}. Nothing to pay before ${v.nextDate}: ${v.nextAmount} will be charged on that day, then at each renewal. The ${v.amount} verification payment is refunded to you. You can switch billing period or cancel at any time from the Billing page.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `First Evoly Pro charge on ${v.nextDate}`,
      body: (v: SubVars) =>
        `Your current period ends on ${v.nextDate}: ${v.nextAmount} will then be charged${v.method ? ` (${v.method})` : ""}, then at each renewal. To switch billing period or cancel, go to the Billing page before that date.`,
    },
    cta: "Manage my subscription",
    hello: (n: string) => `Hi ${n},`,
  },
  es: {
    STARTED: {
      subject: "Te damos la bienvenida a Evoly Pro",
      body: "Tu organización ya está en Pro: comisión con un máximo de 1 € por entrada, precios dinámicos, marca propia y equipo. Puedes gestionar tu suscripción en cualquier momento.",
    },
    PAYMENT_FAILED: {
      subject: "El pago de tu suscripción Pro ha fallado",
      body: "Lo volveremos a intentar automáticamente. Para no volver a Free, 7 días después del primer fallo, paga o cambia tu método de pago desde la página Suscripción.",
    },
    ENDED: {
      subject: "Tu organización ha vuelto a Free",
      body: "No se elimina nada: tus eventos, tu configuración de marca y tus tramos de precio se conservan. La comisión vuelve a tener un máximo de 2,50 €, se muestra la marca Evoly, los tramos de los eventos publicados siguen aplicándose pero no se pueden modificar, y los miembros distintos del propietario pierden el acceso. Todo vuelve al pasar de nuevo a Pro.",
    },
    PRO_ENDING: {
      subject: "Tu Pro termina dentro de 3 días",
      body: "Para seguir en Pro, suscríbete desde la página Suscripción: tu primer periodo de pago empezará cuando termine este. Si no, tu organización volverá a Free, sin perder nada.",
    },
    INVOICE: {
      subject: (v: SubVars) => `Tu factura de Evoly Pro ${v.number}`,
      body: (v: SubVars) =>
        `Gracias por tu pago de ${v.amount}. Tu factura va adjunta a este correo y sigue disponible en la página Suscripción.${v.nextDate ? ` Próximo pago el ${v.nextDate}: ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) => `Tu suscripción Pro se renueva el ${v.nextDate}`,
      body: (v: SubVars) =>
        `Se cobrarán ${v.nextAmount} el ${v.nextDate}${v.method ? ` (${v.method})` : ""}. Para cambiar de periodicidad o cancelar, ve a la página Suscripción antes de esa fecha.`,
    },
    SCHEDULED: {
      subject: "Tu suscripción a Evoly Pro está registrada",
      body: (v: SubVars) =>
        `Tu medio de pago está registrado${v.method ? ` (${v.method})` : ""}. No tienes nada que pagar antes del ${v.nextDate}: ese día se cobrarán ${v.nextAmount}, y después en cada renovación. Te devolvemos los ${v.amount} de verificación. Puedes cambiar de periodicidad o cancelar en cualquier momento desde la página Suscripción.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `Primer cobro de Evoly Pro el ${v.nextDate}`,
      body: (v: SubVars) =>
        `Tu periodo actual termina el ${v.nextDate}: ese día se cobrarán ${v.nextAmount}${v.method ? ` (${v.method})` : ""}, y después en cada renovación. Para cambiar de periodicidad o cancelar, ve a la página Suscripción antes de esa fecha.`,
    },
    cta: "Gestionar mi suscripción",
    hello: (n: string) => `Hola, ${n}:`,
  },
  de: {
    STARTED: {
      subject: "Willkommen bei Evoly Pro",
      body: "Ihre Organisation ist jetzt im Pro-Tarif: Gebühr höchstens 1 € pro Ticket, dynamische Preise, eigene Marke und Team. Sie können Ihr Abo jederzeit verwalten.",
    },
    PAYMENT_FAILED: {
      subject: "Die Zahlung Ihres Pro-Abos ist fehlgeschlagen",
      body: "Wir versuchen es automatisch erneut. Um nicht 7 Tage nach dem ersten Fehlschlag zu Free zurückzukehren, bezahlen Sie oder ändern Sie Ihr Zahlungsmittel auf der Seite Abo.",
    },
    ENDED: {
      subject: "Ihre Organisation ist wieder im Free-Tarif",
      body: "Es wird nichts gelöscht: Ihre Veranstaltungen, Markeneinstellungen und Preisstufen bleiben erhalten. Die Gebühr ist wieder auf 2,50 € begrenzt, die Marke Evoly wird angezeigt, Preisstufen veröffentlichter Veranstaltungen gelten weiter, sind aber nicht mehr änderbar, und Mitglieder außer dem Inhaber verlieren den Zugang. Alles kommt zurück, wenn Sie wieder zu Pro wechseln.",
    },
    PRO_ENDING: {
      subject: "Ihr Pro endet in 3 Tagen",
      body: "Um Pro zu behalten, schließen Sie auf der Seite Abo ein Abo ab: Ihr erster bezahlter Zeitraum beginnt, wenn dieser endet. Andernfalls kehrt Ihre Organisation zu Free zurück, ohne dass etwas verloren geht.",
    },
    INVOICE: {
      subject: (v: SubVars) => `Ihre Rechnung für Evoly Pro ${v.number}`,
      body: (v: SubVars) =>
        `Vielen Dank für Ihre Zahlung von ${v.amount}. Die Rechnung ist dieser E-Mail beigefügt und bleibt auf der Seite Abo verfügbar.${v.nextDate ? ` Nächste Zahlung am ${v.nextDate}: ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) => `Ihr Pro-Abo verlängert sich am ${v.nextDate}`,
      body: (v: SubVars) =>
        `Am ${v.nextDate} werden ${v.nextAmount} eingezogen${v.method ? ` (${v.method})` : ""}. Um den Abrechnungszeitraum zu wechseln oder zu kündigen, besuchen Sie vor diesem Datum die Seite Abo.`,
    },
    SCHEDULED: {
      subject: "Ihr Evoly-Pro-Abo ist eingerichtet",
      body: (v: SubVars) =>
        `Ihre Zahlungsmethode ist gespeichert${v.method ? ` (${v.method})` : ""}. Vor dem ${v.nextDate} zahlen Sie nichts: An diesem Tag werden ${v.nextAmount} eingezogen, danach bei jeder Verlängerung. Die ${v.amount} der Überprüfung erhalten Sie zurück. Den Abrechnungszeitraum wechseln oder kündigen können Sie jederzeit auf der Seite Abo.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `Erste Abbuchung für Evoly Pro am ${v.nextDate}`,
      body: (v: SubVars) =>
        `Ihr laufender Zeitraum endet am ${v.nextDate}: Dann werden ${v.nextAmount} eingezogen${v.method ? ` (${v.method})` : ""}, danach bei jeder Verlängerung. Um den Abrechnungszeitraum zu wechseln oder zu kündigen, besuchen Sie vor diesem Datum die Seite Abo.`,
    },
    cta: "Mein Abo verwalten",
    hello: (n: string) => `Hallo ${n},`,
  },
  it: {
    STARTED: {
      subject: "Benvenuto in Evoly Pro",
      body: "La tua organizzazione è ora in Pro: commissione con un tetto di 1 € a biglietto, prezzi dinamici, brand personalizzato e team. Puoi gestire l’abbonamento in qualsiasi momento.",
    },
    PAYMENT_FAILED: {
      subject: "Il pagamento del tuo abbonamento Pro non è riuscito",
      body: "Riproveremo automaticamente. Per evitare il ritorno a Free, 7 giorni dopo il primo errore, paga o cambia metodo di pagamento dalla pagina Abbonamento.",
    },
    ENDED: {
      subject: "La tua organizzazione è tornata a Free",
      body: "Non viene eliminato nulla: eventi, impostazioni del brand e fasce di prezzo vengono conservati. La commissione torna ad avere un tetto di 2,50 €, compare il brand Evoly, le fasce degli eventi pubblicati restano applicate ma non sono più modificabili, e i membri diversi dal proprietario perdono l’accesso. Tutto torna ripassando a Pro.",
    },
    PRO_ENDING: {
      subject: "Il tuo Pro termina tra 3 giorni",
      body: "Per restare in Pro, abbonati dalla pagina Abbonamento: il tuo primo periodo a pagamento inizierà alla fine di questo. Altrimenti la tua organizzazione tornerà a Free, senza perdere nulla.",
    },
    INVOICE: {
      subject: (v: SubVars) => `La tua fattura Evoly Pro ${v.number}`,
      body: (v: SubVars) =>
        `Grazie per il pagamento di ${v.amount}. La fattura è allegata a questa e-mail e resta disponibile nella pagina Abbonamento.${v.nextDate ? ` Prossimo pagamento il ${v.nextDate}: ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) =>
        `Il tuo abbonamento Pro si rinnova il ${v.nextDate}`,
      body: (v: SubVars) =>
        `Il ${v.nextDate} verranno addebitati ${v.nextAmount}${v.method ? ` (${v.method})` : ""}. Per cambiare periodicità o disdire, vai alla pagina Abbonamento prima di quella data.`,
    },
    SCHEDULED: {
      subject: "Il tuo abbonamento Evoly Pro è registrato",
      body: (v: SubVars) =>
        `Il tuo metodo di pagamento è registrato${v.method ? ` (${v.method})` : ""}. Nulla da pagare prima del ${v.nextDate}: quel giorno verranno addebitati ${v.nextAmount}, poi a ogni rinnovo. I ${v.amount} di verifica ti vengono rimborsati. Puoi cambiare periodicità o disdire in qualsiasi momento dalla pagina Abbonamento.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `Primo addebito Evoly Pro il ${v.nextDate}`,
      body: (v: SubVars) =>
        `Il tuo periodo in corso termina il ${v.nextDate}: verranno allora addebitati ${v.nextAmount}${v.method ? ` (${v.method})` : ""}, poi a ogni rinnovo. Per cambiare periodicità o disdire, vai alla pagina Abbonamento prima di quella data.`,
    },
    cta: "Gestisci il mio abbonamento",
    hello: (n: string) => `Ciao ${n},`,
  },
  pt: {
    STARTED: {
      subject: "Bem-vindo ao Evoly Pro",
      body: "A sua organização está agora no Pro: comissão com um máximo de 1 € por bilhete, preços dinâmicos, marca própria e equipa. Pode gerir a sua subscrição a qualquer momento.",
    },
    PAYMENT_FAILED: {
      subject: "O pagamento da sua subscrição Pro falhou",
      body: "Vamos tentar de novo automaticamente. Para evitar o regresso ao Free, 7 dias depois da primeira falha, pague ou mude de meio de pagamento na página Subscrição.",
    },
    ENDED: {
      subject: "A sua organização voltou ao Free",
      body: "Nada é eliminado: os seus eventos, as definições da marca e os escalões de preço são mantidos. A comissão volta a ter um máximo de 2,50 €, a marca Evoly aparece, os escalões dos eventos publicados continuam a aplicar-se mas já não podem ser alterados, e os membros que não sejam o proprietário perdem o acesso. Tudo volta ao passar de novo a Pro.",
    },
    PRO_ENDING: {
      subject: "O seu Pro termina daqui a 3 dias",
      body: "Para manter o Pro, subscreva na página Subscrição: o seu primeiro período pago começará quando este terminar. Caso contrário, a sua organização regressa ao Free, sem perder nada.",
    },
    INVOICE: {
      subject: (v: SubVars) => `A sua fatura Evoly Pro ${v.number}`,
      body: (v: SubVars) =>
        `Obrigado pelo seu pagamento de ${v.amount}. A fatura vai em anexo a este e-mail e continua disponível na página Subscrição.${v.nextDate ? ` Próximo pagamento a ${v.nextDate}: ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) => `A sua subscrição Pro renova-se a ${v.nextDate}`,
      body: (v: SubVars) =>
        `Serão cobrados ${v.nextAmount} a ${v.nextDate}${v.method ? ` (${v.method})` : ""}. Para mudar a periodicidade ou cancelar, vá à página Subscrição antes dessa data.`,
    },
    SCHEDULED: {
      subject: "A sua subscrição Evoly Pro está registada",
      body: (v: SubVars) =>
        `O seu meio de pagamento está registado${v.method ? ` (${v.method})` : ""}. Nada a pagar antes de ${v.nextDate}: nesse dia serão cobrados ${v.nextAmount}, e depois em cada renovação. Os ${v.amount} de verificação são-lhe reembolsados. Pode mudar a periodicidade ou cancelar a qualquer momento na página Subscrição.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `Primeira cobrança Evoly Pro a ${v.nextDate}`,
      body: (v: SubVars) =>
        `O seu período atual termina a ${v.nextDate}: serão então cobrados ${v.nextAmount}${v.method ? ` (${v.method})` : ""}, e depois em cada renovação. Para mudar a periodicidade ou cancelar, vá à página Subscrição antes dessa data.`,
    },
    cta: "Gerir a minha subscrição",
    hello: (n: string) => `Olá ${n},`,
  },
  nl: {
    STARTED: {
      subject: "Welkom bij Evoly Pro",
      body: "Je organisatie zit nu in Pro: commissie met een plafond van € 1 per ticket, dynamische prijzen, eigen merk en team. Je kunt je abonnement op elk moment beheren.",
    },
    PAYMENT_FAILED: {
      subject: "De betaling van je Pro-abonnement is mislukt",
      body: "We proberen het automatisch opnieuw. Om 7 dagen na de eerste mislukte betaling niet terug te vallen naar Free, betaal je of wijzig je je betaalmethode via de pagina Abonnement.",
    },
    ENDED: {
      subject: "Je organisatie zit weer in Free",
      body: "Er wordt niets verwijderd: je evenementen, merkinstellingen en prijsniveaus blijven bewaard. De commissie heeft weer een plafond van € 2,50, het merk Evoly wordt getoond, prijsniveaus van gepubliceerde evenementen blijven gelden maar zijn niet meer te wijzigen, en leden behalve de eigenaar verliezen hun toegang. Alles komt terug als je opnieuw overstapt naar Pro.",
    },
    PRO_ENDING: {
      subject: "Je Pro eindigt over 3 dagen",
      body: "Om Pro te houden, neem je een abonnement via de pagina Abonnement: je eerste betaalde periode begint wanneer deze eindigt. Anders valt je organisatie terug naar Free, zonder iets te verliezen.",
    },
    INVOICE: {
      subject: (v: SubVars) => `Je factuur voor Evoly Pro ${v.number}`,
      body: (v: SubVars) =>
        `Bedankt voor je betaling van ${v.amount}. De factuur zit als bijlage bij deze e-mail en blijft beschikbaar op de pagina Abonnement.${v.nextDate ? ` Volgende betaling op ${v.nextDate}: ${v.nextAmount}${v.method ? ` (${v.method})` : ""}.` : ""}`,
    },
    RENEWAL_NOTICE: {
      subject: (v: SubVars) =>
        `Je Pro-abonnement wordt verlengd op ${v.nextDate}`,
      body: (v: SubVars) =>
        `Op ${v.nextDate} wordt ${v.nextAmount} afgeschreven${v.method ? ` (${v.method})` : ""}. Wil je van periode wisselen of opzeggen, ga dan vóór die datum naar de pagina Abonnement.`,
    },
    SCHEDULED: {
      subject: "Je Evoly Pro-abonnement is geregistreerd",
      body: (v: SubVars) =>
        `Je betaalmethode is opgeslagen${v.method ? ` (${v.method})` : ""}. Vóór ${v.nextDate} betaal je niets: op die dag wordt ${v.nextAmount} afgeschreven, daarna bij elke verlenging. De ${v.amount} van de controle krijg je terug. Je kunt op elk moment van periode wisselen of opzeggen via de pagina Abonnement.`,
    },
    FIRST_CHARGE: {
      subject: (v: SubVars) => `Eerste afschrijving Evoly Pro op ${v.nextDate}`,
      body: (v: SubVars) =>
        `Je huidige periode eindigt op ${v.nextDate}: dan wordt ${v.nextAmount} afgeschreven${v.method ? ` (${v.method})` : ""}, daarna bij elke verlenging. Wil je van periode wisselen of opzeggen, ga dan vóór die datum naar de pagina Abonnement.`,
    },
    cta: "Mijn abonnement beheren",
    hello: (n: string) => `Hallo ${n},`,
  },
} as const;

/** E-mails de l'abonnement Pro (RG-SUB-03, RG-SUB-06, RG-SUB-08). */
export type SubscriptionEmailKind =
  | "STARTED"
  | "PRO_ENDING"
  | "PAYMENT_FAILED"
  | "ENDED"
  | "INVOICE"
  | "RENEWAL_NOTICE"
  | "SCHEDULED"
  | "FIRST_CHARGE";

export function subscriptionEmail(o: {
  kind: SubscriptionEmailKind;
  locale: Locale;
  organizationName: string;
  firstName: string;
  url: string;
  vars?: SubVars;
}): RenderedEmail {
  const c = pick(SUB_COPY, o.locale);
  const text = (t: SubText) => (typeof t === "string" ? t : t(o.vars ?? {}));
  const k = {
    subject: text(c[o.kind].subject),
    body: text(c[o.kind].body),
  };
  const u = escapeHtml(o.url);
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:22px;letter-spacing:-0.5px;padding-bottom:16px">evoly</td></tr>
<tr><td style="font-size:14px;padding-bottom:8px">${escapeHtml(o.organizationName)}</td></tr>
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:24px;line-height:1.15;letter-spacing:-0.6px;padding-bottom:12px">${escapeHtml(k.subject)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:24px">${escapeHtml(c.hello(o.firstName))}<br>${escapeHtml(k.body)}</td></tr>
<tr><td><a href="${u}" style="display:inline-block;background:${palette.rose};color:${palette.charbon};text-decoration:none;font-weight:600;padding:14px 22px;border-radius:999px">${escapeHtml(c.cta)}</a></td></tr>
</table></td></tr></table></body></html>`;
  return {
    subject: k.subject,
    html,
    text: [
      o.organizationName,
      "",
      c.hello(o.firstName),
      k.body,
      "",
      `${c.cta} : ${o.url}`,
    ].join("\n"),
  };
}

/** En-tête des e-mails aux acheteurs : logo de l'organisation (Pro) ou son nom. */
export function brandHeader(name: string, brand?: EmailBrand | null): string {
  return brand?.logoUrl
    ? `<img src="${escapeHtml(brand.logoUrl)}" alt="${escapeHtml(name)}" height="40" style="height:40px;width:auto;border:0;display:block">`
    : escapeHtml(name);
}

/** Boutons des e-mails aux acheteurs : couleur d'accent de l'organisation (Pro), texte lisible (RG-BRD-01). */
export function brandButton(brand?: EmailBrand | null): string {
  const colors = brand?.accent
    ? `background:${brand.accent};color:${brand.accentInk}`
    : `background:${palette.rose};color:${palette.charbon}`;
  return `${colors};border-radius:${brand?.buttonRadius ?? "999px"}`;
}

/** Police des titres des e-mails aux acheteurs : celle de la marque, sinon Archivo Black (charte). */
export function brandHeading(brand?: EmailBrand | null): string {
  return (
    brand?.headingFont ?? "'Archivo Black',Arial Black,Arial,sans-serif"
  ).replace(/"/g, "'");
}

const REMINDER_COPY = {
  fr: {
    REMINDER_J7: (e: string) => `Plus qu’une semaine avant ${e}`,
    REMINDER_J1: (e: string) => `C’est demain : ${e}`,
    REMINDER_J0: (e: string) => `C’est aujourd’hui : ${e}`,
    hello: (n: string) => `Bonjour ${n},`,
    body: (n: number) =>
      n > 1
        ? `Vos ${n} billets sont prêts : présentez un QR code par personne à l’entrée.`
        : "Votre billet est prêt : présentez son QR code à l’entrée.",
    cta: "Voir mes billets",
    when: "Quand",
    where: "Où",
    reason: (org: string, e: string) =>
      `Vous recevez cet e-mail car vous avez un billet pour ${e}, organisé par ${org}.`,
    unsubscribe: "Ne plus recevoir de rappels pour cet événement",
  },
  en: {
    REMINDER_J7: (e: string) => `One week to go: ${e}`,
    REMINDER_J1: (e: string) => `It’s tomorrow: ${e}`,
    REMINDER_J0: (e: string) => `It’s today: ${e}`,
    hello: (n: string) => `Hi ${n},`,
    body: (n: number) =>
      n > 1
        ? `Your ${n} tickets are ready: show one QR code per person at the entrance.`
        : "Your ticket is ready: show its QR code at the entrance.",
    cta: "See my tickets",
    when: "When",
    where: "Where",
    reason: (org: string, e: string) =>
      `You’re receiving this email because you have a ticket for ${e}, organised by ${org}.`,
    unsubscribe: "Stop reminders for this event",
  },
  es: {
    REMINDER_J7: (e: string) => `Falta una semana: ${e}`,
    REMINDER_J1: (e: string) => `Es mañana: ${e}`,
    REMINDER_J0: (e: string) => `Es hoy: ${e}`,
    hello: (n: string) => `Hola, ${n}:`,
    body: (n: number) =>
      n > 1
        ? `Tus ${n} entradas están listas: muestra un código QR por persona en el acceso.`
        : "Tu entrada está lista: muestra su código QR en el acceso.",
    cta: "Ver mis entradas",
    when: "Cuándo",
    where: "Dónde",
    reason: (org: string, e: string) =>
      `Recibes este e-mail porque tienes una entrada para ${e}, organizado por ${org}.`,
    unsubscribe: "Dejar de recibir recordatorios de este evento",
  },
  de: {
    REMINDER_J7: (e: string) => `Noch eine Woche: ${e}`,
    REMINDER_J1: (e: string) => `Morgen ist es so weit: ${e}`,
    REMINDER_J0: (e: string) => `Heute ist es so weit: ${e}`,
    hello: (n: string) => `Hallo ${n},`,
    body: (n: number) =>
      n > 1
        ? `Ihre ${n} Tickets sind bereit: Zeigen Sie am Eingang einen QR-Code pro Person vor.`
        : "Ihr Ticket ist bereit: Zeigen Sie seinen QR-Code am Eingang vor.",
    cta: "Meine Tickets ansehen",
    when: "Wann",
    where: "Wo",
    reason: (org: string, e: string) =>
      `Sie erhalten diese E-Mail, weil Sie ein Ticket für ${e} haben, veranstaltet von ${org}.`,
    unsubscribe: "Keine Erinnerungen mehr für diese Veranstaltung",
  },
  it: {
    REMINDER_J7: (e: string) => `Manca una settimana: ${e}`,
    REMINDER_J1: (e: string) => `È domani: ${e}`,
    REMINDER_J0: (e: string) => `È oggi: ${e}`,
    hello: (n: string) => `Ciao ${n},`,
    body: (n: number) =>
      n > 1
        ? `I tuoi ${n} biglietti sono pronti: mostra un codice QR per persona all’ingresso.`
        : "Il tuo biglietto è pronto: mostra il suo codice QR all’ingresso.",
    cta: "Vedi i miei biglietti",
    when: "Quando",
    where: "Dove",
    reason: (org: string, e: string) =>
      `Ricevi questa e-mail perché hai un biglietto per ${e}, organizzato da ${org}.`,
    unsubscribe: "Non ricevere più promemoria per questo evento",
  },
  pt: {
    REMINDER_J7: (e: string) => `Falta uma semana: ${e}`,
    REMINDER_J1: (e: string) => `É amanhã: ${e}`,
    REMINDER_J0: (e: string) => `É hoje: ${e}`,
    hello: (n: string) => `Olá ${n},`,
    body: (n: number) =>
      n > 1
        ? `Os seus ${n} bilhetes estão prontos: apresente um código QR por pessoa à entrada.`
        : "O seu bilhete está pronto: apresente o código QR à entrada.",
    cta: "Ver os meus bilhetes",
    when: "Quando",
    where: "Onde",
    reason: (org: string, e: string) =>
      `Recebe este e-mail porque tem um bilhete para ${e}, organizado por ${org}.`,
    unsubscribe: "Deixar de receber lembretes deste evento",
  },
  nl: {
    REMINDER_J7: (e: string) => `Nog een week: ${e}`,
    REMINDER_J1: (e: string) => `Het is morgen: ${e}`,
    REMINDER_J0: (e: string) => `Het is vandaag: ${e}`,
    hello: (n: string) => `Hallo ${n},`,
    body: (n: number) =>
      n > 1
        ? `Je ${n} tickets staan klaar: toon aan de ingang één QR-code per persoon.`
        : "Je ticket staat klaar: toon de QR-code aan de ingang.",
    cta: "Mijn tickets bekijken",
    when: "Wanneer",
    where: "Waar",
    reason: (org: string, e: string) =>
      `Je ontvangt deze e-mail omdat je een ticket hebt voor ${e}, georganiseerd door ${org}.`,
    unsubscribe: "Geen herinneringen meer voor dit evenement",
  },
} as const;

/** US-MKT-01 : rappels J-7, J-1 et jour J (e-mails de service), pied de page obligatoire (RG-MKT-02). */
export function reminderEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  type: "REMINDER_J7" | "REMINDER_J1" | "REMINDER_J0";
  organizationName: string;
  organizationAddress: string;
  firstName: string;
  eventTitle: string;
  when: string;
  where: string;
  tickets: number;
  ticketsUrl: string;
  unsubscribeEventUrl: string;
  /** Bloc personnalisé de l'organisateur (éditeur visuel), déjà rendu et nettoyé. */
  custom?: { html: string; text: string } | null;
}): RenderedEmail {
  const c = pick(REMINDER_COPY, o.locale);
  const subject = c[o.type](o.eventTitle);
  const row = (k: string, v: string) =>
    v
      ? `<tr><td style="padding:6px 16px 6px 0;color:#555;font-size:14px;vertical-align:top">${escapeHtml(k)}</td><td style="padding:6px 0;font-size:14px">${escapeHtml(v)}</td></tr>`
      : "";
  const footer = `${escapeHtml(o.organizationName)}${o.organizationAddress ? ` · ${escapeHtml(o.organizationAddress)}` : ""}<br>${escapeHtml(c.reason(o.organizationName, o.eventTitle))}<br><a href="${escapeHtml(o.unsubscribeEventUrl)}" style="color:#555">${escapeHtml(c.unsubscribe)}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:24px;line-height:1.15;letter-spacing:-0.6px;padding-bottom:12px">${escapeHtml(subject)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:20px">${escapeHtml(c.hello(o.firstName))}<br>${escapeHtml(c.body(o.tickets))}</td></tr>
<tr><td style="padding-bottom:20px"><table role="presentation" cellpadding="0" cellspacing="0">${row(c.when, o.when)}${row(c.where, o.where)}</table></td></tr>
<tr><td style="padding-bottom:24px"><a href="${escapeHtml(o.ticketsUrl)}" style="display:inline-block;${brandButton(o.brand)};text-decoration:none;font-weight:600;padding:14px 22px">${escapeHtml(c.cta)}</a></td></tr>
${eventBlockRows(o.custom)}
<tr><td style="border-top:1px solid #eee;padding-top:16px;font-size:12px;line-height:1.6;color:#555">${footer}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    o.organizationName,
    "",
    c.hello(o.firstName),
    c.body(o.tickets),
    "",
    `${c.when} : ${o.when}`,
    o.where ? `${c.where} : ${o.where}` : "",
    "",
    `${c.cta} : ${o.ticketsUrl}`,
    "",
    "-",
    c.reason(o.organizationName, o.eventTitle),
    `${c.unsubscribe} : ${o.unsubscribeEventUrl}`,
  ]
    .filter((l) => l !== undefined)
    .join("\n");
  return {
    subject,
    html,
    text: o.custom ? `${text}\n\n${o.custom.text}` : text,
  };
}

const SEAT_COPY = {
  fr: {
    subject: (e: string) => `Votre place a changé : ${e}`,
    hello: (n: string) => `Bonjour ${n},`,
    body: (from: string, to: string) =>
      `L’organisateur vous a attribué une nouvelle place : ${to}, au lieu de ${from}. Votre billet est mis à jour : utilisez la nouvelle version.`,
    cta: "Voir mes billets",
  },
  en: {
    subject: (e: string) => `Your seat has changed: ${e}`,
    hello: (n: string) => `Hi ${n},`,
    body: (from: string, to: string) =>
      `The organiser gave you a new seat: ${to}, instead of ${from}. Your ticket has been updated: please use the new version.`,
    cta: "View my tickets",
  },
  es: {
    subject: (e: string) => `Tu plaza ha cambiado: ${e}`,
    hello: (n: string) => `Hola, ${n}:`,
    body: (from: string, to: string) =>
      `El organizador te ha asignado una nueva plaza: ${to}, en lugar de ${from}. Tu entrada se ha actualizado: usa la nueva versión.`,
    cta: "Ver mis entradas",
  },
  de: {
    subject: (e: string) => `Ihr Platz hat sich geändert: ${e}`,
    hello: (n: string) => `Hallo ${n},`,
    body: (from: string, to: string) =>
      `Der Veranstalter hat Ihnen einen neuen Platz zugewiesen: ${to} statt ${from}. Ihr Ticket wurde aktualisiert: Bitte verwenden Sie die neue Version.`,
    cta: "Meine Tickets ansehen",
  },
  it: {
    subject: (e: string) => `Il tuo posto è cambiato: ${e}`,
    hello: (n: string) => `Ciao ${n},`,
    body: (from: string, to: string) =>
      `L’organizzatore ti ha assegnato un nuovo posto: ${to}, invece di ${from}. Il tuo biglietto è stato aggiornato: usa la nuova versione.`,
    cta: "Vedi i miei biglietti",
  },
  pt: {
    subject: (e: string) => `O seu lugar mudou: ${e}`,
    hello: (n: string) => `Olá ${n},`,
    body: (from: string, to: string) =>
      `O organizador atribuiu-lhe um novo lugar: ${to}, em vez de ${from}. O seu bilhete foi atualizado: use a nova versão.`,
    cta: "Ver os meus bilhetes",
  },
  nl: {
    subject: (e: string) => `Je plaats is gewijzigd: ${e}`,
    hello: (n: string) => `Hallo ${n},`,
    body: (from: string, to: string) =>
      `De organisator heeft je een nieuwe plaats gegeven: ${to}, in plaats van ${from}. Je ticket is bijgewerkt: gebruik de nieuwe versie.`,
    cta: "Mijn tickets bekijken",
  },
} as const;

/** Section 9.9 : l'organisateur a changé l'acheteur de place ; lien vers les billets mis à jour. */
export function seatChangedEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  firstName: string;
  from: string;
  to: string;
  url: string;
}): RenderedEmail {
  const c = pick(SEAT_COPY, o.locale);
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:24px;line-height:1.15;letter-spacing:-0.6px;padding-bottom:12px">${escapeHtml(c.subject(o.eventTitle))}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:20px">${escapeHtml(c.hello(o.firstName))}<br>${escapeHtml(c.body(o.from, o.to))}</td></tr>
<tr><td><a href="${escapeHtml(o.url)}" style="display:inline-block;background:${palette.charbon};color:${palette.creme};text-decoration:none;font-weight:700;border-radius:999px;padding:14px 24px">${escapeHtml(c.cta)}</a></td></tr>
</table></td></tr></table></body></html>`;
  return {
    subject: c.subject(o.eventTitle),
    html,
    text: [
      o.organizationName,
      "",
      c.hello(o.firstName),
      c.body(o.from, o.to),
      "",
      `${c.cta} : ${o.url}`,
    ].join("\n"),
  };
}

const ALERT_COPY = {
  fr: {
    subject: (e: string) => `${e} : les billets sont en vente`,
    title: "Les ventes sont ouvertes",
    intro: (e: string) =>
      `Vous nous avez demandé de vous prévenir : les billets pour ${e} sont en vente.`,
    cta: "Voir les billets",
    outro:
      "Vous recevez cet e-mail parce que vous avez demandé à être prévenu de l’ouverture des ventes de cet événement. Vous ne recevrez pas d’autre message à ce sujet.",
    unsubscribe: "Supprimer mon alerte",
  },
  en: {
    subject: (e: string) => `${e}: tickets are on sale`,
    title: "Tickets are on sale",
    intro: (e: string) =>
      `You asked us to let you know: tickets for ${e} are now on sale.`,
    cta: "See tickets",
    outro:
      "You are receiving this email because you asked to be notified when tickets for this event go on sale. You won’t receive any other message about it.",
    unsubscribe: "Delete my alert",
  },
  es: {
    subject: (e: string) => `${e}: las entradas ya están a la venta`,
    title: "Las entradas ya están a la venta",
    intro: (e: string) =>
      `Nos pediste que te avisáramos: las entradas para ${e} ya están a la venta.`,
    cta: "Ver las entradas",
    outro:
      "Recibes este e-mail porque pediste que te avisáramos de la apertura de la venta de este evento. No recibirás ningún otro mensaje sobre ello.",
    unsubscribe: "Eliminar mi aviso",
  },
  de: {
    subject: (e: string) => `${e}: Tickets sind im Verkauf`,
    title: "Der Verkauf hat begonnen",
    intro: (e: string) =>
      `Sie wollten benachrichtigt werden: Tickets für ${e} sind jetzt erhältlich.`,
    cta: "Tickets ansehen",
    outro:
      "Sie erhalten diese E-Mail, weil Sie über den Verkaufsstart dieser Veranstaltung informiert werden wollten. Sie erhalten dazu keine weitere Nachricht.",
    unsubscribe: "Meine Benachrichtigung löschen",
  },
  it: {
    subject: (e: string) => `${e}: i biglietti sono in vendita`,
    title: "I biglietti sono in vendita",
    intro: (e: string) =>
      `Ci hai chiesto di avvisarti: i biglietti per ${e} sono in vendita.`,
    cta: "Vedi i biglietti",
    outro:
      "Ricevi questa e-mail perché hai chiesto di essere avvisato dell’apertura delle vendite di questo evento. Non riceverai altri messaggi in merito.",
    unsubscribe: "Elimina il mio avviso",
  },
  pt: {
    subject: (e: string) => `${e}: os bilhetes estão à venda`,
    title: "Os bilhetes estão à venda",
    intro: (e: string) =>
      `Pediu-nos para o avisar: os bilhetes para ${e} já estão à venda.`,
    cta: "Ver os bilhetes",
    outro:
      "Recebe este e-mail porque pediu para ser avisado da abertura das vendas deste evento. Não receberá outras mensagens sobre o assunto.",
    unsubscribe: "Eliminar o meu aviso",
  },
  nl: {
    subject: (e: string) => `${e}: tickets zijn te koop`,
    title: "De verkoop is begonnen",
    intro: (e: string) =>
      `Je vroeg ons je te verwittigen: tickets voor ${e} zijn nu te koop.`,
    cta: "Bekijk de tickets",
    outro:
      "Je ontvangt deze e-mail omdat je wilde weten wanneer de verkoop voor dit evenement start. Je krijgt hierover geen ander bericht.",
    unsubscribe: "Mijn melding verwijderen",
  },
};

/** « Prévenez-moi » (RG-PRG-04) : l'unique e-mail envoyé à l'ouverture des ventes, aux couleurs de l'organisation. */
export function salesOpenEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  when: string;
  url: string;
  unsubscribeUrl: string;
}): RenderedEmail {
  const c = pick(ALERT_COPY, o.locale);
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:26px;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(c.title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:6px">${escapeHtml(c.intro(o.eventTitle))}</td></tr>
<tr><td style="font-size:14px;color:#555;padding-bottom:20px">${escapeHtml(o.when)}</td></tr>
<tr><td><a href="${escapeHtml(o.url)}" style="display:inline-block;background:${palette.charbon};color:${palette.blanc};text-decoration:none;font-weight:600;border-radius:999px;padding:14px 26px">${escapeHtml(c.cta)}</a></td></tr>
<tr><td style="font-size:12px;line-height:1.6;color:#777;padding-top:24px">${escapeHtml(c.outro)} <a href="${escapeHtml(o.unsubscribeUrl)}" style="color:#777">${escapeHtml(c.unsubscribe)}</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    o.organizationName,
    c.title,
    "",
    c.intro(o.eventTitle),
    o.when,
    "",
    `${c.cta} : ${o.url}`,
    "",
    c.outro,
    `${c.unsubscribe} : ${o.unsubscribeUrl}`,
  ].join("\n");
  return { subject: c.subject(o.eventTitle), html, text };
}

const LATE_COPY = {
  fr: {
    subject: (e: string) => `${e} : votre paiement est remboursé`,
    title: "Votre paiement est remboursé",
    body: (e: string, a: string) =>
      `Votre paiement pour ${e} est arrivé après la fin de votre réservation, et les places n’étaient plus disponibles. Nous vous avons remboursé ${a} : le montant apparaîtra sur votre compte sous quelques jours.`,
    outro: "Aucune action n’est nécessaire de votre part.",
  },
  en: {
    subject: (e: string) => `${e}: your payment has been refunded`,
    title: "Your payment has been refunded",
    body: (e: string, a: string) =>
      `Your payment for ${e} arrived after your reservation ended, and the tickets were no longer available. We have refunded ${a}: it will appear on your account within a few days.`,
    outro: "You don’t need to do anything.",
  },
  es: {
    subject: (e: string) => `${e}: tu pago ha sido reembolsado`,
    title: "Tu pago ha sido reembolsado",
    body: (e: string, a: string) =>
      `Tu pago para ${e} llegó después del final de tu reserva y las entradas ya no estaban disponibles. Te hemos reembolsado ${a}: aparecerá en tu cuenta en unos días.`,
    outro: "No tienes que hacer nada.",
  },
  de: {
    subject: (e: string) => `${e}: Ihre Zahlung wurde erstattet`,
    title: "Ihre Zahlung wurde erstattet",
    body: (e: string, a: string) =>
      `Ihre Zahlung für ${e} ist nach Ablauf Ihrer Reservierung eingegangen, und die Tickets waren nicht mehr verfügbar. Wir haben Ihnen ${a} erstattet: Der Betrag erscheint in wenigen Tagen auf Ihrem Konto.`,
    outro: "Sie müssen nichts tun.",
  },
  it: {
    subject: (e: string) => `${e}: il tuo pagamento è stato rimborsato`,
    title: "Il tuo pagamento è stato rimborsato",
    body: (e: string, a: string) =>
      `Il tuo pagamento per ${e} è arrivato dopo la fine della prenotazione e i biglietti non erano più disponibili. Ti abbiamo rimborsato ${a}: comparirà sul tuo conto entro pochi giorni.`,
    outro: "Non devi fare nulla.",
  },
  pt: {
    subject: (e: string) => `${e}: o seu pagamento foi reembolsado`,
    title: "O seu pagamento foi reembolsado",
    body: (e: string, a: string) =>
      `O seu pagamento para ${e} chegou depois do fim da sua reserva e os bilhetes já não estavam disponíveis. Reembolsámos ${a}: o valor aparecerá na sua conta dentro de alguns dias.`,
    outro: "Não precisa de fazer nada.",
  },
  nl: {
    subject: (e: string) => `${e}: je betaling is terugbetaald`,
    title: "Je betaling is terugbetaald",
    body: (e: string, a: string) =>
      `Je betaling voor ${e} kwam binnen na het einde van je reservering en de tickets waren niet meer beschikbaar. We hebben ${a} terugbetaald: het bedrag staat binnen enkele dagen op je rekening.`,
    outro: "Je hoeft niets te doen.",
  },
};

/** `order.late_payment_refunded` (section 10) : paiement arrivé après l'expiration de la réservation, places épuisées, remboursement intégral. */
export function latePaymentRefundEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  amount: string;
}): RenderedEmail {
  const c = pick(LATE_COPY, o.locale);
  const html = `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:26px;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(c.title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:12px">${escapeHtml(c.body(o.eventTitle, o.amount))}</td></tr>
<tr><td style="font-size:13px;color:#777">${escapeHtml(c.outro)}</td></tr>
</table></td></tr></table></body></html>`;
  return {
    subject: c.subject(o.eventTitle),
    html,
    text: [
      o.organizationName,
      c.title,
      "",
      c.body(o.eventTitle, o.amount),
      "",
      c.outro,
    ].join("\n"),
  };
}

/** Liste d'attente (section 9.30) : confirmation d'inscription et place libérée. */
const WAITLIST_COPY = {
  fr: {
    joinedSubject: (e: string) => `${e} : vous êtes sur la liste d’attente`,
    joinedTitle: "Vous êtes sur la liste d’attente",
    joinedBody: (e: string, t: string) =>
      `Le tarif ${t} de ${e} est complet. Dès qu’une place se libère, nous vous écrivons, dans l’ordre d’inscription.`,
    offerSubject: (e: string) => `${e} : une place s’est libérée pour vous`,
    offerTitle: "Une place s’est libérée pour vous",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} places` : "Une place"} au tarif ${t} de ${e} vous ${n > 1 ? "sont réservées" : "est réservée"}.`,
    offerUntil: (d: string) =>
      `Réservation valable jusqu’à ${d}. Passé ce délai, elle sera proposée à la personne suivante.`,
    cta: "Réserver ma place",
    outro: "Vous ne souhaitez plus attendre ?",
    unsubscribe: "Quitter la liste d’attente",
  },
  en: {
    joinedSubject: (e: string) => `${e}: you are on the waiting list`,
    joinedTitle: "You are on the waiting list",
    joinedBody: (e: string, t: string) =>
      `The ${t} ticket for ${e} is sold out. As soon as a place frees up, we will email you, in the order people signed up.`,
    offerSubject: (e: string) => `${e}: a place has freed up for you`,
    offerTitle: "A place has freed up for you",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} places` : "A place"} at the ${t} price for ${e} ${n > 1 ? "are" : "is"} held for you.`,
    offerUntil: (d: string) =>
      `Held until ${d}. After that, it will be offered to the next person.`,
    cta: "Get my place",
    outro: "Don’t want to wait any longer?",
    unsubscribe: "Leave the waiting list",
  },
  nl: {
    joinedSubject: (e: string) => `${e}: je staat op de wachtlijst`,
    joinedTitle: "Je staat op de wachtlijst",
    joinedBody: (e: string, t: string) =>
      `Het tarief ${t} van ${e} is uitverkocht. Zodra er een plaats vrijkomt, mailen we je, in volgorde van inschrijving.`,
    offerSubject: (e: string) => `${e}: er is een plaats vrijgekomen voor jou`,
    offerTitle: "Er is een plaats vrijgekomen voor jou",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} plaatsen` : "Eén plaats"} aan het tarief ${t} van ${e} ${n > 1 ? "zijn" : "is"} voor je gereserveerd.`,
    offerUntil: (d: string) =>
      `Gereserveerd tot ${d}. Daarna gaat ze naar de volgende persoon.`,
    cta: "Mijn plaats reserveren",
    outro: "Wil je niet langer wachten?",
    unsubscribe: "De wachtlijst verlaten",
  },
  de: {
    joinedSubject: (e: string) => `${e}: Sie stehen auf der Warteliste`,
    joinedTitle: "Sie stehen auf der Warteliste",
    joinedBody: (e: string, t: string) =>
      `Der Tarif ${t} für ${e} ist ausverkauft. Sobald ein Platz frei wird, schreiben wir Ihnen, in der Reihenfolge der Anmeldung.`,
    offerSubject: (e: string) => `${e}: Ein Platz ist für Sie frei geworden`,
    offerTitle: "Ein Platz ist für Sie frei geworden",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} Plätze` : "Ein Platz"} zum Tarif ${t} für ${e} ${n > 1 ? "sind" : "ist"} für Sie reserviert.`,
    offerUntil: (d: string) =>
      `Reserviert bis ${d}. Danach wird er der nächsten Person angeboten.`,
    cta: "Meinen Platz sichern",
    outro: "Sie möchten nicht mehr warten?",
    unsubscribe: "Warteliste verlassen",
  },
  es: {
    joinedSubject: (e: string) => `${e}: estás en la lista de espera`,
    joinedTitle: "Estás en la lista de espera",
    joinedBody: (e: string, t: string) =>
      `La tarifa ${t} de ${e} está agotada. En cuanto se libere una plaza, te escribiremos, por orden de inscripción.`,
    offerSubject: (e: string) => `${e}: se ha liberado una plaza para ti`,
    offerTitle: "Se ha liberado una plaza para ti",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} plazas` : "Una plaza"} con la tarifa ${t} de ${e} ${n > 1 ? "están reservadas" : "está reservada"} para ti.`,
    offerUntil: (d: string) =>
      `Reservada hasta ${d}. Después, se ofrecerá a la siguiente persona.`,
    cta: "Reservar mi plaza",
    outro: "¿Ya no quieres esperar?",
    unsubscribe: "Salir de la lista de espera",
  },
  it: {
    joinedSubject: (e: string) => `${e}: sei in lista d’attesa`,
    joinedTitle: "Sei in lista d’attesa",
    joinedBody: (e: string, t: string) =>
      `La tariffa ${t} di ${e} è esaurita. Appena si libera un posto, ti scriviamo, in ordine di iscrizione.`,
    offerSubject: (e: string) => `${e}: si è liberato un posto per te`,
    offerTitle: "Si è liberato un posto per te",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} posti` : "Un posto"} con la tariffa ${t} di ${e} ${n > 1 ? "sono riservati" : "è riservato"} per te.`,
    offerUntil: (d: string) =>
      `Riservato fino a ${d}. Dopo, sarà proposto alla persona successiva.`,
    cta: "Prenota il mio posto",
    outro: "Non vuoi più aspettare?",
    unsubscribe: "Lascia la lista d’attesa",
  },
  pt: {
    joinedSubject: (e: string) => `${e}: está na lista de espera`,
    joinedTitle: "Está na lista de espera",
    joinedBody: (e: string, t: string) =>
      `A tarifa ${t} de ${e} está esgotada. Assim que um lugar ficar livre, escrevemos-lhe, por ordem de inscrição.`,
    offerSubject: (e: string) => `${e}: ficou um lugar livre para si`,
    offerTitle: "Ficou um lugar livre para si",
    offerBody: (e: string, t: string, n: number) =>
      `${n > 1 ? `${n} lugares` : "Um lugar"} na tarifa ${t} de ${e} ${n > 1 ? "estão reservados" : "está reservado"} para si.`,
    offerUntil: (d: string) =>
      `Reservado até ${d}. Depois, será proposto à pessoa seguinte.`,
    cta: "Reservar o meu lugar",
    outro: "Já não quer esperar?",
    unsubscribe: "Sair da lista de espera",
  },
};

function waitlistHtml(o: {
  brand?: EmailBrand | null;
  organizationName: string;
  title: string;
  body: string;
  note?: string;
  cta?: { label: string; url: string };
  outro: string;
  unsubscribe: string;
  unsubscribeUrl: string;
}) {
  return `<!doctype html><html><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-size:14px;padding-bottom:8px">${brandHeader(o.organizationName, o.brand)}</td></tr>
<tr><td style="font-family:${brandHeading(o.brand)};font-size:26px;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(o.title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:${o.note ? 6 : 20}px">${escapeHtml(o.body)}</td></tr>
${o.note ? `<tr><td style="font-size:14px;color:#555;padding-bottom:20px">${escapeHtml(o.note)}</td></tr>` : ""}
${o.cta ? `<tr><td><a href="${escapeHtml(o.cta.url)}" style="display:inline-block;background:${palette.charbon};color:${palette.blanc};text-decoration:none;font-weight:600;border-radius:999px;padding:14px 26px">${escapeHtml(o.cta.label)}</a></td></tr>` : ""}
<tr><td style="font-size:12px;line-height:1.6;color:#777;padding-top:24px">${escapeHtml(o.outro)} <a href="${escapeHtml(o.unsubscribeUrl)}" style="color:#777">${escapeHtml(o.unsubscribe)}</a></td></tr>
</table></td></tr></table></body></html>`;
}

export function waitlistJoinedEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  ticketTypeName: string;
  unsubscribeUrl: string;
}): RenderedEmail {
  const c = pick(WAITLIST_COPY, o.locale);
  const body = c.joinedBody(o.eventTitle, o.ticketTypeName);
  const html = waitlistHtml({
    brand: o.brand,
    organizationName: o.organizationName,
    title: c.joinedTitle,
    body,
    outro: c.outro,
    unsubscribe: c.unsubscribe,
    unsubscribeUrl: o.unsubscribeUrl,
  });
  const text = [
    o.organizationName,
    c.joinedTitle,
    "",
    body,
    "",
    c.outro,
    `${c.unsubscribe} : ${o.unsubscribeUrl}`,
  ].join("\n");
  return { subject: c.joinedSubject(o.eventTitle), html, text };
}

export function waitlistOfferEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  ticketTypeName: string;
  quantity: number;
  until: string;
  url: string;
  unsubscribeUrl: string;
}): RenderedEmail {
  const c = pick(WAITLIST_COPY, o.locale);
  const body = c.offerBody(o.eventTitle, o.ticketTypeName, o.quantity);
  const note = c.offerUntil(o.until);
  const html = waitlistHtml({
    brand: o.brand,
    organizationName: o.organizationName,
    title: c.offerTitle,
    body,
    note,
    cta: { label: c.cta, url: o.url },
    outro: c.outro,
    unsubscribe: c.unsubscribe,
    unsubscribeUrl: o.unsubscribeUrl,
  });
  const text = [
    o.organizationName,
    c.offerTitle,
    "",
    body,
    note,
    "",
    `${c.cta} : ${o.url}`,
    "",
    c.outro,
    `${c.unsubscribe} : ${o.unsubscribeUrl}`,
  ].join("\n");
  return { subject: c.offerSubject(o.eventTitle), html, text };
}

const WAITLIST_RESALE_COPY = {
  fr: {
    subject: (e: string) => `${e} : une place est en revente pour vous`,
    title: "Une place est en revente pour vous",
    body: (e: string, t: string) =>
      `Une place au tarif ${t} de ${e} vient d’être mise en revente. Elle est proposée d’abord aux inscrits de la liste d’attente : le premier à l’acheter l’obtient.`,
    until: (d: string) => `Réservée aux inscrits jusqu’à ${d}.`,
    cta: "Voir la place",
  },
  en: {
    subject: (e: string) => `${e}: a place is up for resale for you`,
    title: "A place is up for resale for you",
    body: (e: string, t: string) =>
      `A ${t} place for ${e} has just been put up for resale. It is offered first to people on the waiting list: the first to buy it gets it.`,
    until: (d: string) => `Reserved for the waiting list until ${d}.`,
    cta: "See the place",
  },
  nl: {
    subject: (e: string) => `${e}: er is een plaats te koop voor jou`,
    title: "Er is een plaats te koop voor jou",
    body: (e: string, t: string) =>
      `Er is net een plaats aan het tarief ${t} van ${e} doorverkocht. Ze gaat eerst naar wie op de wachtlijst staat: wie ze als eerste koopt, krijgt ze.`,
    until: (d: string) => `Voorbehouden aan de wachtlijst tot ${d}.`,
    cta: "De plaats bekijken",
  },
  de: {
    subject: (e: string) => `${e}: Ein Platz wird für Sie weiterverkauft`,
    title: "Ein Platz wird für Sie weiterverkauft",
    body: (e: string, t: string) =>
      `Ein Platz zum Tarif ${t} für ${e} wurde gerade zum Weiterverkauf angeboten. Er wird zuerst den Personen auf der Warteliste angeboten: Wer zuerst kauft, bekommt ihn.`,
    until: (d: string) => `Bis ${d} der Warteliste vorbehalten.`,
    cta: "Platz ansehen",
  },
  es: {
    subject: (e: string) => `${e}: hay una plaza en reventa para ti`,
    title: "Hay una plaza en reventa para ti",
    body: (e: string, t: string) =>
      `Acaba de ponerse en reventa una plaza con la tarifa ${t} de ${e}. Se ofrece primero a la lista de espera: quien la compre primero se la queda.`,
    until: (d: string) => `Reservada a la lista de espera hasta ${d}.`,
    cta: "Ver la plaza",
  },
  it: {
    subject: (e: string) => `${e}: c’è un posto in rivendita per te`,
    title: "C’è un posto in rivendita per te",
    body: (e: string, t: string) =>
      `Un posto con la tariffa ${t} di ${e} è appena stato messo in rivendita. È proposto prima agli iscritti alla lista d’attesa: chi lo compra per primo lo ottiene.`,
    until: (d: string) => `Riservato alla lista d’attesa fino a ${d}.`,
    cta: "Vedi il posto",
  },
  pt: {
    subject: (e: string) => `${e}: há um lugar em revenda para si`,
    title: "Há um lugar em revenda para si",
    body: (e: string, t: string) =>
      `Um lugar na tarifa ${t} de ${e} acabou de ser posto em revenda. É proposto primeiro a quem está na lista de espera: quem o comprar primeiro fica com ele.`,
    until: (d: string) => `Reservado à lista de espera até ${d}.`,
    cta: "Ver o lugar",
  },
};

/** Liste d'attente : place mise en revente, proposée d'abord aux inscrits pendant le délai choisi par l'organisateur. */
export function waitlistResaleEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  ticketTypeName: string;
  until: string;
  url: string;
  unsubscribeUrl: string;
}): RenderedEmail {
  const c = pick(WAITLIST_RESALE_COPY, o.locale);
  const w = pick(WAITLIST_COPY, o.locale);
  const body = c.body(o.eventTitle, o.ticketTypeName);
  const note = c.until(o.until);
  const html = waitlistHtml({
    brand: o.brand,
    organizationName: o.organizationName,
    title: c.title,
    body,
    note,
    cta: { label: c.cta, url: o.url },
    outro: w.outro,
    unsubscribe: w.unsubscribe,
    unsubscribeUrl: o.unsubscribeUrl,
  });
  const text = [
    o.organizationName,
    c.title,
    "",
    body,
    note,
    "",
    `${c.cta} : ${o.url}`,
    "",
    w.outro,
    `${w.unsubscribe} : ${o.unsubscribeUrl}`,
  ].join("\n");
  return { subject: c.subject(o.eventTitle), html, text };
}
