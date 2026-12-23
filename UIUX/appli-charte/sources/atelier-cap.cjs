// Capture de l'atelier d'une page donnée, après des clics sur des réglages : node atelier-cap.cjs <url> <png> [clé=valeur...]
const { chromium } = require(process.env.PW);
(async () => {
  const [url, out, ...reglages] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.addInitScript(() => localStorage.clear());
  await p.goto(url + "#perso", { waitUntil: "networkidle" });
  for (const r of reglages) { const [k, v] = r.split("="); await p.click(`#atelier fieldset[data-a="${k}"] [data-v="${v}"]`); }
  await p.waitForTimeout(400);
  const at = await p.$("#atelier");
  await at.screenshot({ path: out });
  await b.close();
})();
