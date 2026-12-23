import { can } from "@evoly/core";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Banner } from "@/components/ui/Card";
import { mollieState } from "@/lib/mollieState";
import type { OrgContext } from "@/server/context";

/** RG-ONB-03 et RG-FIN-02 : rappel tant que le compte Mollie de l'organisation n'est pas prêt à encaisser. */
export async function MollieBanner({ ctx }: { ctx: OrgContext }) {
  const state = mollieState(ctx.mollie);
  if (state === "ready" || !can(ctx.membership, "PAYMENTS_MANAGE")) return null;
  const t = await getTranslations("dashboard");
  const tm = await getTranslations("mollie");
  // informations à donner chez Mollie : à terminer ; vérification ou activation en cours : rien à faire, l'état suffit
  const key =
    state === "none"
      ? "mollieMissing"
      : state === "disconnected"
        ? "mollieAction"
        : state === "needsData"
          ? "molliePending"
          : "mollieReview";
  // maquette « Le premier jour » : une seule phrase, l'action en lien à la fin
  return (
    <Banner
      inline
      tone={
        state === "disconnected"
          ? "danger"
          : state === "none"
            ? "neutral"
            : "warning"
      }
      title={t(`${key}Title`)}
      action={
        <Link
          href={`/o/${ctx.organization.slug}/settings/payments`}
          className="font-medium whitespace-nowrap text-ink underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] duration-[var(--motion-base)] hover:decoration-ink"
        >
          {t(`${key}Cta`)}
        </Link>
      }
    >
      {state === "none" ? t("mollieMissingBody") : tm(`explain_${state}`)}
    </Banner>
  );
}
