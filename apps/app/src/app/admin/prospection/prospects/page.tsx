import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/platform";
import {
  PROSPECT_STATUTS,
  listProspects,
  pipelineStats,
} from "@/server/prospection";
import { prospectAction } from "../actions";
import { AdminShell } from "../../AdminShell";
import { buttonClass } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { Stat, fieldBare, screenTitle, statsGrid4 } from "../../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Prospects - Back-office Evoly",
  robots: { index: false, follow: false },
};

// le champ du socle (42 px dans le back-office), sans largeur imposée
const champ = `${fieldBare} w-full min-w-0`;
const LIBELLE = Object.fromEntries(PROSPECT_STATUTS) as Record<string, string>;
const jour = (d: Date) =>
  new Intl.DateTimeFormat("fr-BE", {
    timeZone: "Europe/Brussels",
    day: "numeric",
    month: "short",
  }).format(d);
const iso = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(d);

/** Suivi des organisations démarchées : chiffres, filtres, statut, relance et notes. */
export default async function ProspectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; statut?: string; relancer?: string }>;
}) {
  const st = await requireStaff("ADMIN");
  const { q, statut, relancer } = await searchParams;
  const valide = PROSPECT_STATUTS.some(([k]) => k === statut)
    ? statut
    : undefined;
  const [stats, prospects] = await Promise.all([
    pipelineStats(),
    listProspects(q?.trim() || undefined, valide, relancer === "1"),
  ]);
  const aujourdhui = new Date();
  return (
    <AdminShell staff={st} current="prospection">
      <div className="grid min-w-0 max-w-4xl gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={screenTitle}>Prospects</h1>
          <nav className="flex flex-wrap gap-4 text-sm [&_a]:font-medium [&_a]:underline [&_a]:decoration-line-strong [&_a]:decoration-1 [&_a]:underline-offset-[0.28em] [&_a:hover]:decoration-current">
            <Link href="/admin/prospection">Prospection</Link>
            <a href="/admin/prospection/prospects/export">Exporter (CSV)</a>
          </nav>
        </header>
        <section className={statsGrid4} aria-label="Chiffres du suivi">
          {[
            ["Contactés", String(stats.contactes)],
            ["Réponses", `${stats.reponses} (${stats.tauxReponse} %)`],
            ["Intéressés", String(stats.interesses)],
            ["Démos prévues", String(stats.rdv)],
            ["Comptes créés", String(stats.inscrits)],
            ["Clients", String(stats.clients)],
            ["Pas intéressés", String(stats.pasInteresses)],
            ["À relancer", String(stats.aRelancer)],
          ].map(([k, v]) => (
            <Stat key={k} label={k!} value={v} />
          ))}
        </section>
        <form className="grid gap-2 sm:flex sm:flex-wrap" role="search">
          <input
            name="q"
            defaultValue={q ?? ""}
            aria-label="Rechercher"
            placeholder="Organisation, e-mail ou note"
            className={`${champ} sm:flex-1`}
          />
          <Select
            name="statut"
            defaultValue={valide ?? ""}
            aria-label="Statut"
            className="sm:w-60"
          >
            <option value="">Tous les statuts</option>
            {PROSPECT_STATUTS.map(([k, v]) => (
              <option key={k} value={k}>
                {v} ({stats.parStatut[k] ?? 0})
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-2 text-sm">
            <input
              name="relancer"
              type="checkbox"
              value="1"
              defaultChecked={relancer === "1"}
            />
            À relancer aujourd&apos;hui
          </label>
          <button type="submit" className={buttonClass("primary", "md")}>
            Filtrer
          </button>
        </form>
        <p className="text-sm text-ink-soft">
          {prospects.length} organisation(s)
        </p>
        <div className="border-t border-line">
          {prospects.map((p) => (
            <form
              key={p.id}
              action={prospectAction.bind(null, p.id)}
              className="grid gap-2 border-b border-line py-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link
                  href={`/admin/prospection/prospects/${p.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {p.organisation}
                </Link>
                <p className="text-sm text-ink-soft">
                  {LIBELLE[p.status]} · {p._count.emails} e-mail(s)
                  {p.lastContactAt
                    ? ` · contacté le ${jour(p.lastContactAt)}`
                    : ""}
                  {p.nextActionAt
                    ? ` · relance le ${jour(p.nextActionAt)}${p.nextActionAt <= aujourdhui ? " (à faire)" : ""}`
                    : ""}
                </p>
              </div>
              <p className="text-sm break-all text-ink-soft">{p.email}</p>
              <div className="grid gap-2 sm:grid-cols-[14rem_10rem_1fr_auto]">
                <Select
                  name="status"
                  defaultValue={p.status}
                  aria-label={`Statut de ${p.organisation}`}
                >
                  {PROSPECT_STATUTS.map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                <input
                  name="nextActionAt"
                  type="date"
                  defaultValue={p.nextActionAt ? iso(p.nextActionAt) : ""}
                  aria-label={`Relance de ${p.organisation}`}
                  className={champ}
                />
                <input
                  name="notes"
                  defaultValue={p.notes ?? ""}
                  aria-label={`Notes sur ${p.organisation}`}
                  placeholder="Notes"
                  className={champ}
                />
                <button
                  type="submit"
                  className={buttonClass("secondary", "sm")}
                >
                  Enregistrer
                </button>
              </div>
            </form>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
