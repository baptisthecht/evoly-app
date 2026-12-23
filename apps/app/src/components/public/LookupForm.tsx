"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type CSSProperties } from "react";
import { lookupTicketsAction } from "@/app/site/[sub]/[eventSlug]/actions";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";
import { Picto } from "../ui/Picto";
import { useHydrated } from "../useHydrated";

export function LookupForm({ sub }: { sub: string }) {
  const t = useTranslations("orders");
  const field = useRef<HTMLInputElement>(null);
  const [sent, setSent] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated(); // envoi possible seulement une fois la page active (sinon : rechargement, rien d'envoyé)
  if (sent)
    return (
      <p
        role="status"
        className="flex items-start gap-3 rounded-[var(--r-md)] bg-surface-sunken px-4 py-3.5 text-[0.9375rem] leading-[1.45] [corner-shape:var(--corner)]"
      >
        <span
          aria-hidden="true"
          className="mt-px flex shrink-0"
          style={{ "--state-c": "var(--positive)" } as CSSProperties}
        >
          <Picto name="s-ok" className="size-5" />
        </span>
        {t("lookupSent")}
      </p>
    );
  return (
    <form
      className="grid gap-8"
      onSubmit={async (e) => {
        e.preventDefault();
        // adresse lue dans le champ, jamais dans un état de React : saisie ou remplie automatiquement avant que la page
        // soit active (téléphone lent), elle n'y était pas encore, et l'envoi partait vide (« Adresse e-mail invalide »)
        const email = field.current?.value ?? "";
        setBusy(true);
        const res = await lookupTicketsAction(sub, email);
        setBusy(false);
        if (!res.ok) return setInvalid(true);
        setSent(true);
      }}
    >
      <Field
        label={t("lookupEmail")}
        htmlFor="lookup-email"
        error={invalid ? t("lookupInvalid") : null}
      >
        <Input
          ref={field}
          id="lookup-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
        />
      </Field>
      <Button
        type="submit"
        size="lg"
        disabled={busy || !ready}
        data-attente={!ready || undefined}
        className="w-full"
      >
        {t("lookupSubmit")}
      </Button>
    </form>
  );
}
