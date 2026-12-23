// Captures et mesures de la maquette, pour la relecture : chaque écran à sa taille réelle (zoom 1), de jour et de nuit,
// puis la page elle-même à 390 et 320 px de large. Usage : node releve.cjs <dossier de sortie> <adresse de la page servie>
const path = require("path");
const fs = require("fs");
const { chromium } = require(process.env.PW || "playwright");

const OUT = process.argv[2];
const URL = process.argv[3];
if (!URL) throw new Error("Usage : node releve.cjs <dossier de sortie> <adresse de la page servie>");
fs.mkdirSync(OUT, { recursive: true });

// Mesures faites dans la page, sur un cadre (valeurs en px CSS du cadre, zoom 1)
function mesurer(frame) {
  const S = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128];
  const HAUTEURS = [50, 42, 34];
  const fr = frame.getBoundingClientRect();
  const tel = frame.classList.contains("phone");
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
    if (r.bottom < fr.top || r.top > fr.bottom || r.right < fr.left || r.left > fr.right) return false;
    // Masqué par un parent qui coupe (overflow hidden) ?
    let p = el.parentElement;
    while (p && p !== frame.parentElement) {
      const pc = getComputedStyle(p);
      if (pc.overflow !== "visible" || pc.overflowY !== "visible") {
        const pr = p.getBoundingClientRect();
        if (r.top >= pr.bottom - 1 || r.bottom <= pr.top + 1 || r.left >= pr.right - 1 || r.right <= pr.left + 1) return false;
      }
      p = p.parentElement;
    }
    return true;
  };
  const nom = (el) => {
    const c = [...el.classList].slice(0, 3).join(".");
    const t = (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${el.tagName.toLowerCase()}${c ? "." + c : ""}${t ? ` « ${t} »` : ""}`;
  };
  const px = (v) => Math.round(parseFloat(v) * 100) / 100;
  const tous = [...frame.querySelectorAll("*")].filter(visible);
  const res = { commandes: [], rayons: {}, ecarts: [], marges: [], contraste: [], cibles: [], coupes: [], polices: {}, tailles: {}, alignement: [] };

  // 1. Hauteur des commandes
  for (const el of tous.filter((e) => e.matches(".btn, .chip, input:not([type=checkbox]):not([type=radio]), select, .input, .affix, .segmented"))) {
    const h = Math.round(el.getBoundingClientRect().height * 10) / 10;
    if (!HAUTEURS.includes(Math.round(h))) res.commandes.push({ el: nom(el), h });
  }
  // 2. Rayons
  for (const el of tous) {
    const r = getComputedStyle(el).borderTopLeftRadius;
    if (r && r !== "0px") {
      const k = r.includes("%") ? r : px(r) + "px";
      const cls = [...el.classList][0] || el.tagName.toLowerCase();
      res.rayons[k] = res.rayons[k] || {};
      res.rayons[k][cls] = (res.rayons[k][cls] || 0) + 1;
    }
  }
  // 3. Écarts des flex et grilles, marges intérieures
  for (const el of tous) {
    const cs = getComputedStyle(el);
    if (/flex|grid/.test(cs.display)) {
      for (const g of [cs.rowGap, cs.columnGap]) {
        if (g && g !== "normal" && !S.includes(Math.round(parseFloat(g)))) res.ecarts.push({ el: nom(el), gap: g });
      }
    }
    for (const k of ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"]) {
      const v = Math.round(parseFloat(cs[k]));
      if (v && !S.includes(v) && v !== 20) res.marges.push({ el: nom(el), [k]: cs[k] });
    }
  }
  // 4. Contraste du texte (fond uni seulement ; un fond en image ou dégradé est signalé à part)
  const rgba = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const mix = (h, b) => ({ r: h.r * h.a + b.r * (1 - h.a), g: h.g * h.a + b.g * (1 - h.a), b: h.b * h.a + b.b * (1 - h.a), a: 1 });
  const fond = (el) => {
    const couches = [];
    let e = el;
    while (e) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return { image: true };
      const c = rgba(cs.backgroundColor);
      if (c && c.a > 0) {
        couches.push(c);
        if (c.a >= 1) break;
      }
      e = e.parentElement;
    }
    let b = { r: 255, g: 255, b: 255, a: 1 };
    for (const c of couches.reverse()) b = mix(c, b);
    return { c: b };
  };
  for (const el of tous) {
    const texte = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!texte) continue;
    const cs = getComputedStyle(el);
    const f = fond(el);
    const taille = parseFloat(cs.fontSize);
    const poids = Number(cs.fontWeight);
    const fam = cs.fontFamily.split(",")[0].replace(/"/g, "").trim();
    res.polices[fam] = (res.polices[fam] || 0) + 1;
    res.tailles[taille + "px"] = (res.tailles[taille + "px"] || 0) + 1;
    if (f.image) continue;
    let c = rgba(cs.color);
    if (!c) continue;
    if (c.a < 1) c = mix(c, f.c);
    const L1 = lum(c), L2 = lum(f.c);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const grand = taille >= 24 || (taille >= 18.66 && poids >= 700);
    if (ratio < (grand ? 3 : 4.5)) res.contraste.push({ el: nom(el), ratio: Math.round(ratio * 100) / 100, taille, couleur: cs.color });
  }
  // 5. Cibles
  for (const el of tous.filter((e) => e.matches("a, button, input, select, [role=button], label.choice, .chip"))) {
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) res.cibles.push({ el: nom(el), w: Math.round(r.width), h: Math.round(r.height), sous: 24 });
    else if (tel && (r.height < 44 || r.width < 44) && el.matches("button, .btn, [role=button]")) res.cibles.push({ el: nom(el), w: Math.round(r.width), h: Math.round(r.height), sous: 44 });
  }
  // 6. Texte coupé ou qui sort du cadre
  for (const el of tous) {
    const cs = getComputedStyle(el);
    if ((cs.overflowX === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1 && el.innerText && el.innerText.trim())
      res.coupes.push({ el: nom(el), plein: el.scrollWidth, visible: el.clientWidth });
    const r = el.getBoundingClientRect();
    if (r.right > fr.right + 1 && cs.position !== "absolute" && cs.position !== "fixed") res.coupes.push({ el: nom(el), depasse: Math.round(r.right - fr.right) });
  }
  // 7. Alignement : bords gauches de texte et de commandes presque égaux (1 à 3 px d'écart)
  const bords = new Map();
  for (const el of tous) {
    const texte = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!texte && !el.matches(".btn, input, select, .chip, img, svg.ic, .org-mark, .avatar")) continue;
    const x = Math.round((el.getBoundingClientRect().left - fr.left) * 2) / 2;
    if (!bords.has(x)) bords.set(x, []);
    bords.get(x).push(nom(el));
  }
  const xs = [...bords.keys()].sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) {
    const d = xs[i] - xs[i - 1];
    if (d > 0 && d <= 3) res.alignement.push({ a: xs[i - 1], b: xs[i], ex_a: bords.get(xs[i - 1]).slice(0, 2), ex_b: bords.get(xs[i]).slice(0, 2) });
  }
  return res;
}

(async () => {
  const browser = await chromium.launch();
  const bilan = [];
  for (const theme of ["jour", "nuit"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.addInitScript((t) => {
      localStorage.setItem("evoly-appli-charte", JSON.stringify({ theme: t, org: "aucune", voir: "nouveau" }));
      localStorage.removeItem("evoly-appli-perso-3");
    }, theme);
    await page.goto(URL, { waitUntil: "networkidle" });
    await page.evaluate(async () => { await Promise.all([...document.fonts].map((f) => f.load().catch(() => null))); await document.fonts.ready; });
    // Taille réelle : zoom 1 pour chaque cadre (sauf ceux de l'atelier, capturés en bloc)
    await page.addStyleTag({ content: ".fit:not(.at-prev .fit) { overflow: visible !important; width: max-content !important; max-width: none !important; flex: none !important; } .fit:not(.at-prev .fit) > .frame { zoom: 1 !important; } .frames { flex-wrap: wrap !important; } .tune-b, #tune { display: none !important; }" });
    const n = await page.evaluate(() => {
      const fits = [...document.querySelectorAll(".fit")].filter((f) => !f.closest(".at-prev") && !f.closest(".ap-box, .tel-prev"));
      fits.forEach((f, i) => {
        const fr = f.querySelector(":scope > .frame");
        if (fr) fr.style.zoom = 1;
        f.dataset.releve = i;
      });
      return fits.length;
    });
    await page.waitForTimeout(300);
    for (let i = 0; i < n; i++) {
      const fit = page.locator(`.fit[data-releve="${i}"]`);
      const info = await fit.evaluate((f) => ({
        section: f.closest("section")?.id || "haut",
        titre: (f.querySelector(":scope > .frame-k")?.textContent || "").trim(),
      }));
      const slug = (info.titre || "ecran").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
      const nomFichier = `${info.section}-${String(i).padStart(2, "0")}-${slug}-${theme}.png`;
      const frame = fit.locator(":scope > .frame");
      await frame.screenshot({ path: path.join(OUT, nomFichier) });
      const m = await frame.evaluate(mesurer);
      bilan.push({ fichier: nomFichier, theme, ...info, ...m });
    }
    // L'atelier, tel qu'il s'affiche
    await page.locator("#atelier").screenshot({ path: path.join(OUT, `perso-atelier-${theme}.png`) });
    await ctx.close();
  }
  // La page elle-même au téléphone : débordements à 390 et 320 px, et le haut de chaque section à 390 px
  const page390 = [];
  for (const w of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: "networkidle" });
    await page.evaluate(async () => { await Promise.all([...document.fonts].map((f) => f.load().catch(() => null))); await document.fonts.ready; });
    const deb = await page.evaluate(() => {
      const W = window.innerWidth;
      const hors = [...document.querySelectorAll("body *")]
        .filter((e) => !e.closest(".frame") && e.getBoundingClientRect().right > W + 1 && getComputedStyle(e).position !== "fixed")
        .slice(0, 15)
        .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} (${Math.round(e.getBoundingClientRect().right)} px)`);
      return { largeur: W, defilement: document.documentElement.scrollWidth, hors };
    });
    page390.push(deb);
    if (w === 390) {
      const ids = await page.evaluate(() => [...document.querySelectorAll("main section[id]")].map((s) => s.id));
      for (const id of ids) {
        await page.locator(`section#${id}`).scrollIntoViewIfNeeded();
        await page.evaluate((i) => document.getElementById(i).scrollIntoView(), id);
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(OUT, `page-tel-${id}.png`) });
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(OUT, "page-tel-haut.png") });
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, "mesures.json"), JSON.stringify({ ecrans: bilan, page_au_telephone: page390 }, null, 1));
  // Résumé lisible
  let md = "# Mesures de la maquette\n\nValeurs en px CSS, chaque écran à sa taille réelle. Échelle des espacements : 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 (20 px : marge latérale du téléphone de la planche). Hauteurs des commandes : 50, 42, 34.\n\n";
  md += `## La page au téléphone\n\n${page390.map((d) => `- ${d.largeur} px : largeur de défilement ${d.defilement} px${d.hors.length ? ", hors cadre : " + d.hors.join(" ; ") : ""}`).join("\n")}\n\n`;
  for (const b of bilan) {
    md += `## ${b.fichier}\n\n${b.titre || "(sans titre)"}, section ${b.section}\n\n`;
    const l = (t, a, f) => (a.length ? `- ${t} (${a.length}) : ${a.slice(0, 12).map(f).join(" ; ")}\n` : "");
    md += l("Commandes hors 50/42/34", b.commandes, (x) => `${x.el} ${x.h}`);
    md += l("Contraste insuffisant", b.contraste, (x) => `${x.el} ${x.ratio}:1 (${x.taille} px, ${x.couleur})`);
    md += l("Cibles", b.cibles, (x) => `${x.el} ${x.w}×${x.h} (< ${x.sous})`);
    md += l("Écarts hors échelle", b.ecarts, (x) => `${x.el} ${x.gap}`);
    md += l("Marges hors échelle", b.marges, (x) => `${x.el} ${JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k]) => k !== "el")))}`);
    md += l("Texte coupé ou hors cadre", b.coupes, (x) => `${x.el} ${x.depasse !== undefined ? "dépasse de " + x.depasse : x.plein + " pour " + x.visible}`);
    md += l("Bords presque alignés (1 à 3 px)", b.alignement, (x) => `${x.a} et ${x.b} : ${x.ex_a.join(", ")} / ${x.ex_b.join(", ")}`);
    md += `- Rayons : ${Object.entries(b.rayons).map(([k, v]) => `${k} (${Object.keys(v).slice(0, 4).join(", ")})`).join(" ; ")}\n`;
    md += `- Polices : ${Object.keys(b.polices).join(", ")} ; tailles : ${Object.keys(b.tailles).join(", ")}\n\n`;
  }
  fs.writeFileSync(path.join(OUT, "mesures.md"), md);
  console.log("écrans :", bilan.length, "; page au téléphone :", JSON.stringify(page390));
})();
