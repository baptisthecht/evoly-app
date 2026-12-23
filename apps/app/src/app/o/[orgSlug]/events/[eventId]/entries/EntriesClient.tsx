"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field, Input, Select } from "@/components/ui/Field";
import {
  createScannerLinkAction,
  openScannerAction,
  revokeScannerLinkAction,
} from "../../actions";
import { PlusIcon } from "@/components/ui/icons";

export function OpenScanner({
  orgSlug,
  eventId,
}: {
  orgSlug: string;
  eventId: string;
}) {
  const t = useTranslations("entries");
  const [state, action] = useActionState(
    openScannerAction.bind(null, orgSlug, eventId),
    null,
  );
  return (
    <form action={action} className="grid justify-items-start gap-2">
      <SubmitButton variant="primary" className="w-full sm:w-auto">
        {t("openScanner")}
      </SubmitButton>
      <FormError state={state} />
    </form>
  );
}

export function NewScannerLink({
  orgSlug,
  eventId,
  cash = false,
  centered = false,
}: {
  orgSlug: string;
  eventId: string;
  /** Venu de la page de la caisse : formulaire ouvert, libellé donné et vente sur place cochée (RG-POS-02). */
  cash?: boolean;
  /** Dans l'état vide : le bouton centré sous le texte, le formulaire ouvert aligné à gauche. */
  centered?: boolean;
}) {
  const t = useTranslations("entries");
  const [open, setOpen] = useState(cash);
  const [forCash, setForCash] = useState(cash); // le premier lien seulement : le suivant repart d'un formulaire vide
  const [duration, setDuration] = useState("EVENT_DAY");
  const { state, pending, formProps } = useActionForm(
    createScannerLinkAction.bind(null, orgSlug, eventId),
    null,
  );
  const error = useFieldError(state);
  const close = () => {
    setOpen(false);
    setForCash(false);
  };
  useEffect(() => {
    if (!state?.ok) return;
    setOpen(false);
    setForCash(false);
  }, [state]);
  if (!open)
    return (
      <Button
        type="button"
        variant="secondary"
        className={centered ? "justify-self-center" : "justify-self-start"}
        onClick={() => setOpen(true)}
      >
        <PlusIcon />
        {t("newLink")}
      </Button>
    );
  return (
    // nouvelle charte : un cadre fin autour du formulaire ouvert dans la page (coins de la charte, 24 px de marge), le
    // titre en Stack Sans Headline 18 px, les champs sur deux colonnes
    <div
      className={cn(
        "evoly-corner grid max-w-[640px] gap-4 rounded-[var(--r-md)] border border-line p-6",
        centered && "w-full text-left",
      )}
    >
      <h3 className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]">
        {t("newLink")}
      </h3>
      <form {...formProps} className="grid gap-3.5" noValidate>
        <FormError state={state} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t("label")}
            htmlFor="link-label"
            hint={t("labelHint")}
            error={error("label")}
          >
            <Input
              id="link-label"
              name="label"
              maxLength={60}
              required
              defaultValue={forCash ? t("cashDesk") : undefined}
            />
          </Field>
          <Field label={t("duration")} htmlFor="link-duration">
            <Select
              id="link-duration"
              name="duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            >
              {(["EVENT_DAY", "24H", "48H", "CUSTOM"] as const).map((d) => (
                <option key={d} value={d}>
                  {t(`duration_${d}`)}
                </option>
              ))}
            </Select>
          </Field>
          {duration === "CUSTOM" ? (
            <Field
              label={t("expiresAt")}
              htmlFor="link-expiry"
              error={error("expiresAtLocal")}
            >
              <Input
                id="link-expiry"
                name="expiresAtLocal"
                type="datetime-local"
                required
              />
            </Field>
          ) : null}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="allowManualSearch"
            defaultChecked
            className="size-5 accent-[var(--ink)]"
          />
          {t("allowManualSearch")}
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="checkOnly"
            className="size-5 accent-[var(--ink)]"
          />
          {t("checkOnly")}
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="canSell"
            defaultChecked={forCash}
            className="size-5 accent-[var(--ink)]"
          />
          {t("canSell")}
        </label>
        <div className="flex flex-wrap gap-3">
          <SubmitButton pending={pending} className="w-full sm:w-auto">
            {t("createLink")}
          </SubmitButton>
          <Button type="button" variant="ghost" onClick={close}>
            {t("cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function LinkActions({
  orgSlug,
  eventId,
  linkId,
  label,
  url,
  qrSvg,
  active,
}: {
  orgSlug: string;
  eventId: string;
  linkId: string;
  /** Libellé du lien, dans le nom accessible de « Copier ». */
  label: string;
  url: string;
  qrSvg: string;
  active: boolean;
}) {
  const t = useTranslations("entries");
  const [state, action, pending] = useActionState(
    revokeScannerLinkAction.bind(null, orgSlug, eventId, linkId),
    null,
  );
  const [qr, setQr] = useState(false);
  if (!active) return null;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {/* « Copier », sous l'adresse : « Copier le lien », en haut de la page, copie celui de l'événement */}
        <CopyButton value={url} name={t("copyNamed", { label })} />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setQr((v) => !v)}
          aria-expanded={qr}
        >
          {t("showQr")}
        </Button>
        <form
          action={action}
          onSubmit={(e) => {
            if (!window.confirm(t("confirmRevoke"))) e.preventDefault();
          }}
        >
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            className="text-danger"
            disabled={pending}
          >
            {t("revoke")}
          </Button>
        </form>
      </div>
      <FormError state={state} />
      {qr ? (
        <div
          // ph-no-capture : le code d'accès au scanner n'apparaît jamais dans une session enregistrée (docs/TRACKING.md)
          className="ph-no-capture evoly-corner w-48 rounded-[var(--r-sm)] bg-blanc p-2 ring-1 ring-line [&_svg]:h-auto [&_svg]:w-full"
          role="img"
          aria-label={t("qrLabel")}
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
      ) : null}
    </div>
  );
}
