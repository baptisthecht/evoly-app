import type { Metadata } from "next";
import Link from "next/link";
import { acquisitionFunnel } from "@/server/acquisitionReport";
import { requireStaff } from "@/server/platform";
import { AdminShell } from "../AdminShell";
import {
  Stat,
  adminLink,
  blockTitle,
  screenTitle,
  statsGrid4,
  tabLink,
  tableClass,
  tdClass,
  thClass,
} from "../ui";
import { day } from "../mots";

export const metadata: Metadata = { title: "Acquisition" };

const pct = (n: number, d: number) =>
  d ? `${Math.round((100 * n) / d)} %` : "-";

/** D'où viennent les organisations, et lesquelles deviennent de vrais clients (docs/TRACKING.md). */
export default async function AcquisitionPage({
  searchParams,
}: {
  searchParams: Promise<{ jours?: string }>;
}) {
  const st = await requireStaff("SUPPORT");
  const days = Math.min(
    365,
    Math.max(7, Number((await searchParams).jours) || 90),
  );
  const { rows, detail, buyers } = await acquisitionFunnel(
    new Date(Date.now() - days * 86_400_000),
  );
  const total = rows.reduce(
    (t, r) => ({
      o: t.o + r.organizations,
      p: t.p + r.published,
      s: t.s + r.firstSale,
    }),
    {
      o: 0,
      p: 0,
      s: 0,
    },
  );
  return (
    <AdminShell staff={st} current="acquisition">
      <header className="grid gap-4">
        <div className="grid gap-2">
          <h1 className={screenTitle}>Acquisition</h1>
          <p className="text-[0.9375rem] text-ink-soft">
            Organisations créées ces {days} derniers jours, par source de la
            première visite de leur créateur ; sans les comptes de test.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Période" className="flex flex-wrap gap-1">
            {[30, 90, 365].map((d) => (
              <Link
                key={d}
                href={`/admin/acquisition?jours=${d}`}
                aria-current={d === days ? "page" : undefined}
                className={tabLink}
              >
                {d} jours
              </Link>
            ))}
          </nav>
          <a
            href={`/admin/acquisition/export?jours=${days}`}
            className={`${adminLink} text-sm`}
          >
            Conversions pour Google Ads (CSV)
          </a>
        </div>
      </header>
      <section aria-label="Bilan" className={statsGrid4}>
        <Stat label="Organisations créées" value={String(total.o)} />
        <Stat
          label="Ont publié"
          value={String(total.p)}
          note={pct(total.p, total.o)}
        />
        <Stat
          label="Ont vendu"
          value={String(total.s)}
          note={pct(total.s, total.o)}
        />
        {/* RG-BRD-08 : les acheteurs devenus organisateurs, en regard des commandes où le lien leur était proposé */}
        <Stat
          label="Venues des billets"
          value={String(buyers.organizations)}
          note={`sur ${buyers.orders.toLocaleString("fr")} commande${buyers.orders > 1 ? "s" : ""} en ligne`}
        />
      </section>
      <section aria-labelledby="sources" className="grid min-w-0 gap-3">
        <h2 id="sources" className={blockTitle}>
          Par source
        </h2>
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                {["Source", "Support", "Campagne"].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={`${thClass} text-left ${i === 0 ? "ps-0" : ""}`}
                  >
                    {h}
                  </th>
                ))}
                {["Organisations", "Ont publié", "Ont vendu"].map((h) => (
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
              {rows.map((r) => {
                const num = `${tdClass} text-right tabular-nums whitespace-nowrap last:pe-0`;
                return (
                  <tr key={`${r.source}|${r.medium}|${r.campaign}`}>
                    <td className={`${tdClass} ps-0`}>{r.source}</td>
                    <td className={tdClass}>{r.medium}</td>
                    <td className={tdClass}>{r.campaign}</td>
                    <td className={num}>{r.organizations}</td>
                    <td className={num}>
                      {r.published} · {pct(r.published, r.organizations)}
                    </td>
                    <td className={num}>
                      {r.firstSale} · {pct(r.firstSale, r.organizations)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="dernieres" className="grid min-w-0 gap-3">
        <h2 id="dernieres" className={blockTitle}>
          Dernières organisations
        </h2>
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                {[
                  "Organisation",
                  "Créée le",
                  "Source",
                  "Campagne",
                  "Publié",
                  "Première vente",
                ].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={`${thClass} text-left ${i === 0 ? "ps-0" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detail.slice(0, 100).map((d) => (
                <tr key={d.id}>
                  <td className={`${tdClass} ps-0`}>
                    <Link
                      href={`/admin/organisations/${d.id}`}
                      className={adminLink}
                    >
                      {d.name}
                    </Link>
                  </td>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    {day(d.createdAt)}
                  </td>
                  <td className={tdClass}>
                    {d.source} / {d.medium}
                  </td>
                  <td className={tdClass}>{d.campaign}</td>
                  <td className={tdClass}>{d.published ? "oui" : "non"}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    {d.firstSaleAt ? day(d.firstSaleAt) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
