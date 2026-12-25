"use client";

import { makeConsent } from "@evoly/core";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { siteUrl } from "@/components/connexion/liens";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Picto } from "@/components/ui/Picto";
import "./consent.css";
import { applyConsent, fromEvoly, readConsent, saveConsent } from "./cookies";
import { countConsentAnswer, type ConsentAnswer } from "./posthogClient";
import { useConsentCard, type ConsentScreen } from "./useConsentCard";

/** Ce que les clics automatiques de PostHog gardent d'un bouton, le même dans les 7 langues (docs/TRACKING.md). */
const action = (
  choice: ConsentAnswer["consent_choice"] | "customize" | "close",
) => ({
  type: "button" as const,
  "data-ph-capture-attribute-consent_choice": choice,
});

/**
 * Bandeau de consentement (RG-RGPD-04), le même que sur evoly.me (apps/web/tracking.js) : une carte qui flotte au bas de
 * l'écran, sans voile. La page reste vivante et la carte reste là jusqu'à la réponse. « Accepter » est le bouton
 * principal, « Refuser » le bouton secondaire, même taille et même rang ; sous « Personnaliser », rien de coché d'avance.
 * « Gérer les cookies » la rouvre à tout moment, avec une croix qui ne change rien.
 */
export function ConsentBanner() {
  const t = useTranslations("consent");
  const locale = useLocale();
  const [view, setView] = useState<{
    screen: ConsentScreen;
    /** Un choix est déjà gardé. */
    answered: boolean;
    /** « Gérer les cookies », à qui le focus est rendu ; aucun quand la question se pose d'elle-même. */
    opener: HTMLElement | null;
    /** La question était déjà sur la page d'avant : elle ne remonte pas du bord à chaque page. */
    still: boolean;
  } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  const box = useRef<HTMLElement>(null);
  const title = useRef<HTMLParagraphElement>(null);
  const customize = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<RefObject<HTMLElement | null> | null>(null);
  const since = useRef(0); // quand cet écran est apparu
  const applied = useRef<string>(undefined); // la date du choix dont Google et PostHog tiennent compte ici
  const { inFlow, away, keepPlace } = useConsentCard(
    box,
    view && !leaving ? view.screen : null,
    !!view?.opener,
  );

  const show = (screen: ConsentScreen, opener: HTMLElement | null = null) => {
    const c = readConsent();
    setAnalytics(!!c?.analytics);
    setAds(!!c?.ads);
    setLeaving(false);
    setView((v) => ({
      screen,
      answered: !!c,
      opener,
      still: v ? v.still : !opener && fromEvoly(),
    }));
    // le focus va au titre du choix par finalité : il est lu depuis son début
    if (screen === "detail") nextFocus.current = title;
  };
  const close = () => {
    keepPlace();
    setLeaving(true);
    if (view?.opener) nextFocus.current = { current: view.opener };
  };
  // La croix de la carte rouverte, ou Échap sous « Personnaliser » : rien ne change, et la question revient tant qu'elle
  // n'a pas sa réponse
  const leave = () => {
    if (readConsent()) return close();
    const opener = view?.opener;
    show("question");
    nextFocus.current = opener?.isConnected ? { current: opener } : customize;
  };
  const answer = (
    audience: boolean,
    advertising: boolean,
    choice: ConsentAnswer["consent_choice"],
  ) => {
    const c = makeConsent(audience, advertising);
    applied.current = c.at;
    close();
    saveConsent(c);
    countConsentAnswer({
      consent_choice: choice,
      consent_screen: view!.screen,
      analytics: audience,
      ads: advertising,
    });
  };

  useEffect(() => {
    // elle se pose d'elle-même tant qu'aucun choix n'est gardé, sans prendre le focus
    applied.current = readConsent()?.at;
    if (!applied.current) show("question");
    const reopen = (e: Event) =>
      show("detail", (e as CustomEvent<HTMLElement>).detail);
    window.addEventListener("evoly:consent-open", reopen);
    return () => window.removeEventListener("evoly:consent-open", reopen);
  }, []);
  useLayoutEffect(() => {
    since.current = performance.now();
  }, [view]);
  useLayoutEffect(() => {
    nextFocus.current?.current?.focus({ preventScroll: !inFlow });
    nextFocus.current = null;
  });
  useEffect(() => {
    if (!leaving) return;
    // invisible, mais là encore un instant : le second clic d'un double clic n'atteint pas la page dessous
    const end = setTimeout(() => {
      setView(null);
      setLeaving(false);
    }, 300);
    return () => clearTimeout(end);
  }, [leaving]);
  useEffect(() => {
    // une réponse donnée entre-temps (un autre onglet, evoly.me) vaut ici aussi, que la carte soit là ou non : un accord
    // retiré ailleurs arrête la mesure ici
    const join = () => {
      const c = document.hidden ? null : readConsent();
      if (!c || c.at === applied.current) return;
      applied.current = c.at;
      if (view && !leaving) close();
      applyConsent(c);
    };
    document.addEventListener("visibilitychange", join);
    window.addEventListener("pageshow", join);
    return () => {
      document.removeEventListener("visibilitychange", join);
      window.removeEventListener("pageshow", join);
    };
  });

  if (!view) return null;
  // Un appui dans la demi-seconde visait ce qu'il y avait avant (la page, « Personnaliser » touché deux fois) : il ne fait
  // rien ; le clavier, lui, sait où il est
  const tooSoon = (e: MouseEvent) => {
    const pointer = e.detail > 0;
    if (!leaving && !(pointer && performance.now() - since.current < 500))
      return;
    e.preventDefault();
    e.stopPropagation();
  };
  const policy = (text: ReactNode) => (
    <a
      href={`${siteUrl()}/cookies/`}
      hrefLang={locale === "fr" ? undefined : "fr"}
    >
      {text}
    </a>
  );
  // En italien, tant qu'aucun choix n'est gardé, la croix est là dès la question et vaut refus (la règle de l'autorité
  // italienne)
  const refuses = locale === "it" && !view.answered;
  const cross =
    refuses || view.opener ? (
      <button
        {...action(refuses ? "refuse" : "close")}
        aria-label={t(refuses ? "closeRefuse" : "close")}
        className="ck-x"
        onClick={() => (refuses ? answer(false, false, "refuse") : leave())}
      >
        <Picto name="i-close" />
      </button>
    ) : null;
  const purpose = (
    id: "analytics" | "ads",
    checked: boolean,
    onChange: (on: boolean) => void,
  ) => (
    <label className="ck-r">
      <span>
        <b id={`consent-${id}`}>{t(id)}</b>
        <small id={`consent-${id}-hint`}>{t(`${id}Hint`)}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-labelledby={`consent-${id}`}
        aria-describedby={`consent-${id}-hint`}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="ck-s"
      />
    </label>
  );
  return (
    <>
      <section
        ref={box}
        aria-labelledby="consent-title"
        className={cn(
          "ck",
          view.still && "ck-la",
          inFlow && "ck-flux",
          away && "ck-ecart",
          leaving && "ck-part",
        )}
        data-ph-capture-attribute-consent_screen={view.screen}
        onClickCapture={tooSoon}
        onKeyDown={(e) => {
          if (e.key === "Escape" && view.screen === "detail" && !leaving)
            leave();
        }}
      >
        {view.screen === "question" ? (
          <div className={cn("ck-in", cross && "ck-croix")}>
            <div className="ck-corps">
              <p id="consent-title" className="ck-q">
                {t("question")}
              </p>
              <p className="ck-p">
                {t.rich("body", {
                  policy,
                  keep: (text) => <span className="ck-nc">{text}</span>,
                })}
              </p>
            </div>
            <div className="ck-b">
              <button
                {...action("refuse")}
                className={buttonClass("secondary", "lg")}
                onClick={() => answer(false, false, "refuse")}
              >
                {t("refuse")}
              </button>
              <button
                {...action("accept")}
                className={buttonClass("primary", "lg")}
                onClick={() => answer(true, true, "accept")}
              >
                {t("accept")}
              </button>
              <button
                {...action("customize")}
                ref={customize}
                className={buttonClass("ghost", "md", "ck-l")}
                onClick={() => show("detail")}
              >
                {t("customize")}
              </button>
            </div>
            {cross}
          </div>
        ) : (
          <div className={cn("ck-in ck-d", cross && "ck-croix")}>
            <div className="ck-corps">
              <div className="ck-tete">
                <p
                  id="consent-title"
                  ref={title}
                  tabIndex={-1}
                  className="ck-t"
                >
                  {t("title")}
                </p>
                {policy(t("policy"))}
                {cross}
              </div>
              <div className="ck-c">
                <div className="ck-r">
                  <p>
                    <b>{t("necessary")}</b>
                    <span>{t("always")}</span>
                  </p>
                  <small>{t("necessaryHint")}</small>
                </div>
                {purpose("analytics", analytics, setAnalytics)}
                {purpose("ads", ads, setAds)}
              </div>
            </div>
            <div className="ck-b">
              <button
                {...action("refuse_all")}
                className={buttonClass("secondary", "md")}
                onClick={() => answer(false, false, "refuse_all")}
              >
                {t("refuseAll")}
              </button>
              <button
                {...action("accept_all")}
                className={buttonClass("secondary", "md")}
                onClick={() => answer(true, true, "accept_all")}
              >
                {t("acceptAll")}
              </button>
              <button
                {...action("save")}
                className={buttonClass("primary", "md", "ck-ok")}
                onClick={() => answer(analytics, ads, "save")}
              >
                {t("save")}
              </button>
            </div>
          </div>
        )}
      </section>
      <div className="ck-sol" />
    </>
  );
}
