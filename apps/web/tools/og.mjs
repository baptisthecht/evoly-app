// Les images d'aperçu des liens (Open Graph), une par langue, à 1200 × 630 (choix du porteur, 23 décembre 2026) : le logo,
// la promesse et sept billets ouverts en éventail, coupés par le bas. Le titre et le dessin des billets viennent de
// l'accueil de la langue ; leurs textes, du panneau de la connexion (`loginTickets` dans packages/i18n) : les deux
// éventails montrent les mêmes billets.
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
const BILLETS = {
  "-2": { cle: "electro", jour: 13 },
  "-1": { cle: "comedy", jour: 20 },
  0: { cle: "concert", jour: 9 },
  1: { cle: "festival", jour: 2 },
  2: { cle: "match", jour: 6 },
};
const STYLE = `
.og { --logo-anneau: #ff3d8b; position: fixed; inset: 0; z-index: 2147483647; overflow: hidden; background: #f4f4f6; color: #121216 }
.og > .logo { position: absolute; left: 50%; top: 36px; width: 192px; height: auto; aspect-ratio: 555.93 / 104.58; transform: translateX(-50%) }
.og > p { position: absolute; left: 50%; top: 203px; margin: 0; font: 400 90px/1 "Stack Sans Headline"; letter-spacing: -0.02em; text-align: center; white-space: pre; transform: translate(-50%, -50%) }
.og > div { position: absolute; left: 600px; top: 352px }
.og > div > div { position: absolute; left: -140px; top: 0; width: 280px; transform-origin: 50% 0; transform: translate(calc(var(--i) * 215px), calc(var(--i) * var(--i) * 8px)) rotate(calc(var(--i) * 7.5deg)) scale(1.44) }
.og .pz-ev { padding-bottom: 0.15em; margin-bottom: -0.15em }
.og .pz-f, .og > div > div:not([data-cle]) .pz > *, .og [data-cle="electro"] .pz-day span, .og [data-cle="match"] .pz-day span { visibility: hidden }`;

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
        for (const b of document.querySelectorAll(".h1-pz")) {
          const i = Number(b.style.getPropertyValue("--i"));
          const billet = document.createElement("div");
          billet.style.cssText = `--i: ${i}; z-index: ${9 - Math.abs(i)}`;
          billet.append(b.querySelector(".pzw").cloneNode(true));
          // les deux du bout ne montrent que leur couleur
          if (billets[i]) {
            const { cle, jour } = billets[i];
            billet.dataset.cle = cle;
            const poser = (ou, quoi) =>
              (billet.querySelector(ou).textContent = String(quoi));
            poser(".pz-org", textes[cle].letter);
            poser(".pz-org + span", textes[cle].org);
            poser(".pz-ev", textes[cle].event);
            poser(".pz-day b", jour);
            poser(".pz-day span", textes[cle].month);
          }
          eventail.append(billet);
        }
        document.body.append(og);
        // les aperçus carrés ne montrent que le milieu : le titre y tient en entier, dans chaque langue
        const large = titre.getBoundingClientRect().width;
        if (large > 616)
          titre.style.fontSize = `${Math.floor((90 * 616) / large)}px`;
        await new Promise((ok) => setTimeout(ok, 400));
        const textesDe = (ou) => [...og.querySelectorAll(`[data-cle] ${ou}`)];
        // un mot trop long pour son billet se couperait n'importe où (« Comedyavo nd ») : sans cette coupure, il dépasse
        for (const e of textesDe(".pz-ev")) e.style.overflowWrap = "normal";
        const trop = [...textesDe(".pz-org + span"), ...textesDe(".pz-ev")]
          .filter((e) => e.scrollWidth > e.clientWidth)
          .map((e) => e.textContent);
        for (const e of textesDe(".pz-ev")) e.style.overflowWrap = "";
        return trop;
      },
      { textes: loginTickets, billets: BILLETS },
    );
    if (coupes.length)
      throw new Error(
        `${lg} : texte coupé sur un billet : ${coupes.join(", ")}`,
      );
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
