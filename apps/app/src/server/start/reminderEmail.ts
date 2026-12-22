import type { Locale } from "@evoly/i18n";
import { palette } from "@evoly/ui";
import { escapeHtml, type RenderedEmail } from "@/server/email/templates";

/**
 * E-mail du rappel de la création rapide (RG-ONB-07), provisoire : la session des e-mails le reprendra dans ses modèles
 * (`startMollieReminderEmail` de templates.ts, même signature), avec la nouvelle charte. Un seul e-mail, demandé par
 * l'organisateur sur la page publiée : relier Mollie pour ouvrir la vente.
 */
const COPY: Record<
  Locale,
  {
    subject: (title: string) => string;
    hello: (firstName: string | null) => string;
    intro: (title: string) => string;
    button: string;
    why: (organization: string | null) => string;
    stop: string;
  }
> = {
  fr: {
    subject: (t) => `Rappel\u00a0: ouvrez la vente de ${t}`,
    hello: (n) => (n ? `Bonjour ${n},` : "Bonjour,"),
    intro: (t) =>
      `${t} est en ligne et ses billets sont «\u00a0bientôt en vente\u00a0». Reliez Mollie pour ouvrir la vente\u00a0: cela prend quelques minutes.`,
    button: "Relier Mollie",
    why: (o) =>
      `Vous avez demandé ce rappel${o ? ` pour ${o}` : ""} sur evoly.me. Il n’y en aura pas d’autre.`,
    stop: "Ne plus recevoir de rappel",
  },
  en: {
    subject: (t) => `Reminder: open ticket sales for ${t}`,
    hello: (n) => (n ? `Hello ${n},` : "Hello,"),
    intro: (t) =>
      `${t} is live and its tickets show “on sale soon”. Connect Mollie to open sales: it only takes a few minutes.`,
    button: "Connect Mollie",
    why: (o) =>
      `You asked for this reminder${o ? ` for ${o}` : ""} on evoly.me. There won’t be another one.`,
    stop: "Stop reminders",
  },
  nl: {
    subject: (t) => `Herinnering: open de ticketverkoop van ${t}`,
    hello: (n) => (n ? `Hallo ${n},` : "Hallo,"),
    intro: (t) =>
      `${t} staat online en de tickets staan op ‘binnenkort te koop’. Koppel Mollie om de verkoop te openen: dat duurt maar een paar minuten.`,
    button: "Mollie koppelen",
    why: (o) =>
      `Je hebt deze herinnering${o ? ` voor ${o}` : ""} aangevraagd op evoly.me. Er volgt geen andere.`,
    stop: "Geen herinneringen meer",
  },
  de: {
    subject: (t) => `Erinnerung: Öffnen Sie den Ticketverkauf für ${t}`,
    hello: (n) => (n ? `Hallo ${n},` : "Hallo,"),
    intro: (t) =>
      `${t} ist online und die Tickets sind „bald erhältlich“. Verbinden Sie Mollie, um den Verkauf zu öffnen: Das dauert nur wenige Minuten.`,
    button: "Mollie verbinden",
    why: (o) =>
      `Sie haben diese Erinnerung${o ? ` für ${o}` : ""} auf evoly.me angefordert. Es folgt keine weitere.`,
    stop: "Keine Erinnerungen mehr",
  },
  es: {
    subject: (t) => `Recordatorio: abre la venta de ${t}`,
    hello: (n) => (n ? `Hola, ${n}:` : "Hola:"),
    intro: (t) =>
      `${t} está en línea y sus entradas están «próximamente a la venta». Conecta Mollie para abrir la venta: solo lleva unos minutos.`,
    button: "Conectar Mollie",
    why: (o) =>
      `Pediste este recordatorio${o ? ` para ${o}` : ""} en evoly.me. No habrá otro.`,
    stop: "No recibir más recordatorios",
  },
  it: {
    subject: (t) => `Promemoria: apri la vendita di ${t}`,
    hello: (n) => (n ? `Ciao ${n},` : "Ciao,"),
    intro: (t) =>
      `${t} è online e i suoi biglietti sono «presto in vendita». Collega Mollie per aprire la vendita: bastano pochi minuti.`,
    button: "Collega Mollie",
    why: (o) =>
      `Hai chiesto questo promemoria${o ? ` per ${o}` : ""} su evoly.me. Non ne arriveranno altri.`,
    stop: "Non ricevere più promemoria",
  },
  pt: {
    subject: (t) => `Lembrete: abra a venda de ${t}`,
    hello: (n) => (n ? `Olá ${n},` : "Olá,"),
    intro: (t) =>
      `${t} está online e os bilhetes estão «brevemente à venda». Ligue a Mollie para abrir a venda: leva só alguns minutos.`,
    button: "Ligar a Mollie",
    why: (o) =>
      `Pediu este lembrete${o ? ` para ${o}` : ""} em evoly.me. Não haverá outro.`,
    stop: "Não receber mais lembretes",
  },
};

export function startMollieReminderEmail({
  title,
  date,
  organization,
  firstName,
  mollieUrl,
  unsubscribeUrl,
  locale,
}: {
  title: string;
  date: string;
  organization: string | null;
  firstName: string | null;
  mollieUrl: string;
  unsubscribeUrl: string;
  locale: Locale;
}): RenderedEmail {
  const c = COPY[locale] ?? COPY.fr;
  const h = escapeHtml;
  // même mise en page que les autres e-mails du compte (le code de connexion), jusqu'à la nouvelle charte
  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:22px;letter-spacing:-0.5px;padding-bottom:16px">evoly</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:12px">${h(c.hello(firstName))}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:16px">${h(c.intro(title))}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:24px"><b>${h(title)}</b><br>${h(date)}</td></tr>
<tr><td style="padding-bottom:28px"><a href="${h(mollieUrl)}" style="display:inline-block;background:${palette.charbon};color:${palette.blanc};text-decoration:none;font-weight:600;font-size:15px;padding:14px 22px;border-radius:999px">${h(c.button)}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:${palette.graphite}">${h(c.why(organization))} <a href="${h(unsubscribeUrl)}" style="color:${palette.graphite}">${h(c.stop)}</a></td></tr>
</table></td></tr></table></body></html>`;
  return {
    subject: c.subject(title),
    html,
    // les liens chacun sur sa ligne, sous leur libellé : sans ponctuation qui change d'une langue à l'autre
    text: `${c.hello(firstName)}\n\n${c.intro(title)}\n\n${title}\n${date}\n\n${c.button}\n${mollieUrl}\n\n${c.why(organization)}\n${c.stop}\n${unsubscribeUrl}`,
  };
}
