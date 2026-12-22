import type { Locale } from "@evoly/i18n";
import { palette } from "@evoly/ui";
import { escapeHtml, type RenderedEmail } from "@/server/email/templates";

/**
 * E-mail du code de connexion (RG-AUTH-09), provisoire : la session des e-mails le reprendra dans ses modèles, avec la
 * nouvelle charte. Ni bouton ni lien : le code se tape, ce qui ne laisse rien à cliquer dans un faux e-mail.
 */
const COPY: Record<
  Locale,
  {
    subject: (c: string) => string;
    title: string;
    intro: string;
    outro: string;
  }
> = {
  fr: {
    subject: (c) => `${c} est votre code Evoly`,
    title: "Votre code",
    intro: "Saisissez ce code pour vous connecter à Evoly :",
    outro:
      "Il est valable 10 minutes. Si vous n’avez rien demandé, ignorez cet e-mail : personne ne peut se connecter sans ce code.",
  },
  en: {
    subject: (c) => `${c} is your Evoly code`,
    title: "Your code",
    intro: "Enter this code to sign in to Evoly:",
    outro:
      "It is valid for 10 minutes. If you didn’t ask for it, ignore this email: no one can sign in without this code.",
  },
  nl: {
    subject: (c) => `${c} is je Evoly-code`,
    title: "Je code",
    intro: "Vul deze code in om in te loggen bij Evoly:",
    outro:
      "Hij is 10 minuten geldig. Heb je niets gevraagd? Negeer deze e-mail: zonder deze code kan niemand inloggen.",
  },
  de: {
    subject: (c) => `${c} ist Ihr Evoly-Code`,
    title: "Ihr Code",
    intro: "Geben Sie diesen Code ein, um sich bei Evoly anzumelden:",
    outro:
      "Er ist 10 Minuten gültig. Wenn Sie nichts angefordert haben, ignorieren Sie diese E-Mail: Ohne diesen Code kann sich niemand anmelden.",
  },
  es: {
    subject: (c) => `${c} es tu código de Evoly`,
    title: "Tu código",
    intro: "Introduce este código para iniciar sesión en Evoly:",
    outro:
      "Es válido durante 10 minutos. Si no lo has pedido, ignora este e-mail: nadie puede iniciar sesión sin este código.",
  },
  it: {
    subject: (c) => `${c} è il tuo codice Evoly`,
    title: "Il tuo codice",
    intro: "Inserisci questo codice per accedere a Evoly:",
    outro:
      "È valido per 10 minuti. Se non l’hai richiesto, ignora questa e-mail: nessuno può accedere senza questo codice.",
  },
  pt: {
    subject: (c) => `${c} é o seu código Evoly`,
    title: "O seu código",
    intro: "Introduza este código para iniciar sessão na Evoly:",
    outro:
      "É válido durante 10 minutos. Se não o pediu, ignore este e-mail: ninguém pode iniciar sessão sem este código.",
  },
};

/** Le code en deux groupes de trois chiffres, plus facile à lire et à recopier. */
export const groupedCode = (code: string) =>
  code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;

export function signInCodeEmail({
  code,
  locale,
}: {
  code: string;
  locale: Locale;
}): RenderedEmail {
  const c = COPY[locale] ?? COPY.fr;
  const shown = groupedCode(code);
  // même mise en page que les autres e-mails du compte (confirmation, mot de passe), jusqu'à la nouvelle charte
  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:${palette.creme};font-family:Poppins,Arial,sans-serif;color:${palette.charbon}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.creme};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${palette.blanc};border-radius:20px;padding:32px">
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:22px;letter-spacing:-0.5px;padding-bottom:16px">evoly</td></tr>
<tr><td style="font-family:'Archivo Black',Arial Black,Arial,sans-serif;font-size:26px;line-height:1.1;letter-spacing:-0.8px;padding-bottom:12px">${escapeHtml(c.title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:16px">${escapeHtml(c.intro)}</td></tr>
<tr><td style="font-size:34px;line-height:1.2;font-weight:600;letter-spacing:4px;padding:8px 0 24px;font-variant-numeric:tabular-nums">${escapeHtml(shown)}</td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:${palette.graphite}">${escapeHtml(c.outro)}</td></tr>
</table></td></tr></table></body></html>`;
  return {
    subject: c.subject(shown),
    html,
    text: `${c.title}\n\n${c.intro}\n\n${shown}\n\n${c.outro}`,
  };
}
