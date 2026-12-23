import type { CSSProperties } from "react";

/**
 * Le scanner est toujours de nuit (maquette validée de l'application, « Le scanner, toujours de nuit ») : les rôles du
 * thème de nuit du socle, quel que soit le réglage de l'appareil. La classe `theme-nuit` (dans `scanScreen`) les pose
 * sur la racine de chaque écran du scanner ; ses classes les lisent sous leurs noms courts (`var(--scan-…)`).
 */
export const NIGHT = {
  "--scan-bg": "var(--surface)",
  "--scan-surface": "var(--surface-raised)",
  "--scan-surface-2": "var(--surface-2)",
  "--scan-line": "var(--line)",
  "--scan-ink": "var(--ink)",
  "--scan-ink-hover": "var(--ink-hover)",
  "--scan-soft": "var(--ink-muted)",
  "--scan-mute": "var(--ink-mute)",
  "--scan-ok": "var(--positive)",
  "--scan-warn": "var(--warning)",
  "--scan-ko": "var(--danger)",
  "--scan-on-state": "var(--on-state)",
} as CSSProperties;

/** Fond, texte et police de base d'un écran du scanner. */
export const scanScreen =
  "theme-nuit min-h-dvh bg-[var(--scan-bg)] font-sans text-[var(--scan-ink)] antialiased";

const base =
  "inline-flex min-h-[3.125rem] items-center justify-center gap-2 rounded-[1.125rem] px-6 py-2 text-center text-base leading-tight font-medium tracking-[-0.0125em] transition-[background-color,transform] duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--scan-ink)] disabled:cursor-not-allowed disabled:bg-[var(--scan-surface)] disabled:text-[var(--scan-mute)] disabled:active:scale-100";

/** Boutons de 50 px de la charte, de nuit : le principal en blanc cassé, le secondaire gris. */
export const scanBtn = {
  primary: `${base} bg-[var(--scan-ink)] text-[var(--scan-bg)] hover:bg-[var(--scan-ink-hover)]`,
  secondary: `${base} bg-[var(--scan-surface)] text-[var(--scan-ink)] hover:bg-[var(--scan-surface-2)]`,
};

/** Choix à deux ou trois positions (mode, caméra ou lecteur) : un fond gris, la position choisie plus claire. */
export const segmented =
  "inline-grid auto-cols-fr grid-flow-col gap-1 rounded-[0.75rem] bg-[var(--scan-surface)] p-1 text-sm font-medium";
export const segment = (on: boolean) =>
  `min-h-[2.125rem] rounded-[0.5625rem] px-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--scan-ink)] ${on ? "bg-[var(--scan-surface-2)] text-[var(--scan-ink)]" : "text-[var(--scan-soft)] hover:text-[var(--scan-ink)]"}`;

/** Champ de saisie de nuit (code court, recherche). */
export const scanField =
  "min-h-[3.125rem] min-w-0 rounded-[0.75rem] bg-[var(--scan-surface)] px-4 text-base text-[var(--scan-ink)] placeholder:text-[var(--scan-mute)] outline-none ring-1 ring-[var(--scan-line)] focus-visible:ring-2 focus-visible:ring-[var(--scan-ink)]";
