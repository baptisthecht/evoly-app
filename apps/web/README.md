# Evoly - site vitrine (evoly.me)

Le nouveau site, codé à partir des maquettes validées (`UIUX/page-accueil.html`, `UIUX/fonctionnalites.html`, les
gabarits et les pages du 21 décembre 2026). Il reste sur sa branche jusqu'à ce que le porteur décide de le publier :
`ops/deploy.sh` reconstruit le site à chaque déploiement.

## Construire et voir

```
python3 apps/web/build.py                     # le site, dans apps/web/dist
python3 apps/web/build.py --apercu DOSSIER    # un aperçu (données personnelles des pages légales masquées)
python3 -I apps/web/tools/apercu.py DOSSIER   # le sert sur http://127.0.0.1:8081, comme Caddy en ligne
python3 -I apps/web/test_site.py              # les tests
```

Python 3.9 suffit (aucune dépendance). `dist/` n'est jamais supprimé, seulement mis à jour : Caddy le monte tel quel.

## Contenu du dossier

- `plan.py` : le plan du site (`docs/SEO.md`) : pages et adresses dans les 7 langues.
- `build.py` : assemble chaque page : tête (title, description, canonical, hreflang, Open Graph, JSON-LD), barre du
  site, contenu, pied de page à quatre colonnes, scripts. Chaque page reçoit dans un seul `<style>` les règles qu'elle
  peut utiliser (celles dont les classes et les identifiants se trouvent dans la page ou dans ses scripts) ; polices,
  images et scripts sont des fichiers nommés d'après leur contenu (`/fonts`, `/img`, `/js`).
- `sources/` : tiré des maquettes par `tools/importer.py`, sans rien changer à ce qui s'affiche :
  - `pages/<clé>.html` : le contenu de `<main>` de chaque page, en français ;
  - `styles/` : `base.css` (le système), `sections.css` et `sujets/<lettre>.css` (les sections de l'accueil),
    `liaison.css` (le départ vers la création), `pages.css` (le cadre des pages) et `pages/<famille>.css` ;
  - `scripts/` : `tete.js` (dans `<head>`), `commun.js`, `haut.js` (haut de page, calendrier), `sections/` (le système
    des sections et un fichier par sujet), `pages/<bloc>.js` (code propre à certaines pages), `liaison.js`,
    `clavier.js`, `barre.js` (la barre de création des pages) ;
  - `cadre/` : symboles, calendrier, fenêtre des couleurs, réglages du haut de page et des sections, et les barres et
    pieds de page des maquettes, qui servent de référence aux tests ;
  - `maquettes.json` : pour chaque page, sa maquette, son title, sa description, son JSON-LD et ce qu'elle charge.
- `static/` : icônes du nouveau logo (`UIUX/logos/final`), polices Stack Sans (`static/fonts/LISEZMOI.md`),
  `robots.txt`, `llms.txt`.
- `legal/*.md` : le texte des pages légales ; `legal.py` le rend dans le cadre des maquettes (haut, sommaire, texte,
  autres documents), avec l'éditeur masqué dans un aperçu. `python3 apps/web/legal.py`, encore lancé par
  `ops/deploy.sh`, ne fait plus rien : `build.py` construit les pages légales avec les autres.
- `tracking.js` : le bandeau de consentement et la mesure des visites (`docs/TRACKING.md`).
- `tools/seo.py` : le contrôle SEO (`docs/SEO.md`) ; `tools/og.mjs` : les images de partage.

## Reprendre une maquette

Une maquette modifiée et validée se réimporte : `python3 -I apps/web/tools/importer.py <dossier UIUX>`. L'outil
vérifie que chaque morceau (base, sections, sujets, scripts) se retrouve tel quel dans les maquettes et s'arrête
sinon. Chaque page se vérifie ensuite au pixel contre sa maquette, écran par écran, à 1440, 1366, 768 et 375 px :

```
python3 apps/web/build.py --apercu DOSSIER && python3 -I apps/web/tools/apercu.py DOSSIER
node apps/web/tools/pixels.mjs <dossier UIUX> http://127.0.0.1:8081/ <sortie> [clé…]
```

Pour chaque page et chaque largeur, l'outil donne le nombre de pixels qui diffèrent et la première ligne touchée,
à comparer au haut du pied de page ; chaque écran qui diffère est écrit dans `<sortie>` (maquette, site, différence).

## Liens vers l'app

`START` (le parcours de création rapide) et `LOGIN`, en haut de `build.py`. La barre de création, les boutons
« Créer mon événement » et le départ animé (`liaison.js`, `barre.js`) mènent à `START` avec ce qui est tapé.
