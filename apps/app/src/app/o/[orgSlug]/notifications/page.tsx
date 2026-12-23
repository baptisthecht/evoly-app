import { formatDateTime, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Card";
import { requireOrgContext } from "@/server/context";
import { listNotifications, markRead } from "@/server/notifications";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notifications");
  return { title: t("title") };
}

/**
 * Section 9.20 : liste paginée, lien vers l'élément concerné, « tout marquer comme lu ». Nouvelle charte (pas de
 * maquette) : des rangées séparées par un filet, comme les listes de la charte ; non lue, le point rose et le titre en
 * graisse 500.
 */
export default async function NotificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { orgSlug } = await params;
  const page = Math.max(0, Number((await searchParams).page ?? 0) || 0);
  const ctx = await requireOrgContext(orgSlug);
  const { rows, pages } = await listNotifications(
    ctx.organization.id,
    ctx.user.id,
    page,
  );
  const t = await getTranslations("notifications");
  const locale = (await getLocale()) as Locale;
  async function open(id: string, link: string | null) {
    "use server";
    const c = await requireOrgContext(orgSlug);
    await markRead(c.organization.id, c.user.id, id);
    // la mise en page (et donc le compteur de la cloche) est conservée par la navigation : on la rafraîchit
    revalidatePath(`/o/${orgSlug}`, "layout");
    redirect(
      `/o/${orgSlug}${link && link.startsWith("/") ? link : "/notifications"}`,
    );
  }
  async function readAll() {
    "use server";
    const c = await requireOrgContext(orgSlug);
    await markRead(c.organization.id, c.user.id);
    revalidatePath(`/o/${orgSlug}`, "layout");
  }
  return (
    <div className="grid gap-6">
      <header className="flex justify-end empty:hidden">
        {rows.some((n) => !n.readAt) ? (
          <form action={readAll}>
            <button type="submit" className={buttonClass("secondary", "md")}>
              {t("markAll")}
            </button>
          </form>
        ) : null}
      </header>
      {rows.length === 0 ? (
        <EmptyState title={t("emptyTitle")} icon="i-bell">
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <ul className="grid divide-y divide-line border-y border-line">
          {rows.map((n) => (
            <li key={n.id}>
              <form action={open.bind(null, n.id, n.link)}>
                <button
                  type="submit"
                  className="-mx-3 grid w-[calc(100%+1.5rem)] gap-1 rounded-[var(--r-md)] px-3 py-4 text-left hover:bg-wash"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span
                      className={`flex items-center gap-2.5 ${n.readAt ? "" : "font-medium"}`}
                    >
                      {/* la place du point reste vide une fois lue : les titres restent alignés */}
                      <span
                        className={`size-2 shrink-0 rounded-full ${n.readAt ? "" : "bg-rose"}`}
                        role={n.readAt ? undefined : "img"}
                        aria-label={n.readAt ? undefined : t("unread")}
                        aria-hidden={n.readAt ? true : undefined}
                      />
                      {n.title}
                    </span>
                    <span className="text-sm text-ink-muted max-sm:pl-[1.125rem]">
                      {t(`type_${n.type}`)} ·{" "}
                      {formatDateTime(
                        n.createdAt,
                        ctx.organization.timezone,
                        locale,
                        "short",
                      )}
                    </span>
                  </span>
                  <span className="pl-[1.125rem] text-sm text-ink-muted">
                    {n.body}
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 ? (
        <nav className="flex justify-between" aria-label={t("pagination")}>
          {page > 0 ? (
            <a
              href={`?page=${page - 1}`}
              className={buttonClass("secondary", "md")}
            >
              {t("previous")}
            </a>
          ) : (
            <span />
          )}
          {page < pages - 1 ? (
            <a
              href={`?page=${page + 1}`}
              className={buttonClass("secondary", "md")}
            >
              {t("next")}
            </a>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
