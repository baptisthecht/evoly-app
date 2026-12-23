import type { Metadata } from "next";
import { Badge, type BadgeTone } from "@/components/ui/Card";
import Link from "next/link";
import { requireStaff } from "@/server/platform";
import { PROSPECT_STATUTS } from "@/server/prospection";
import {
  lotEmails,
  pipelineStats,
  prospectionOverview,
} from "@/server/prospection";
import {
  checkPendingAddressesAction,
  retryAction,
  scheduleWaitingAction,
  sendNowAction,
  withdrawAction,
} from "./actions";
import { RepliesImport } from "./RepliesImport";
import { UploadForm } from "./UploadForm";
import { AdminShell } from "../AdminShell";
import { buttonClass } from "@/components/ui/Button";
import {
  Notice,
  Stat,
  adminLink,
  blockTitle,
  rowItem,
  rowsList,
  screenTitle,
  statsGrid4,
  tabLink,
} from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Prospection - Back-office Evoly",
  robots: { index: false, follow: false },
};

// une partie de page à filet (sections à filets de l'espace organisateur), sans cadre
const card = "border-t border-line pt-6";
const ETAT: Record<string, string> = {
  A_ENVOYER: "En attente",
  PROGRAMME: "Programmé",
  ENVOYE: "Envoyé",
  ECHEC: "Échec",
  RETIRE: "Retiré",
};
const INFO: Record<string, string> = {
  programme: "E-mails programmés : ils partent un à un depuis chaque boîte.",
  adresses_ecartees:
    "Adresses vérifiées : celles qui rebondiraient ont été écartées, avec la raison en note du prospect (statut Exclu).",
  adresses_ok:
    "Adresses vérifiées : toutes les adresses en attente sont valides.",
  limite: "Plus de place aujourd'hui : les e-mails restants attendent demain.",
  envoye: "E-mail envoyé.",
  echec: "L'envoi a échoué : le détail est indiqué sous l'e-mail.",
};
const TON: Record<string, BadgeTone> = {
  A_ENVOYER: "neutral",
  PROGRAMME: "info",
  ENVOYE: "success",
  ECHEC: "danger",
  RETIRE: "neutral",
};
const heure = (d: Date) =>
  new Intl.DateTimeFormat("fr-BE", {
    timeZone: "Europe/Brussels",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
const bouton = buttonClass("secondary", "sm");

/** Prospection d'Evoly : capacité du jour toutes boîtes confondues, import du lot réparti entre les boîtes, suivi des envois. */
export default async function ProspectionPage({
  searchParams,
}: {
  searchParams: Promise<{ lot?: string; info?: string }>;
}) {
  const st = await requireStaff("ADMIN");
  const { lot: choisi, info } = await searchParams;
  const [o, suivi] = await Promise.all([
    prospectionOverview(),
    pipelineStats(),
  ]);
  const lot = choisi ?? o.lots[0]?.lot;
  const emails = lot ? await lotEmails(lot) : [];
  return (
    <AdminShell staff={st} current="prospection">
      <div className="grid min-w-0 max-w-4xl gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={screenTitle}>Prospection</h1>
          <nav className="flex flex-wrap gap-4 text-sm [&_a]:font-medium [&_a]:underline [&_a]:decoration-line-strong [&_a]:decoration-1 [&_a]:underline-offset-[0.28em] [&_a:hover]:decoration-current">
            <Link href="/admin/prospection/boites">Boîtes d&apos;envoi</Link>
            <Link href="/admin/prospection/prospects">Prospects</Link>
          </nav>
        </header>
        {suivi.aRelancer ? (
          <Link
            href="/admin/prospection/prospects?relancer=1"
            className="evoly-corner rounded-[var(--r-md)] bg-surface-sunken px-4 py-3.5 text-[0.9375rem] font-medium underline-offset-4 hover:underline"
          >
            {suivi.aRelancer} prospect(s) à relancer aujourd&apos;hui
          </Link>
        ) : null}
        {info && INFO[info] ? (
          <Notice tone={info === "echec" ? "danger" : "success"}>
            {INFO[info]}
          </Notice>
        ) : null}
        <section
          className={`${card} grid gap-3`}
          aria-label="Envois disponibles aujourd'hui"
        >
          <p className="text-sm text-ink-soft">
            Envois disponibles aujourd&apos;hui, toutes boîtes confondues
          </p>
          <p className="font-display text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em]">
            {o.disponibles}
          </p>
          <p className="text-sm text-ink-muted">
            {o.plageTerminee
              ? `La plage d'envoi du jour est terminée : un lot collé maintenant part demain dès ${o.plage[0].replace(":", " h ")}.`
              : `Envois de ${o.plage[0].replace(":", " h ")} à ${o.plage[1].replace(":", " h ")}. Au-delà de la place du jour, les e-mails sont programmés les jours suivants.`}
          </p>
          {o.boites.length ? (
            <ul className={rowsList}>
              {o.boites.map((b) => (
                <li
                  key={b.id}
                  className={`${rowItem} flex-wrap justify-between`}
                >
                  <span className="break-all">{b.address}</span>
                  <span>
                    {b.envoyes} envoyé(s) · {b.restants} disponible(s) sur{" "}
                    {b.cap}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">
              Aucune boîte active :{" "}
              <Link href="/admin/prospection/boites" className={adminLink}>
                ajoute ta première boîte d&apos;envoi
              </Link>
              .
            </p>
          )}
        </section>
        <section className={card} aria-label="Importer les réponses">
          <RepliesImport labels={Object.fromEntries(PROSPECT_STATUTS)} />
        </section>
        <section className={card} aria-label="Importer un lot">
          <UploadForm />
        </section>
        <section className={statsGrid4} aria-label="État des envois">
          {[
            [
              "Programmés",
              o.programmes
                ? `${o.programmes}${o.prochain ? `, prochain à ${heure(o.prochain).split(" ").pop()}` : ""}`
                : "0",
            ],
            ["En attente", String(o.aEnvoyer)],
            ["Envoyés au total", String(o.envoyes)],
            ["Échecs", String(o.echecs)],
          ].map(([k, v]) => (
            <Stat key={k} label={k!} value={v} />
          ))}
        </section>
        {o.aEnvoyer > 0 && o.boites.length > 0 ? (
          <form action={scheduleWaitingAction}>
            <button type="submit" className={buttonClass("primary", "md")}>
              Programmer les {o.aEnvoyer} e-mail(s) en attente
            </button>
          </form>
        ) : null}
        {/* adresses qui rebondiraient : e-mails retirés, prospects écartés avec la raison en note */}
        <form action={checkPendingAddressesAction}>
          <button type="submit" className={buttonClass("secondary", "md")}>
            Vérifier les adresses en attente
          </button>
        </form>
        {o.lots.length ? (
          <nav className="flex flex-wrap gap-1" aria-label="Lots">
            {o.lots.map((l) => (
              <Link
                key={l.lot}
                href={`/admin/prospection?lot=${encodeURIComponent(l.lot)}`}
                aria-current={l.lot === lot ? "page" : undefined}
                className={tabLink}
              >
                {l.lot} · {l.total}
              </Link>
            ))}
          </nav>
        ) : null}
        {lot ? (
          <section className="grid gap-3" aria-label={`Lot ${lot}`}>
            <h2 className={blockTitle}>Lot {lot}</h2>
            {emails.map((e) => (
              <article
                key={e.id}
                className="grid gap-2 border-b border-line py-4 first-of-type:border-t"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">{e.prospect.organisation}</p>
                  <Badge tone={TON[e.status] ?? "neutral"} dot>
                    {ETAT[e.status]}
                    {e.status === "PROGRAMME" && e.scheduledAt
                      ? ` · ${heure(e.scheduledAt)}`
                      : ""}
                    {e.status === "ENVOYE" && e.sentAt
                      ? ` · ${heure(e.sentAt)}`
                      : ""}
                  </Badge>
                </div>
                <p className="text-sm break-all text-ink-soft">
                  {e.toEmail}
                  {e.box?.address || e.mailbox
                    ? ` · depuis ${e.box?.address ?? e.mailbox}`
                    : ""}
                </p>
                <p className="text-sm">
                  <span className="text-ink-soft">Objet : </span>
                  {e.subject}
                </p>
                {e.error ? (
                  <p className="text-sm text-danger">{e.error}</p>
                ) : null}
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">
                    Voir le message
                  </summary>
                  <p className="evoly-corner mt-2 rounded-[var(--r-md)] bg-surface-sunken p-3 whitespace-pre-wrap">
                    {e.body}
                  </p>
                  {e.why ? (
                    <p className="mt-2">Pourquoi eux : {e.why}</p>
                  ) : null}
                  {e.source ? (
                    <p className="mt-1 break-all">
                      Source :{" "}
                      <a
                        href={e.source}
                        target="_blank"
                        rel="noreferrer noopener"
                        className={adminLink}
                      >
                        {e.source}
                      </a>
                    </p>
                  ) : null}
                </details>
                <div className="flex flex-wrap gap-2">
                  {["A_ENVOYER", "PROGRAMME", "ECHEC"].includes(e.status) &&
                  o.boites.length ? (
                    <form action={sendNowAction.bind(null, e.id, lot)}>
                      <button type="submit" className={bouton}>
                        Envoyer maintenant
                      </button>
                    </form>
                  ) : null}
                  {e.status === "ECHEC" ? (
                    <form action={retryAction.bind(null, e.id, lot)}>
                      <button type="submit" className={bouton}>
                        Remettre en attente
                      </button>
                    </form>
                  ) : null}
                  {["A_ENVOYER", "PROGRAMME", "ECHEC"].includes(e.status) ? (
                    <form action={withdrawAction.bind(null, e.id, lot)}>
                      <button type="submit" className={bouton}>
                        Retirer
                      </button>
                    </form>
                  ) : null}
                </div>
              </article>
            ))}
          </section>
        ) : (
          <p className="text-sm text-ink-soft">
            Aucun lot pour l&apos;instant.
          </p>
        )}
      </div>
    </AdminShell>
  );
}
