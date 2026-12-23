// Images d'exemple de la maquette (deuxième tour) : des photos imaginaires d'événements, dessinées en SVG puis
// converties en JPEG avec sharp (déjà présent dans le dépôt, avec Next.js). Aucune image téléchargée.
// Usage : node images.cjs <chemin de sharp> <dossier de sortie>
const path = require("path");
const fs = require("fs");

const sharp = require(process.argv[2]);
const SORTIE = process.argv[3];
fs.mkdirSync(SORTIE, { recursive: true });

// Hasard reproductible
function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (v) => v.toFixed(1);
const choix = (r, liste) => liste[Math.floor(r() * liste.length)];

function svg(w, h, defs, corps) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${corps}</svg>`;
}

const FLOUS = [2, 4, 8, 14, 24, 40]
  .map((s) => `<filter id="b${s}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`)
  .join("");
const VIGNETTE = `<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>`;

function bokeh(r, w, h, n, couleurs, rmin, rmax, omin, omax, flou, yMin = 0, yMax = 1) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = (yMin + r() * (yMax - yMin)) * h;
    const rr = rmin + r() * (rmax - rmin);
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="${choix(r, couleurs)}" fill-opacity="${(omin + r() * (omax - omin)).toFixed(2)}"/>`;
  }
  return `<g filter="url(#b${flou})">${s}</g>`;
}

// Une guirlande : une courbe qui pend, des ampoules régulières
function guirlande(x0, y0, x1, y1, creux, pas, taille) {
  const cx = (x0 + x1) / 2;
  const cy = Math.max(y0, y1) + creux;
  const pt = (t) => [
    (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
    (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1,
  ];
  const long = Math.hypot(x1 - x0, y1 - y0) + creux;
  const n = Math.max(3, Math.round(long / pas));
  let halos = "";
  let coeurs = "";
  for (let i = 1; i < n; i++) {
    const [x, y] = pt(i / n);
    halos += `<circle cx="${f(x)}" cy="${f(y + taille * 0.8)}" r="${f(taille * 4.2)}" fill="url(#ampoule)"/>`;
    coeurs += `<circle cx="${f(x)}" cy="${f(y + taille * 0.8)}" r="${f(taille)}" fill="#fff4cf"/>`;
  }
  const fil = `<path d="M${f(x0)} ${f(y0)}Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}" fill="none" stroke="#120703" stroke-opacity=".55" stroke-width="${f(taille * 0.35)}"/>`;
  return `${fil}<g>${halos}</g><g filter="url(#b2)">${coeurs}</g>`;
}

// Une corde qui pend, avec des fanions
function corde(x0, y0, x1, y1, creux, taille, couleurs, k = 0, fil = "#4a4f5c") {
  const cx = (x0 + x1) / 2;
  const cy = Math.max(y0, y1) + creux;
  const pt = (t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
  let s = `<path d="M${f(x0)} ${f(y0)}Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}" fill="none" stroke="${fil}" stroke-width="${f(Math.max(1.5, taille * 0.06))}"/>`;
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (taille * 1.3));
  for (let i = 1; i < n; i++) {
    const [x, y] = pt(i / n);
    s += `<path d="M${f(x - taille / 2)} ${f(y)}h${f(taille)}l${f(-taille / 2)} ${f(taille * 1.15)}z" fill="${couleurs[(i + k) % couleurs.length]}"/>`;
  }
  return s;
}

const COBALT = "#2346b8";
const COBALT_FONCE = "#16296e";
const JAUNE_PAPIER = "#f2c94c";

// Un accordéon de face : à gauche la caisse des basses (boutons), au centre le soufflet plissé, à droite le clavier
function accordeon(x, y, s) {
  const h = s * 0.9, bas = x, lb = s * 0.3, x0 = x + lb, x1 = x + s * 0.86, ld = s * 0.34;
  let a = `<rect x="${f(bas)}" y="${f(y)}" width="${f(lb)}" height="${f(h)}" rx="${f(s * 0.03)}" fill="#1d2029"/>`;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++)
    a += `<circle cx="${f(bas + lb * (0.3 + i * 0.4))}" cy="${f(y + h * (0.15 + j * 0.14))}" r="${f(s * 0.022)}" fill="#f4f4f6"/>`;
  a += `<path d="M${f(bas + lb * 0.12)} ${f(y - s * 0.04)}V${f(y + h + s * 0.04)}" stroke="#d9a441" stroke-width="${f(s * 0.03)}" stroke-linecap="round"/>`;
  const n = 10, pas = (x1 - x0) / n, creux = s * 0.035;
  for (let i = 0; i < n; i++) {
    const xa = x0 + pas * i;
    const pli = `M${f(xa)} ${f(y)}L${f(xa + pas / 2)} ${f(y + creux)}L${f(xa + pas)} ${f(y)}V${f(y + h)}L${f(xa + pas / 2)} ${f(y + h - creux)}L${f(xa)} ${f(y + h)}z`;
    a += `<path d="${pli}" fill="${i % 2 ? "#1d3592" : COBALT}"/>`;
    a += `<path d="M${f(xa)} ${f(y)}V${f(y + h)}" stroke="#ffffff" stroke-opacity=".55" stroke-width="${f(s * 0.008)}"/>`;
  }
  a += `<rect x="${f(x1)}" y="${f(y)}" width="${f(ld)}" height="${f(h)}" rx="${f(s * 0.03)}" fill="#1d2029"/>`;
  const kx = x1 + ld * 0.12, kl = ld * 0.5, nk = 14;
  a += `<rect x="${f(kx)}" y="${f(y + h * 0.05)}" width="${f(kl)}" height="${f(h * 0.9)}" fill="#f4f4f6"/>`;
  for (let k = 1; k < nk; k++) {
    const ky = y + h * 0.05 + (h * 0.9 * k) / nk;
    a += `<path d="M${f(kx)} ${f(ky)}h${f(kl)}" stroke="#9aa0ab" stroke-width="${f(s * 0.004)}"/>`;
    if (![3, 7, 10, 14].includes(k)) a += `<rect x="${f(kx + kl * 0.45)}" y="${f(ky - h * 0.018)}" width="${f(kl * 0.55)}" height="${f(h * 0.036)}" fill="#1d2029"/>`;
  }
  return a;
}

// ---------- Bal folk des Rois : la salle des fêtes de Wépion avant le bal ----------
function bal(w, h) {
  const defs =
    `<linearGradient id="mur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dde2ea"/><stop offset="1" stop-color="#eef1f5"/></linearGradient>` +
    `<linearGradient id="vitre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18233f"/><stop offset="1" stop-color="#2e4270"/></linearGradient>` +
    `<linearGradient id="sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ad967a"/><stop offset="1" stop-color="#cdb898"/></linearGradient>` +
    `<radialGradient id="lampe" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`;
  const hz = h * 0.6;
  let c = `<rect width="${w}" height="${f(hz)}" fill="url(#mur)"/>`;
  for (let i = 0; i < 4; i++) {
    const lw = w * 0.11, x = w * (0.09 + i * 0.22), top = h * 0.16, bas = hz - h * 0.09;
    c += `<path d="M${f(x)} ${f(bas)}V${f(top + lw / 2)}A${f(lw / 2)} ${f(lw / 2)} 0 0 1 ${f(x + lw)} ${f(top + lw / 2)}V${f(bas)}z" fill="url(#vitre)" stroke="#f7f8fa" stroke-width="12"/>`;
    c += `<path d="M${f(x + lw / 2)} ${f(top)}V${f(bas)}M${f(x)} ${f(top + (bas - top) * 0.58)}H${f(x + lw)}" stroke="#f7f8fa" stroke-width="7"/>`;
  }
  c += `<rect y="${f(hz - h * 0.03)}" width="${w}" height="${f(h * 0.03)}" fill="#c6ccd6"/>`;
  c += `<rect y="${f(hz)}" width="${w}" height="${f(h - hz)}" fill="url(#sol)"/>`;
  let lames = "";
  const vx = w * 0.5, vy = h * 0.18;
  for (let i = -16; i <= 16; i++) {
    const xb = vx + i * w * 0.07;
    const xh = vx + (xb - vx) * ((hz - vy) / (h - vy));
    lames += `<path d="M${f(xh)} ${f(hz)}L${f(xb)} ${f(h)}"/>`;
  }
  c += `<g stroke="#957c5e" stroke-width="2.5" stroke-opacity=".5">${lames}</g>`;
  // L'estrade des musiciens, à droite : un accordéon sur une chaise, un pied de micro
  const ex = w * 0.62, ey = hz + h * 0.04;
  c += `<path d="M${f(ex)} ${f(ey)}H${f(w)}V${f(ey + h * 0.09)}H${f(ex - w * 0.03)}z" fill="#2b303b"/>`;
  c += `<path d="M${f(ex)} ${f(ey)}H${f(w)}V${f(ey - h * 0.02)}H${f(ex + w * 0.01)}z" fill="#3a404c"/>`;
  c += `<path d="M${f(w * 0.76)} ${f(ey - h * 0.02)}v${f(-h * 0.11)}M${f(w * 0.84)} ${f(ey - h * 0.02)}v${f(-h * 0.11)}M${f(w * 0.755)} ${f(ey - h * 0.13)}h${f(w * 0.09)}M${f(w * 0.84)} ${f(ey - h * 0.13)}v${f(-h * 0.12)}" stroke="#1d2029" stroke-width="7" stroke-linecap="round"/>`;
  c += accordeon(w * 0.745, ey - h * 0.235, w * 0.085);
  c += `<path d="M${f(w * 0.92)} ${f(ey - h * 0.02)}l${f(-w * 0.015)} ${f(-h * 0.01)}M${f(w * 0.92)} ${f(ey - h * 0.02)}l${f(w * 0.015)} ${f(-h * 0.01)}M${f(w * 0.92)} ${f(ey - h * 0.02)}V${f(ey - h * 0.27)}l${f(-w * 0.03)} ${f(-h * 0.03)}" stroke="#1d2029" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  // Les lampes suspendues
  for (let i = 0; i < 4; i++) {
    const x = w * (0.15 + i * 0.23);
    c += `<path d="M${f(x)} 0V${f(h * 0.3)}" stroke="#4a4f5c" stroke-width="3"/><path d="M${f(x - w * 0.025)} ${f(h * 0.34)}L${f(x - w * 0.012)} ${f(h * 0.3)}H${f(x + w * 0.012)}L${f(x + w * 0.025)} ${f(h * 0.34)}z" fill="#1d2029"/>`;
    c += `<ellipse cx="${f(x)}" cy="${f(h * 0.34)}" rx="${f(w * 0.09)}" ry="${f(h * 0.2)}" fill="url(#lampe)"/>`;
  }
  const fanions = ["#ffffff", COBALT, JAUNE_PAPIER, COBALT];
  c += corde(-20, h * 0.05, w + 20, h * 0.09, h * 0.12, w * 0.032, fanions, 0);
  c += corde(-20, h * 0.2, w + 20, h * 0.15, h * 0.1, w * 0.026, fanions, 2);
  return svg(w, h, defs, c);
}

// ---------- L'accordéon sur l'estrade, devant le rideau ----------
function balMusiciens(w, h) {
  let plis = "";
  for (let i = 0; i < 12; i++)
    plis += `<rect x="${f((w / 12) * i)}" width="${f(w / 12)}" height="${f(h * 0.7)}" fill="${i % 2 ? "#151b33" : "#1d2649"}"/>`;
  let c = plis + `<rect y="${f(h * 0.7)}" width="${w}" height="${f(h * 0.3)}" fill="#2b303b"/>`;
  c += `<path d="M${f(w * 0.24)} ${f(h * 0.92)}V${f(h * 0.62)}H${f(w * 0.76)}V${f(h * 0.92)}M${f(w * 0.7)} ${f(h * 0.62)}V${f(h * 0.3)}" stroke="#121216" stroke-width="18" stroke-linecap="round" fill="none"/>`;
  c += accordeon(w * 0.2, h * 0.3, w * 0.5);
  return svg(w, h, "", c);
}

// ---------- La galette des Rois et sa couronne, sur la nappe ----------
function balGalette(w, h) {
  const defs =
    `<pattern id="vichy" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#ffffff"/><rect width="30" height="60" fill="${COBALT}" fill-opacity=".55"/><rect width="60" height="30" fill="${COBALT}" fill-opacity=".55"/></pattern>` +
    `<radialGradient id="pate" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#e2b46a"/><stop offset="1" stop-color="#b88541"/></radialGradient>`;
  let c = `<rect width="${w}" height="${h}" fill="url(#vichy)"/>`;
  const cx = w * 0.46, cy = h * 0.5, R = w * 0.3;
  c += `<circle cx="${f(cx + 8)}" cy="${f(cy + 12)}" r="${f(R * 1.18)}" fill="#000" fill-opacity=".12"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 1.18)}" fill="#ffffff"/>`;
  c += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R)}" fill="url(#pate)"/>`;
  let rayures = "";
  for (let i = -6; i <= 6; i++) {
    rayures += `<path d="M${f(cx - R + i * R * 0.22)} ${f(cy - R)}l${f(R * 1.2)} ${f(R * 2)}"/><path d="M${f(cx + R + i * R * 0.22)} ${f(cy - R)}l${f(-R * 1.2)} ${f(R * 2)}"/>`;
  }
  c += `<clipPath id="g"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.9)}"/></clipPath><g clip-path="url(#g)" stroke="#9a6a2c" stroke-width="4" stroke-opacity=".5">${rayures}</g>`;
  c += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.92)}" fill="none" stroke="#a8742f" stroke-width="6" stroke-opacity=".5"/>`;
  const kx = w * 0.62, ky = h * 0.06, kl = w * 0.34, kh = h * 0.2;
  c += `<path d="M${f(kx)} ${f(ky + kh)}V${f(ky + kh * 0.3)}L${f(kx + kl * 0.17)} ${f(ky + kh * 0.62)}L${f(kx + kl * 0.33)} ${f(ky)}L${f(kx + kl * 0.5)} ${f(ky + kh * 0.62)}L${f(kx + kl * 0.67)} ${f(ky)}L${f(kx + kl * 0.83)} ${f(ky + kh * 0.62)}L${f(kx + kl)} ${f(ky + kh * 0.3)}V${f(ky + kh)}z" fill="${JAUNE_PAPIER}" transform="rotate(14 ${f(kx + kl / 2)} ${f(ky + kh / 2)})"/>`;
  return svg(w, h, defs, c);
}

// ---------- Nuit électrique : La Halle, une ancienne usine, le mur de lumière jaune ----------
function nuit(w, h, graine) {
  const r = hasard(graine);
  const defs =
    FLOUS +
    `<linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11151e"/><stop offset="1" stop-color="#232a38"/></linearGradient>` +
    `<linearGradient id="faisceau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".32"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`;
  let c = `<rect width="${w}" height="${h}" fill="url(#fd)"/>`;
  let charpente = `<path d="M0 ${f(h * 0.06)}H${w}M0 ${f(h * 0.2)}H${w}"/>`;
  for (let i = 0; i < 10; i++) {
    const x0 = (w / 10) * i;
    charpente += `<path d="M${f(x0)} ${f(h * 0.06)}L${f(x0 + w / 20)} ${f(h * 0.2)}L${f(x0 + w / 10)} ${f(h * 0.06)}"/>`;
  }
  c += `<g stroke="#3a4458" stroke-width="7" fill="none">${charpente}</g>`;
  const mx = w * 0.27, my = h * 0.3, ml = w * 0.46, mh = h * 0.3;
  c += `<ellipse cx="${f(w / 2)}" cy="${f(my + mh * 0.6)}" rx="${f(w * 0.36)}" ry="${f(h * 0.26)}" fill="#ffe14d" fill-opacity=".16" filter="url(#b40)"/>`;
  c += `<rect x="${f(mx)}" y="${f(my)}" width="${f(ml)}" height="${f(mh)}" fill="#0b0e14"/>`;
  let barres = "";
  for (let j = 0; j < 9; j++) {
    const l = ml * (0.25 + r() * 0.7);
    barres += `<rect x="${f(mx + (ml - l) / 2)}" y="${f(my + mh * (0.08 + j * 0.1))}" width="${f(l)}" height="${f(mh * 0.055)}" fill="#ffe14d" fill-opacity="${(0.55 + r() * 0.45).toFixed(2)}"/>`;
  }
  c += barres;
  c += `<polygon points="${f(w * 0.08)},0 ${f(w * 0.11)},0 ${f(w * 0.62)},${h} ${f(w * 0.4)},${h}" fill="url(#faisceau)"/>`;
  c += `<polygon points="${f(w * 0.89)},0 ${f(w * 0.92)},0 ${f(w * 0.6)},${h} ${f(w * 0.38)},${h}" fill="url(#faisceau)"/>`;
  let foule = `<rect x="0" y="${f(h * 0.9)}" width="${w}" height="${f(h * 0.1)}"/>`;
  let bras = "";
  let x = -20;
  while (x < w + 20) {
    const t = w * (0.017 + r() * 0.011);
    const y = h * (0.83 + r() * 0.06);
    foule += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(t)}"/><rect x="${f(x - t * 2)}" y="${f(y + t * 0.9)}" width="${f(t * 4)}" height="${f(h)}" rx="${f(t * 1.6)}"/>`;
    if (r() < 0.22) bras += `<path d="M${f(x + t * 1.4)} ${f(y + t * 1.4)}l${f(t * 0.8)} ${f(-t * 3.4)}"/>`;
    x += w * (0.03 + r() * 0.025);
  }
  c += `<g fill="#07090e">${foule}</g><g stroke="#07090e" stroke-width="${f(w * 0.011)}" stroke-linecap="round">${bras}</g>`;
  return svg(w, h, defs, c);
}

// ---------- Gala des sciences : le château à la tombée du jour ----------
function gala(w, h, graine) {
  const r = hasard(graine);
  const defs =
    `<linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f5c93"/><stop offset=".55" stop-color="#8fa6cc"/><stop offset="1" stop-color="#d6dce8"/></linearGradient>`;
  let c = `<rect width="${w}" height="${h}" fill="url(#ciel)"/>`;
  let arbres = "";
  for (let i = 0; i < 26; i++) {
    const cote = i % 2 ? 0.02 + r() * 0.2 : 0.78 + r() * 0.2;
    arbres += `<ellipse cx="${f(w * cote)}" cy="${f(h * (0.5 + r() * 0.12))}" rx="${f(w * (0.04 + r() * 0.04))}" ry="${f(h * (0.12 + r() * 0.08))}"/>`;
  }
  c += `<g fill="#1f2b36">${arbres}</g>`;
  const x0 = w * 0.22, x1 = w * 0.78, y0 = h * 0.36, y1 = h * 0.76;
  c += `<path d="M${f(x0 - w * 0.01)} ${f(y0)}L${f(x0 + w * 0.04)} ${f(h * 0.24)}H${f(x1 - w * 0.04)}L${f(x1 + w * 0.01)} ${f(y0)}z" fill="#3d4553"/>`;
  c += `<rect x="${f(x0)}" y="${f(y0)}" width="${f(x1 - x0)}" height="${f(y1 - y0)}" fill="#c9c5be"/>`;
  c += `<path d="M${f(w * 0.43)} ${f(y0)}L${f(w * 0.5)} ${f(h * 0.17)}L${f(w * 0.57)} ${f(y0)}z" fill="#d6d2cb" stroke="#3d4553" stroke-width="6"/>`;
  let fen = "";
  for (let rang = 0; rang < 2; rang++) {
    for (let i = 0; i < 9; i++) {
      if (rang === 1 && i === 4) continue;
      const fx = x0 + (x1 - x0) * (0.06 + i * 0.105), fy = y0 + (y1 - y0) * (0.12 + rang * 0.42);
      const allumee = r() < 0.8;
      fen += `<rect x="${f(fx)}" y="${f(fy)}" width="${f((x1 - x0) * 0.05)}" height="${f((y1 - y0) * 0.26)}" fill="${allumee ? "#ffd98a" : "#59606e"}"/>`;
    }
  }
  c += fen;
  const px = w * 0.5, pl = (x1 - x0) * 0.07;
  c += `<path d="M${f(px - pl)} ${f(y1)}V${f(y1 - (y1 - y0) * 0.3)}A${f(pl)} ${f(pl)} 0 0 1 ${f(px + pl)} ${f(y1 - (y1 - y0) * 0.3)}V${f(y1)}z" fill="#ffd98a"/>`;
  let marches = "";
  for (let i = 0; i < 5; i++) {
    const lm = (x1 - x0) * (0.2 + i * 0.05);
    marches += `<rect x="${f(px - lm / 2)}" y="${f(y1 + i * h * 0.014)}" width="${f(lm)}" height="${f(h * 0.014)}" fill="${i % 2 ? "#cfcbc4" : "#dcd8d1"}"/>`;
  }
  c += marches;
  c += `<rect y="${f(y1 + h * 0.07)}" width="${w}" height="${f(h)}" fill="#26332c"/>`;
  c += `<path d="M${f(px - pl * 0.8)} ${f(y1)}H${f(px + pl * 0.8)}L${f(px + pl * 2.2)} ${h}H${f(px - pl * 2.2)}z" fill="#7a1f3d"/>`;
  for (let i = 0; i < 4; i++) {
    const lx = i < 2 ? px - pl * (3 + i * 3) : px + pl * (3 + (i - 2) * 3);
    c += `<path d="M${f(lx)} ${f(h * 0.97)}V${f(h * 0.84)}" stroke="#1d2029" stroke-width="6"/><circle cx="${f(lx)}" cy="${f(h * 0.835)}" r="11" fill="#ffe7ad"/>`;
  }
  return svg(w, h, defs, c);
}

// ---------- Fête de la Saint-Jean : ciel clair, collines, fanions ----------
function quartier(w, h, graine) {
  const r = hasard(graine);
  const defs =
    FLOUS +
    `<linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecdf8"/><stop offset=".55" stop-color="#d9f0ff"/><stop offset="1" stop-color="#fff3d6"/></linearGradient>` +
    `<radialGradient id="soleil" cx=".82" cy=".16" r=".45"><stop offset="0" stop-color="#fffbe6"/><stop offset=".25" stop-color="#fff3b8" stop-opacity=".8"/><stop offset="1" stop-color="#fff3b8" stop-opacity="0"/></radialGradient>`;
  let c = `<rect width="${w}" height="${h}" fill="url(#ciel)"/><rect width="${w}" height="${h}" fill="url(#soleil)"/>`;
  let nuages = "";
  for (let i = 0; i < 5; i++) {
    const x = r() * w;
    const y = h * (0.08 + r() * 0.25);
    const s = w * (0.05 + r() * 0.05);
    nuages += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 2)}" ry="${f(s * 0.55)}"/><ellipse cx="${f(x - s * 0.6)}" cy="${f(y - s * 0.3)}" rx="${f(s)}" ry="${f(s * 0.6)}"/><ellipse cx="${f(x + s * 0.5)}" cy="${f(y - s * 0.4)}" rx="${f(s * 0.9)}" ry="${f(s * 0.7)}"/>`;
  }
  c += `<g fill="#ffffff" fill-opacity=".85" filter="url(#b4)">${nuages}</g>`;
  const colline = (y0, amp, col, g2) => {
    let d = `M0 ${f(h)}L0 ${f(y0)}`;
    for (let i = 0; i <= 8; i++) {
      const x = (i / 8) * w;
      const y = y0 + Math.sin(i * 1.3 + g2) * amp + Math.sin(i * 0.6 + g2 * 2) * amp * 0.6;
      d += `S${f(x - w / 16)} ${f(y)} ${f(x)} ${f(y)}`;
    }
    return `<path d="${d}L${w} ${f(h)}z" fill="${col}"/>`;
  };
  c += colline(h * 0.58, h * 0.04, "#9fd38a", 1.2) + colline(h * 0.68, h * 0.05, "#6db466", 2.7) + colline(h * 0.8, h * 0.04, "#3c8f50", 0.4);
  // Tentes blanches
  c += `<g fill="#ffffff"><path d="M${f(w * 0.18)} ${f(h * 0.7)}l${f(w * 0.07)} ${f(-h * 0.09)}l${f(w * 0.07)} ${f(h * 0.09)}z"/><path d="M${f(w * 0.62)} ${f(h * 0.74)}l${f(w * 0.06)} ${f(-h * 0.08)}l${f(w * 0.06)} ${f(h * 0.08)}z"/></g>`;
  c += `<g fill="#e7e2d6"><rect x="${f(w * 0.18)}" y="${f(h * 0.7)}" width="${f(w * 0.14)}" height="${f(h * 0.05)}"/><rect x="${f(w * 0.62)}" y="${f(h * 0.74)}" width="${f(w * 0.12)}" height="${f(h * 0.045)}"/></g>`;
  const fanions = ["#ff3d8b", "#ffd43b", "#3b6dff", "#1f7a4d", "#ff7b39", "#ffffff"];
  const corde = (x0, y0, x1, y1, creux, taille, k) => {
    const cx = (x0 + x1) / 2;
    const cy = Math.max(y0, y1) + creux;
    const pt = (t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    let s = `<path d="M${f(x0)} ${f(y0)}Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}" fill="none" stroke="#5b4a3a" stroke-width="${f(taille * 0.08)}"/>`;
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (taille * 1.25));
    for (let i = 1; i < n; i++) {
      const [x, y] = pt(i / n);
      s += `<path d="M${f(x - taille / 2)} ${f(y)}h${f(taille)}l${f(-taille / 2)} ${f(taille * 1.15)}z" fill="${fanions[(i + k) % fanions.length]}"/>`;
    }
    return s;
  };
  c += corde(-20, h * 0.1, w + 20, h * 0.04, h * 0.12, w * 0.035, 0);
  c += corde(-20, h * 0.3, w + 20, h * 0.34, h * 0.1, w * 0.026, 3);
  return svg(w, h, defs, c);
}

const IMAGES = [
  ["bal", () => bal(1600, 1000), 1600, 1000],
  ["bal-musiciens", () => balMusiciens(900, 900), 900, 900],
  ["bal-galette", () => balGalette(900, 900), 900, 900],
  ["nuit", () => nuit(1600, 1000, 5), 1600, 1000],
  ["gala", () => gala(1600, 1000, 9), 1600, 1000],
  ["quartier", () => quartier(1600, 1000, 3), 1600, 1000],
];

(async () => {
  for (const [nom, dessin] of IMAGES) {
    const s = dessin();
    const sortie = path.join(SORTIE, `${nom}.jpg`);
    await sharp(Buffer.from(s)).jpeg({ quality: 72, mozjpeg: true }).toFile(sortie);
    const t = fs.statSync(sortie).size;
    console.log(nom, Math.round(t / 1024), "Ko");
  }
})();
