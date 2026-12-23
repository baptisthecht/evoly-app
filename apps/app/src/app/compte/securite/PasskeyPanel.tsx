"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FormError, useActionForm } from "@/components/forms";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { useHydrated } from "@/components/useHydrated";
import type { ActionState } from "@/server/guard";
import { removePasskeyAction } from "./passkeyActions";

/** Une clé d'accès du compte : l'appareil de son ajout (null si inconnu) et sa date d'ajout, déjà mise en forme. */
export type PasskeyRow = {
  id: string;
  device: string | null;
  added: string | null;
};

/**
 * RG-AUTH-13 : les clés d'accès du compte, chacune retirable après confirmation. Composant à part, dans l'allure
 * actuelle de la page : la refonte de l'application n'en change que l'habillage.
 */
export function PasskeyPanel({ keys }: { keys: PasskeyRow[] }) {
  const t = useTranslations("passkeys");
  const [removed, setRemoved] = useState<string[]>([]);
  const status = useRef<HTMLParagraphElement>(null);
  // la ligne retirée part aussitôt, sans attendre la page renvoyée par le serveur, avec son bouton et sa fenêtre :
  // l'annonce reçoit la sélection, et la fenêtre, déjà partie, ne la rend plus au bouton « Retirer » à la fin de son
  // glissement
  useEffect(() => {
    if (removed.length) status.current?.focus();
  }, [removed]);
  const shown = keys.filter((key) => !removed.includes(key.id));
  return (
    <section
      aria-labelledby="passkeys-title"
      className="grid gap-3 border-t border-[var(--line)] pt-8"
    >
      <h2
        id="passkeys-title"
        className="font-display text-lg leading-[1.3] font-medium"
      >
        {t("title")}
      </h2>
      <p className="text-sm text-ink-muted">{t("intro")}</p>
      {removed.length ? (
        <p
          ref={status}
          role="status"
          tabIndex={-1}
          className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 text-sm font-medium text-success outline-none"
        >
          {t("removed")}
        </p>
      ) : null}
      {shown.length ? (
        <ul className="grid divide-y divide-line" data-testid="passkeys">
          {shown.map((key) => (
            <PasskeyItem
              key={key.id}
              item={key}
              onRemoved={() => setRemoved((ids) => [...ids, key.id])}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">{t("empty")}</p>
      )}
    </section>
  );
}

function PasskeyItem({
  item,
  onRemoved,
}: {
  item: PasskeyRow;
  onRemoved: () => void;
}) {
  const t = useTranslations("passkeys");
  const tc = useTranslations("common");
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const device = item.device ?? t("unknownDevice");
  const formId = `passkey-remove-${item.id}`;
  const { state, pending, formProps } = useActionForm(
    async (prev: ActionState, form: FormData) => {
      const r = await removePasskeyAction(prev, form);
      if (r?.ok) {
        setOpen(false);
        onRemoved();
      }
      return r;
    },
    null,
  );
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="grid min-w-0 gap-0.5">
        <p className="font-medium [overflow-wrap:anywhere]">{device}</p>
        {item.added ? (
          <p className="text-sm text-ink-muted">
            {t("added", { date: item.added })}
          </p>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="shrink-0"
        disabled={!hydrated}
        data-attente={!hydrated || undefined}
        aria-label={t("removeLabel", { device })}
        onClick={() => setOpen(true)}
      >
        {t("remove")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("confirmTitle")}
        description={device}
      >
        <form id={formId} {...formProps} className="grid gap-3">
          <input type="hidden" name="id" value={item.id} />
          <FormError state={state} />
          <p className="text-ink-body">{t("confirmBody")}</p>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
              {tc("cancel")}
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="danger"
              disabled={pending}
            >
              {t("confirm")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </li>
  );
}
