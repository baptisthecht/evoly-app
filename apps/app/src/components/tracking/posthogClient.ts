import {
  cleanUrl,
  internalDevice,
  replayAllowed,
  replayAttribute,
  replayText,
  scrubEvent,
  type CapturedEvent,
  type Consent,
} from "@evoly/core";
import { POSTHOG_RELAY, POSTHOG_UI, posthogKey } from "@/lib/posthog";
import { writeCookie } from "./cookies";

/** Les fonctions de PostHog utilisées par Evoly (script chargé par le relais, voir loadProductAnalytics). */
export interface PostHog {
  init(key: string, config: Record<string, unknown>): unknown;
  opt_in_capturing(): void;
  opt_out_capturing(): void;
  has_opted_in_capturing(): boolean;
  startSessionRecording(): void;
  stopSessionRecording(): void;
  identify(id: string): void;
  register(props: Record<string, string>): void;
  get_distinct_id(): string;
  capture(event: string, props: Record<string, unknown>): void;
}
declare global {
  interface Window {
    posthog?: PostHog;
  }
}

/** Compte connecté, reconnu seulement après accord (mesure d'audience). */
export interface Visitor {
  id: string;
  organization?: { id: string; slug: string };
}

/** Une réponse au bandeau des cookies : les mêmes noms et valeurs que sur evoly.me et dans les 7 langues. */
export interface ConsentAnswer {
  consent_choice: "refuse" | "accept" | "refuse_all" | "accept_all" | "save";
  consent_screen: "question" | "detail";
  analytics: boolean;
  ads: boolean;
}

const SCRIPT_ID = "evoly-posthog";
let ph: PostHog | null = null;
let consented = false;
let visitor: Visitor | null = null;
let answers: ConsentAnswer[] = [];

/**
 * Réglages de PostHog. Sans accord : mesure sans cookie ni stockage sur l'appareil (PostHog compte les visiteurs du
 * jour avec une empreinte qu'il calcule lui-même), ni compte reconnu, ni session enregistrée. Après accord : mesure
 * complète (cookie sur tout evoly.me, compte reconnu, sessions rejouées). Toujours : saisies masquées, textes de
 * l'espace organisateur et des réglages du compte masqués, adresses e-mail aussi, adresses des pages nettoyées, rien
 * depuis une page non mesurée (RG-RGPD-04) ni un appareil d'Evoly, même s'il ne le devient qu'une fois PostHog chargé
 * (RG-RGPD-07). Les fonctionnalités à activer à distance ne servent pas ici : sans elles, une demande de moins, qui
 * portait l'adresse entière de la première page.
 */
export function posthogConfig(onLoaded: (p: PostHog) => void) {
  return {
    api_host: POSTHOG_RELAY,
    ui_host: POSTHOG_UI,
    defaults: "2026-08-30",
    cookieless_mode: "on_reject",
    opt_out_capturing_by_default: true,
    person_profiles: "identified_only",
    disable_session_recording: true,
    enable_recording_console_log: false,
    advanced_disable_feature_flags: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "*",
      maskTextFn: (text: string) => replayText(text, location.pathname),
      maskAttributeFn: (name: string, value: string, element?: Element) =>
        replayAttribute(name, value, element?.tagName ?? ""),
      maskCapturedNetworkRequestFn: (r: { name: string }) => ({
        ...r,
        name: cleanUrl(r.name),
      }),
    },
    before_send: (e: CapturedEvent | null) =>
      internalDevice(document.cookie) ? null : scrubEvent(e, location.pathname),
    loaded: onLoaded,
  };
}

/** Tout ce que PostHog a gardé sur l'appareil, effacé au retrait de l'accord. */
function forget() {
  for (const store of [localStorage, sessionStorage])
    for (const k of Object.keys(store))
      if (/^_*ph_/.test(k)) store.removeItem(k);
  for (const c of document.cookie.split("; ")) {
    const name = c.split("=")[0]!;
    if (!/^_*ph_/.test(name)) continue;
    writeCookie(name, "", 0);
    document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
}

/** Accorde PostHog au choix de l'internaute, au compte connecté et à la page ouverte. */
function sync() {
  if (!ph) return;
  if (!consented) {
    ph.stopSessionRecording();
    if (ph.has_opted_in_capturing()) {
      ph.opt_out_capturing();
      forget();
    }
    return;
  }
  if (!ph.has_opted_in_capturing()) ph.opt_in_capturing();
  if (visitor) {
    if (ph.get_distinct_id() !== visitor.id) ph.identify(visitor.id);
    if (visitor.organization)
      ph.register({
        organization_id: visitor.organization.id,
        organization_slug: visitor.organization.slug,
      });
  }
  if (replayAllowed(location.pathname)) ph.startSessionRecording();
  else ph.stopSessionRecording();
}

/**
 * Charge PostHog une fois par visite, par le relais (aucun domaine tiers) ; sans clé, ou sur un appareil d'Evoly
 * (RG-RGPD-07), rien n'est chargé.
 */
export function loadProductAnalytics(consent: Consent | null) {
  consented = !!consent?.analytics;
  const key = posthogKey(location.hostname);
  if (
    !key ||
    internalDevice(document.cookie) ||
    document.getElementById(SCRIPT_ID)
  )
    return sync();
  const s = document.createElement("script");
  s.id = SCRIPT_ID;
  s.async = true;
  s.src = `${POSTHOG_RELAY}/static/array.js`;
  s.onload = () =>
    window.posthog?.init(
      key,
      posthogConfig((p) => {
        ph = p;
        sync();
        sendAnswers();
      }),
    );
  document.head.appendChild(s);
}

/** Choix fait ou changé dans le bandeau. */
export function productAnalyticsConsent(c: Consent) {
  consented = c.analytics;
  sync();
}

/**
 * Chaque réponse au bandeau, comptée une fois, même donnée avant que PostHog soit chargé : ses clics automatiques, eux,
 * manqueraient les réponses les plus rapides.
 */
export function countConsentAnswer(a: ConsentAnswer) {
  answers.push(a);
  sendAnswers();
}
function sendAnswers() {
  if (!ph) return;
  for (const a of answers.splice(0)) ph.capture("consent_choice", { ...a });
}

/** Nouvelle page : sessions enregistrées seulement là où c'est permis. */
export const productAnalyticsPage = () => sync();

/** Plus rien ne suit les pages : la session s'arrête, plutôt que de continuer là où elle n'est pas permise. */
export const productAnalyticsLeft = () => ph?.stopSessionRecording();

/** Compte connecté (null : plus de compte à reconnaître). */
export function identifyVisitor(v: Visitor | null) {
  visitor = v;
  sync();
}

/** Pour les tests : état remis à zéro. */
export function resetProductAnalytics() {
  ph = null;
  consented = false;
  visitor = null;
  answers = [];
}
