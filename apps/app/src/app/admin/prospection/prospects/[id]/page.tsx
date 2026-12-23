import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/platform";
import { PROSPECT_STATUTS, prospectDetail } from "@/server/prospection";
import { prospectAction, prospectStatusAction } from "../../actions";
import { AdminShell } from "../../../AdminShell";
import { buttonClass } from "@/components/ui/Button";
import { TEXTAREA_CLASS } from "@/components/ui/Field";
import { adminLink, blockTitle, fieldBare, screenTitle } from "../../../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Prospect - Back-office Evoly",
  robots: { index: false, follow: false },
};

// une partie de page à filet (sections à filets de l'espace organisateur), sans cadre
const card = "border-t border-line pt-6";
// le champ du socle (42 px dans le back-office), sans largeur imposée
const champ = `${fieldBare} w-full min-w-0`;
const ETAT: Record<string, string> = {
  A_ENVOYER: "En attente",
  PROGRAMME: "Programmé",
  ENVOYE: "Envoyé",
  ECHEC: "Échec",
  RETIRE: "Retiré",
};
const quand = (d: Date) =>
  new Intl.DateTimeFormat("fr-BE", {
    timeZone: "Europe/Brussels",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
const iso = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(d);

/** Fiche d'un prospect : statut en un geste, notes, relance, e-mails envoyés et historique. */
export default async function ProspectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const st = await requireStaff("ADMIN");
  const { id } = await params;
  const p = await prospectDetail(id);
  if (!p) notFound();
  return (
    <AdminShell staff={st} current="prospection">
      <div className="grid min-w-0 max-w-3xl gap-5">
        <nav className="flex flex-wrap gap-4 text-sm [&_a]:font-medium [&_a]:underline [&_a]:decoration-line-strong [&_a]:decoration-1 [&_a]:underline-offset-[0.28em] [&_a:hover]:decoration-current">
          <Link href="/admin/prospection/prospects">Prospects</Link>
          <Link href="/admin/prospection">Prospection</Link>
        </nav>
        <header className="grid gap-1">
          <h1 className={screenTitle}>{p.organisation}</h1>
          <p className="break-all text-sm text-ink-muted">
            <a href={`mailto:${p.email}`} className={adminLink}>
              {p.email}
            </a>
            {p.lastContactAt
              ? ` · dernier contact le ${quand(p.lastContactAt)}`
              : ""}
            {p.respondedAt
              ? ` · première réponse le ${quand(p.respondedAt)}`
              : ""}
          </p>
          {p.source ? (
            <p className="break-all text-sm text-ink-muted">
              Source : {p.source}
            </p>
          ) : null}
        </header>
        <section className={`${card} grid gap-3`} aria-label="Statut">
          <p className="text-sm text-ink-muted">Statut</p>
          <div className="flex flex-wrap gap-2">
            {PROSPECT_STATUTS.map(([k, v]) => (
              <form key={k} action={prospectStatusAction.bind(null, p.id, k)}>
                <button
                  type="submit"
                  aria-pressed={p.status === k}
                  className={buttonClass(
                    p.status === k ? "primary" : "secondary",
                    "sm",
                  )}
                >
                  {v}
                </button>
              </form>
            ))}
          </div>
        </section>
        <form
          action={prospectAction.bind(null, p.id)}
          className={`${card} grid gap-3`}
        >
          <input type="hidden" name="status" value={p.status} />
          <label className="grid gap-1 text-sm">
            Relance ou prochaine action le
            <input
              name="nextActionAt"
              type="date"
              defaultValue={p.nextActionAt ? iso(p.nextActionAt) : ""}
              className={`${fieldBare} w-48`}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Notes
            <textarea
              name="notes"
              rows={4}
              defaultValue={p.notes ?? ""}
              className={TEXTAREA_CLASS}
            />
          </label>
          <div>
            <button type="submit" className={buttonClass("primary", "md")}>
              Enregistrer
            </button>
          </div>
        </form>
        <section className="grid gap-3" aria-label="E-mails">
          <h2 className={blockTitle}>E-mails</h2>
          {p.emails.map((e) => (
            <article key={e.id} className={`${card} grid gap-1`}>
              <p className="text-sm">
                <span className="font-medium">{e.subject}</span>
              </p>
              <p className="text-xs text-ink-muted">
                {ETAT[e.status]}
                {e.sentAt
                  ? ` le ${quand(e.sentAt)}`
                  : e.scheduledAt
                    ? ` pour le ${quand(e.scheduledAt)}`
                    : ""}
                {e.box?.address || e.mailbox
                  ? ` · depuis ${e.box?.address ?? e.mailbox}`
                  : ""}
              </p>
              <details className="text-sm">
                <summary className="cursor-pointer">Voir le message</summary>
                <p className="evoly-corner mt-2 rounded-[var(--r-md)] bg-surface-sunken p-3 whitespace-pre-wrap">
                  {e.body}
                </p>
              </details>
            </article>
          ))}
        </section>
        <section className="grid gap-2" aria-label="Historique">
          <h2 className={blockTitle}>Historique</h2>
          {p.activities.length ? (
            <ul className={`${card} grid gap-1 text-sm`}>
              {p.activities.map((a) => (
                <li key={a.id}>
                  <span className="text-ink-muted">
                    {quand(a.createdAt)} ·{" "}
                  </span>
                  {a.label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">
              Aucun changement pour l&apos;instant.
            </p>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
