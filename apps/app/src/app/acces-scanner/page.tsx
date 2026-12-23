import {
  can,
  effectiveEnd,
  type Permission,
  type SystemRole,
} from "@evoly/core";
import { formatDateTime, type Locale } from "@evoly/i18n";
import { palette } from "@evoly/ui";
import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ScanIcon } from "@/components/scanner/scannerIcons";
import { NIGHT, scanBtn, scanScreen } from "@/components/scanner/scannerStyle";
import { db } from "@/lib/db";
import { openScannerAction } from "@/app/o/[orgSlug]/events/actions";
import { getSession } from "@/server/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Scanner",
  robots: { index: false, follow: false },
};
// la porte du scanner, toujours de nuit comme lui (maquette validée de l'application)
export const viewport: Viewport = {
  themeColor: palette.charbon,
  colorScheme: "dark",
};

/** US-SCN-06 : depuis scanner.evoly.me, un membre connecté choisit l'événement à scanner (lien personnel). */
export default async function ScannerAccessPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login?next=/acces-scanner");
  const t = await getTranslations("scannerAccess");
  const locale = (await getLocale()) as Locale;
  const now = new Date();
  const members = await db.organizationMember.findMany({
    where: {
      userId: session.user.id,
      status: "ACTIVE",
      organization: { status: "ACTIVE", deletedAt: null },
    },
    include: {
      role: true,
      organization: { select: { slug: true, name: true, timezone: true } },
    },
  });
  const allowed = members.filter((m) =>
    can(
      {
        status: m.status,
        systemRole: m.role.systemKey as SystemRole | null,
        permissions: m.role.permissions as Permission[],
      },
      "CHECKIN_SCAN",
    ),
  );
  const events = await db.event.findMany({
    where: {
      organizationId: { in: allowed.map((m) => m.organizationId) },
      deletedAt: null,
      status: { in: ["PUBLISHED", "SALES_PAUSED", "ENDED"] },
      startsAt: {
        lt: new Date(now.getTime() + 7 * 86_400_000),
        gt: new Date(now.getTime() - 3 * 86_400_000),
      },
    },
    select: {
      id: true,
      title: true,
      startsAt: true,
      endsAt: true,
      timezone: true,
      organizationId: true,
    },
    orderBy: { startsAt: "asc" },
  });
  const current = events.filter(
    (e) =>
      effectiveEnd(e.startsAt, e.endsAt).getTime() + 6 * 3_600_000 >
      now.getTime(),
  );
  // une seule action principale par écran : le bouton blanc quand un seul événement est à scanner, gris sinon
  const open = current.length === 1 ? scanBtn.primary : scanBtn.secondary;
  return (
    <main style={NIGHT} className={`${scanScreen} px-5 pt-10 pb-16`}>
      <div className="mx-auto grid w-full max-w-md gap-8">
        <div className="grid justify-items-start gap-4">
          <span
            aria-hidden="true"
            className="grid size-14 place-items-center rounded-[0.375rem] bg-[var(--scan-surface)]"
          >
            <ScanIcon className="size-7" />
          </span>
          <h1 className="font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance">
            {t("title")}
          </h1>
          <p className="text-[var(--scan-soft)]">
            {current.length === 0 ? t("empty") : t("intro")}
          </p>
        </div>
        {current.length ? (
          <ul className="border-t border-[var(--scan-line)]">
            {current.map((e) => {
              const m = allowed.find(
                (x) => x.organizationId === e.organizationId,
              )!;
              return (
                <li
                  key={e.id}
                  className="grid gap-3 border-b border-[var(--scan-line)] py-4"
                >
                  <div className="grid gap-1 [overflow-wrap:anywhere]">
                    <p className="font-medium">{e.title}</p>
                    <p className="text-sm text-[var(--scan-soft)]">
                      {m.organization.name} ·{" "}
                      {formatDateTime(e.startsAt, e.timezone, locale, "short")}
                    </p>
                  </div>
                  <form
                    action={async () => {
                      "use server";
                      await openScannerAction(m.organization.slug, e.id, null); // redirige vers le scanner avec le lien personnel
                    }}
                  >
                    <button type="submit" className={`${open} w-full`}>
                      {t("open")}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </main>
  );
}
