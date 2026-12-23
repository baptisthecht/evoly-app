import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { Banner } from "@/components/ui/Card";
import { effectivePlan } from "@evoly/core";
import { db } from "@/lib/db";
import { mollieConnectConfigured } from "@/lib/mollie";
import { requireOrgContext } from "@/server/context";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";
import { Steps } from "../Steps";
import { ConnectMollie } from "./ConnectMollie";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding");
  return { title: t("paymentsTitle") };
}

export default async function OnboardingPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; mollie?: string }>;
}) {
  const { org, mollie: result } = await searchParams;
  if (!org) notFound();
  const ctx = await requireOrgContext(org);
  const t = await getTranslations("onboarding");
  const tm = await getTranslations("mollie");
  const tf = await getTranslations("formErrors");
  const tc = await getTranslations("common");
  const { phone } = await db.organization.findUniqueOrThrow({
    where: { id: ctx.organization.id },
    select: { phone: true },
  });
  // formule unique (docs/FRAIS_DE_SERVICE.md) : plus d'essai Pro proposé après l'inscription (RG-AUTH-08 levée)
  const next = `/o/${ctx.organization.slug}`;
  const linked = !!ctx.mollie && !ctx.mollie.disconnected;
  return (
    <>
      <Steps current={2} />
      <header className="mb-8 grid gap-2">
        <h1 className="page-title">{t("paymentsTitle")}</h1>
        <p className="text-ink-muted">{t("paymentsBody")}</p>
      </header>
      {/* un encart gris de la charte (« .inset » de la maquette) */}
      <div className="grid gap-5 rounded-[var(--r-xl)] bg-surface-sunken p-6">
        {result && result !== "connected" ? (
          <Banner
            tone={result === "denied" ? "info" : "danger"}
            title={
              result === "denied"
                ? tm("result_denied")
                : tf.has(result)
                  ? tf(result)
                  : tf("generic")
            }
          />
        ) : null}
        {linked ? (
          <>
            <Banner tone="success" title={tm("result_connected")}>
              {tm(
                ctx.mollie!.ready
                  ? "explain_ready"
                  : ctx.mollie!.onboardingStatus === "IN_REVIEW"
                    ? "explain_inReview"
                    : "explain_needsData",
              )}
            </Banner>
            <ButtonLink href={next} size="lg">
              {tc("continue")}
            </ButtonLink>
          </>
        ) : (
          <>
            <ul className="grid gap-3 text-[0.95rem]">
              {(
                ["paymentsPoint1", "paymentsPoint2", "paymentsPoint3"] as const
              ).map((k) => (
                <li key={k} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-[0.5625rem] size-1.5 shrink-0 rounded-full bg-[var(--evoly-rose-vif)]"
                  />
                  {t(k)}
                </li>
              ))}
            </ul>
            {mollieConnectConfigured() ? (
              <ConnectMollie
                orgSlug={ctx.organization.slug}
                from="onboarding"
                phone={phone}
              />
            ) : (
              <Banner tone="info" title={tm("notConfiguredTitle")}>
                {tm("notConfiguredBody")}
              </Banner>
            )}
            <ButtonLink href={next} variant="secondary" size="lg">
              {t("paymentsLater")}
            </ButtonLink>
            <p className="text-sm text-ink-muted">{t("paymentsLaterHint")}</p>
          </>
        )}
      </div>
    </>
  );
}
