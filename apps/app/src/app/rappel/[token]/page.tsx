import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { startReminderByToken } from "@/server/start/reminder";
import { cancelStartReminderAction } from "./actions";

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
    <main className="grid min-h-dvh place-items-center bg-surface px-6 py-16 text-ink">
      <div className="grid max-w-md justify-items-center gap-4 text-center">
        {done ? (
          <p role="status" className="text-lg">
            {t("cancelled")}
          </p>
        ) : r && !r.done ? (
          <>
            <h1 className="font-display text-3xl tracking-[-0.03em]">
              {t("title")}
            </h1>
            <p className="text-ink-muted">{t("text", { event: r.title })}</p>
            <form action={cancelStartReminderAction.bind(null, token)}>
              <button type="submit" className={buttonClass("primary")}>
                {t("button")}
              </button>
            </form>
          </>
        ) : r ? (
          <p className="text-lg">{t("sent", { event: r.title })}</p>
        ) : (
          <p className="text-lg">{t("gone")}</p>
        )}
      </div>
    </main>
  );
}
