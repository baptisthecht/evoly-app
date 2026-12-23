"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/forms";
import { useHydrated } from "@/components/useHydrated";
import { Field, Input } from "@/components/ui/Field";
import { verifyAction } from "./actions";

export function VerifyForm({ next }: { next: string }) {
  const t = useTranslations("twoFactor");
  const tn = useTranslations("nav");
  const hydrated = useHydrated();
  const [error, action, pending] = useActionState(
    verifyAction.bind(null, next),
    null,
  );
  return (
    <div className="grid gap-6">
      <form action={action} className="grid gap-8">
        {/* le code de l'application (6 chiffres) ou un code de secours (lettres et chiffres) : clavier ordinaire */}
        <Field
          label={t("codeOrRecovery")}
          htmlFor="tf-code"
          hint={t("recoveryHint")}
          // un code faux garde l'aide des codes de secours, la seule de l'écran
          error={
            error === "wrong"
              ? `${t("wrong")} ${t("recoveryHint")}`
              : error
                ? t(error)
                : null
          }
        >
          <Input
            id="tf-code"
            name="code"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            className="text-center text-xl tracking-[0.5em] tabular-nums"
          />
        </Field>
        <SubmitButton pending={pending}>{t("verify")}</SubmitButton>
      </form>
      {/* une sortie : changer de compte ou revenir plus tard */}
      <form action={logoutAction} className="justify-self-center">
        <button
          type="submit"
          disabled={!hydrated}
          className="text-sm font-medium underline underline-offset-[3px] hover:text-ink-muted disabled:opacity-50"
        >
          {tn("logout")}
        </button>
      </form>
    </div>
  );
}
