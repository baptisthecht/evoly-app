"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui/Field";
import { verifyAction } from "./actions";

export function VerifyForm({ next }: { next: string }) {
  const t = useTranslations("twoFactor");
  const [error, action, pending] = useActionState(
    verifyAction.bind(null, next),
    null,
  );
  return (
    <form action={action} className="grid gap-8">
      {/* le code de l'application (6 chiffres) ou un code de secours (lettres et chiffres) : clavier ordinaire */}
      <Field
        label={t("codeOrRecovery")}
        htmlFor="tf-code"
        hint={t("recoveryHint")}
        error={error ? t(error) : null}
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
  );
}
