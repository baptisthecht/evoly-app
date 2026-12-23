"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { LIEN } from "@/components/connexion/liens";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { cn } from "@/components/ui/cn";
import { Field, Input } from "@/components/ui/Field";
import { loginAction } from "../actions";
import { PasswordInput } from "../PasswordInput";

/**
 * Le formulaire de la maquette (UIUX/appli-charte, « Connexion ») : l'adresse et le mot de passe (« Mot de passe
 * oublié ? » à droite de son libellé, « Afficher » dans le champ), puis « Se connecter ». `children` : sous le bouton,
 * à 16 px (le lien du code par e-mail, RG-AUTH-12).
 */
export function LoginForm({ children }: { children?: ReactNode }) {
  const t = useTranslations("auth");
  const { state, pending, formProps } = useActionForm(loginAction, null);
  const next = useSearchParams().get("next") ?? "";
  const fieldError = useFieldError(state);
  const passwordError = fieldError("password");
  return (
    <form {...formProps} className="grid gap-8" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormError state={state} />
      <div className="grid gap-4">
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
        <div className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor="password"
              className="text-[length:var(--label-size)] [font-weight:var(--label-weight)] text-ink"
            >
              {t("password")}
            </label>
            <Link
              href="/forgot-password"
              className={cn(
                LIEN,
                "-my-0.5 inline-flex min-h-6 items-center text-sm",
              )}
            >
              {t("forgotPassword")}
            </Link>
          </div>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            invalid={!!passwordError}
            aria-describedby={passwordError ? "password-error" : undefined}
          />
          {passwordError ? (
            <p
              id="password-error"
              role="alert"
              className="-mt-px text-[length:var(--hint-size)] text-danger"
            >
              {passwordError}
            </p>
          ) : null}
        </div>
      </div>
      <div className="grid gap-4">
        <SubmitButton pending={pending}>{t("login")}</SubmitButton>
        {children}
      </div>
    </form>
  );
}
