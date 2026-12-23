import type { Metadata } from "next";
import QRCode from "qrcode";
import { formatDate, toLocale } from "@evoly/i18n";
import { getLocale, getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { listPasskeys } from "@/server/passkeys/passkeys";
import { requireUser } from "@/server/session";
import { remainingRecoveryCodes, setupSecret } from "@/server/twoFactor";
import { PasskeyPanel } from "./PasskeyPanel";
import { TwoFactorPanel } from "./SecurityForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sécurité du compte",
  robots: { index: false, follow: false },
};

/**
 * US-AUTH-06 : activation, codes de secours et désactivation de la double authentification ; RG-AUTH-13 : les clés
 * d'accès du compte, et leur retrait.
 */
export default async function SecurityPage() {
  const session = await requireUser();
  const t = await getTranslations("twoFactor");
  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: {
      email: true,
      twoFactorEnabled: true,
      platformRole: true,
      timezone: true,
    },
  });
  const setup = user.twoFactorEnabled
    ? null
    : await setupSecret(session.user.id, user.email);
  const qr = setup
    ? await QRCode.toString(setup.uri, { type: "svg", margin: 1, width: 180 })
    : null;
  const locale = toLocale(await getLocale());
  const passkeys = (await listPasskeys(session.user.id)).map((key) => ({
    id: key.id,
    device: key.device,
    added: key.createdAt
      ? formatDate(key.createdAt, user.timezone ?? "Europe/Brussels", locale)
      : null,
  }));
  // maquette UIUX/appli-charte, « Sécurité du compte » : le cadre du compte vient de la mise en page
  return (
    <div className="grid gap-8">
      <header className="grid gap-2">
        <h1 className="page-title">{t("title")}</h1>
        {setup && qr ? <p className="text-ink-muted">{t("intro")}</p> : null}
      </header>
      <TwoFactorPanel
        enabled={user.twoFactorEnabled}
        staff={user.platformRole !== "NONE"}
        setup={setup && qr ? { qr, secret: setup.secret } : null}
        status={
          user.twoFactorEnabled
            ? t("enabled", {
                count: await remainingRecoveryCodes(session.user.id),
              })
            : ""
        }
      />
      <PasskeyPanel keys={passkeys} />
    </div>
  );
}
