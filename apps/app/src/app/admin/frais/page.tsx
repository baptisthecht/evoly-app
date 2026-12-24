import { SERVICE_FEE_LIMITS } from "@evoly/core";
import { formatMoney } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { requireStaff } from "@/server/platform";
import {
  feesOwedToOrganizations,
  quarterOf,
  serviceFeeGrid,
  serviceFeeVatQuarter,
} from "@/server/serviceFeeAdmin";
import { saveServiceFeeGridAction } from "./actions";
import { AdminShell } from "../AdminShell";
import { day } from "../mots";
import {
  Notice,
  adminLink,
  blockTitle,
  screenTitle,
  tabLink,
  tableClass,
  tdClass,
  thClass,
} from "../ui";

export const metadata: Metadata = { title: "Frais de service" };

// un montant : le champ du socle, aligné à droite, 7 rem de large (son cadre)
const amount = "text-right tabular-nums";
const major = (minor: number) => (minor / 100).toFixed(2).replace(".", ",");
const percent = (bps: number) => `${major(bps).replace(/,00$/, "")} %`;

/** Trimestre précédent : « 2026-T1 » donne « 2025-T4 ». */
function previousQuarter(q: string): string {
  const [year, n] = q.split("-T").map(Number) as [number, number];
  return n === 1 ? `${year - 1}-T4` : `${year}-T${n - 1}`;
}

/**
 * Section 9.24 : grille des frais de service payés par les acheteurs (RG-FEE-04), déclaration de TVA de ces frais par
 * trimestre et par pays d'événement (RG-FEE-34), et frais à rendre aux organisateurs (RG-FEE-42). Réservé aux
 * administrateurs.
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
  const [grid, report, owed] = await Promise.all([
    serviceFeeGrid(),
    serviceFeeVatQuarter(quarter),
    feesOwedToOrganizations(),
  ]);
  return (
    <AdminShell staff={st} current="frais">
      <div className="grid min-w-0 max-w-5xl gap-12">
        <header className="grid gap-2">
          <h1 className={screenTitle}>Frais de service</h1>
          <p className="text-[0.9375rem] text-ink-soft">
            Payés par les acheteurs en plus du prix des billets. Les
            organisations en offre Partenaire n’en ont pas.
          </p>
        </header>

        <section className="grid gap-3" aria-labelledby="grille">
          <h2 id="grille" className={blockTitle}>
            Grille
          </h2>
          {sp.ok ? (
            <Notice tone="success">
              Grille enregistrée. Elle s’applique aux prochaines commandes.
            </Notice>
          ) : null}
          {sp.erreur ? (
            <Notice tone="danger">
              Grille refusée : taux de 0 à{" "}
              {percent(SERVICE_FEE_LIMITS.maxRateBps)}, part fixe jusqu’à{" "}
              {major(SERVICE_FEE_LIMITS.maxFixedMinor)}, plafond jusqu’à{" "}
              {major(SERVICE_FEE_LIMITS.maxCapMinor)} et au moins égal à la part
              fixe.
            </Notice>
          ) : null}
          <form action={saveServiceFeeGridAction} className="grid gap-6">
            <label className="flex flex-wrap items-center gap-3 text-[0.9375rem] font-medium">
              Part variable (% du prix payé)
              <span className="w-28">
                <Input
                  name="rate"
                  inputMode="decimal"
                  defaultValue={major(grid.rateBps).replace(/,00$/, "")}
                  className={amount}
                  required
                />
              </span>
            </label>
            <div className="overflow-x-auto">
              <table className="border-collapse text-ink">
                <thead>
                  <tr>
                    <th scope="col" className={`${thClass} ps-0 text-left`}>
                      Devise
                    </th>
                    <th scope="col" className={`${thClass} text-left`}>
                      Part fixe par billet
                    </th>
                    <th scope="col" className={`${thClass} text-left`}>
                      Plafond par billet
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {grid.currencies.map((c) => (
                    <tr key={c.currency}>
                      <th
                        scope="row"
                        className={`${tdClass} ps-0 pe-6 text-left font-medium`}
                      >
                        {c.currency}
                      </th>
                      <td className={tdClass}>
                        <span className="block w-28">
                          <Input
                            name={`fixed_${c.currency}`}
                            aria-label={`Part fixe en ${c.currency}`}
                            inputMode="decimal"
                            defaultValue={major(c.fixedMinor)}
                            className={amount}
                            required
                          />
                        </span>
                      </td>
                      <td className={tdClass}>
                        <span className="block w-28">
                          <Input
                            name={`cap_${c.currency}`}
                            aria-label={`Plafond en ${c.currency}`}
                            inputMode="decimal"
                            defaultValue={major(c.capMinor)}
                            className={amount}
                            required
                          />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="max-w-prose text-sm text-ink-soft">
              Une commande déjà réservée garde la grille du moment de sa
              réservation. La nouvelle grille est lue par les serveurs dans la
              minute.
            </p>
            <div>
              <button type="submit" className={buttonClass("primary", "md")}>
                Enregistrer la grille
              </button>
            </div>
          </form>
        </section>

        <section className="grid gap-3" aria-labelledby="tva">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="tva" className={blockTitle}>
              TVA des frais de service, {quarter}
            </h2>
            <a
              href={`/admin/frais/export?trimestre=${quarter}`}
              className={`${adminLink} text-sm`}
            >
              Exporter le trimestre (CSV)
            </a>
          </div>
          <nav aria-label="Trimestres" className="flex flex-wrap gap-1">
            {quarters.map((q) => (
              <Link
                key={q}
                href={`/admin/frais?trimestre=${q}`}
                aria-current={q === quarter ? "page" : undefined}
                className={tabLink}
              >
                {q}
              </Link>
            ))}
          </nav>
          {report.rows.length === 0 ? (
            <p className="text-sm text-ink-soft">
              Aucun frais de service encaissé sur ce trimestre.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <caption className="sr-only">
                  Frais de service du trimestre par pays d’événement
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={`${thClass} ps-0 text-left`}>
                      Pays de l’événement
                    </th>
                    {[
                      "Taux",
                      "Commandes",
                      "TTC",
                      "TVA",
                      "Hors TVA",
                      "Dont billets remboursés",
                    ].map((h) => (
                      <th
                        key={h}
                        scope="col"
                        className={`${thClass} text-right last:pe-0`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => {
                    const money = (v: number) =>
                      formatMoney(v, r.currency, "fr");
                    const cell = `${tdClass} text-right tabular-nums whitespace-nowrap last:pe-0`;
                    return (
                      <tr key={`${r.country}|${r.currency}|${r.vatRateBps}`}>
                        <th
                          scope="row"
                          className={`${tdClass} ps-0 text-left font-medium`}
                        >
                          {r.country ?? "Non renseigné"}
                        </th>
                        <td className={cell}>{percent(r.vatRateBps)}</td>
                        <td className={cell}>{r.orders}</td>
                        <td className={cell}>{money(r.inclVatMinor)}</td>
                        <td className={cell}>{money(r.vatMinor)}</td>
                        <td className={cell}>{money(r.exclVatMinor)}</td>
                        <td className={cell}>{money(r.keptOnRefundsMinor)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="max-w-prose text-sm text-ink-soft">
            Commandes payées pendant le trimestre, à l’heure de Bruxelles. Les
            frais de service ne sont pas remboursés : la dernière colonne donne
            la part qui porte sur des billets remboursés, déjà comprise dans le
            total.
          </p>
        </section>

        <section className="grid gap-3" aria-labelledby="a-rendre">
          <h2 id="a-rendre" className={blockTitle}>
            À rendre aux organisateurs
          </h2>
          {owed.length === 0 ? (
            <p className="text-sm text-ink-soft">Rien à rendre.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <caption className="sr-only">
                  Frais de service à rendre, par organisation
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={`${thClass} ps-0 text-left`}>
                      Organisation
                    </th>
                    <th scope="col" className={`${thClass} text-left`}>
                      Depuis
                    </th>
                    <th scope="col" className={`${thClass} pe-0 text-right`}>
                      Reste à rendre
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {owed.map((o) => (
                    <tr key={`${o.organizationId}|${o.currency}`}>
                      <th
                        scope="row"
                        className={`${tdClass} ps-0 text-left font-medium`}
                      >
                        <Link
                          href={`/admin/organisations/${o.organizationId}`}
                          className={adminLink}
                        >
                          {o.name}
                        </Link>
                      </th>
                      <td className={`${tdClass} whitespace-nowrap`}>
                        {day(o.since)}
                      </td>
                      <td
                        className={`${tdClass} pe-0 text-right tabular-nums whitespace-nowrap`}
                      >
                        {formatMoney(o.owedMinor, o.currency, "fr")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="max-w-prose text-sm text-ink-soft">
            Quand un paiement est remboursé automatiquement en entier (arrivé
            trop tard, carte bloquée, réservation annulée), Mollie reprend aussi
            les frais de service à l’organisateur. Evoly les lui rend sur ses
            ventes suivantes, sans rien changer pour l’acheteur.
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
