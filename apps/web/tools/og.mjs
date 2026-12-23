// Les images d'aperçu des liens (Open Graph), une par langue, à 1200 × 630 : le logo, la promesse et l'éventail de
// billets de l'accueil (choix du porteur, 23 décembre 2026 ; avant, une photo du haut de l'accueil, trop petite pour
// être lue dans un fil). Tout vient de l'accueil de la langue : son titre, et les billets de sa section Wallet. Le bas de
// l'image coupe les billets entre deux lignes, jamais dans un texte.
//
// Écrites dans static/og/<langue>.jpg, et copiées telles quelles dans l'app (apps/app/public/partage, RG-AUTH-14).
// build.py les sert sous un nom tiré de leur contenu : une image changée a une nouvelle adresse, les réseaux la
// relisent. Dans l'app, l'adresse porte la même empreinte (`shareVersion.ts`, écrit ici ; un test la vérifie).
//
// Usage, depuis la racine du dépôt, le site construit et servi en local :
//   python3 apps/web/build.py --apercu DOSSIER && python3 apps/web/tools/apercu.py DOSSIER 8081
//   node apps/web/tools/og.mjs [http://127.0.0.1:8081]
// puis reconstruire le site.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = join(WEB, "../app/public/partage");
const VERSION = join(WEB, "../app/src/app/(auth)/shareVersion.ts");
const { chromium } = createRequire(join(WEB, "../app/package.json"))(
  "@playwright/test",
);
const BASE = (process.argv[2] || "http://127.0.0.1:8081").replace(/\/$/, "");
const LANGUES = ["fr", "en", "nl", "de", "es", "it", "pt"];
// Le billet de devant se lit en entier : un nom court là où celui de l'accueil finit par des points de suspension
const ORGANISATEURS = {
  fr: ["D", "Cercle de droit"],
  es: ["D", "Club de Derecho"],
  it: ["D", "Circolo di Diritto"],
};
const STYLE = `
.og { --logo-anneau: #ff3d8b; position: fixed; inset: 0; z-index: 2147483647; overflow: hidden; background: #f4f4f6; color: #121216 }
.og > .logo { position: absolute; left: 50%; top: 50px; width: 216px; height: auto; aspect-ratio: 555.93 / 104.58; transform: translateX(-50%) }
.og > p { position: absolute; left: 50%; top: 120px; margin: 0; font: 400 82px/1 "Stack Sans Headline"; letter-spacing: -0.02em; white-space: nowrap; transform: translateX(-50%) }
.og > div { position: absolute; left: 600px; top: 266px }
.og > div > div { position: absolute; left: -140px; top: 0; width: 280px; transform-origin: 50% 0; transform: translate(calc(var(--i) * 222px), calc(var(--i) * var(--i) * 11px)) rotate(calc(var(--i) * 7.5deg)) scale(1.5) }`;

mkdirSync(join(WEB, "static/og"), { recursive: true });
mkdirSync(APP, { recursive: true });
const empreinte = createHash("sha256");
const nav = await chromium.launch();
try {
  for (const lg of LANGUES) {
    const ctx = await nav.newContext({
      viewport: { width: 1200, height: 630 },
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const url = `${BASE}/${lg === "fr" ? "" : lg + "/"}`;
    const p = await ctx.newPage();
    const r = await p.goto(url, { waitUntil: "load" });
    if (!r || r.status() !== 200)
      throw new Error(`${url} : statut ${r && r.status()}`);
    await p.addStyleTag({ content: STYLE });
    await p.evaluate(async (organisateur) => {
      await document.fonts.ready;
      const og = document.createElement("div");
      og.className = "og";
      og.innerHTML =
        '<svg class="logo"><use href="#logo" /></svg><p></p><div></div>';
      const [titre, eventail] = [
        og.querySelector("p"),
        og.querySelector("div"),
      ];
      titre.textContent = document
        .querySelector("h1")
        .innerText.replace(/\s*\n\s*/g, " ");
      for (const b of document.querySelectorAll(".h1-pz")) {
        const i = Number(b.style.getPropertyValue("--i"));
        const billet = document.createElement("div");
        billet.style.cssText = `--i: ${i}; z-index: ${9 - Math.abs(i)}`;
        billet.append(b.querySelector(".pzw").cloneNode(true));
        if (!i && organisateur)
          [...billet.querySelectorAll(".pz-org, .pz-org + span")].forEach(
            (e, k) => (e.textContent = organisateur[k]),
          );
        eventail.append(billet);
      }
      document.body.append(og);
      // une ligne dans chaque langue : le titre rétrécit s'il dépasse 1072 px
      const large = titre.getBoundingClientRect().width;
      if (large > 1072)
        titre.style.fontSize = `${Math.floor((82 * 1072) / large)}px`;
      await new Promise((ok) => setTimeout(ok, 400));
    }, ORGANISATEURS[lg]);
    const sortie = join(WEB, "static/og", `${lg}.jpg`);
    const image = await p.screenshot({ type: "jpeg", quality: 90 });
    writeFileSync(sortie, image);
    writeFileSync(join(APP, `${lg}.jpg`), image);
    empreinte.update(image);
    console.log(`${lg} : ${sortie}`);
    await ctx.close();
  }
  writeFileSync(
    VERSION,
    `/** L'empreinte des images d'aperçu des liens (public/partage), écrite par apps/web/tools/og.mjs. */\nexport const SHARE_VERSION = "${empreinte.digest("hex").slice(0, 10)}";\n`,
  );
} finally {
  await nav.close();
}
