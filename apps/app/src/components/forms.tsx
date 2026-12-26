"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import type { ActionState } from "@/server/guard";
import { Button } from "./ui/Button";
import { useHydrated } from "./useHydrated";

/**
 * Un envoi refusé se voit toujours : le premier champ en erreur (ou le message général) revient à l'écran s'il en était
 * sorti, et prend le focus. Au téléphone, le bouton d'un long formulaire est loin du premier champ : le refus n'y
 * montrait rien, comme si le bouton ne marchait pas.
 */
export function showRefused(form: HTMLFormElement | null) {
  const first = form?.querySelector<HTMLElement>(
    '[aria-invalid="true"], [role="alert"]',
  );
  if (!first) return;
  const { top, bottom } = first.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight * 0.75)
    first.scrollIntoView({ block: "center" });
  if (first.matches('[aria-invalid="true"]'))
    first.focus({ preventScroll: true });
}

/**
 * Formulaire relié à une action serveur, sans la remise à zéro automatique de React 19 :
 * après une erreur, l'utilisateur garde ce qu'il a saisi. Sans JavaScript, l'envoi natif reste possible.
 */
export function useActionForm<S>(
  action: (state: Awaited<S>, form: FormData) => S | Promise<S>,
  initial: Awaited<S>,
) {
  const [state, dispatch, pending] = useActionState(action, initial);
  const sent = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if ((state as ActionState)?.ok === false) showRefused(sent.current);
  }, [state]);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    sent.current = e.currentTarget;
    // le bouton cliqué compte, comme dans un envoi natif (deux boutons, deux choix : name et value du bouton)
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(data));
  };
  return { state, pending, formProps: { action: dispatch, onSubmit } };
}

/** Bouton d'envoi qui se désactive pendant le traitement. */
export function SubmitButton({
  children,
  pendingLabel,
  variant = "dark",
  size = "lg",
  className,
  pending: forced,
  disabled = false,
  name,
  value,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "dark" | "secondary" | "ghost" | "danger";
  /** 50 px par défaut ; 42 px pour un bouton d'en-tête (maquette « Renvoyer les billets »). */
  size?: "sm" | "md" | "lg";
  className?: string;
  pending?: boolean;
  /** Rien à envoyer tant qu'un choix manque ; le libellé du bouton le dit. */
  disabled?: boolean;
  /** Choix porté par ce bouton quand le formulaire en a plusieurs. */
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const pending = forced ?? status.pending;
  // avant que React rende la page active, un clic enverrait le formulaire natif, bloqué par la CSP : il se perdrait
  const hydrated = useHydrated();
  const t = useTranslations("common");
  return (
    <Button
      type="submit"
      size={size}
      name={name}
      value={value}
      variant={variant}
      disabled={disabled || pending || !hydrated}
      data-attente={!hydrated || undefined}
      aria-busy={pending}
      // pleine largeur sur les pages publiques ; dans l'espace organisateur, à sa taille (globals.css, « .submit-default »)
      className={className ?? "submit-default w-full"}
    >
      {pending ? (pendingLabel ?? t("loading")) : children}
    </Button>
  );
}

/** Message d'erreur global d'un formulaire, traduit depuis le code renvoyé par l'action. */
export function FormError({ state }: { state: ActionState }) {
  const t = useTranslations("formErrors");
  if (!state || state.ok || state.error === "INVALID_INPUT") return null;
  const key = t.has(state.error) ? state.error : "generic";
  return (
    <p
      role="alert"
      className="rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      {t(key)}
    </p>
  );
}

/** Traduit l'erreur d'un champ renvoyée par Zod (clé « validation.… »). */
export function useFieldError(state: ActionState) {
  const t = useTranslations();
  return (name: string): string | null => {
    if (!state || state.ok || !state.fields?.[name]) return null;
    const key = state.fields[name]!;
    return t.has(key) ? t(key) : t("validation.invalid");
  };
}
