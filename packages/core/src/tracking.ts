/**
 * Mesure d'audience et de publicité, conforme au RGPD et à la directive ePrivacy (Belgique : consentement préalable,
 * refus aussi simple que l'acceptation). Logique pure, partagée par l'application ; le site vitrine en reprend la même
 * règle en JavaScript (apps/web/tracking.js).
 */

/** Choix de l'internaute, gardé un an sur tout le domaine (site vitrine et application). */
export const CONSENT_COOKIE = "evoly_consent";
/** Source de la première visite (campagne, site d'origine), gardée 90 jours. */
export const SOURCE_COOKIE = "evoly_src";
/** Événements confirmés par le serveur (inscription, organisation créée), lus puis effacés par la page suivante. */
export const EVENT_COOKIE = "evoly_evt";
/**
 * Changer ce numéro redemande le consentement à tout le monde (nouvel outil, nouvelle finalité). Version 2 (21 décembre
 * 2026) : PostHog et l'enregistrement des sessions rejoignent la mesure d'audience.
 */
export const CONSENT_VERSION = 2;
export const CONSENT_MAX_AGE = 365 * 24 * 3600;
export const SOURCE_MAX_AGE = 90 * 24 * 3600;

/**
 * Appareil d'Evoly (RG-RGPD-07), reconnu un an sur tout le domaine : ni PostHog ni Google ne s'y chargent, et un compte
 * créé dessus est un compte de test. Posé par le serveur quand un compte de l'équipe se connecte ou ouvre le back-office,
 * et par evoly.me/?interne=oui.
 */
export const INTERNAL_COOKIE = "evoly_interne";
export const INTERNAL_MAX_AGE = 365 * 24 * 3600;
/** `cookies` : `document.cookie` dans une page, l'en-tête `Cookie` sur le serveur. */
export const internalDevice = (cookies: string | null | undefined): boolean =>
  (cookies ?? "").split("; ").includes(`${INTERNAL_COOKIE}=1`);

export interface Consent {
  v: number;
  /** Mesure d'audience complète : Google Analytics, PostHog avec son cookie, le compte reconnu et les sessions rejouées. */
  analytics: boolean;
  /** Publicité et mesure des campagnes (Google Ads). */
  ads: boolean;
  /** Date du choix (preuve du consentement). */
  at: string;
}

export function makeConsent(
  analytics: boolean,
  ads: boolean,
  now = new Date(),
): Consent {
  return { v: CONSENT_VERSION, analytics, ads, at: now.toISOString() };
}

/** Contenu d'un cookie : encore encodé dans la page (`document.cookie`), déjà décodé sur le serveur (`next/headers`). */
const cookieJson = (raw: string): unknown =>
  JSON.parse(raw.startsWith("{") ? raw : decodeURIComponent(raw));

/** Choix valable de la version en cours, sinon aucun (le bandeau s'affiche). */
export function parseConsent(raw: string | null | undefined): Consent | null {
  if (!raw) return null;
  try {
    const c = cookieJson(raw) as Partial<Consent>;
    if (
      c.v !== CONSENT_VERSION ||
      typeof c.analytics !== "boolean" ||
      typeof c.ads !== "boolean" ||
      typeof c.at !== "string"
    )
      return null;
    return {
      v: c.v,
      analytics: c.analytics,
      ads: c.ads,
      at: c.at.slice(0, 40),
    };
  } catch {
    return null;
  }
}

export const serializeConsent = (c: Consent) =>
  encodeURIComponent(JSON.stringify(c));

/** Signaux du mode Consentement v2 de Google : tout refusé tant que l'internaute n'a pas choisi. Google Ads ne sert qu'à
 * mesurer les inscriptions : la personnalisation des annonces reste refusée, quel que soit le choix (RG-RGPD-04). */
export function googleConsent(c: Consent | null) {
  const a = c?.analytics ? "granted" : "denied";
  const ad = c?.ads ? "granted" : "denied";
  return {
    analytics_storage: a,
    ad_storage: ad,
    ad_user_data: ad,
    ad_personalization: "denied",
  } as const;
}

export interface Acquisition {
  source: string;
  medium: string;
  campaign: string | null;
  term: string | null;
  content: string | null;
  referrer: string | null;
  landing: string;
  firstAt: string;
  /** Identifiants de clic Google Ads : seulement avec le consentement à la publicité. */
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
}

const clip = (v: string | null | undefined, n = 120) => {
  const s = (v ?? "").replace(/[\u0000-\u001f<>"'`]/g, "").trim();
  return s ? s.slice(0, n) : null;
};
const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.toLowerCase();
  } catch {
    return null;
  }
};
/**
 * Le site vitrine, l'application et les billetteries ne sont jamais une « source », ni les pages de connexion de Google
 * et d'Apple : on en revient, on n'en arrive pas.
 */
const SIGN_IN_HOSTS = ["accounts.google.com", "appleid.apple.com"];
const isOwn = (host: string, baseDomain: string) =>
  host === baseDomain ||
  host.endsWith(`.${baseDomain}`) ||
  host === "localhost" ||
  SIGN_IN_HOSTS.includes(host);

/** Identifiants de clic de Google Ads ; sur iPhone, souvent gbraid ou wbraid seuls. */
const CLICK_IDS = ["gclid", "gbraid", "wbraid"] as const;

/**
 * Source de la visite d'après son adresse : paramètres de campagne (utm_*), sinon un clic sur une annonce Google, sinon
 * le site d'origine, sinon « direct ». Rien quand la page vient d'une autre page d'Evoly ou d'une connexion, sans
 * campagne dans son adresse : la visite a commencé plus tôt, et un « direct » serait faux (RG-RGPD-08).
 * Les identifiants de clic publicitaire ne sont gardés que si `adsAllowed`.
 */
export function acquisitionFromVisit(input: {
  url: string;
  referrer: string;
  baseDomain: string;
  adsAllowed: boolean;
  now?: Date;
}): Acquisition | null {
  const url = new URL(input.url);
  const q = (k: string) => clip(url.searchParams.get(k));
  const ref = input.referrer ? hostOf(input.referrer) : null;
  const inside = !!ref && isOwn(ref, input.baseDomain);
  const external = inside ? null : ref;
  const clicked = CLICK_IDS.some((k) => q(k));
  const campaign = q("utm_source") ?? (clicked ? "google" : null);
  if (inside && !campaign) return null;
  const source = campaign ?? external ?? "direct";
  const medium =
    q("utm_medium") ??
    (clicked
      ? "cpc"
      : external
        ? /(^|\.)google\.|bing\.|duckduckgo\.|ecosia\.|qwant\./.test(external)
          ? "organic"
          : "referral"
        : "none");
  const a: Acquisition = {
    source,
    medium,
    campaign: q("utm_campaign"),
    term: q("utm_term"),
    content: q("utm_content"),
    referrer: external,
    landing: clip(url.pathname, 200) ?? "/",
    firstAt: (input.now ?? new Date()).toISOString(),
  };
  if (input.adsAllowed) {
    for (const k of CLICK_IDS) {
      const v = q(k);
      if (v) a[k] = v.replace(/[^\w-]/g, "").slice(0, 120);
    }
  }
  return a;
}

/** Source lue depuis le cookie : champs connus seulement, bornés (un cookie peut être falsifié). */
export function parseAcquisition(
  raw: string | null | undefined,
): Acquisition | null {
  if (!raw) return null;
  try {
    const a = cookieJson(raw) as Record<string, unknown>;
    const s = (k: string, n?: number) =>
      typeof a[k] === "string" ? clip(a[k] as string, n) : null;
    const source = s("source"),
      medium = s("medium");
    if (!source || !medium) return null;
    const out: Acquisition = {
      source,
      medium,
      campaign: s("campaign"),
      term: s("term"),
      content: s("content"),
      referrer: s("referrer"),
      landing: s("landing", 200) ?? "/",
      firstAt: s("firstAt", 40) ?? new Date(0).toISOString(),
    };
    for (const k of CLICK_IDS) {
      const v = s(k);
      if (v) out[k] = v.replace(/[^\w-]/g, "");
    }
    return out;
  } catch {
    return null;
  }
}

export const serializeAcquisition = (a: Acquisition) =>
  encodeURIComponent(JSON.stringify(a));

/** Sans consentement à la publicité, les identifiants de clic sont retirés (retrait du consentement compris). */
export function withoutClickIds(a: Acquisition): Acquisition {
  const { gclid: _g, gbraid: _b, wbraid: _w, ...rest } = a;
  return rest;
}

/** Domaine des cookies : tout evoly.me (site et application) ; aucun en local. */
export function cookieDomain(
  hostname: string,
  baseDomain: string,
): string | undefined {
  const base = baseDomain.split(":")[0]!.toLowerCase();
  const host = hostname.toLowerCase();
  if (base === "localhost" || host === "localhost" || /^[\d.]+$/.test(host))
    return undefined;
  return host === base || host.endsWith(`.${base}`) ? `.${base}` : undefined;
}

/** Événements confirmés par le serveur, transmis à la page suivante par un cookie de quelques minutes. */
export type TrackedEvent = "sign_up" | "organization_created";
export const parseEvents = (raw: string | null | undefined): TrackedEvent[] =>
  (raw ?? "")
    .split(/,|%2C/i)
    .filter(
      (e): e is TrackedEvent => e === "sign_up" || e === "organization_created",
    );

/**
 * Pages jamais mesurées, par aucun outil (RG-RGPD-04) : billetterie intégrée, scanner, back-office d'Evoly, pages des
 * acheteurs (espace participant, liste d'attente, alerte, désinscription, ambassadeur) et liens à jeton (invitation,
 * nouveau mot de passe, rappel de la création rapide, arrêt des rappels). Les billetteries des organisateurs sont sur
 * d'autres hôtes, où rien n'est chargé.
 */
const UNTRACKED = [
  "/integre",
  "/scanner",
  "/acces-scanner",
  "/admin",
  "/mon-espace",
  "/attente",
  "/alerte",
  "/desinscription",
  "/ambassadeur",
  "/invitations",
  "/reset-password",
  "/rappel",
  "/arret-rappels",
];
const under = (path: string, list: string[]) =>
  list.some((p) => path === p || path.startsWith(`${p}/`));
export const trackingAllowed = (path: string) => !under(path, UNTRACKED);

/** Espace organisateur : les noms et adresses des acheteurs s'y affichent, aucun texte de ces pages n'est transmis. */
export const privateArea = (path: string) => under(path, ["/o"]);

/** Sessions rejouées : jamais sur les réglages du compte ni la double authentification (code et secret affichés). */
export const replayAllowed = (path: string) =>
  trackingAllowed(path) && !under(path, ["/compte", "/2fa"]);

/** Chemin d'une page non mesurée réduit à sa rubrique : un jeton d'invitation ou de liste d'attente ne sort jamais. */
export const cleanPath = (path: string) =>
  trackingAllowed(path) ? path : `/${path.split("/")[1] ?? ""}`;

const RELATIVE = "http://relatif.invalid";
const CAMPAIGN = /^utm_[a-z]+$/;
/** Le site et l'application ; toute autre adresse en evoly.me est une billetterie, et dit le nom de l'événement. */
const INSIDE = /^(?:(?:www|app)\.)?evoly\.me$|^localhost$/i;
const cleanHost = (host: string) =>
  /\.evoly\.me$/i.test(host) && !INSIDE.test(host) ? "*.evoly.me" : host;
/**
 * Adresse transmise à la mesure : paramètres de campagne (utm_*) seulement, sans ancre ; jamais une adresse e-mail,
 * une recherche ni un jeton. Hors du site et de l'application, le site seul, « *.evoly.me » pour une billetterie. Lien
 * d'un autre type (mailto:, tel:) : son type seul.
 */
export function cleanUrl(raw: string, kept = CAMPAIGN): string {
  if (!raw) return raw;
  let u: URL;
  try {
    u = new URL(raw, RELATIVE);
  } catch {
    return "";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return u.protocol;
  if (u.origin !== RELATIVE && !INSIDE.test(u.hostname)) {
    const host = cleanHost(u.hostname);
    return host === u.hostname ? `${u.origin}/` : `https://${host}/`;
  }
  u.search = new URLSearchParams(
    [...u.searchParams].filter(([k]) => kept.test(k)),
  ).toString();
  u.hash = "";
  u.pathname = cleanPath(u.pathname);
  return u.origin === RELATIVE ? u.pathname + u.search : u.toString();
}

/** Ce que Google lit dans une adresse pour relier une visite à son annonce : la campagne et ses identifiants de clic. */
const GOOGLE_PARAMS =
  /^(utm_[a-z]+|gclid|gbraid|wbraid|dclid|gclsrc|gad_[a-z]+|_gl)$/;
/**
 * Adresses de la page et de la précédente données à Google Analytics et à Google Ads (gtag « set ») : sans elles, chaque
 * envoi porte l'adresse entière, avec l'adresse e-mail ou le nom de l'événement qu'elle contient.
 */
export const googlePage = (href: string, referrer: string) => ({
  page_location: cleanUrl(href, GOOGLE_PARAMS),
  ...(referrer && { page_referrer: cleanUrl(referrer, GOOGLE_PARAMS) }),
});

/**
 * Google relève lui-même l'adresse entière d'une page ouverte sans rechargement, et les mots d'une recherche. Il ne se
 * charge donc ni sur une recherche de l'espace organisateur (« ?q= », souvent le nom d'un acheteur), ni sur la connexion
 * qui y mène, ou qui mène à une page jamais mesurée (« ?next= », un lien d'invitation et son jeton).
 */
export function googleAllowed(path: string, search: string): boolean {
  const q = new URLSearchParams(search);
  if (!trackingAllowed(path) || (privateArea(path) && q.has("q"))) return false;
  const next = q.get("next");
  if (!next) return true;
  try {
    const to = new URL(next, RELATIVE);
    return googleAllowed(to.pathname, to.search);
  } catch {
    return false;
  }
}

/** Événement tel que PostHog le prépare dans le navigateur, avant l'envoi. */
export interface CapturedEvent {
  event: string;
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
}

const URL_KEY = /url|referrer|pathname|href/i;
const HOST_KEY = /referring_domain$/i;
const KEPT_ATTRS = new Set(["class", "id", "href", "type", "role", "name"]);
/** Texte d'un élément cliqué ou attribut parlant (aria-label, title, alt, data-…) : retirés dans l'espace organisateur. */
const isText = (k: string) =>
  k === "$el_text" ||
  k === "text" ||
  (k.startsWith("attr__") && !KEPT_ATTRS.has(k.slice(6)));
const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object";
/** Un objet simple ou une liste : ni un élément de la page ni un objet du navigateur, qui en contiennent d'autres sans fin. */
const isPlain = (v: unknown): v is Record<string, unknown> =>
  Array.isArray(v) ||
  (isRecord(v) && Object.getPrototypeOf(v) === Object.prototype);

/** Les adresses d'un lot de propriétés, jusque dans les objets qu'il contient (les mesures de vitesse, par exemple). */
function cleanUrls(bag: Record<string, unknown>) {
  for (const [k, v] of Object.entries(bag)) {
    if (typeof v === "string") {
      if (URL_KEY.test(k)) bag[k] = cleanUrl(v);
      else if (HOST_KEY.test(k)) bag[k] = cleanHost(v);
    } else if (isPlain(v) && k !== "$snapshot_data") cleanUrls(v);
  }
}

/** Cartes de chaleur : les points y sont rangés sous l'adresse de leur page. */
function scrubHeatmap(p: Record<string, unknown>) {
  if (!isRecord(p.$heatmap_data)) return;
  const pages: Record<string, unknown[]> = {};
  for (const [url, points] of Object.entries(p.$heatmap_data))
    if (Array.isArray(points)) (pages[cleanUrl(url)] ??= []).push(...points);
  p.$heatmap_data = pages;
}

function scrubElements(p: Record<string, unknown>, hide: boolean) {
  if (hide) {
    delete p.$el_text;
    delete p.title;
  }
  if (Array.isArray(p.$elements))
    for (const el of p.$elements)
      if (isRecord(el)) {
        cleanUrls(el);
        if (hide) for (const k of Object.keys(el)) if (isText(k)) delete el[k];
      }
  if (typeof p.$elements_chain === "string")
    p.$elements_chain = p.$elements_chain.replace(
      /([\w$-]+)="((?:[^"\\]|\\.)*)"/g,
      (pair, k: string, v: string) =>
        hide && isText(k)
          ? ""
          : URL_KEY.test(k)
            ? `${k}="${cleanUrl(v)}"`
            : pair,
    );
}

/** Adresse des pages dans les enregistrements de session (événements « meta » et « custom » de rrweb). */
function scrubSnapshots(p: Record<string, unknown>) {
  if (!Array.isArray(p.$snapshot_data)) return;
  for (const s of p.$snapshot_data) {
    if (!isRecord(s) || !isRecord(s.data)) continue;
    if (typeof s.data.href === "string") s.data.href = cleanUrl(s.data.href);
    if (isRecord(s.data.payload)) cleanUrls(s.data.payload);
  }
}

const stars = (text: string) => text.replace(/\S/g, "*");
const EMAIL = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]+/g;
/**
 * Texte d'une session rejouée : rien de lisible dans l'espace organisateur, ni là où aucune session ne s'enregistre, si
 * l'une d'elles y arrivait ; jamais une adresse e-mail ailleurs.
 */
export const replayText = (text: string, path: string) =>
  privateArea(path) || !replayAllowed(path)
    ? stars(text)
    : text.replace(EMAIL, stars);

/** Attributs qui disent un texte (un nom, une adresse) sans l'afficher : une session rejouée s'en passe. */
const SPOKEN = new Set([
  "aria-label",
  "aria-description",
  "aria-valuetext",
  "title",
  "alt",
]);
/**
 * Attribut d'une session rejouée : les textes masqués, l'adresse d'un lien ou d'un formulaire nettoyée, l'aperçu d'un
 * e-mail (une page entière dans un attribut) laissé vide.
 */
export function replayAttribute(name: string, value: string, tag: string) {
  if (SPOKEN.has(name)) return stars(value);
  if (name === "srcdoc") return "";
  const link =
    (name === "href" && /^(a|area)$/i.test(tag)) ||
    name === "action" ||
    name === "formaction";
  return link ? cleanUrl(value) : value;
}

/**
 * Dernier contrôle de chaque événement avant son envoi à PostHog (RG-RGPD-04) : rien depuis une page non mesurée ;
 * adresses réduites aux paramètres de campagne ; dans l'espace organisateur, aucun texte de la page.
 */
export function scrubEvent<T extends CapturedEvent>(
  e: T | null,
  path: string,
): T | null {
  if (!e || !trackingAllowed(path)) return null;
  for (const bag of [e.properties, e.$set, e.$set_once])
    if (bag) cleanUrls(bag);
  if (e.properties) {
    scrubElements(e.properties, privateArea(path));
    scrubSnapshots(e.properties);
    scrubHeatmap(e.properties);
  }
  return e;
}
