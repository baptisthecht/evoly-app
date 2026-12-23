import { formatEventWhen, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CadreSimple } from "@/components/connexion/CadreSimple";
import { LIEN } from "@/components/connexion/liens";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { participantEmail, participantOverview } from "@/server/participant";
import { logoutAction, preferenceAction } from "./actions";
import { LinkForm } from "./LinkForm";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getTranslations("participant"))("title"),
    robots: { index: false, follow: false },
  };
}

// titre de bloc et rangées à filets de la charte (pas de carte)
const titre =
  "font-display text-lg leading-[1.3] font-medium tracking-[-0.005em]";
const rangees =
  "grid divide-y divide-[var(--line)] border-y border-[var(--line)]";

/** Section 9.23 : espace participant (compte facultatif, lien de connexion par e-mail). */
export default async function ParticipantSpace({
  searchParams,
}: {
  searchParams: Promise<{ lien?: string }>;
}) {
  const t = await getTranslations("participant");
  const locale = (await getLocale()) as Locale;
  const email = await participantEmail();
  const expired = (await searchParams).lien === "expire";
  if (!email)
    return (
      // maquette UIUX/appli-charte, « Mes billets » : le titre et son texte, l'adresse, le bouton pleine largeur
      <CadreSimple>
        <div className="grid gap-8">
          <header className="grid gap-2">
            <h1 className="page-title">{t("title")}</h1>
            <p className="text-ink-muted">{t("intro")}</p>
          </header>
          {expired ? (
            <p role="alert" className="text-sm text-danger">
              {t("expired")}
            </p>
          ) : null}
          <LinkForm />
        </div>
      </CadreSimple>
    );
  const data = await participantOverview(email);
  const Section = ({
    title,
    rows,
  }: {
    title: string;
    rows: typeof data.upcoming;
  }) => (
    <section className="grid gap-3" aria-label={title}>
      <h2 className={titre}>{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("none")}</p>
      ) : (
        <ul className={rangees}>
          {rows.map((o) => (
            <li key={o.id}>
              <a
                href={o.url}
                className="-mx-3 grid gap-1 rounded-[var(--r-md)] px-3 py-4 transition-colors hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span className="text-[0.8125rem] text-ink-muted">
                  {o.organization}
                </span>
                <span className="font-medium">{o.title}</span>
                <span className="text-sm text-ink-muted">
                  {formatEventWhen(o.startsAt, o.timezone, locale)}
                  {o.place ? ` · ${o.place}` : ""}
                </span>
                <span className="text-sm">
                  {o.cancelled
                    ? t("cancelled")
                    : o.refunded
                      ? t(o.free ? "freeCancelled" : "refunded")
                      : t("tickets", { count: o.tickets })}{" "}
                  · {o.reference}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return (
    <CadreSimple
      large
      droite={
        <form action={logoutAction}>
          <button type="submit" className={cn(LIEN, "text-sm")}>
            {t("logout")}
          </button>
        </form>
      }
    >
      <div className="grid gap-10">
        <header className="grid gap-2">
          <h1 className="page-title">{t("title")}</h1>
          <p className="text-ink-muted [overflow-wrap:anywhere]">
            {t("signedAs", { email })}
          </p>
        </header>
        <Section title={t("upcoming")} rows={data.upcoming} />
        {data.listings.length ? (
          <section className="grid gap-3" aria-label={t("resales")}>
            <h2 className={titre}>{t("resales")}</h2>
            <ul className={rangees}>
              {data.listings.map((l) => (
                <li
                  key={l.id}
                  className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                >
                  <span className="font-medium">{l.title}</span>
                  <span className="text-ink-muted">
                    {formatMoney(l.priceMinor, l.currency, locale)} ·{" "}
                    {t(`listing_${l.status}`)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <Section title={t("past")} rows={data.past} />
        <section className="grid gap-3" aria-label={t("preferences")}>
          <h2 className={titre}>{t("preferences")}</h2>
          <p className="text-sm text-ink-muted">{t("preferencesIntro")}</p>
          <ul className={rangees}>
            {data.preferences.map((p) => (
              <li
                key={p.organizationId}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <span>
                  <span className="block font-medium">{p.organization}</span>
                  <span className="text-sm text-ink-muted">
                    {p.marketing ? t("subscribed") : t("unsubscribed")}
                  </span>
                </span>
                <form
                  action={preferenceAction.bind(
                    null,
                    p.organizationId,
                    !p.marketing,
                  )}
                >
                  <button
                    type="submit"
                    className={buttonClass("secondary", "sm")}
                  >
                    {p.marketing ? t("unsubscribe") : t("subscribe")}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </CadreSimple>
  );
}
