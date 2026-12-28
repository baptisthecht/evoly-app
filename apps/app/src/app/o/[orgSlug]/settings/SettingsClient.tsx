"use client";

import { LOCALE_NAMES, LOCALES } from "@evoly/i18n";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { TIMEZONES, useZoneLabel } from "@/components/events/EventFields";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { SavedNote, SettingsRow } from "@/components/ui/Controls";
import { Field, Input, Select, TEXTAREA_CLASS } from "@/components/ui/Field";
import { deleteOrganizationAction, saveSettingsAction } from "./actions";

export interface SettingsValues {
  name: string;
  legalName: string;
  licenceNumbers: string;
  type: string;
  description: string;
  contactEmail: string;
  phone: string;
  website: string;
  country: string;
  currency: string;
  locale: string;
  timezone: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  vatNumber: string;
  vatRegistered: boolean;
}

const TYPES = ["ASSOCIATION", "COMPANY", "INDIVIDUAL", "PUBLIC_BODY"] as const;
/** Libellé des champs (celui du composant Field), pour la légende des boutons radio et la devise en lecture seule. */
const LABEL =
  "font-[family-name:var(--label-family)] text-[length:var(--label-size)] [font-weight:var(--label-weight)] text-ink";

/**
 * Page Paramètres (section 9.3) : identité, contact, région, adresse et TVA des relevés. Nouvelle charte (maquette,
 * écran Paramètres) : une rangée par partie, son titre et son explication à gauche, les champs les uns sous les autres
 * à droite, et la barre d'enregistrement en bas de l'écran (« Modifications non enregistrées », Annuler, Enregistrer).
 */
export function OrganizationSettingsForm({
  orgSlug,
  values,
  countries,
  currencies,
  currencyLocked,
  readOnly,
  namePending = false,
  extra,
}: {
  orgSlug: string;
  values: SettingsValues;
  countries: Array<{ code: string; name: string }>;
  currencies: string[];
  currencyLocked: boolean;
  readOnly: boolean;
  /**
   * Le nom est encore celui de l'événement, donné par la création rapide (RG-ONB-06) : le champ reste vide, comme sur sa
   * page, pour qu'on voie ce qu'il faut écrire.
   */
  namePending?: boolean;
  /** Rangées sans champ, au-dessus de la barre d'enregistrement (l'adresse de la billetterie). */
  extra?: ReactNode;
}) {
  const t = useTranslations("orgSettings");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { state, pending, formProps } = useActionForm(
    saveSettingsAction.bind(null, orgSlug),
    null,
  );
  const error = useFieldError(state);
  const nameMissing = namePending && !readOnly;
  // la barre d'enregistrement : « Modifications non enregistrées » dès la première saisie, jusqu'à l'enregistrement
  // ou à « Annuler » (qui remet les valeurs enregistrées)
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (state?.ok) setDirty(false);
  }, [state]);
  // les numéros sont rangés à l'enregistrement : le champ montre alors ceux qui seront sur les billets (RG-ORG-09)
  const licence = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state?.ok && licence.current)
      licence.current.value = values.licenceNumbers;
  }, [state, values.licenceNumbers]);
  // la devise fixée se lit comme la maquette : « Euro (EUR) »
  const currencyName = (() => {
    try {
      const n =
        new Intl.DisplayNames([locale], { type: "currency" }).of(
          values.currency,
        ) ?? values.currency;
      return `${n.charAt(0).toLocaleUpperCase(locale)}${n.slice(1)} (${values.currency})`;
    } catch {
      return values.currency;
    }
  })();
  const zoneLabel = useZoneLabel();
  const zones = TIMEZONES.includes(values.timezone)
    ? TIMEZONES
    : [values.timezone, ...TIMEZONES];
  return (
    <form
      {...formProps}
      onInput={() => setDirty(true)}
      onReset={() => setDirty(false)}
      className="grid"
      noValidate
    >
      <FormError state={state} />
      <SettingsRow
        fieldset
        disabled={readOnly}
        title={t("identity")}
        description={t("identityHint")}
      >
        <div className="grid gap-4">
          <Field
            label={t("name")}
            htmlFor="org-name"
            hint={t(nameMissing ? "namePendingHint" : "nameHint")}
            error={error("name")}
          >
            <Input
              id="org-name"
              name="name"
              defaultValue={nameMissing ? "" : values.name}
              maxLength={80}
              required
            />
          </Field>
          <Field
            label={t("legalName")}
            htmlFor="org-legal"
            hint={t("legalNameHint")}
          >
            <Input
              id="org-legal"
              name="legalName"
              defaultValue={values.legalName}
              maxLength={160}
            />
          </Field>
          {/* RG-ORG-09 : la licence de spectacle n'existe qu'en France */}
          {values.country === "FR" || values.licenceNumbers ? (
            <Field
              label={t("licenceNumbers")}
              htmlFor="org-licence"
              hint={t("licenceNumbersHint")}
              error={error("licenceNumbers")}
            >
              <Input
                ref={licence}
                id="org-licence"
                name="licenceNumbers"
                defaultValue={values.licenceNumbers}
                maxLength={300}
              />
            </Field>
          ) : null}
          {/* maquette : le type en boutons radio, les uns sous les autres */}
          <fieldset className="grid gap-3" disabled={readOnly}>
            <legend className={`${LABEL} mb-3`}>{t("type")}</legend>
            {TYPES.map((k) => (
              <label key={k} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="type"
                  value={k}
                  defaultChecked={values.type === k}
                />
                {t(`type_${k}`)}
              </label>
            ))}
          </fieldset>
          <Field
            label={t("website")}
            htmlFor="org-web"
            error={error("website")}
            optional={tc("optional")}
          >
            <Input
              id="org-web"
              name="website"
              defaultValue={values.website}
              placeholder="https://"
              inputMode="url"
            />
          </Field>
          <Field
            label={t("description")}
            htmlFor="org-desc"
            optional={tc("optional")}
          >
            <textarea
              id="org-desc"
              name="description"
              defaultValue={values.description}
              rows={3}
              maxLength={500}
              className={TEXTAREA_CLASS}
            />
          </Field>
        </div>
      </SettingsRow>
      <SettingsRow
        fieldset
        disabled={readOnly}
        title={t("contact")}
        description={t("contactHint")}
      >
        <div className="grid gap-4">
          <Field
            label={t("contactEmail")}
            htmlFor="org-email"
            hint={t("contactEmailHint")}
            error={error("contactEmail")}
          >
            <Input
              id="org-email"
              name="contactEmail"
              type="email"
              defaultValue={values.contactEmail}
            />
          </Field>
          <Field
            label={t("phone")}
            htmlFor="org-phone"
            optional={tc("optional")}
          >
            <Input
              id="org-phone"
              name="phone"
              type="tel"
              defaultValue={values.phone}
            />
          </Field>
        </div>
      </SettingsRow>

      <SettingsRow
        fieldset
        disabled={readOnly}
        title={t("region")}
        description={t("regionHint")}
      >
        {/* maquette : deux colonnes, le pays et la devise, puis la langue et le fuseau */}
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
          <Field label={t("country")} htmlFor="org-country">
            <Select
              id="org-country"
              name="country"
              defaultValue={values.country}
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          {currencyLocked ? (
            // fixée depuis la première vente : une valeur en lecture seule, comme la maquette
            <div className="grid content-start gap-1.5">
              <p className={LABEL}>{t("currency")}</p>
              <p className="flex min-h-[var(--h-m)] items-center">
                {currencyName}
              </p>
              <p className="text-[length:var(--hint-size)] text-ink-muted">
                {t("currencyLocked")}
              </p>
              <input type="hidden" name="currency" value={values.currency} />
            </div>
          ) : (
            <Field label={t("currency")} htmlFor="org-currency">
              <Select
                id="org-currency"
                name="currency"
                defaultValue={values.currency}
              >
                {currencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field
            label={t("locale")}
            htmlFor="org-locale"
            hint={t("localeHint")}
          >
            <Select id="org-locale" name="locale" defaultValue={values.locale}>
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {LOCALE_NAMES[l]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("timezone")} htmlFor="org-tz">
            <Select id="org-tz" name="timezone" defaultValue={values.timezone}>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {zoneLabel(z)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </SettingsRow>

      <SettingsRow
        fieldset
        disabled={readOnly}
        title={t("billing")}
        description={t("billingHint")}
      >
        <div className="grid gap-4">
          <Field label={t("address")} htmlFor="org-addr">
            <Input
              id="org-addr"
              name="addressLine1"
              defaultValue={values.addressLine1}
              autoComplete="street-address"
            />
          </Field>
          <Field label={t("address2")} htmlFor="org-addr2">
            <Input
              id="org-addr2"
              name="addressLine2"
              defaultValue={values.addressLine2}
            />
          </Field>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4">
            <Field label={t("postalCode")} htmlFor="org-pc">
              <Input
                id="org-pc"
                name="postalCode"
                defaultValue={values.postalCode}
              />
            </Field>
            <Field label={t("city")} htmlFor="org-city">
              <Input id="org-city" name="city" defaultValue={values.city} />
            </Field>
          </div>
          <div className="grid gap-4">
            <Field
              label={t("vatNumber")}
              htmlFor="org-vat"
              hint={t("vatNumberHint")}
              error={error("vatNumber")}
            >
              <Input
                id="org-vat"
                name="vatNumber"
                defaultValue={values.vatNumber}
              />
            </Field>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                name="vatRegistered"
                defaultChecked={values.vatRegistered}
              />
              {t("vatRegistered")}
            </label>
          </div>
        </div>
      </SettingsRow>
      {extra}
      {!readOnly ? (
        // la barre d'enregistrement de la maquette : collée au bas de l'écran sur ordinateur, d'un bord à l'autre de la
        // colonne, son filet sépare la dernière rangée ; au téléphone, à la fin du formulaire, et juste au-dessus des
        // onglets dès qu'une modification attend, puis le temps de dire « Enregistré », comme celle de l'apparence ;
        // toujours au-dessus du bandeau des cookies
        <div
          className={cn(
            "-mx-5 flex flex-wrap items-center justify-between gap-4 border-t border-line bg-surface px-5 py-3 sm:-mx-8 sm:px-8 lg:sticky lg:bottom-[var(--bas-libre,0px)] lg:z-10 lg:-mx-12 lg:px-12 lg:shadow-[0_1.5rem_0_var(--surface)]",
            (dirty || state?.ok) &&
              "max-lg:sticky max-lg:bottom-[var(--bas-libre,var(--onglets,0px))] max-lg:z-10 max-lg:shadow-[0_1.5rem_0_var(--surface)]",
          )}
        >
          <div className="min-h-6">
            {dirty ? (
              <p className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full bg-warning"
                />
                {t("unsaved")}
              </p>
            ) : state?.ok ? (
              <SavedNote id="org-settings-status">{t("saved")}</SavedNote>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="reset"
              variant="secondary"
              size="lg"
              disabled={!dirty}
            >
              {tc("cancel")}
            </Button>
            <SubmitButton pending={pending}>{t("save")}</SubmitButton>
          </div>
        </div>
      ) : null}
    </form>
  );
}

/** RG-ORG-06 : suppression, double confirmation. */
export function DeleteOrganization({
  orgSlug,
  name,
  blockers,
}: {
  orgSlug: string;
  name: string;
  blockers: string[];
}) {
  const t = useTranslations("orgSettings");
  const [understood, setUnderstood] = useState(false);
  const [typed, setTyped] = useState("");
  const { state, pending, formProps } = useActionForm(
    deleteOrganizationAction.bind(null, orgSlug),
    null,
  );
  if (blockers.length > 0)
    return (
      <ul className="grid gap-2 text-sm">
        {blockers.map((b) => (
          <li
            key={b}
            className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3"
          >
            {t(`blocker_${b}`)}
          </li>
        ))}
      </ul>
    );
  return (
    <form {...formProps} className="grid gap-4" noValidate>
      <FormError state={state} />
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="understood"
          checked={understood}
          onChange={(e) => setUnderstood(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
        />
        {t("deleteUnderstand")}
      </label>
      {understood ? (
        <Field
          label={t("deleteConfirmLabel", { name })}
          htmlFor="delete-confirm"
        >
          <Input
            id="delete-confirm"
            name="confirmation"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        </Field>
      ) : null}
      <SubmitButton
        pending={pending}
        variant="danger"
        className="w-full sm:w-auto sm:justify-self-start"
      >
        {t("deleteSubmit")}
      </SubmitButton>
      {understood && typed && typed.trim() !== name.trim() ? (
        <p className="text-sm text-danger">{t("deleteMismatch")}</p>
      ) : null}
    </form>
  );
}
