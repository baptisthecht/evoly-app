"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Field, Input } from "@/components/ui/Field";
import { loginAction } from "../actions";

/** `children` : sous le bouton, dans le formulaire (le lien du code par e-mail, RG-AUTH-12). */
export function LoginForm({ children }: { children?: ReactNode }) {
  const t = useTranslations("auth");
  const { state, pending, formProps } = useActionForm(loginAction, null);
  const next = useSearchParams().get("next") ?? "";
  const fieldError = useFieldError(state);
  return (
    <form {...formProps} className="grid gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormError state={state} />
      <Field label={t("email")} htmlFor="email" error={fieldError("email")}>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email webauthn"
          required
          invalid={!!fieldError("email")}
        />
      </Field>
      <Field
        label={t("password")}
        htmlFor="password"
        error={fieldError("password")}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          invalid={!!fieldError("password")}
        />
      </Field>
      <div className="-mt-2 text-right">
        <Link
          href="/forgot-password"
          className="text-sm font-medium text-ink underline underline-offset-4"
        >
          {t("forgotPassword")}
        </Link>
      </div>
      <SubmitButton pending={pending}>{t("login")}</SubmitButton>
      {children}
    </form>
  );
}
