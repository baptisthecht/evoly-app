// Dessine le nuage de « + » du panneau de connexion A (fond D de la charte, forme 1, retenu le 16 décembre 2026 ;
// panneau A validé, provisoire, le 22 décembre 2026) : des « + » roses, grands au cœur, de plus en plus fins vers le
// bord, en deux moitiés (en damier) qui scintillent l'une après l'autre. Même calcul que la maquette
// (UIUX/appli-charte, sources/public.py, nuage_plus). Écrit quatre fichiers dans public/connexion : l'ordinateur et le
// téléphone, chacun en deux moitiés. Les « + » de même opacité partagent un tracé, pour des fichiers légers.
//
//   node apps/app/scripts/nuage-connexion.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const GALET = [
  [2, 0.09, 0.5],
  [3, 0.06, 2.3],
  [5, 0.025, 1.1],
];

const lisse = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const contour = (t) =>
  1 + GALET.reduce((s, [m, a, ph]) => s + a * Math.cos(m * t + ph), 0);
const f = (n) => n.toFixed(1);

/** Les deux moitiés du nuage : pour chacune, les tracés groupés par opacité. */
export function nuage(W, H, cx, cy, rx, ry, pas = 16) {
  const moities = [new Map(), new Map()];
  for (let j = 0; j <= Math.floor(H / pas); j++) {
    for (let i = 0; i <= Math.floor(W / pas); i++) {
      const x = i * pas + pas / 2;
      const y = j * pas + pas / 2;
      const u = (x - cx) / rx;
      const v = (y - cy) / ry;
      const q = Math.hypot(u, v) / contour(Math.atan2(v, u));
      const pp = 1 - lisse(0.38, 1.0, q);
      if (pp < 0.06) continue;
      const a = 1.4 + 2.6 * pp ** 1.1;
      const o = (0.3 + 0.7 * pp).toFixed(2);
      const d = `M${f(x - a)} ${f(y)}H${f(x + a)}M${f(x)} ${f(y - a)}V${f(y + a)}`;
      const m = moities[(i + j) % 2];
      m.set(o, (m.get(o) ?? "") + d);
    }
  }
  return moities;
}

function svg(W, H, groupes) {
  const traces = [...groupes]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([o, d]) => `<path stroke-opacity="${o}" d="${d}"/>`)
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<g fill="none" stroke="#ff3d8b" stroke-width="1.7" stroke-linecap="round">${traces}</g></svg>\n`
  );
}

const FORMATS = {
  // le panneau de 37,5 rem à gauche de la connexion, sur un écran d'ordinateur
  ordinateur: [600, 760, 380, 250, 300, 250],
  // le bandeau du haut, au téléphone
  telephone: [390, 360, 270, 120, 230, 200],
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dossier = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "public",
    "connexion",
  );
  mkdirSync(dossier, { recursive: true });
  for (const [nom, [W, H, cx, cy, rx, ry]] of Object.entries(FORMATS)) {
    nuage(W, H, cx, cy, rx, ry).forEach((groupes, k) =>
      writeFileSync(
        join(dossier, `nuage-${nom}-${k + 1}.svg`),
        svg(W, H, groupes),
      ),
    );
  }
}
