import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { acceptInvitation, invitationPreview } from "@/server/team";
import { getSession } from "@/server/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Invitation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** RG-ORG-02 : page dédiée d'acceptation d'une invitation. */
export default async function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [preview, session] = await Promise.all([
    invitationPreview(token),
    getSession(),
  ]);
  const t = await getTranslations("invitation");
  async function accept() {
    "use server";
    const s = await getSession();
    if (!s?.user)
      redirect(`/login?next=${encodeURIComponent(`/invitations/${token}`)}`);
    const slug = await acceptInvitation(s.user.id, token);
    redirect(`/o/${slug}`);
  }
  const email = preview?.email ?? "";
  const matches = !!session?.user && session.user.email.toLowerCase() === email;
  return (
    // le cadre du compte vient de la mise en page (invitations/layout.tsx) ; ici, la colonne de la maquette
    <div className="grid gap-6">
      {!preview ? (
        <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3">
          {t("notFound")}
        </p>
      ) : preview.usable !== "OK" ? (
        <>
          <h1 className="page-title">{t(`state_${preview.usable}`)}</h1>
          <p className="text-ink-muted">
            {t("askAgain", { organization: preview.organization.name })}
          </p>
        </>
      ) : (
        <>
          <h1 className="page-title">
            {t("title", { organization: preview.organization.name })}
          </h1>
          <p className="text-ink-muted">
            {t("body", {
              inviter: preview.invitedBy.name,
              role: preview.role.name,
            })}
          </p>
          {matches ? (
            <form action={accept}>
              <button
                type="submit"
                className={buttonClass("primary", "lg", "w-full")}
              >
                {t("accept")}
              </button>
            </form>
          ) : session?.user ? (
            <p className="rounded-[var(--r-md)] bg-warning-soft px-4 py-3 text-sm text-warning">
              {t("wrongAccount", { email, current: session.user.email })}
            </p>
          ) : (
            <div className="grid gap-3">
              <Link
                href={`/register?email=${encodeURIComponent(email)}`}
                className={buttonClass("primary", "lg", "w-full")}
              >
                {t("register")}
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent(`/invitations/${token}`)}`}
                className={buttonClass("secondary", "lg", "w-full")}
              >
                {t("login")}
              </Link>
              <p className="text-sm text-ink-muted">
                {t("sameEmail", { email })}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
