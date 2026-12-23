/**
 * Couleurs du design system pour les contextes sans CSS (dessin SVG, pass wallet, e-mails, données créées par le serveur), RG-UI-02.
 * Miroir exact des jetons de packages/ui/src/styles/tokens.css (--evoly-<nom>), vérifié par un test.
 */
export const PALETTE = {
  charbon: "#121216",
  creme: "#ffffff",
  blanc: "#ffffff",
  rose: "#ff3d8b",
  info: "#3b5bdb",
  catLilas: "#d9b8f0",
  catBleu: "#a9c4f2",
  planEntrance: "#55555f",
  seatBlocked: "#d0d0d7",
  planHatchDark: "#b4b4bd",
  planHatchLight: "#ececf0",
  scanChecked: "#1d4ed8",
  seatOutline: "#85858f",
  planScreen: "#44444c",
  planZone: "#f5f5f7",
  planZoneLine: "#d0d0d7",
  teaserViolet: "#c9b6ff",
  seatHeld: "#f5c38a",
  seatIn: "#1f8a55",
  planPitch: "#2f7a4f",
  planAltar: "#8a6d3b",
  planBar: "#e4e4e9",
  seatWarning: "#c2410c",
} as const;

export type PaletteColor = keyof typeof PALETTE;
