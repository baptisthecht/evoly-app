import { formatDateTime, type Locale } from "@evoly/i18n";
import { getTranslations } from "next-intl/server";
import { CopyLinkButton } from "@/components/shell/CopyLinkButton";
import { ButtonLink } from "@/components/ui/Button";
import { CheckList } from "@/components/ui/CheckList";
import { SectionTitle } from "@/components/ui/Controls";
import type { nextSteps } from "@/server/nextSteps";

/**
 * Prochaines étapes d'un événement publié (RG-EVT-15), jusqu'à sa première vente, dans la forme de la liste « Avant de
 * publier » qu'elles remplacent : la page en ligne, la personnalisation (l'action principale tant qu'elle n'est pas
 * faite), Mollie si la vente l'attend, puis le lien à partager.
 */
export async function NextSteps({
  steps,
  base,
  paymentsHref,
  url,
  publishAt,
  timezone,
  locale,
}: {
  steps: NonNullable<Awaited<ReturnType<typeof nextSteps>>>;
  base: string;
  paymentsHref: string;
  url: string;
  /** Publication programmée, encore à venir : la page n'est pas en ligne avant cette date. */
  publishAt: Date | null;
  timezone: string;
  locale: Locale;
}) {
  const [t, te, tn, tp, td] = await Promise.all([
    getTranslations("overview"),
    getTranslations("events"),
    getTranslations("nav"),
    getTranslations("publication"),
    getTranslations("dashboard"),
  ]);
  return (
    <section aria-labelledby="next-steps">
      <SectionTitle id="next-steps" title={t("nextTitle")} />
      <CheckList
        items={[
          publishAt
            ? {
                key: "online",
                done: false,
                label: tp("statusScheduled", {
                  date: formatDateTime(publishAt, timezone, locale),
                }),
                link: { href: `${base}/launch`, label: t("nextChangeDate") },
              }
            : {
                key: "online",
                done: true,
                label: t("nextOnline"),
                link: {
                  href: url,
                  label: tn("viewPage"),
                  external: true,
                  phoneOnly: true,
                },
              },
          {
            key: "customize",
            done: steps.customized,
            label: t("nextCustomize"),
          },
          ...(steps.mollie
            ? [
                {
                  key: "mollie",
                  done: false,
                  label: t("nextMollie"),
                  link: { href: paymentsHref, label: td("mollieMissingCta") },
                },
              ]
            : []),
          { key: "share", done: false, label: t("nextShare") },
        ]}
      />
      {/* au téléphone, les deux boutons remplissent la largeur */}
      <div className="mt-3.5 flex flex-wrap gap-3 max-sm:[&>*]:grow">
        {steps.customized ? null : (
          <ButtonLink href={`${base}/appearance`} size="lg">
            {te("customize")}
          </ButtonLink>
        )}
        <CopyLinkButton
          url={url}
          size="lg"
          variant={steps.customized ? "primary" : "secondary"}
        />
      </div>
    </section>
  );
}
