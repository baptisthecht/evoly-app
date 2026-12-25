import Link from "next/link";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { logoutAction } from "@/app/(auth)/actions";
import { LocaleSwitch } from "../LocaleSwitch";
import { InstallAppButton } from "../pwa/InstallAppButton";
import { CookieSettingsButton } from "../tracking/CookieSettingsButton";
import { PICTOS } from "../ui/Picto";
import { encreOuBlanc } from "@evoly/ui";
import { orgInitials } from "./initials";
import { OrgMenu } from "./OrgMenu";

/** Une entrée du menu : la hauteur et l'arrondi des liens de la barre. */
const item =
  "evoly-corner flex min-h-9 w-full items-center gap-2.5 rounded-[0.375rem] px-2.5 text-left text-[0.875rem] font-normal text-ink hover:bg-surface-2";
const glyph = (d: ReactNode) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-[1.125rem] shrink-0 text-ink-soft"
  >
    {d}
  </svg>
);

/**
 * Sélecteur d'organisation (US-ORG-04, nouvelle charte « .side-org ») : le carré aux initiales, le nom et sa légende,
 * sur le gris de la barre.
 * Il ouvre les autres organisations dont l'utilisateur est membre actif, puis son compte (avec `account`) : nom,
 * notifications, sécurité, cookies, langue, application, déconnexion.
 */
export async function OrgSwitcher({
  userId,
  currentSlug,
  currentName,
  plan,
  logoUrl,
  color,
  account,
}: {
  userId: string;
  currentSlug: string;
  currentName: string;
  plan?: { text: string; offered: boolean };
  /** Logo de la marque : à la place des initiales. */
  logoUrl?: string | null;
  /** Couleur principale de la marque : le fond du carré aux initiales (comme la maquette). */
  color?: string | null;
  /** Le compte, dans le même menu (ordinateur) ; sur téléphone, la feuille « Plus » le montre à part. */
  account?: { name: string; email: string; unread: number };
}) {
  const [t, tn, tf, tp] = await Promise.all([
    getTranslations("nav"),
    getTranslations("notifications"),
    getTranslations("twoFactor"),
    getTranslations("pwa"),
  ]);
  const memberships = await db.organizationMember.findMany({
    where: {
      userId,
      status: "ACTIVE",
      organization: { status: "ACTIVE", deletedAt: null },
    },
    select: { organization: { select: { slug: true, name: true } } },
    orderBy: { joinedAt: "asc" },
  });
  const others = memberships
    .map((m) => m.organization)
    .filter((o) => o.slug !== currentSlug);
  const unread = account?.unread ?? 0;
  return (
    <OrgMenu
      trigger={
        <>
          {plan ? <span className="sr-only">{t("organization")}</span> : null}
          {logoUrl ? (
            <img
              src={logoUrl}
              alt=""
              className="evoly-corner size-8 shrink-0 rounded-[var(--r-sm)] bg-surface-2 object-contain"
            />
          ) : (
            <span
              aria-hidden="true"
              className="evoly-corner grid size-8 shrink-0 place-items-center rounded-[var(--r-sm)] bg-surface-2 text-[0.8125rem] leading-none font-semibold text-ink"
              style={
                color && /^#[0-9a-f]{6}$/i.test(color)
                  ? { background: color, color: encreOuBlanc(color) }
                  : undefined
              }
            >
              {orgInitials(currentName)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block [overflow-wrap:anywhere]">
              {currentName}
            </span>
            {/* sous le nom : l'offre Partenaire, sinon « Organisation », et au téléphone « Changer d'organisation » (les
                deux maquettes) */}
            <small
              className={
                plan?.offered
                  ? "block truncate text-[0.8125rem] font-normal text-success"
                  : "block truncate text-[0.8125rem] font-normal text-ink-soft"
              }
            >
              {plan
                ? plan.text
                : t(account ? "organization" : "switchOrganization")}
            </small>
          </span>
          {/* le nombre de notifications est dans le menu (maquette : le nom seul, en entier) ; ici pour les lecteurs
              d'écran */}
          {unread > 0 ? (
            <span className="sr-only">{tn("bell", { count: unread })}</span>
          ) : null}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4 shrink-0 text-ink-soft"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 9.5c0 0 4.42 5.5 6 5.5s6-5.5 6-5.5" />
          </svg>
        </>
      }
    >
      {others.map((o) => (
        <Link key={o.slug} href={`/o/${o.slug}`} className={item}>
          <span
            aria-hidden="true"
            className="evoly-corner grid size-6 shrink-0 place-items-center rounded-[0.3125rem] bg-surface-2 text-[0.625rem] leading-none font-semibold text-ink"
          >
            {orgInitials(o.name)}
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{o.name}</span>
        </Link>
      ))}
      <Link href="/onboarding" className={item}>
        {glyph(<path d="M12 5v14M5 12h14" />)}
        {t("newOrganization")}
      </Link>
      {account ? (
        <>
          <hr className="my-1 border-line" />
          <div className="min-w-0 px-2 py-1">
            <p className="text-[0.875rem] font-medium [overflow-wrap:anywhere] text-ink">
              {account.name}
            </p>
            <p className="text-[0.8125rem] [overflow-wrap:anywhere] text-ink-soft">
              {account.email}
            </p>
          </div>
          <Link href={`/o/${currentSlug}/notifications`} className={item}>
            {glyph(
              <>
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </>,
            )}
            <span className="flex-1 truncate">{tn("title")}</span>
            {unread > 0 ? (
              <span
                className="text-[0.8125rem] text-ink tabular-nums"
                data-testid="unread-count"
              >
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
          <Link href="/compte/securite" className={item}>
            {glyph(
              <>
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </>,
            )}
            <span className="truncate">{tf("accountLink")}</span>
          </Link>
          <CookieSettingsButton
            className={item}
            icon={glyph(PICTOS["i-cookie"])}
          />
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <LocaleSwitch align="start" />
            <InstallAppButton label={tp("install")} iosHint={tp("iosHint")} />
          </div>
          <form action={logoutAction}>
            <button className={item}>
              {glyph(<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />)}
              {t("logout")}
            </button>
          </form>
        </>
      ) : null}
    </OrgMenu>
  );
}
