import { SERVICE_FEE_LIMITS } from "@evoly/core";
import { formatMoney } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/platform";
import {
  quarterOf,
  serviceFeeGrid,
  serviceFeeVatQuarter,
} from "@/server/serviceFeeAdmin";
import { saveServiceFeeGridAction } from "./actions";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = { title: "Frais de service" };

const input =
  "min-h-10 w-28 rounded-md bg-white px-3 text-right tabular-nums ring-1 ring-line-strong";
const major = (minor: number) => (minor / 100).toFixed(2).replace(".", ",");
const percent = (bps: number) => `${major(bps).replace(/,00$/, "")} %`;

/** Trimestre précédent : « 2026-T1 » donne « 2025-T4 ». */
function previousQuarter(q: string): string {
  const [year, n] = q.split("-T").map(Number) as [number, number];
  return n === 1 ? `${year - 1}-T4` : `${year}-T${n - 1}`;
}

/**
 * Section 9.24 : grille des frais de service payés par les acheteurs (RG-FEE-04) et déclaration de TVA de ces frais par
 * trimestre et par pays d'événement (RG-FEE-34). Réservé aux administrateurs.
 */
export default async function ServiceFeesPage({
  searchParams,
}: {
  searchParams: Promise<{ trimestre?: string; ok?: string; erreur?: string }>;
}) {
  const st = await requireStaff("ADMIN");
  const sp = await searchParams;
  const current = quarterOf(new Date());
  const quarters = [current];
  while (quarters.length < 6)
    quarters.push(previousQuarter(quarters[quarters.length - 1]!));
  const quarter = quarters.includes(sp.trimestre ?? "")
    ? sp.trimestre!
    : current;
  const [grid, report] = await Promise.all([
    serviceFeeGrid(),
    serviceFeeVatQuarter(quarter),
  ]);
  return (
    <AdminShell staff={st} current="frais">
      <div className="grid min-w-0 max-w-5xl gap-8">
        <header className="grid gap-1">
          <h1 className="font-display text-3xl">Frais de service</h1>
          <p className="text-sm text-ink-muted">
            Payés par les acheteurs en plus du prix des billets. Les
            organisations en offre Partenaire n’en ont pas.
          </p>
        </header>

        <section className="grid gap-4" aria-labelledby="grille">
          <h2 id="grille" className="text-lg font-semibold">
            Grille
          </h2>
          {sp.ok ? (
            <p role="status" className="text-sm text-success">
              Grille enregistrée. Elle s’applique aux prochaines commandes.
            </p>
          ) : null}
          {sp.erreur ? (
            <p role="alert" className="text-sm text-danger">
              Grille refusée : taux de 0 à{" "}
              {percent(SERVICE_FEE_LIMITS.maxRateBps)}, part fixe jusqu’à{" "}
              {major(SERVICE_FEE_LIMITS.maxFixedMinor)}, plafond jusqu’à{" "}
              {major(SERVICE_FEE_LIMITS.maxCapMinor)} et au moins égal à la part
              fixe.
            </p>
          ) : null}
          <form action={saveServiceFeeGridAction} className="grid gap-4">
            <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">
              Part variable (% du prix payé)
              <input
                name="rate"
                inputMode="decimal"
                defaultValue={major(grid.rateBps).replace(/,00$/, "")}
                className={input}
                required
              />
            </label>
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="pr-6">Devise</th>
                    <th className="pr-6">Part fixe par billet</th>
                    <th>Plafond par billet</th>
                  </tr>
                </thead>
                <tbody>
                  {grid.currencies.map((c) => (
                    <tr key={c.currency} className="border-t border-line">
                      <th
                        scope="row"
                        className="py-2 pr-6 text-left font-medium"
                      >
                        {c.currency}
                      </th>
                      <td className="py-2 pr-6">
                        <input
                          name={`fixed_${c.currency}`}
                          aria-label={`Part fixe en ${c.currency}`}
                          inputMode="decimal"
                          defaultValue={major(c.fixedMinor)}
                          className={input}
                          required
                        />
                      </td>
                      <td className="py-2">
                        <input
                          name={`cap_${c.currency}`}
                          aria-label={`Plafond en ${c.currency}`}
                          inputMode="decimal"
                          defaultValue={major(c.capMinor)}
                          className={input}
                          required
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-ink-muted">
              Une commande déjà réservée garde la grille du moment de sa
              réservation. La nouvelle grille est lue par les serveurs dans la
              minute.
            </p>
            <div>
              <button
                type="submit"
                className="min-h-10 rounded-full bg-[var(--evoly-charbon)] px-5 text-sm font-semibold text-white"
              >
                Enregistrer la grille
              </button>
            </div>
          </form>
        </section>

        <section className="grid gap-4" aria-labelledby="tva">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="tva" className="text-lg font-semibold">
              TVA des frais de service, {quarter}
            </h2>
            <a
              href={`/admin/frais/export?trimestre=${quarter}`}
              className="text-sm underline underline-offset-4"
            >
              Exporter le trimestre (CSV)
            </a>
          </div>
          <nav aria-label="Trimestres" className="flex flex-wrap gap-3 text-sm">
            {quarters.map((q) => (
              <Link
                key={q}
                href={`/admin/frais?trimestre=${q}`}
                aria-current={q === quarter ? "page" : undefined}
                className={q === quarter ? "font-bold" : "underline"}
              >
                {q}
              </Link>
            ))}
          </nav>
          {report.rows.length === 0 ? (
            <p className="text-sm text-ink-muted">
              Aucun frais de service encaissé sur ce trimestre.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  Frais de service du trimestre par pays d’événement
                </caption>
                <thead>
                  <tr className="text-left">
                    <th>Pays de l’événement</th>
                    <th className="text-right">Taux</th>
                    <th className="text-right">Commandes</th>
                    <th className="text-right">TTC</th>
                    <th className="text-right">TVA</th>
                    <th className="text-right">Hors TVA</th>
                    <th className="text-right">Dont billets remboursés</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => {
                    const money = (v: number) =>
                      formatMoney(v, r.currency, "fr");
                    return (
                      <tr
                        key={`${r.country}|${r.currency}|${r.vatRateBps}`}
                        className="border-t border-line"
                      >
                        <th scope="row" className="py-2 text-left font-medium">
                          {r.country ?? "Non renseigné"}
                        </th>
                        <td className="text-right tabular-nums">
                          {percent(r.vatRateBps)}
                        </td>
                        <td className="text-right tabular-nums">{r.orders}</td>
                        <td className="text-right tabular-nums">
                          {money(r.inclVatMinor)}
                        </td>
                        <td className="text-right tabular-nums">
                          {money(r.vatMinor)}
                        </td>
                        <td className="text-right tabular-nums">
                          {money(r.exclVatMinor)}
                        </td>
                        <td className="text-right tabular-nums">
                          {money(r.keptOnRefundsMinor)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-sm text-ink-muted">
            Commandes payées pendant le trimestre, à l’heure de Bruxelles. Les
            frais de service ne sont pas remboursés : la dernière colonne donne
            la part qui porte sur des billets remboursés, déjà comprise dans le
            total.
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
