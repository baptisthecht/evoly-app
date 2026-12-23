"use client";

import { useTranslations } from "next-intl";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Field, Input } from "@/components/ui/Field";
import { PasswordInput } from "../PasswordInput";
import { registerAction } from "../actions";

export function RegisterForm({ email }: { email?: string }) {
  const t = useTranslations("auth");
  const { state, pending, formProps } = useActionForm(registerAction, null);
  const fieldError = useFieldError(state);
  return (
    <form {...formProps} className="grid gap-8" noValidate>
      <FormError state={state} />
      <div className="grid gap-4">
        <Field label={t("name")} htmlFor="name" error={fieldError("name")}>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            invalid={!!fieldError("name")}
          />
        </Field>
        <Field label={t("email")} htmlFor="email" error={fieldError("email")}>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={email}
            invalid={!!fieldError("email")}
          />
        </Field>
        <Field
          label={t("password")}
          htmlFor="password"
          hint={t("passwordHint")}
          error={fieldError("password")}
        >
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            minLength={10}
            required
            invalid={!!fieldError("password")}
          />
        </Field>
      </div>
      <SubmitButton pending={pending}>{t("register")}</SubmitButton>
    </form>
  );
}
