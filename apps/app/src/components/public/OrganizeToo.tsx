import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@evoly/i18n";
import { buttonClass } from "@/components/ui/Button";
import { buyerSiteLink } from "@/lib/siteLinks";

/** Le temps pendant lequel une commande vient d'être passée : la page ouverte au retour du paiement, ou peu après. */
const JUST_BOUGHT_MS = 30 * 60_000;
export const justBought = (paidAt: Date | null, now = new Date()) =>
  !!paidAt && now.getTime() - paidAt.getTime() < JUST_BOUGHT_MS;

/**
 * RG-BRD-08 : un acheteur organise parfois aussi (maquette `UIUX/creation-rapide-tour-2-2.html`, décidée le 20 décembre
 * 2026). Juste après l'achat, une carte ; la page rouverte plus tard, une ligne. Toujours après les billets et le
 * récapitulatif, sans fenêtre, ni case cochée, ni compte à rebours ; la page qui l'affiche ne la montre que si
 * l'organisateur garde la mention d'Evoly (RG-BRD-03).
 */
export function OrganizeToo({ recent }: { recent: boolean }) {
  const t = useTranslations("orders");
  const href = buyerSiteLink("confirmation", useLocale() as Locale);
  if (!recent)
    return (
      <p className="text-center text-sm text-ink-muted">
        {t.rich("organizeLine", {
          link: (chunks) => (
            <a href={href} className="pub-link pub-tap font-medium text-ink">
              {chunks}
            </a>
          ),
        })}
      </p>
    );
  return (
    <aside
      aria-labelledby="organize-title"
      className="grid justify-items-start gap-4 rounded-[var(--r-xl)] bg-surface-sunken px-5 py-4 [corner-shape:var(--corner)]"
    >
      <div className="grid gap-1">
        <h2 id="organize-title" className="font-medium">
          {t("organizeTitle")}
        </h2>
        <p className="max-w-[45ch] text-sm text-pretty text-ink-muted">
          {t("organizeBody")}
        </p>
      </div>
      <a href={href} className={buttonClass("secondary", "md")}>
        {t("organizeButton")}
      </a>
    </aside>
  );
}
