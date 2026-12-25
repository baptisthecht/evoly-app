import type { Metadata } from "next";
import { platformAccounts, requireStaff } from "@/server/platform";
import { AdminShell } from "../AdminShell";
import { screenTitle } from "../ui";
import { AccountsTable } from "./AccountsTable";
import { moment } from "../mots";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Comptes - Back-office Evoly",
  robots: { index: false, follow: false },
};

/** Section 9.24, RG-ADM-04 : les personnes inscrites, avec ou sans organisation. */
export default async function AdminAccounts() {
  const st = await requireStaff("SUPPORT");
  const accounts = await platformAccounts();
  const without = accounts.filter((a) => !a.organizations.length).length;
  return (
    <AdminShell staff={st} current="comptes">
      <div className="grid gap-2">
        <h1 className={screenTitle}>Comptes</h1>
        <p className="text-sm text-ink-soft">
          {accounts.length === 1 ? "1 compte" : `${accounts.length} comptes`},
          les plus récents d’abord
          {without ? `, dont ${without} sans organisation` : ""}. Un compte
          marqué « Test » ne compte ni dans l’acquisition ni dans PostHog.
        </p>
      </div>
      <AccountsTable
        canEdit={st.user.platformRole === "ADMIN"}
        rows={accounts.map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
          verified: a.verified,
          staff: a.staff,
          test: a.test,
          method: a.method,
          created: moment(a.createdAt),
          createdAt: a.createdAt.getTime(),
          seen: a.lastSeenAt ? moment(a.lastSeenAt) : null,
          seenAt: a.lastSeenAt?.getTime() ?? null,
          organizations: a.organizations,
        }))}
      />
    </AdminShell>
  );
}
