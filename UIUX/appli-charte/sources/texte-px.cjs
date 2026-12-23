// Contraste d'un texte sur ce qu'il y a juste sous lui (boîte du texte seul, sans les coins du cadre) :
// node texte-px.cjs <url> <sélecteur> [thème]
const { chromium } = require(process.env.PW);
const sharp = require(process.env.SHARP);
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
(async () => {
  const [url, sel, theme] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await p.addInitScript((t) => { localStorage.clear(); if (t) localStorage.setItem("evoly-appli-charte", JSON.stringify({ theme: t })); }, theme || "");
  await p.goto(url, { waitUntil: "networkidle" });
  await p.addStyleTag({ content: "*, *::before, *::after { animation-play-state: paused !important; }" });
  const n = await p.$$eval(sel, (els) => els.length);
  for (let i = 0; i < n; i++) {
    const info = await p.evaluate(([sel, i]) => {
      const e = document.querySelectorAll(sel)[i];
      e.scrollIntoView({ block: "center" });
      const tn = [...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim());
      const rg = document.createRange(); rg.selectNodeContents(tn || e);
      const r = rg.getBoundingClientRect();
      const c = getComputedStyle(e).color.match(/[\d.]+/g).map(Number);
      e.dataset.cacheTexte = "1";
      const fr = e.closest(".frame-w, figure, .shot") || e.closest(".frame")?.parentElement;
      const k = fr ? (fr.querySelector(".frame-k")?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) : "";
      return { x: r.left, y: r.top, w: r.width, h: r.height, c, t: (tn || e).textContent.trim().slice(0, 20), k };
    }, [sel, i]);
    await p.addStyleTag({ content: '[data-cache-texte] { color: transparent !important; }' });
    const png = await p.screenshot({ clip: { x: info.x, y: info.y, width: Math.max(1, info.w), height: Math.max(1, info.h) } });
    await p.evaluate(([sel, i]) => delete document.querySelectorAll(sel)[i].dataset.cacheTexte, [sel, i]);
    const { data } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let hi = 0, lo = 1;
    for (let k = 0; k < data.length; k += 3) { const L = lum(data[k], data[k + 1], data[k + 2]); if (L > hi) hi = L; if (L < lo) lo = L; }
    const L = lum(info.c[0], info.c[1], info.c[2]);
    console.log(`[${info.k}] « ${info.t} » : ${ratio(L, hi).toFixed(2)}:1 sur le plus clair, ${ratio(L, lo).toFixed(2)}:1 sur le plus sombre`);
  }
  await b.close();
})();
