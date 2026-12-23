import { formatMoney } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import {
  platformDashboard,
  platformSearch,
  requireStaff,
} from "@/server/platform";
import { buttonClass } from "@/components/ui/Button";
import { AdminShell } from "./AdminShell";
import {
  OrgMark,
  SearchGlyph,
  Stat,
  adminLink,
  blockTitle,
  rowItem,
  rowsList,
  screenTitle,
  statsGrid,
} from "./ui";
import { day, statusLabel } from "./mots";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Back-office - Evoly",
  robots: { index: false, follow: false },
};

const RISK: Record<string, string> = {
  NEW_ORG_HIGH_PRICE: "Nouvelle organisation, billet à prix élevé",
  HIGH_DISPUTE_RATE: "Taux de litiges anormal",
  MANY_REFUNDS: "Nombreux remboursements",
};

/** Section 9.24 : tableau de bord et recherche du back-office Evoly (maquette UIUX/appli-charte, « Le back-office »). */
export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; supprimee?: string }>;
}) {
  const st = await requireStaff("SUPPORT");
  const { q, supprimee } = await searchParams;
  const comptes = Number(supprimee) || 0;
  const [dash, results] = await Promise.all([
    platformDashboard(),
    q ? platformSearch(q) : Promise.resolve(null),
  ]);
  const eur = (v: number) => formatMoney(v, "EUR", "fr");
  // les indicateurs, arrondis à l'euro comme dans la maquette (« 48 912 € ») ; les commandes trouvées gardent leurs cents
  const euros = (v: number) => formatMoney(v, "EUR", "fr", { units: true });
  // un taux déjà en pour cent (0,3 pour 0,3 %), écrit à la française : « 0,3 % »
  const pct = (v: number) =>
    new Intl.NumberFormat("fr-BE", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(v / 100);
  const stats: [string, string, string?][] = [
    ["Ventes (30 j)", euros(dash.grossMinor)],
    [
      "Frais de service (30 j)",
      euros(dash.serviceFeeMinor),
      "payés par les acheteurs, TVA comprise",
    ],
    ["Organisations actives", String(dash.activeOrganizations)],
    // « 29 sur 37 » ne se coupe pas entre le chiffre et « sur »
    [
      "Mollie relié",
      `${dash.mollieLinked}\u00a0sur ${dash.activeOrganizations}`,
    ],
    ["Taux de litiges (90 j)", pct(dash.disputeRate)],
    ["Taux de remboursements (90 j)", pct(dash.refundRate)],
  ];
  return (
    <AdminShell staff={st} current="tableau">
      <div className="grid gap-2">
        <h1 className={screenTitle}>Back-office Evoly</h1>
        <p className="text-sm text-ink-soft">
          Recherche, indicateurs et signaux de risque, toutes organisations
          confondues.
        </p>
      </div>
      {supprimee != null ? (
        <p role="status" className="text-[0.9375rem] font-medium">
          Organisation supprimée
          {comptes > 0
            ? `, avec ${comptes} compte${comptes > 1 ? "s" : ""} de ses membres.`
            : "."}
        </p>
      ) : null}
      <div className="grid gap-8">
        <form role="search" className="flex flex-wrap items-center gap-3">
          <span className="evoly-corner flex min-h-[var(--h-m)] w-full max-w-[34rem] items-center rounded-[var(--r-md)] border border-[var(--field-line)] bg-surface transition-[border-color] duration-[var(--motion-base)] focus-within:border-ink hover:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-[var(--focus-ring)]">
            <SearchGlyph className="ms-4 size-5 flex-none text-ink-soft" />
            <input
              type="search"
              name="q"
              defaultValue={q ?? ""}
              aria-label="Rechercher"
              placeholder="Organisation, e-mail, commande…"
              className="h-10 min-w-0 flex-1 border-0 bg-transparent ps-3 pe-4 text-[16px] text-ink outline-none placeholder:text-[var(--placeholder)] lg:text-[0.9375rem]"
            />
          </span>
          <button type="submit" className={buttonClass("primary", "md")}>
            Rechercher
          </button>
        </form>
        {results ? <SearchResults results={results} eur={eur} /> : null}
      </div>
      <section aria-label="Indicateurs" className={statsGrid}>
        {stats.map(([k, v, note]) => (
          <Stat key={k} label={k} value={v} note={note} />
        ))}
      </section>
      <section aria-labelledby="risques" className="grid gap-3">
        <h2 id="risques" className={blockTitle}>
          Signaux de risque
        </h2>
        {dash.risky.length === 0 ? (
          <p className="text-sm text-ink-soft">Aucun signal.</p>
        ) : (
          <ul className={rowsList}>
            {dash.risky.map((r) => (
              <li key={r.id} className={rowItem}>
                <OrgMark name={r.name} color={r.color} />
                <div className="min-w-0 flex-1">
                  <b className="block font-medium">{r.name}</b>
                  <span className="block text-sm text-ink-soft">
                    {r.risks.map((k) => RISK[k]).join(", ")}
                  </span>
                </div>
                <Link
                  href={`/admin/organisations/${r.id}`}
                  aria-label={`Ouvrir ${r.name}`}
                  className={`${adminLink} text-sm`}
                >
                  Ouvrir
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}

type Results = NonNullable<Awaited<ReturnType<typeof platformSearch>>>;

/** Résultats de la recherche, par famille, en listes à filets ; une famille vide n'apparaît pas. */
function SearchResults({
  results,
  eur,
}: {
  results: Results;
  eur: (v: number) => string;
}) {
  const groups = [
    [
      "Organisations",
      results.organizations.map((o) => ({
        href: `/admin/organisations/${o.id}`,
        label: o.name,
        meta: `${o.slug} · ${statusLabel("organization", o.status)}`,
      })),
    ],
    [
      "Utilisateurs",
      results.users.map((u) => ({
        href: u.memberships[0]
          ? `/admin/organisations/${u.memberships[0].organization.id}`
          : null,
        label: `${u.name} <${u.email}>`,
        meta:
          u.memberships.map((m) => m.organization.name).join(", ") ||
          "sans organisation",
      })),
    ],
    [
      "Événements",
      results.events.map((e) => ({
        href: `/admin/organisations/${e.organization.id}`,
        label: e.title,
        meta: `${e.organization.name} · ${day(e.startsAt)} · ${statusLabel("event", e.status)}`,
      })),
    ],
    [
      "Commandes",
      results.orders.map((o) => ({
        href: `/admin/organisations/${o.organization.id}`,
        label: o.reference,
        meta: `${o.buyerEmail} · ${eur(o.totalMinor)} · ${statusLabel("order", o.status)} · ${o.organization.name}`,
      })),
    ],
    [
      "Billets",
      results.tickets.map((t) => ({
        href: `/admin/organisations/${t.order.organization.id}`,
        label: t.shortCode,
        meta: `${statusLabel("ticket", t.status)} · ${t.order.reference}`,
      })),
    ],
    [
      "Reventes",
      results.listings.map((l) => ({
        href: `/admin/organisations/${l.event.organization.id}`,
        label: l.linkCode,
        meta: `${statusLabel("listing", l.status)} · ${eur(l.priceMinor)} · ${l.event.title}`,
      })),
    ],
  ] as const;
  const empty = groups.every(([, rows]) => rows.length === 0);
  return (
    <section aria-label="Résultats" className="grid gap-6">
      {empty ? (
        <p className="text-[0.9375rem] text-ink-soft">Aucun résultat.</p>
      ) : null}
      {groups.map(([title, rows]) =>
        rows.length ? (
          <div key={title} className="grid gap-3">
            <h2 className={blockTitle}>{title}</h2>
            <ul className="border-t border-line text-[0.9375rem]">
              {rows.map((r, i) => (
                <li
                  key={i}
                  className="flex min-h-14 flex-wrap items-center gap-x-3 border-b border-line py-3"
                >
                  {r.href ? (
                    <Link
                      href={r.href}
                      className={`${adminLink} min-w-0 [overflow-wrap:anywhere]`}
                    >
                      {r.label}
                    </Link>
                  ) : (
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {r.label}
                    </span>
                  )}
                  <span className="min-w-0 text-sm text-ink-soft [overflow-wrap:anywhere]">
                    {r.meta}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}
