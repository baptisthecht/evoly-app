"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { useHydrated } from "@/components/useHydrated";
import { requestLinkAction } from "./actions";

/** Maquette UIUX/appli-charte, « Mes billets » : l'adresse, puis le bouton pleine largeur (actif une fois la page prête). */
export function LinkForm() {
  const t = useTranslations("participant");
  const hydrated = useHydrated();
  const [sent, action, pending] = useActionState(requestLinkAction, false);
  if (sent)
    return (
      <p
        className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 text-sm font-medium text-success"
        role="status"
      >
        {t("sent")}
      </p>
    );
  return (
    <form action={action} className="grid gap-8">
      <Field label={t("email")} htmlFor="mb-mail">
        <Input
          id="mb-mail"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
        />
      </Field>
      <button
        type="submit"
        disabled={pending || !hydrated}
        data-attente={!hydrated || undefined}
        className={buttonClass("primary", "lg", "w-full")}
      >
        {t("send")}
      </button>
    </form>
  );
}
