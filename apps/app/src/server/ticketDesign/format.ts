import {
  formatDate,
  formatDayMonth,
  formatShortDate,
  type Locale,
} from "@evoly/i18n";

const INTL: Record<Locale, string> = {
  fr: "fr-BE",
  en: "en-GB",
  es: "es-ES",
  de: "de-DE",
  it: "it-IT",
  pt: "pt-PT",
  nl: "nl-BE",
};
const nb = "\u00a0";

/** Heure d'un billet : « 20 h », « 19 h 30 » en français (typographie de la charte), « 20:00 » ailleurs. */
export function ticketTime(date: Date, timeZone: string, locale: Locale) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  if (locale === "fr")
    return `${Number(h)}${nb}h${m === "00" ? "" : `${nb}${m}`}`;
  return new Intl.DateTimeFormat(INTL[locale], {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** En français : « 1er janvier », et une espace insécable entre le jour et le mois. */
const firstOfMonth = (text: string, locale: Locale) =>
  locale === "fr"
    ? text
        .replace(/(^|\s)1(\s)/, "$11er$2")
        .replace(/(\d|\d{1,2}er) (?=\p{L})/gu, `$1${nb}`)
    : text;

/** Date longue et heure : « Samedi 9 janvier 2027, 20 h », la majuscule en tête. */
export function ticketWhen(date: Date, timeZone: string, locale: Locale) {
  const day = new Intl.DateTimeFormat(INTL[locale], {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  const text = `${firstOfMonth(day, locale)}, ${ticketTime(date, timeZone, locale)}`;
  return text.charAt(0).toLocaleUpperCase(INTL[locale]) + text.slice(1);
}

/** Date seule, pour une date limite : « 2 janvier 2027 », « 1er mars 2027 ». */
export function ticketDate(date: Date, timeZone: string, locale: Locale) {
  return firstOfMonth(formatDate(date, timeZone, locale), locale);
}

/** En-tête du pass Apple : « 9 janv. », « 1er déc. ». */
export const ticketShortDate = formatShortDate;

/** Le jour en grand et le mois abrégé : « 9 », « janv. ». */
export const ticketDayMonth = formatDayMonth;
