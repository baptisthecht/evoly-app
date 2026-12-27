"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { FIELD_CONTROL_CLASS } from "@/components/ui/Field";
import { disableAction, enableAction, regenerateAction } from "./actions";

// maquette UIUX/appli-charte, « Sécurité du compte » : le champ du code (« .otp »), centré, chiffres espacés
const input = `${FIELD_CONTROL_CLASS} text-center text-xl tracking-[0.5em] tabular-nums`;
const label =
  "grid gap-1.5 text-[length:var(--label-size)] [font-weight:var(--label-weight)] text-ink";
const title = "font-display text-lg leading-[1.3] font-medium";

// ph-no-capture, ici et sur la clé : aucune session ne s'enregistre sur ces pages, et si l'une y arrivait, elle n'aurait
// qu'un bloc vide (RG-RGPD-04)
function Codes({ codes }: { codes: string[] }) {
  const t = useTranslations("twoFactor");
  return (
    <div
      className="ph-no-capture grid gap-2 rounded-[var(--r-md)] bg-warning-soft p-4"
      role="status"
    >
      <p className="font-medium">{t("codesTitle")}</p>
      <p className="text-sm">{t("codesBody")}</p>
      <ul
        className="grid grid-cols-2 gap-1 font-mono text-sm"
        data-testid="recovery-codes"
      >
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  );
}

export function EnableForm() {
  const t = useTranslations("twoFactor");
  const [state, action, pending] = useActionState(enableAction, null);
  if (state?.codes) return <Codes codes={state.codes} />;
  return (
    <form action={action} className="grid gap-8">
      <div className="grid gap-1.5">
        <label className={label}>
          {t("code")}
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            className={input}
          />
        </label>
        {state?.error ? (
          <p role="alert" className="text-sm text-danger">
            {t(state.error)}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending}
        className={buttonClass("primary", "lg", "w-full")}
      >
        {t("enable")}
      </button>
    </form>
  );
}

export function ManageForms({ staff }: { staff: boolean }) {
  const t = useTranslations("twoFactor");
  const [regen, regenAction, regenPending] = useActionState(
    regenerateAction,
    null,
  );
  const [dis, disAction, disPending] = useActionState(disableAction, null);
  return (
    <div className="grid gap-8">
      {regen?.codes ? <Codes codes={regen.codes} /> : null}
      <form action={regenAction} className="grid gap-3">
        <p className={title}>{t("regenerateTitle")}</p>
        <input
          name="code"
          aria-label={t("code")}
          inputMode="numeric"
          maxLength={8}
          className={input}
        />
        {regen?.error ? (
          <p role="alert" className="text-sm text-danger">
            {t(regen.error)}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={regenPending}
          className={buttonClass("secondary", "lg", "w-full")}
        >
          {t("regenerate")}
        </button>
      </form>
      {!staff ? (
        <form action={disAction} className="grid gap-3">
          <p className={title}>{t("disableTitle")}</p>
          <input
            name="code"
            aria-label={t("codeOrRecovery")}
            maxLength={12}
            className={input}
          />
          {dis?.error ? (
            <p role="alert" className="text-sm text-danger">
              {t(dis.error)}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={disPending}
            className={buttonClass("danger", "lg", "w-full")}
          >
            {t("disable")}
          </button>
        </form>
      ) : (
        <p className="text-sm text-ink-muted">{t("staffRequired")}</p>
      )}
    </div>
  );
}

/**
 * Un seul composant, rendu au même endroit que la double authentification soit active ou non :
 * l'activation pose un cookie, la page se recharge, et les codes de secours (montrés une seule fois) restent affichés.
 */
export function TwoFactorPanel({
  enabled,
  staff,
  setup,
  status,
}: {
  enabled: boolean;
  staff: boolean;
  setup: { qr: string; secret: string } | null;
  status: string;
}) {
  const t = useTranslations("twoFactor");
  const [state, action, pending] = useActionState(enableAction, null);
  return (
    <div className="grid gap-8">
      {state?.codes ? <Codes codes={state.codes} /> : null}
      {enabled ? (
        <>
          <p className="rounded-[var(--r-md)] bg-success-soft px-4 py-3 text-sm font-medium text-success">
            {status}
          </p>
          <ManageForms staff={staff} />
        </>
      ) : setup ? (
        <>
          {/* l'encart gris de la maquette : le QR code et la clé à saisir à la main (l'introduction est sous le titre) */}
          <div className="ph-no-capture flex flex-wrap items-center gap-6 rounded-[var(--r-xl)] bg-surface-sunken p-6">
            <div
              className="size-36 shrink-0 rounded-[var(--r-md)] bg-white p-3 [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: setup.qr }}
            />
            <div className="grid min-w-48 flex-1 gap-2">
              <p className="text-sm text-ink-muted">{t("manualKey")}</p>
              {/* la clé par groupes de quatre, comme la maquette ; le texte reste d'un seul tenant (copie, tests) */}
              <code
                className="text-sm tracking-[0.04em] break-all text-ink tabular-nums select-all [font-family:var(--type-body)]"
                data-testid="totp-secret"
              >
                {(setup.secret.match(/.{1,4}/g) ?? []).map((g, i) => (
                  <span key={i} className="mr-[0.5ch] inline-block last:mr-0">
                    {g}
                  </span>
                ))}
              </code>
            </div>
          </div>
          <form action={action} className="grid gap-8">
            <label className={label}>
              {t("code")}
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                placeholder="123 456"
                className={input}
              />
            </label>
            {state?.error ? (
              <p role="alert" className="text-sm text-danger">
                {t(state.error)}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={pending}
              className={buttonClass("primary", "lg", "w-full")}
            >
              {t("enable")}
            </button>
          </form>
        </>
      ) : null}
    </div>
  );
}
