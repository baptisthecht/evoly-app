import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { waitlistByToken } from "@/server/waitlist";
import { leaveWaitlistAction } from "./actions";
import { CadreSimple } from "@/components/connexion/CadreSimple";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Liste d'attente",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Désinscription de la liste d'attente : un bouton à confirmer, pour que les antivirus qui ouvrent les liens ne désinscrivent personne. */
export default async function WaitlistPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { token } = await params;
  const { done } = await searchParams;
  const t = await getTranslations("public");
  const entry = done ? null : await waitlistByToken(token.slice(0, 60));
  const active =
    entry && (entry.status === "WAITING" || entry.status === "OFFERED");
  return (
    <CadreSimple>
      <div className="grid gap-2">
        {done ? (
          <p
            role="status"
            className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 font-medium text-success"
          >
            {t("waitlistUnsubDone")}
          </p>
        ) : active ? (
          <>
            <h1 className="page-title">{t("waitlistUnsubTitle")}</h1>
            <p className="text-ink-muted">
              {t("waitlistUnsubText", {
                ticket: entry.ticketType.name,
                event: entry.event.title,
              })}
            </p>
            <form
              action={leaveWaitlistAction.bind(null, token)}
              className="mt-6"
            >
              <button
                type="submit"
                className={buttonClass("primary", "lg", "w-full")}
              >
                {t("waitlistUnsubButton")}
              </button>
            </form>
          </>
        ) : (
          <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
            {t("waitlistUnsubGone")}
          </p>
        )}
      </div>
    </CadreSimple>
  );
}
