import "server-only";
import { link } from "./kit";
import { renderEmail } from "./mail";
import { esc, type MailBlock, type MailBrand } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails d'Evoly à sa propre équipe (RG-ADM-05). En français seulement, comme le back-office : leurs mots sont ici,
 * pas dans `packages/i18n`. Maquette : `UIUX/emails.html`, « Interne ».
 */

const EVOLY: MailBrand = { kind: "evoly" };
const FOOTER = ["E-mail interne, envoyé aux administrateurs d’Evoly."];

/** Une étape du parcours d'un organisateur ; les nôtres vont toujours dans cet ordre, la plus avancée donne le titre. */
export type NewsStep =
  "account" | "organization" | "event" | "published" | "scheduled" | "sale";

const TITLES: Record<NewsStep, string> = {
  account: "Nouveau compte",
  organization: "Nouvelle organisation",
  event: "Nouvel événement",
  published: "Événement publié",
  scheduled: "Publication programmée",
  sale: "Première vente",
};
const CREATED: Partial<Record<NewsStep, string>> = {
  account: "un compte",
  organization: "une organisation",
  event: "un événement",
};

/** Ce qu'une personne vient de faire, prêt à écrire : les dates, les prix et les noms sont déjà mis en forme. */
export interface TeamNews {
  /** Ce qui vient de se passer, dans l'ordre du parcours. */
  steps: NewsStep[];
  account: {
    /** Absent quand la personne n'a pas donné son nom. */
    name: string | null;
    email: string;
    /** Le moyen d'inscription, pour un compte qui vient de naître. */
    method: string | null;
    /** L'organisation qui l'a invitée : cette personne rejoint une équipe, elle ne découvre pas Evoly. */
    invitedBy: string | null;
  } | null;
  organization: {
    name: string;
    /** Créée avec son événement, dont elle porte le nom en attendant (RG-ONB-06). */
    namePending: boolean;
    country: string;
    /** D'où venait la première visite (RG-RGPD-08) ; aucune sans accord aux cookies. */
    origin: string | null;
  } | null;
  event: { title: string; when: string; where: string; price: string } | null;
  sale: string | null;
  /** La fiche du back-office. */
  url: string;
}

const list = new Intl.ListFormat("fr", { type: "conjunction" });

/** « Camille Martin vient de créer un compte, une organisation et un événement. » */
function sentence(n: TeamNews): string {
  const who = n.account?.name ?? n.account?.email ?? "Quelqu’un";
  const created = n.steps.flatMap((s) => CREATED[s] ?? []);
  const subject = n.steps.includes("event") ? "Il" : "L’événement";
  return [
    created.length ? `${who} vient de créer ${list.format(created)}.` : "",
    n.steps.includes("published") ? `${subject} est en ligne.` : "",
    n.steps.includes("scheduled")
      ? `${subject} sera en ligne à la date choisie.`
      : "",
    n.steps.includes("sale")
      ? `${n.organization?.name ?? "L’organisation"} vient de faire sa première vente.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Une ligne de la fiche : son libellé, sa valeur, et des précisions en petit, une par ligne. */
const row = (
  label: string,
  value: string,
  ...details: Array<string | null>
): [string, string, string?] => {
  const small = details.filter(Boolean).join("<br>");
  return small ? [label, value, small] : [label, value];
};

/**
 * Du nouveau sur Evoly (modèle `team.news`) : un compte, une organisation ou un événement vient d'être créé, un événement
 * est publié, ou une organisation fait sa première vente. L'objet ne porte jamais le nom ni l'adresse de la personne : il
 * reste au journal des e-mails (`EmailMessage`), que la suppression d'un compte n'efface pas.
 */
export function teamNewsEmail(n: TeamNews): RenderedEmail {
  const title = TITLES[n.steps.at(-1) ?? "account"];
  const about = n.event?.title ?? n.organization?.name;
  const text = sentence(n);
  const { account, organization, event } = n;
  const rows = [
    ...(event
      ? [
          row("Événement", esc(event.title), esc(event.when), esc(event.where)),
          row("Prix", esc(event.price)),
        ]
      : []),
    ...(n.sale ? [row("Vente", esc(n.sale))] : []),
    ...(organization
      ? [
          row(
            "Organisation",
            esc(organization.name),
            esc(organization.country),
            organization.namePending ? "Nom à confirmer" : null,
          ),
        ]
      : []),
    ...(account
      ? [
          row(
            "Compte",
            account.name
              ? esc(account.name)
              : link(`mailto:${account.email}`, esc(account.email)),
            account.name
              ? link(`mailto:${account.email}`, esc(account.email), true)
              : null,
            account.method ? `Inscription : ${esc(account.method)}` : null,
            account.invitedBy ? `Invitation : ${esc(account.invitedBy)}` : null,
          ),
        ]
      : []),
    ...(organization
      ? [
          organization.origin
            ? row("Origine", esc(organization.origin))
            : row(
                "Origine",
                "Inconnue",
                "Connue seulement si les cookies sont acceptés",
              ),
        ]
      : []),
  ];
  return renderEmail({
    lang: "fr",
    subject: about ? `${title} : ${about}` : `${title} sur Evoly`,
    preheader: text,
    brand: EVOLY,
    blocks: [
      { t: "title", text: title },
      { t: "p", html: esc(text) },
      { t: "facts", rows },
      {
        t: "btn",
        label: organization ? "Ouvrir la fiche" : "Voir les comptes",
        href: n.url,
      },
    ],
    footer: FOOTER,
  });
}

/** Beaucoup de nouveautés d'un coup (modèle `team.news`) : un seul e-mail, des nombres, jamais une boîte qui déborde. */
export function teamNewsDigestEmail(o: {
  total: number;
  accounts: number;
  organizations: number;
  events: number;
  url: string;
}): RenderedEmail {
  const title = `${o.total} nouveautés d’un coup`;
  const text =
    "C’est bien plus que d’habitude : un succès, ou des robots. Les fiches sont dans l’administration.";
  const rows = (
    [
      ["Comptes créés", o.accounts],
      ["Organisations créées", o.organizations],
      ["Événements créés", o.events],
    ] as const
  ).flatMap(([label, n]) => (n > 0 ? [row(label, String(n))] : []));
  return renderEmail({
    lang: "fr",
    subject: title,
    preheader: text,
    brand: EVOLY,
    blocks: [
      { t: "title", text: title },
      { t: "p", html: esc(text) },
      ...(rows.length ? [{ t: "facts", rows } satisfies MailBlock] : []),
      { t: "btn", label: "Voir les comptes", href: o.url },
    ],
    footer: FOOTER,
  });
}
