import { formatMoney } from "@evoly/i18n";
import type { Metadata } from "next";
import { platformOrganizations, requireStaff } from "@/server/platform";
import { AdminShell } from "../AdminShell";
import { screenTitle } from "../ui";
import { OrganizationsTable } from "./OrganizationsTable";
import { day } from "../mots";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Organisations - Back-office Evoly",
  robots: { index: false, follow: false },
};

/** Section 9.24 : la liste des organisations, la rubrique « Organisations » de l'en-tête du back-office. */
export default async function AdminOrganizations() {
  const st = await requireStaff("SUPPORT");
  const orgs = await platformOrganizations();
  return (
    <AdminShell staff={st} current="organisations">
      <div className="grid gap-2">
        <h1 className={screenTitle}>Organisations</h1>
        <p className="text-sm text-ink-soft">
          {orgs.length === 1
            ? "1 organisation"
            : `${orgs.length} organisations`}
          , les plus récentes d’abord. Chaque ligne ouvre sa fiche.
        </p>
      </div>
      <OrganizationsTable
        rows={orgs.map((o) => ({
          id: o.id,
          name: o.name,
          slug: o.slug,
          color: o.color,
          active: o.status === "ACTIVE",
          partner: o.partner,
          mollieLinked: o.mollieLinked,
          events: o.events,
          sales: formatMoney(o.sales30Minor, o.currency, "fr"),
          salesMinor: o.sales30Minor,
          created: day(o.createdAt, o.timezone),
          createdAt: o.createdAt.getTime(),
        }))}
      />
    </AdminShell>
  );
}
