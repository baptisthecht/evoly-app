import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CadreSimple } from "@/components/connexion/CadreSimple";
import { buttonClass } from "@/components/ui/Button";
import { draftRemindersByToken } from "@/server/draftReminders";
import { stopDraftRemindersAction } from "./actions";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getTranslations("draftReminder"))("title"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/**
 * Le lien des rappels d'un événement pas encore publié (RG-EVT-19) : un bouton à confirmer, pour que les antivirus qui
 * ouvrent les liens n'arrêtent rien.
 */
export default async function StopDraftRemindersPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const t = await getTranslations("draftReminder");
  const reminders = await draftRemindersByToken(token);
  return (
    <CadreSimple>
      <div className="grid gap-2">
        {!reminders ? (
          <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
            {t("gone")}
          </p>
        ) : reminders.stopped ? (
          <p
            role="status"
            className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 font-medium text-success"
          >
            {t("stopped")}
          </p>
        ) : (
          <>
            <h1 className="page-title">{t("title")}</h1>
            <p className="text-ink-muted">{t("text")}</p>
            <form
              action={stopDraftRemindersAction.bind(null, token)}
              className="mt-6"
            >
              <button
                type="submit"
                className={buttonClass("primary", "lg", "w-full")}
              >
                {t("button")}
              </button>
            </form>
          </>
        )}
      </div>
    </CadreSimple>
  );
}
