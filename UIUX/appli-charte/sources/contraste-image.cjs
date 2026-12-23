// Contraste du texte posé sur une image : on cache le texte, on lit les pixels sous chaque texte, on garde le plus clair
// et le plus sombre. node contraste-image.cjs <url> <racine CSS> <réglages clé=valeur,...> <sélecteurs séparés par ;>
// Chemins de Playwright et de sharp dans les variables PW et SHARP.
const { chromium } = require(process.env.PW);
const sharp = require(process.env.SHARP);
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
(async () => {
  const [url, racine, reglages, sels] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await p.addInitScript(() => localStorage.clear());
  await p.goto(url + "#perso", { waitUntil: "networkidle" });
  for (const r of reglages.split(",").filter(Boolean)) {
    const [k, v] = r.split("=");
    await p.click(`#atelier fieldset[data-a="${k}"] [data-v="${v}"]`);
  }
  await p.waitForTimeout(300);
  const cache = `${racine} * { color: transparent !important; text-shadow: none !important; } ${racine} svg { visibility: hidden !important; }`;
  for (const sel of sels.split(";")) {
    const els = await p.$$(`${racine} ${sel}`);
    for (const el of els) {
      const info = await el.evaluate((e) => {
        const cs = getComputedStyle(e);
        return { c: cs.color.match(/[\d.]+/g).map(Number), t: (e.innerText || "").trim().slice(0, 24), fs: parseFloat(cs.fontSize) };
      });
      await p.evaluate((css) => { const s = document.createElement("style"); s.id = "cache-texte"; s.textContent = css; document.head.append(s); }, cache);
      const png = await el.screenshot();
      await p.evaluate(() => { const s = document.getElementById("cache-texte"); if (s) s.textContent = ""; if (s) s.id = ""; });
      const { data } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let hi = 0, lo = 1;
      for (let k = 0; k < data.length; k += 3) {
        const L = lum(data[k], data[k + 1], data[k + 2]);
        if (L > hi) hi = L;
        if (L < lo) lo = L;
      }
      const [r, g, bl, a = 1] = info.c;
      const sur = (Lbg) => ratio(a * lum(r, g, bl) + (1 - a) * Lbg, Lbg);
      console.log(`${sel} « ${info.t} » ${info.fs.toFixed(0)} px : ${sur(hi).toFixed(2)}:1 sur le plus clair, ${sur(lo).toFixed(2)}:1 sur le plus sombre`);
    }
  }
  await b.close();
})();
