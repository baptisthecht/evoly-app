import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireOrgContext } from "@/server/context";
import { notificationPreferences } from "@/server/notifications";
import { PreferencesForm } from "./PreferencesForm";

export const dynamic = "force-dynamic";

// le titre de l'onglet du navigateur, comme les autres pages (il manquait : « Evoly » seul)
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notifications");
  return { title: t("prefsTitle") };
}

/** Préférences de notification par membre (P1). */
export default async function NotificationPreferencesPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireOrgContext(orgSlug);
  const t = await getTranslations("notifications");
  const prefs = await notificationPreferences(ctx.organization.id, ctx.user.id);
  if (!prefs) notFound();
  // refonte A3 : le titre est dans l'en-tête (Notifications, Préférences) ; l'explication, puis le tableau
  return (
    <div className="grid max-w-[45rem] gap-4">
      <p className="text-sm text-ink-muted">{t("prefsIntro")}</p>
      <PreferencesForm
        orgSlug={orgSlug}
        // nouveau modèle (maquette, point 4) : plus d'alertes « Paiement de l'abonnement refusé » ni « Fin de l'essai Pro »
        rows={prefs
          .filter(
            (p) =>
              p.type !== "SUBSCRIPTION_PAYMENT_FAILED" &&
              p.type !== "TRIAL_ENDING",
          )
          .map((p) => ({
            ...p,
            label: t.has(`pref_${p.type}`)
              ? t(`pref_${p.type}`)
              : t(`type_${p.type}`),
          }))}
        labels={{
          type: t("prefsType"),
          inApp: t("prefsInApp"),
          email: t("prefsEmail"),
          noEmail: t("prefsNoEmail"),
          save: t("prefsSave"),
          saved: t("prefsSaved"),
        }}
      />
    </div>
  );
}
