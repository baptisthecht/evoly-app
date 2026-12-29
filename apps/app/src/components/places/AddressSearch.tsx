"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
} from "react";
import { Input } from "@/components/ui/Field";
import { deviceCountry } from "@/lib/countries";
import type { PlaceSuggestion } from "@/server/places";
import { keepVisible, onKeyboard, releaseSpace } from "./keepVisible";

/** Valeur posée par le code dans un champ non contrôlé, avec l'événement de saisie (enregistrement automatique). */
export function fillInput(el: HTMLInputElement | null, value: string) {
  if (!el) return;
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onSelect" | "type" | "role"
> & {
  id: string;
  /** Lieu ou adresse choisi dans les suggestions. */
  onSelect: (place: PlaceSuggestion) => void;
  /** RG-EVT-16 : pays dont les lieux passent d'abord ; sans lui, celui de l'appareil. */
  country?: string;
  invalid?: boolean;
};

/**
 * Lieu ou adresse, avec des suggestions pendant la saisie (Photon via /api/places, dès 3 caractères) ; la saisie libre
 * reste possible. Liste de suggestions accessible : flèches, Entrée pour choisir, Échap pour fermer.
 *
 * RG-EVT-18 : le clavier du téléphone qui se ferme (sa coche, ou la page qu'on fait défiler) ne ferme pas la liste : le
 * champ perd le focus sans qu'un autre élément le prenne. Elle se ferme au choix, à Échap, quand un autre élément prend le
 * focus ou au toucher à côté ; retoucher le champ la ramène.
 */
export function AddressSearch({
  id,
  onSelect,
  onChange,
  value,
  className,
  country,
  invalid,
  ...rest
}: Props) {
  const t = useTranslations("addressSearch");
  const locale = useLocale();
  const [places, setPlaces] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** Le texte dont les suggestions sont connues. */
  const known = useRef<string | null>(null);
  /** Un texte tapé, pas un lieu déjà choisi ou enregistré : seul lui ramène la liste. */
  const typed = useRef(false);
  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    request.current?.abort();
  }, []);
  /** Fermée, la liste ne revient pas d'elle-même : la recherche en cours est abandonnée. */
  const close = useCallback(() => {
    cancel();
    setOpen(false);
  }, [cancel]);
  useEffect(
    () => () => {
      cancel();
      releaseSpace(true);
    },
    [cancel],
  );
  useEffect(() => {
    const outside = (e: Event) => !box.current?.contains(e.target as Node);
    const onFocus = (e: FocusEvent) => {
      if (outside(e)) close();
    };
    // à côté : le doigt levé sans avoir bougé, jamais un défilement (« pointercancel ») ; un iPhone n'envoie pas de clic
    // sur une zone vide
    let press: PointerEvent | null = null;
    const onDown = (e: PointerEvent) => {
      press = outside(e) ? e : null;
    };
    const onCancel = () => {
      press = null;
    };
    const onUp = (e: PointerEvent) => {
      if (
        press?.pointerId === e.pointerId &&
        Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 10 &&
        (open || e.pointerType === "mouse")
      )
        close();
      press = null;
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointercancel", onCancel);
    document.addEventListener("pointerup", onUp);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointercancel", onCancel);
      document.removeEventListener("pointerup", onUp);
    };
  }, [open, close]);
  // au téléphone, la liste reste dans la partie visible de l'écran : à son ouverture, à chaque réponse, au clavier
  useEffect(() => {
    if (open && box.current && list.current)
      keepVisible(box.current, list.current);
    if (!open) releaseSpace();
  }, [open, places, status]);
  useEffect(() => {
    if (!open) return;
    return onKeyboard(() => {
      if (box.current && list.current) keepVisible(box.current, list.current);
    });
  }, [open]);
  const search = (q: string) => {
    cancel();
    if (q.trim().length < 3) {
      setPlaces([]);
      setOpen(false);
      setStatus("idle");
      return;
    }
    timer.current = setTimeout(async () => {
      const ctrl = new AbortController();
      request.current = ctrl;
      setStatus("loading");
      setOpen(true);
      try {
        const res = await fetch(
          `/api/places?${new URLSearchParams({ q, lang: locale, country: country || deviceCountry() })}`,
          { signal: ctrl.signal },
        );
        const data = res.ok
          ? ((await res.json()) as { places: PlaceSuggestion[] })
          : { places: [] };
        if (ctrl.signal.aborted) return;
        known.current = res.ok ? q.trim() : null;
        setPlaces(data.places);
        setActive(data.places.length ? 0 : -1);
        setStatus("done");
      } catch {
        if (!ctrl.signal.aborted) {
          known.current = null;
          setPlaces([]);
          setStatus("done");
        }
      }
    }, 250);
  };
  /** Retoucher le champ (ou la flèche du bas) : les suggestions connues reviennent, sinon la recherche repart. */
  const reopen = () => {
    const q = input.current?.value ?? "";
    if (open || !typed.current || q.trim().length < 3) return;
    if (known.current !== q.trim()) return search(q);
    setStatus("done");
    setOpen(true);
  };
  const pick = (p: PlaceSuggestion) => {
    if (value === undefined) fillInput(input.current, p.name); // champ non contrôlé : la valeur est posée ici
    onSelect(p);
    // le nom posé dans le champ n'est pas une saisie : ni nouvelle recherche, ni liste qui se rouvre
    typed.current = false;
    close();
    setPlaces([]);
    setStatus("idle");
  };
  const listId = `${id}-suggestions`;
  return (
    <div ref={box} className="relative">
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <Input
        {...rest}
        ref={input}
        id={id}
        value={value}
        invalid={invalid}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          open && active >= 0 ? `${id}-option-${active}` : undefined
        }
        autoComplete="off"
        className={`pl-10 ${className ?? ""}`}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          typed.current = true;
          onChange?.(e);
          search(e.target.value);
        }}
        onClick={reopen}
        onKeyDown={(e) => {
          if (!open || !places.length) {
            if (e.key === "Escape") close();
            else if (e.key === "ArrowDown") reopen();
            return;
          }
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % places.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + places.length) % places.length);
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault(); // choisir, sans envoyer le formulaire
            pick(places[active]!);
          } else if (e.key === "Escape") {
            close();
          }
        }}
      />
      {open ? (
        // ph-no-capture : le lieu cherché ne part ni dans un clic ni dans une session enregistrée (RG-RGPD-04) ;
        // au-dessus de la barre d'onglets du téléphone (z-40), que Safari pose sur le clavier
        <div
          ref={list}
          className="ph-no-capture absolute inset-x-0 top-full z-45 mt-1.5 flex flex-col overflow-hidden rounded-md bg-surface-raised shadow-md ring-1 ring-line"
        >
          <ul
            id={listId}
            role="listbox"
            aria-label={t("suggestions")}
            className="min-h-0 overflow-y-auto"
          >
            {places.map((p, i) => (
              <li
                key={p.id}
                id={`${id}-option-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault(); // le champ garde le focus : le clic choisit
                  pick(p);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer flex-col justify-center border-b border-line px-3 py-2 last:border-b-0 ${i === active ? "bg-surface" : ""}`}
              >
                <span className="text-[0.8125rem] font-medium">{p.name}</span>
                {p.detail ? (
                  <span className="text-xs text-ink-muted">{p.detail}</span>
                ) : null}
              </li>
            ))}
          </ul>
          {status === "loading" && !places.length ? (
            <p className="px-3 py-2.5 text-xs text-ink-muted">
              {t("searching")}
            </p>
          ) : null}
          {status === "done" && !places.length ? (
            <p className="px-3 py-2.5 text-xs text-ink-muted">
              {t("noResults")}
            </p>
          ) : null}
          <p className="bg-surface px-3 py-1.5 text-[0.6875rem] text-ink-muted">
            {t("attribution")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
