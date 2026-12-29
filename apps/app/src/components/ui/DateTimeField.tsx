"use client";

import { type InputHTMLAttributes, useRef, useState } from "react";
import { isIos } from "@/lib/ios";
import { Input } from "./Field";
import { Picto } from "./Picto";
import { cn } from "./cn";

/**
 * Une date encore en train de se choisir : sur iPhone, chaque toucher du calendrier change déjà la date, jusqu'à ce qu'il se
 * ferme et que le champ perde le focus.
 */
export const stillPicking = (el: EventTarget) =>
  el instanceof HTMLInputElement &&
  el.type === "datetime-local" &&
  el === document.activeElement &&
  isIos();

/** « Maintenant », à deux minutes près, à l'heure du téléphone. */
const isNow = (local: string) =>
  Math.abs(new Date(local).getTime() - Date.now()) < 120_000;

/**
 * Date et heure (nouvelle charte, UIUX/appli-charte « Nouveau tarif ») : le calendrier gris à gauche, 16 px du bord, le
 * texte 12 px après lui ; au repos, le champ montre « 21 nov. 2026, 19:00 » dans la langue de l'interface, sans l'icône
 * du navigateur ; un clic ouvre le calendrier du navigateur et la saisie native (clavier, lecteurs d'écran) reprend la
 * main tant que le champ a le focus.
 *
 * Sur iPhone, ouvrir le calendrier d'un champ vide y écrit « maintenant », sans que personne l'ait choisi : cette valeur
 * reste à l'écran le temps du calendrier, sans prévenir ni s'envoyer avec le formulaire, et s'efface s'il se ferme sans
 * choix (RG-EVT-01).
 */
export function DateTimeField({
  value: controlled,
  defaultValue,
  locale,
  className,
  placeholder,
  dateOnly = false,
  name,
  onFocus,
  onBlur,
  onClick,
  onChange,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue"> & {
  /** Valeur contrôlée ; sinon defaultValue, suivie ici (formulaires enregistrés tout seuls). */
  value?: string;
  defaultValue?: string;
  locale: string;
  /** Texte gris quand le champ est vide (« Dès la publication »). */
  placeholder?: string;
  /** La date sans son heure, encore à choisir (00:00 en attendant, RG-ONB-06). */
  dateOnly?: boolean;
  /** Bordure rouge (erreur de saisie). */
  invalid?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [own, setOwn] = useState(defaultValue ?? "");
  const value = controlled ?? own;
  const [filled, setFilled] = useState<string | null>(null); // « maintenant », écrit par l'iPhone
  const focused = useRef(0);
  const shown = value
    ? formatLocal(value, locale, dateOnly)
    : (placeholder ?? "");
  return (
    <div className="relative">
      <Picto
        name="i-cal"
        className="pointer-events-none absolute top-1/2 left-[calc(var(--field-px)+var(--field-border))] z-10 size-5 -translate-y-1/2 text-ink-soft"
      />
      <Input
        {...rest}
        type="datetime-local"
        name={filled === null ? name : undefined}
        value={filled ?? value}
        onChange={(e) => {
          const next = e.target.value;
          if (
            next &&
            !value &&
            Date.now() - focused.current < 1000 &&
            isNow(next) &&
            isIos()
          ) {
            setFilled(next);
            e.stopPropagation(); // ni enregistrement automatique, ni erreur
            return;
          }
          setFilled(null);
          if (controlled === undefined) setOwn(next);
          onChange?.(e);
        }}
        onFocus={(e) => {
          focused.current = Date.now();
          setEditing(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFilled(null);
          setEditing(false);
          onBlur?.(e);
        }}
        onClick={(e) => {
          e.currentTarget.showPicker?.();
          onClick?.(e);
        }}
        className={cn(
          "pl-12 [&::-webkit-calendar-picker-indicator]:hidden",
          // au repos, jamais le « jj/mm/aaaa » du navigateur : la date mise en forme, le texte gris, ou rien
          !editing && "text-transparent",
          className,
        )}
      />
      {filled === null || !name ? null : (
        <input type="hidden" name={name} value={value} />
      )}
      {!editing && shown ? (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-[calc(3rem+var(--field-border))] flex items-center text-[length:var(--field-text)]",
            value ? "text-ink" : "text-[var(--placeholder)]",
          )}
        >
          {/* comme la maquette : « 1er » avec « er » en exposant (le premier du mois, en français) */}
          {value && locale.startsWith("fr") && /^1\s/.test(shown) ? (
            <span>
              1<sup className={SUP}>er</sup>
              {shown.slice(1)}
            </span>
          ) : (
            shown
          )}
        </span>
      ) : null}
    </div>
  );
}

/** L'exposant tel que le navigateur le dessine (la maquette n'a pas la remise à zéro de Tailwind) : il hausse la ligne. */
export const SUP =
  "[position:static] [vertical-align:super] [font-size:smaller] [line-height:inherit]";

/** « 2026-11-21T19:00 » (heure locale de l'événement) → « 21 nov. 2026, 19:00 », sans changer de fuseau ; `dateOnly` : la date seule. */
export function formatLocal(local: string, locale: string, dateOnly = false) {
  const [d, t = "00:00"] = local.split("T");
  const [y, m, day] = d!.split("-").map(Number);
  const [h, min] = t.split(":").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, day!, h!, min!));
  const opts = { timeZone: "UTC" } as const;
  const datePart = new Intl.DateTimeFormat(locale, {
    ...opts,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  if (dateOnly) return datePart;
  const timePart = new Intl.DateTimeFormat(locale, {
    ...opts,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return `${datePart}, ${timePart}`;
}
