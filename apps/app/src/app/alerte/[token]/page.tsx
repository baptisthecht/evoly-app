import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { alertByToken } from "@/server/alerts";
import { unsubscribeAlertAction } from "./actions";
import { CadreSimple } from "@/components/connexion/CadreSimple";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Alerte",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Suppression d'une alerte « Prévenez-moi » : un bouton à confirmer, pour que les antivirus qui ouvrent les liens ne désinscrivent personne. */
export default async function AlertPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { token } = await params;
  const { done } = await searchParams;
  const t = await getTranslations("public");
  const alert = done ? null : await alertByToken(token.slice(0, 40));
  return (
    <CadreSimple>
      <div className="grid gap-2">
        {done ? (
          <p
            role="status"
            className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 font-medium text-success"
          >
            {t("alertUnsubDone")}
          </p>
        ) : alert ? (
          <>
            <h1 className="page-title">{t("alertUnsubTitle")}</h1>
            <p className="text-ink-muted">
              {t("alertUnsubText", { event: alert.event.title })}
            </p>
            <form
              action={unsubscribeAlertAction.bind(null, token)}
              className="mt-6"
            >
              <button
                type="submit"
                className={buttonClass("primary", "lg", "w-full")}
              >
                {t("alertUnsubButton")}
              </button>
            </form>
          </>
        ) : (
          <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
            {t("alertUnsubGone")}
          </p>
        )}
      </div>
    </CadreSimple>
  );
}
