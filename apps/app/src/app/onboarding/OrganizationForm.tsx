"use client";

import { LIEN } from "@/components/connexion/liens";
import { slugify } from "@evoly/core";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Field, Input, Select } from "@/components/ui/Field";
import { cn } from "@/components/ui/cn";
import {
  DEFAULT_COUNTRY,
  deviceCountry,
  LAUNCH_COUNTRIES,
} from "@/lib/countries";
import { checkSubdomainAction, createOrganizationAction } from "./actions";

type Availability =
  | "idle"
  | "checking"
  | "available"
  | "LENGTH"
  | "FORMAT"
  | "RESERVED"
  | "TAKEN"
  | "RATE_LIMITED";

export function OrganizationForm({
  baseDomain,
  siteUrl,
}: {
  baseDomain: string;
  siteUrl: string;
}) {
  const t = useTranslations("onboarding");
  const tv = useTranslations("validation");
  const locale = useLocale() as "fr" | "en";
  const { state, pending, formProps } = useActionForm(
    createOrganizationAction,
    null,
  );
  const fieldError = useFieldError(state);
  const [name, setName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [touched, setTouched] = useState(false);
  const [availability, setAvailability] = useState<Availability>("idle");
  const seq = useRef(0);

  // RG-ONB-09 : le pays de l'appareil, connu du navigateur seulement ; un choix déjà fait reste
  useEffect(() => {
    const select = document.getElementById("country");
    if (select instanceof HTMLSelectElement && select.value === DEFAULT_COUNTRY)
      select.value = deviceCountry();
  }, []);

  useEffect(() => {
    if (!touched) setSubdomain(slugify(name));
  }, [name, touched]);

  useEffect(() => {
    if (!subdomain) return setAvailability("idle");
    const id = ++seq.current;
    setAvailability("checking");
    const timer = setTimeout(async () => {
      const r = await checkSubdomainAction(subdomain);
      if (id === seq.current) setAvailability(r.ok ? "available" : r.reason);
    }, 400);
    return () => clearTimeout(timer);
  }, [subdomain]);

  const subError =
    fieldError("subdomain") ??
    (["LENGTH", "FORMAT", "RESERVED", "TAKEN"].includes(availability)
      ? tv(`SUBDOMAIN_${availability}`)
      : null);

  return (
    <form {...formProps} className="grid gap-8" noValidate>
      <FormError state={state} />
      <div className="grid gap-4">
        <Field
          label={t("organizationName")}
          htmlFor="name"
          error={fieldError("name")}
        >
          <Input
            id="name"
            name="name"
            autoComplete="organization"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            invalid={!!fieldError("name")}
          />
        </Field>

        <Field
          label={t("pageAddress")}
          htmlFor="subdomain"
          error={subError}
          hint={
            availability === "available" ? (
              <span className="text-success">{t("addressAvailable")}</span>
            ) : availability === "checking" ? (
              t("checking")
            ) : (
              t("pageAddressHint")
            )
          }
        >
          {/* champ à suffixe de la charte (« .affix » de la maquette) : l'adresse, puis le domaine en gris */}
          <div
            className={cn(
              "evoly-field flex min-h-[var(--field-h)] items-center overflow-hidden rounded-[var(--field-radius)] border border-[var(--field-line)] bg-surface transition-[border-color]",
              "hover:border-ink focus-within:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-[var(--focus-ring)]",
              "has-[input[aria-invalid=true]]:border-danger",
            )}
          >
            <input
              id="subdomain"
              name="subdomain"
              value={subdomain}
              onChange={(e) => {
                setTouched(true);
                setSubdomain(
                  e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                );
              }}
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={!!subError || undefined}
              className="h-[calc(var(--field-h)-2px)] min-w-0 flex-1 bg-transparent pl-[var(--field-px)] text-[length:var(--field-text)] text-ink outline-none"
              required
            />
            <span className="flex-none pr-[var(--field-px)] whitespace-nowrap text-[length:var(--field-text)] text-ink-muted">
              .{baseDomain}
            </span>
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("country")}
            htmlFor="country"
            error={fieldError("country")}
          >
            <Select id="country" name="country" defaultValue={DEFAULT_COUNTRY}>
              {LAUNCH_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name[locale]}
                </option>
              ))}
            </Select>
          </Field>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[length:var(--label-size)] [font-weight:var(--label-weight)] text-ink">
              {t("type")}
            </legend>
            {/* segmenté gris, comme « Entrée | Vérification » au scanner (jetons des onglets à boutons, le choix
                visible de jour et de nuit) : jamais de bouton à contour */}
            <div className="grid grid-cols-2 gap-1 rounded-[0.75rem] bg-surface-sunken p-1">
              {(
                ["ASSOCIATION", "COMPANY", "INDIVIDUAL", "PUBLIC_BODY"] as const
              ).map((v, i) => (
                <label
                  key={v}
                  className={cn(
                    "flex min-h-[var(--h-m)] cursor-pointer items-center justify-center rounded-[0.5625rem] px-2 text-center text-sm font-medium text-ink-muted transition-colors hover:text-ink",
                    "has-[:checked]:bg-[var(--seg-on)] has-[:checked]:text-ink has-[:checked]:shadow-[var(--seg-shadow)]",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-[var(--focus-ring)]",
                  )}
                >
                  <input
                    type="radio"
                    name="type"
                    value={v}
                    defaultChecked={i === 0}
                    className="sr-only"
                  />
                  {t(`type_${v}`)}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <label className="flex items-start gap-3 text-sm text-ink-muted">
        <input
          type="checkbox"
          name="terms"
          // la case de la charte (globals.css, « .check ») : 20 × 20 px, jamais écrasée par le texte voisin
          className="check"
          required
        />
        <span>
          {t.rich("terms", {
            cgu: (chunks) => (
              <a
                href={`${siteUrl}/cgu`}
                target="_blank"
                rel="noreferrer"
                className={LIEN}
              >
                {chunks}
              </a>
            ),
            dpa: (chunks) => (
              <a
                href={`${siteUrl}/sous-traitance`}
                target="_blank"
                rel="noreferrer"
                className={LIEN}
              >
                {chunks}
              </a>
            ),
          })}
        </span>
      </label>
      {fieldError("terms") ? (
        <p className="-mt-6 text-sm text-danger">{fieldError("terms")}</p>
      ) : null}

      <SubmitButton pending={pending}>{t("createOrganization")}</SubmitButton>
    </form>
  );
}
