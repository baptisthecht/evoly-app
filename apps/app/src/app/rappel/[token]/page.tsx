import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { startReminderByToken } from "@/server/start/reminder";
import { cancelStartReminderAction } from "./actions";
import { CadreSimple } from "@/components/connexion/CadreSimple";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Rappel",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Le lien de l'e-mail du rappel de la création rapide (RG-ONB-07) : un bouton à confirmer tant que le rappel est à
 * venir, pour que les antivirus qui ouvrent les liens n'annulent rien ; une fois parti, il était le seul.
 */
export default async function StartReminderPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { token } = await params;
  const { done } = await searchParams;
  const t = await getTranslations("startReminder");
  const r = done ? null : await startReminderByToken(token);
  return (
    <CadreSimple>
      <div className="grid gap-2">
        {done ? (
          <p
            role="status"
            className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 font-medium text-success"
          >
            {t("cancelled")}
          </p>
        ) : r && !r.done ? (
          <>
            <h1 className="page-title">{t("title")}</h1>
            <p className="text-ink-muted">{t("text", { event: r.title })}</p>
            <form
              action={cancelStartReminderAction.bind(null, token)}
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
        ) : r ? (
          <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
            {t("sent", { event: r.title })}
          </p>
        ) : (
          <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
            {t("gone")}
          </p>
        )}
      </div>
    </CadreSimple>
  );
}
