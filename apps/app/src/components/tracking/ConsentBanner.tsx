"use client";

import { makeConsent } from "@evoly/core";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { readConsent, saveConsent } from "./cookies";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://evoly.me";

/**
 * Bandeau de consentement : refuser est aussi simple qu'accepter (trois boutons de même importance), rien n'est coché
 * d'avance, le choix se change à tout moment (« Gérer les cookies »).
 */
export function ConsentBanner() {
  const t = useTranslations("consent");
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  useEffect(() => {
    const c = readConsent();
    if (!c) setOpen(true);
    const reopen = () => {
      const now = readConsent();
      setAnalytics(!!now?.analytics);
      setAds(!!now?.ads);
      setCustom(true);
      setOpen(true);
    };
    window.addEventListener("evoly:consent-open", reopen);
    return () => window.removeEventListener("evoly:consent-open", reopen);
  }, []);
  if (!open) return null;
  const choose = (a: boolean, d: boolean) => {
    saveConsent(makeConsent(a, d));
    setOpen(false);
  };
  // trois boutons au même rang, la taille M de la charte ; au téléphone, empilés en pleine largeur, en taille L
  const button = buttonClass(
    "secondary",
    "md",
    "max-[30rem]:min-h-[var(--h-l)] max-[30rem]:text-base",
  );
  const choice = (
    id: "analytics" | "ads" | null,
    checked: boolean,
    titleKey: "necessary" | "analytics" | "ads",
    hintKey: "necessaryHint" | "analyticsHint" | "adsHint",
  ) => (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={!id}
        onChange={(e) =>
          id === "analytics"
            ? setAnalytics(e.target.checked)
            : id === "ads"
              ? setAds(e.target.checked)
              : undefined
        }
        className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
      />
      <span>
        <b className="block font-medium">{t(titleKey)}</b>
        <small className="mt-0.5 block text-sm text-ink-muted">
          {t(hintKey)}
        </small>
      </span>
    </label>
  );
  return (
    // la fenêtre du design system, posée en bas sans voile, aux marges de la page (comme le bandeau du site,
    // apps/web/sources/styles/suivi.css) : la page reste lisible et se parcourt
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
      className="fixed inset-x-0 bottom-[calc(var(--ck-marge)+env(safe-area-inset-bottom,0px))] z-50 mx-auto max-h-[calc(100dvh-2*var(--ck-marge))] w-[min(100%-2*var(--ck-marge),40rem)] overflow-y-auto overscroll-contain evoly-corner rounded-[var(--r-xl)] bg-surface-raised p-6 shadow-[var(--dialog-edge),var(--shadow-float)] [--ck-marge:1.25rem] min-[30rem]:p-8 min-[45em]:[--ck-marge:2.5rem]"
    >
      <h2
        id="consent-title"
        className="font-display text-lg leading-[1.3] font-medium"
      >
        {t("title")}
      </h2>
      <p className="mt-2 text-ink-muted">
        {t("body")}{" "}
        <a
          href={`${SITE}/cookies`}
          className="underline underline-offset-[0.2em]"
        >
          {t("policy")}
        </a>
      </p>
      {custom ? (
        <div className="mt-6 grid gap-4">
          {choice(null, true, "necessary", "necessaryHint")}
          {choice("analytics", analytics, "analytics", "analyticsHint")}
          {choice("ads", ads, "ads", "adsHint")}
        </div>
      ) : null}
      <div className="mt-8 flex flex-wrap justify-end gap-3 max-[30rem]:flex-col max-[30rem]:items-stretch">
        <button
          type="button"
          className={button}
          onClick={() => choose(false, false)}
        >
          {t("refuse")}
        </button>
        {custom ? (
          <button
            type="button"
            className={button}
            onClick={() => choose(analytics, ads)}
          >
            {t("save")}
          </button>
        ) : (
          <button
            type="button"
            className={button}
            onClick={() => setCustom(true)}
          >
            {t("customize")}
          </button>
        )}
        <button
          type="button"
          className={button}
          onClick={() => choose(true, true)}
        >
          {t("accept")}
        </button>
      </div>
    </section>
  );
}
