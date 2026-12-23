// Les images d'aperçu des liens (Open Graph), une par langue, à 1200 × 630, d'après le croquis du porteur (23 décembre
// 2026) : le logo en haut à gauche, la promesse en bas à gauche, trois billets ouverts en éventail à droite, coupés par
// les bords. Le titre et le dessin des billets viennent de l'accueil de la langue ; leurs textes, du panneau de la
// connexion (`loginTickets` dans packages/i18n) : les deux éventails montrent les mêmes billets.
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
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = join(WEB, "../app/public/partage");
const VERSION = join(WEB, "../app/src/app/(auth)/shareVersion.ts");
const TEXTES = join(WEB, "../../packages/i18n/messages");
const { chromium } = createRequire(join(WEB, "../app/package.json"))(
  "@playwright/test",
);
const BASE = (process.argv[2] || "http://127.0.0.1:8081").replace(/\/$/, "");
const LANGUES = ["fr", "en", "nl", "de", "es", "it", "pt"];
// La place de chaque billet dans l'éventail (0 devant), et son jour, comme à la connexion (Eventail.tsx)
const BILLETS = [
  { cle: "spring", i: -1, jour: 20 },
  { cle: "park", i: 1, jour: 2 },
  { cle: "lights", i: 0, jour: 9 },
];
const STYLE = `
.og { --logo-anneau: #ff3d8b; position: fixed; inset: 0; z-index: 2147483647; overflow: hidden; background: #f4f4f6; color: #121216 }
.og > .logo { position: absolute; left: 64px; top: 64px; width: 226px; height: auto; aspect-ratio: 555.93 / 104.58 }
.og > p { position: absolute; left: 62px; margin: 0; font: 400 76px/1.04 "Stack Sans Headline"; letter-spacing: -0.02em; white-space: pre }
.og > div { position: absolute; left: 949px; top: 258px }
.og > div > div { position: absolute; left: -140px; top: 0; width: 280px; transform-origin: 50% 600px; transform: rotate(calc(var(--i) * 22deg)) }
.og > div > div > div { transform-origin: 50% 0; transform: scale(0.97) }`;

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
    const { loginTickets } = JSON.parse(
      readFileSync(join(TEXTES, `${lg}.json`), "utf8"),
    );
    const coupes = await p.evaluate(
      async ({ textes, billets }) => {
        await document.fonts.ready;
        const og = document.createElement("div");
        og.className = "og";
        og.innerHTML =
          '<svg class="logo"><use href="#logo" /></svg><p></p><div></div>';
        const [titre, eventail] = [
          og.querySelector("p"),
          og.querySelector("div"),
        ];
        titre.textContent = document.querySelector("h1").innerText.trim();
        for (const { cle, i, jour } of billets) {
          const t = textes[cle];
          const billet = document.createElement("div");
          billet.style.cssText = `--i: ${i}; z-index: ${9 - Math.abs(i)}`;
          const cadre = document.createElement("div");
          cadre.append(
            [...document.querySelectorAll(".h1-pz")]
              .find((b) => Number(b.style.getPropertyValue("--i")) === i)
              .querySelector(".pzw")
              .cloneNode(true),
          );
          const poser = (ou, quoi) =>
            (cadre.querySelector(ou).textContent = String(quoi));
          poser(".pz-org", t.letter);
          poser(".pz-org + span", t.org);
          poser(".pz-ev", t.event);
          poser(".pz-day b", jour);
          poser(".pz-day span", t.month);
          [t.date, t.venue, t.price, t.holder].forEach(
            (v, k) => (cadre.querySelectorAll(".pz-f b")[k].textContent = v),
          );
          billet.append(cadre);
          eventail.append(billet);
        }
        document.body.append(og);
        // le titre s'arrête avant les billets : il rétrécit dans les langues où il est plus long
        const large = titre.getBoundingClientRect().width;
        const corps = Math.min(76, Math.floor((76 * 520) / large));
        titre.style.fontSize = `${corps}px`;
        titre.style.bottom = `${64 - 0.17 * corps}px`; // sa dernière ligne à 64 px du bas, comme le logo du haut
        await new Promise((ok) => setTimeout(ok, 400));
        return [...og.querySelectorAll(".pz-f b, .pz-org + span")]
          .filter((b) => b.scrollWidth > b.clientWidth)
          .map((b) => b.textContent);
      },
      { textes: loginTickets, billets: BILLETS },
    );
    if (coupes.length)
      throw new Error(`${lg} : texte coupé sur un billet : ${coupes}`);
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
