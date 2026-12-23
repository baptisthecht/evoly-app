import { formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CadreSimple } from "@/components/connexion/CadreSimple";
import { ambassadorStats } from "@/server/ambassadors";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Ambassadeur",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Lien privé d'un ambassadeur : ses ventes, son rang et le classement, sans compte et sans données d'acheteur (RG-AMB-04). */
export default async function AmbassadorPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const t = await getTranslations("ambassador");
  const s = await ambassadorStats(token);
  const locale = (await getLocale()) as Locale;
  if (!s) {
    return (
      <CadreSimple>
        <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
          {t("gone")}
        </p>
      </CadreSimple>
    );
  }
  return (
    <CadreSimple>
      <div className="grid gap-6">
        <header className="grid gap-2">
          <p className="text-sm text-ink-muted">{s.event.title}</p>
          <h1 className="page-title">{t("title", { name: s.name })}</h1>
        </header>
        <section
          className="grid grid-cols-2 gap-3"
          aria-label={t("title", { name: s.name })}
        >
          <div className="rounded-[var(--r-lg)] bg-surface-sunken p-4">
            <p className="text-sm text-ink-muted">{t("ticketsLabel")}</p>
            <p className="mt-1 font-display text-3xl tabular-nums">
              {s.tickets}
            </p>
          </div>
          <div className="rounded-[var(--r-lg)] bg-surface-sunken p-4">
            <p className="text-sm text-ink-muted">{t("rankLabel")}</p>
            <p className="mt-1 font-display text-3xl tabular-nums">
              {t("rank", { rank: s.rank, total: s.total })}
            </p>
          </div>
        </section>
        <p className="text-sm">
          {t("amount", {
            amount: formatMoney(s.amountMinor, s.event.currency, locale, {
              trimZeroCents: true,
            }),
          })}
        </p>
        {s.goal ? (
          <p className="text-sm">
            {t("goal", { tickets: s.tickets, goal: s.goal })}
          </p>
        ) : null}
        {s.reward ? (
          <p className="text-sm font-medium">
            {t("reward", { reward: s.reward })}
          </p>
        ) : null}
        <section className="grid gap-2" aria-label={t("leaderboard")}>
          <h2 className="font-display text-lg leading-[1.3] font-medium tracking-[-0.005em]">
            {t("leaderboard")}
          </h2>
          <ol className="grid divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
            {s.leaderboard.map((r, i) => (
              <li
                key={`${r.name}-${i}`}
                className={`flex justify-between gap-3 px-2 py-2.5 ${r.me ? "bg-surface-sunken font-medium" : ""}`}
              >
                <span>
                  {i + 1}. {r.name}
                  {r.me ? ` (${t("you")})` : ""}
                </span>
                <span className="tabular-nums">{r.tickets}</span>
              </li>
            ))}
          </ol>
        </section>
        <p className="text-sm text-ink-muted">{t("privacy")}</p>
      </div>
    </CadreSimple>
  );
}
