// Les images d'aperçu des liens (Open Graph), une par langue : le haut de l'accueil de la langue à 1200 × 630, sans
// les liens de la barre du site ni la ligne sous la barre de création, dans static/og/<langue>.jpg. build.py les
// sert sous un nom tiré de leur contenu (une image changée a une nouvelle adresse : les réseaux la relisent).
//
// Usage, depuis la racine du dépôt, le site construit et servi en local :
//   python3 apps/web/build.py --apercu DOSSIER && python3 apps/web/tools/apercu.py DOSSIER 8081
//   node apps/web/tools/og.mjs [http://127.0.0.1:8081]
// puis reconstruire le site.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(join(WEB, "../app/package.json"))(
  "@playwright/test",
);
const BASE = (process.argv[2] || "http://127.0.0.1:8081").replace(/\/$/, "");
const LANGUES = ["fr", "en", "nl", "de", "es", "it", "pt"];
// Ce qui ne sert à rien dans un aperçu : les liens et boutons de la barre du site, la ligne sous la barre de création
const CACHER =
  ".nav-links, .nav-login, .nav-cta, .nav-menu, .hx-out { visibility: hidden !important; }";

// Le bandeau des cookies (tracking.js) n'est dans aucune maquette : un choix déjà fait (tout refusé) le garde fermé
const CHOIX = encodeURIComponent(
  JSON.stringify({
    v: 2,
    analytics: false,
    ads: false,
    at: "2026-12-22T00:00:00.000Z",
  }),
);

mkdirSync(join(WEB, "static/og"), { recursive: true });
const nav = await chromium.launch();
try {
  for (const lg of LANGUES) {
    const ctx = await nav.newContext({
      viewport: { width: 1200, height: 630 },
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const url = `${BASE}/${lg === "fr" ? "" : lg + "/"}`;
    await ctx.addCookies([{ name: "evoly_consent", value: CHOIX, url }]);
    const p = await ctx.newPage();
    const r = await p.goto(url, { waitUntil: "load" });
    if (!r || r.status() !== 200)
      throw new Error(`${url} : statut ${r && r.status()}`);
    await p.addStyleTag({ content: CACHER });
    await p.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((ok) => setTimeout(ok, 600));
    });
    const sortie = join(WEB, "static/og", `${lg}.jpg`);
    await p.screenshot({ path: sortie, type: "jpeg", quality: 88 });
    console.log(`${lg} : ${sortie}`);
    await ctx.close();
  }
} finally {
  await nav.close();
}
