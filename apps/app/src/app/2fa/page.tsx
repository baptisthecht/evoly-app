import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  CorpsConnexion,
  HautConnexion,
} from "@/components/connexion/CadreConnexion";
import { Picto } from "@/components/ui/Picto";
import { db } from "@/lib/db";
import { getSession } from "@/server/session";
import { twoFactorSatisfied } from "@/server/twoFactor";
import { VerifyForm } from "./VerifyForm";
import { safeNext } from "@/lib/safeRedirect";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Double authentification",
  robots: { index: false, follow: false },
};

/** US-AUTH-06 : code de l'application d'authentification ou code de secours, après la connexion. */
export default async function TwoFactorVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const session = await getSession();
  if (!session?.user) redirect("/login");
  const target = safeNext(next) ?? "/";
  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { id: true, twoFactorEnabled: true },
  });
  if (await twoFactorSatisfied(user, session.session.id)) redirect(target);
  const t = await getTranslations("twoFactor");
  return (
    <>
      <HautConnexion />
      <CorpsConnexion>
        {/* maquette UIUX/appli-charte, « Double authentification » */}
        <div className="grid gap-8">
          <header className="grid gap-4">
            <span
              aria-hidden="true"
              className="inline-grid size-14 place-items-center rounded-[var(--r-sm)] bg-surface-sunken text-ink"
            >
              <Picto name="i-lock" className="size-7" />
            </span>
            <h1 className="page-title">{t("verifyTitle")}</h1>
            <p className="text-ink-muted">{t("verifyBody")}</p>
          </header>
          <VerifyForm next={target} />
        </div>
      </CorpsConnexion>
    </>
  );
}
