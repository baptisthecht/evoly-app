"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { SubmitButton, useFieldError } from "@/components/forms";
import { Field, Input } from "@/components/ui/Field";
import { resendVerificationAction } from "../actions";

/** « Renvoyer l'e-mail » ; sans adresse connue (lien expiré ouvert depuis la messagerie), elle est demandée. */
export function ResendForm({ email }: { email: string }) {
  const t = useTranslations("auth");
  const [state, action] = useActionState(resendVerificationAction, null);
  const error = useFieldError(state);
  return (
    <form action={action} className="grid gap-3">
      {email ? (
        <input type="hidden" name="email" value={email} />
      ) : (
        <Field label={t("email")} htmlFor="email" error={error("email")}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </Field>
      )}
      {state?.ok ? (
        <p
          role="status"
          className="rounded-md bg-success-soft px-4 py-3 text-sm text-success"
        >
          {t("verifyResent")}
        </p>
      ) : null}
      <SubmitButton variant="primary">{t("verifyResend")}</SubmitButton>
    </form>
  );
}
