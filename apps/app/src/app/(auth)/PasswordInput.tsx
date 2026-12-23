"use client";

import { useTranslations } from "next-intl";
import { useState, type InputHTMLAttributes } from "react";
import { cn } from "@/components/ui/cn";
import { useHydrated } from "@/components/useHydrated";

/**
 * Le champ du mot de passe de la maquette (UIUX/appli-charte, « .affix ») : le bouton « Afficher » dans le champ, qui
 * montre ce qui est tapé (« Masquer » le cache à nouveau). Les attributs vont au champ lui-même.
 */
export function PasswordInput({
  className,
  invalid,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  invalid?: boolean;
}) {
  const t = useTranslations("auth");
  const [shown, setShown] = useState(false);
  const ready = useHydrated();
  return (
    <span
      className={cn(
        "evoly-field flex min-h-[var(--field-h)] items-center rounded-[var(--field-radius)] border border-[var(--field-line)] bg-surface transition-[border-color]",
        "hover:border-ink focus-within:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-[var(--focus-ring)]",
        "has-[input[aria-invalid=true]]:border-danger",
        className,
      )}
    >
      <input
        {...rest}
        type={shown ? "text" : "password"}
        aria-invalid={invalid || rest["aria-invalid"] || undefined}
        className="h-[calc(var(--field-h)-2px)] min-w-0 flex-1 rounded-[var(--field-radius)] border-0 bg-transparent px-[var(--field-px)] text-[length:var(--field-text)] text-ink outline-none"
      />
      <button
        type="button"
        disabled={!ready}
        aria-controls={rest.id}
        onClick={() => setShown((s) => !s)}
        className="m-[0.3125rem] flex-none self-stretch rounded-lg px-3 text-sm font-medium text-ink hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-default"
      >
        {t(shown ? "hidePassword" : "showPassword")}
      </button>
    </span>
  );
}
