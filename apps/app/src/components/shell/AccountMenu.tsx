import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { logoutAction } from "@/app/(auth)/actions";
import { LocaleSwitch } from "../LocaleSwitch";
import { InstallAppButton } from "../pwa/InstallAppButton";
import { CookieSettingsButton } from "../tracking/CookieSettingsButton";
import { Avatar } from "../ui/Avatar";
import { Picto } from "../ui/Picto";

/** Une rangée de la feuille « Plus » (« .m-plus ») : 48 px, le pictogramme à 20 px, le libellé à 16 px. */
const row =
  "evoly-corner flex min-h-12 w-full items-center gap-3 rounded-[0.625rem] px-1 text-left text-base font-medium text-ink";

/**
 * « Compte », le dernier groupe de la feuille « Plus » du téléphone (maquette « Plus ») : la personne, qui mène à la
 * sécurité de son compte, et la déconnexion. La maquette n'a ni les notifications, ni la langue, ni les cookies, ni
 * l'installation de l'application, qui n'ont pas d'autre place au téléphone : une rangée chacune.
 */
export async function AccountMenu({
  name,
  orgSlug,
  unread,
}: {
  name: string;
  orgSlug: string;
  /** Notifications non lues. */
  unread: number;
}) {
  const [t, tn, tf, tp] = await Promise.all([
    getTranslations("nav"),
    getTranslations("notifications"),
    getTranslations("twoFactor"),
    getTranslations("pwa"),
  ]);
  return (
    <div className="grid gap-0.5">
      <p className="mb-1 px-1 text-[0.8125rem] text-ink-soft">
        {t("tabBarAccount")}
      </p>
      <ul role="list" className="grid gap-0.5">
        <li>
          <Link
            href={`/o/${orgSlug}/notifications`}
            aria-label={tn("bell", { count: unread })}
            className={row}
          >
            <Picto name="i-bell" className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">{tn("title")}</span>
            {unread > 0 ? (
              <span
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-vif px-1.5 text-[0.75rem] font-semibold text-encre"
                data-testid="unread-count"
              >
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
        </li>
        <li>
          <Link
            href="/compte/securite"
            aria-label={`${name}, ${tf("accountLink")}`}
            className={row}
          >
            <Avatar name={name} size="1.5rem" className="-mx-0.5" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          </Link>
        </li>
        <li className={row}>
          <Picto name="i-globe" className="size-5 shrink-0" />
          <span className="min-w-0 flex-1">{t("tabBarLanguage")}</span>
          <LocaleSwitch look="select" direction="up" />
        </li>
        <li>
          <CookieSettingsButton
            className={row}
            icon={<Picto name="i-cookie" className="size-5 shrink-0" />}
          />
        </li>
        <li className="empty:hidden">
          <InstallAppButton
            label={tp("install")}
            iosHint={tp("iosHint")}
            className={row}
            icon={<Picto name="i-download" className="size-5 shrink-0" />}
          />
        </li>
        <li>
          <form action={logoutAction}>
            <button className={row}>
              <Picto name="i-logout" className="size-5 shrink-0" />
              {t("logout")}
            </button>
          </form>
        </li>
      </ul>
    </div>
  );
}
