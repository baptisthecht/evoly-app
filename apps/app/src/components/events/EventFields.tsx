"use client";

import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { DateTimeField } from "../ui/DateTimeField";
import { Field, Input, Select, TEXTAREA_CLASS } from "../ui/Field";
import { segClass, segItemClass, SettingsRow } from "@/components/ui/Controls";
import { cn } from "../ui/cn";
import { AddressSearch, fillInput } from "@/components/places/AddressSearch";
import { zoneLabel } from "./zones";

export const TIMEZONES = [
  "Europe/Paris",
  "Europe/Brussels",
  "Europe/Luxembourg",
  "Europe/Amsterdam",
  "Europe/Berlin",
  "Europe/Vienna",
  "Europe/Zurich",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Lisbon",
  "Europe/Dublin",
  "Europe/London",
  "Europe/Helsinki",
  "UTC",
];

/** Libellé d'un fuseau (`zoneLabel`), dans la langue de la page. */
export function useZoneLabel(): (zone: string) => string {
  const t = useTranslations("timezones");
  return (zone) => zoneLabel(zone, (key) => (t.has(key) ? t(key) : null));
}

export interface EventFieldValues {
  atVenue?: boolean;
  title: string;
  summary: string;
  /** Réglages d'un événement en France (RG-EVT-17) ; absent, le champ n'est pas montré. */
  producerLicence?: string;
  startsAtLocal: string;
  /** Heure de début laissée à plus tard à la création rapide (RG-ONB-06). */
  startTimePending?: boolean;
  endsAtLocal: string;
  timezone: string;
  locationType: "PHYSICAL" | "ONLINE" | "HYBRID";
  locationName: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  country: string;
  onlineUrl: string;
}

/** Un texte est en train de s'écrire : la page ne bouge pas sous le clavier. */
const TYPING =
  "textarea, select, input:not([type=datetime-local], [type=radio], [type=checkbox])";

/**
 * RG-EVT-05 : la phrase sous les dates ou sous le lieu. Sa place est toujours dans la page, même vide, pour que les lecteurs
 * d'écran la lisent quand elle arrive ; au téléphone, où la barre du bas la cacherait, la page défile alors juste assez pour
 * la montrer.
 */
function ChangeSlot({ children }: { children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const shown = !!children;
  const before = useRef(shown);
  useEffect(() => {
    const arrives = shown && !before.current;
    before.current = shown;
    if (!arrives || document.activeElement?.matches(TYPING)) return;
    slot.current?.scrollIntoView?.({
      block: "nearest",
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [shown]);
  return (
    <div
      ref={slot}
      role="status"
      // vide, elle sort de la grille : aucun écart de plus sous les champs
      className={shown ? "scroll-mb-28 lg:scroll-mb-4" : "absolute"}
    >
      {children}
    </div>
  );
}

/** Champs communs à la création et aux réglages : l'essentiel et le lieu (section 9.6). */
/** Salle du lieu partenaire qui a parrainé l'organisation (section 9.32). */
export type PartnerVenueOption = {
  name: string;
  addressLine1: string;
  postalCode: string | null;
  city: string | null;
};

export function EventFields({
  values,
  error,
  venue,
  show = { essentials: true, location: true },
  whenNote,
  whereNote,
}: {
  values: EventFieldValues;
  error: (name: string) => string | null;
  venue?: PartnerVenueOption | null;
  /** Sections montrées (réglages en parties) : les autres restent dans le formulaire, masquées. */
  show?: { essentials: boolean; location: boolean };
  /** Sous les dates et sous le lieu : ce que les acheteurs apprendront d'un changement (RG-EVT-05). */
  whenNote?: ReactNode;
  whereNote?: ReactNode;
}) {
  const t = useTranslations("events");
  const locale = useLocale();
  const [locationType, setLocationType] = useState(values.locationType);
  const [country, setCountry] = useState(values.country);
  const [atVenue, setAtVenue] = useState(!!venue && values.atVenue !== false);
  // RG-EVT-01 : l'adresse d'un événement « En ligne » et le lien d'un événement « Sur place » restent dans la page, masqués
  // et désactivés (rien n'est envoyé) : revenir au premier choix les retrouve. L'enregistrement automatique, qui les efface
  // de l'événement, ne les vide pas ici
  const [first] = useState(values);
  const place = values.locationType === "ONLINE" ? first : values;
  const link = values.locationType === "PHYSICAL" ? first : values;
  const noAddress = locationType === "ONLINE" || (!!venue && atVenue);
  // heure laissée à plus tard (RG-ONB-06) : jamais « 00:00 », la date seule, et ce qu'il reste à choisir
  const [start, setStart] = useState(values.startsAtLocal);
  const timePending = !!values.startTimePending && start.endsWith("T00:00");
  const zoneLabel = useZoneLabel();
  const zones = TIMEZONES.includes(values.timezone)
    ? TIMEZONES
    : [values.timezone, ...TIMEZONES];
  return (
    <>
      {/* refonte A3 (maquette Réglages) : une section, le titre à gauche, les champs à droite */}
      <SettingsRow
        fieldset
        hidden={!show.essentials}
        title={t("sectionEssentials")}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("title")} htmlFor="title" error={error("title")}>
            <Input
              icon="type"
              id="title"
              name="title"
              defaultValue={values.title}
              maxLength={120}
              required
              invalid={!!error("title")}
            />
          </Field>
          <Field
            label={t("timezone")}
            htmlFor="timezone"
            error={error("timezone")}
          >
            <Select
              icon="globe"
              id="timezone"
              name="timezone"
              defaultValue={values.timezone}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {zoneLabel(z)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {/* comme la maquette : « 21 nov. 2026, 20:00 » dans la langue de l'interface */}
          <Field
            label={t("startsAt")}
            htmlFor="startsAtLocal"
            error={error("startsAtLocal")}
            hint={timePending ? t("timeToChoose") : undefined}
          >
            <DateTimeField
              id="startsAtLocal"
              name="startsAtLocal"
              locale={locale}
              defaultValue={values.startsAtLocal}
              onChange={(e) => setStart(e.target.value)}
              dateOnly={timePending}
              // « Choisir l'heure » y mène (publishFix) : le libellé reste à l'écran, au-dessus du champ
              className="scroll-mt-12"
              required
              invalid={!!error("startsAtLocal")}
            />
          </Field>
          {timePending ? (
            <input type="hidden" name="startTimePending" value="on" />
          ) : null}
          <Field
            label={t("endsAt")}
            htmlFor="endsAtLocal"
            optional={t("optional")}
            error={error("endsAtLocal")}
          >
            <DateTimeField
              id="endsAtLocal"
              name="endsAtLocal"
              locale={locale}
              defaultValue={values.endsAtLocal}
              placeholder={t("endsAtEmpty")}
              invalid={!!error("endsAtLocal")}
            />
          </Field>
        </div>
        {whenNote === undefined ? null : <ChangeSlot>{whenNote}</ChangeSlot>}
        <Field
          label={t("summary")}
          htmlFor="summary"
          hint={t("summaryHint")}
          error={error("summary")}
        >
          <textarea
            id="summary"
            name="summary"
            defaultValue={values.summary}
            maxLength={280}
            rows={3}
            className={TEXTAREA_CLASS}
          />
        </Field>
        {values.producerLicence === undefined ? null : (
          <Field
            label={t("producerLicence")}
            htmlFor="producerLicence"
            hint={t("producerLicenceHint")}
            error={error("producerLicence")}
          >
            <Input
              id="producerLicence"
              name="producerLicence"
              defaultValue={values.producerLicence}
              maxLength={300}
            />
          </Field>
        )}
      </SettingsRow>

      <SettingsRow
        fieldset
        hidden={!show.location}
        title={t("sectionLocation")}
      >
        {/* refonte A3 : un choix segmenté (« .seg »), comme les onglets en boutons */}
        <div
          className={cn(segClass, "w-fit")}
          role="radiogroup"
          aria-label={t("location")}
        >
          {(["PHYSICAL", "ONLINE", "HYBRID"] as const).map((v) => (
            <label key={v} className={segItemClass}>
              <input
                type="radio"
                name="locationType"
                value={v}
                checked={locationType === v}
                onChange={() => setLocationType(v)}
                className="sr-only"
              />
              {t(`locationType_${v}`)}
            </label>
          ))}
        </div>
        {venue && locationType !== "ONLINE" ? (
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="atVenue"
              checked={atVenue}
              onChange={(e) => setAtVenue(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">
                {t("atVenue", { name: venue.name })}
              </span>
              <span className="block text-[0.875rem] text-ink-soft">
                {[
                  venue.addressLine1,
                  [venue.postalCode, venue.city].filter(Boolean).join(" "),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
              <span className="block text-[0.875rem] text-ink-soft">
                {t("atVenueInfo")}
              </span>
            </span>
          </label>
        ) : null}
        <fieldset
          role="none"
          hidden={noAddress}
          disabled={noAddress}
          className="grid min-w-0 gap-3 sm:grid-cols-2"
        >
          <Field
            label={t("locationName")}
            htmlFor="locationName"
            error={error("locationName")}
          >
            <AddressSearch
              id="locationName"
              name="locationName"
              country={country}
              defaultValue={place.locationName}
              maxLength={120}
              placeholder={t("locationNamePlaceholder")}
              onSelect={(p) => {
                // lieu choisi : adresse complète remplie (et enregistrée automatiquement dans les réglages)
                fillInput(
                  document.getElementById(
                    "addressLine1",
                  ) as HTMLInputElement | null,
                  p.addressLine1,
                );
                fillInput(
                  document.getElementById(
                    "postalCode",
                  ) as HTMLInputElement | null,
                  p.postalCode,
                );
                fillInput(
                  document.getElementById("city") as HTMLInputElement | null,
                  p.city,
                );
                setCountry(p.country);
              }}
            />
          </Field>
          <Field
            label={t("address")}
            htmlFor="addressLine1"
            error={error("addressLine1")}
          >
            <Input
              icon="pin"
              id="addressLine1"
              name="addressLine1"
              defaultValue={place.addressLine1}
              maxLength={160}
              autoComplete="street-address"
            />
          </Field>
          {/* sur la même grille que les champs du dessus (12 px entre les colonnes) */}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 sm:col-span-2 sm:grid-cols-2">
            <Field label={t("postalCode")} htmlFor="postalCode">
              <Input
                icon="hash"
                id="postalCode"
                name="postalCode"
                defaultValue={place.postalCode}
                maxLength={16}
                autoComplete="postal-code"
              />
            </Field>
            <Field label={t("city")} htmlFor="city">
              <Input
                icon="building"
                id="city"
                name="city"
                defaultValue={place.city}
                maxLength={80}
                autoComplete="address-level2"
              />
            </Field>
          </div>
          <input type="hidden" name="country" value={country} />
        </fieldset>
        <fieldset
          role="none"
          hidden={locationType === "PHYSICAL"}
          disabled={locationType === "PHYSICAL"}
          className="min-w-0"
        >
          <Field
            label={t("onlineUrl")}
            htmlFor="onlineUrl"
            hint={t("onlineUrlHint")}
            error={error("onlineUrl")}
          >
            <Input
              icon="link"
              id="onlineUrl"
              name="onlineUrl"
              type="url"
              inputMode="url"
              defaultValue={link.onlineUrl}
              placeholder="https://"
            />
          </Field>
        </fieldset>
        {whereNote === undefined ? null : <ChangeSlot>{whereNote}</ChangeSlot>}
      </SettingsRow>
    </>
  );
}
