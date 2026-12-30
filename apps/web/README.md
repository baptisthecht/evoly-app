# Evoly - site vitrine (evoly.me)

Le nouveau site, codé à partir des maquettes validées (`UIUX/page-accueil.html`, `UIUX/fonctionnalites.html`, les
gabarits et les pages du 21 décembre 2026). Il reste sur sa branche jusqu'à ce que le porteur décide de le publier :
`ops/deploy.sh` reconstruit le site à chaque déploiement.

## Construire et voir

```
python3 apps/web/build.py                     # le site, dans apps/web/dist
python3 apps/web/build.py --apercu DOSSIER    # un aperçu (données personnelles masquées : pages légales, À propos)
python3 -I apps/web/tools/apercu.py DOSSIER   # le sert sur http://127.0.0.1:8081, comme Caddy en ligne
python3 -I apps/web/test_site.py              # les tests
python3 apps/web/build.py --catalogue         # i18n/source.json : les textes français à traduire
python3 apps/web/build.py --langues fr        # le français seul (--pages accueil,tarifs : quelques pages)
python3 -I apps/web/tools/artefact.py DOSSIER # un aperçu aux liens relatifs, prêt pour un artefact claude.ai,
                                              # avec /start en démonstration (tools/demo-start.js)
python3 apps/web/build.py --apercu DOSSIER --site http://localhost:8081 --app http://localhost:3002
                                              # /start relié à l'app de développement (voir « La création rapide »)
```

Python 3.9 suffit (aucune dépendance). `dist/` n'est jamais supprimé, seulement mis à jour : Caddy le monte tel quel.

## Contenu du dossier

- `plan.py` : le plan du site (`docs/SEO.md`) : pages et adresses dans les 7 langues.
- `build.py` : assemble chaque page : tête (title, description, canonical, hreflang, Open Graph, JSON-LD), barre du
  site, contenu, pied de page à quatre colonnes, scripts. Chaque page reçoit dans un seul `<style>` les règles qu'elle
  peut utiliser (celles dont les classes et les identifiants se trouvent dans la page ou dans ses scripts) ; polices,
  images et scripts sont des fichiers nommés d'après leur contenu (`/fonts`, `/img`, `/js`). Un écart, une grille ou un
  déplacement en `rem` y devient `calc(…*var(--rem))`, que Safari réduit avec les écrans dessinés (`longueurs_reduites`) ;
  dans un script, l'écrire ainsi à la main. Sur Mac, le moteur de Safari garde en plus à 9 px les petits textes réduits par
  `zoom` : `scale` quand un texte doit tenir.
- `sources/` : tiré des maquettes par `tools/importer.py`, sans rien changer à ce qui s'affiche :
  - `pages/<clé>.html` : le contenu de `<main>` de chaque page, en français ;
  - `styles/` : `base.css` (le système), `sections.css` et `sujets/<lettre>.css` (les sections de l'accueil),
    `liaison.css` (le départ vers la création), `pages.css` (le cadre des pages) et `pages/<famille>.css` ;
  - `scripts/` : `tete.js` (dans `<head>`), `commun.js`, `haut.js` (haut de page, calendrier), `sections/` (le système
    des sections et un fichier par sujet), `pages/<bloc>.js` (code propre à certaines pages), `liaison.js`,
    `clavier.js`, `barre.js` (la barre de création des pages) ;
  - `cadre/` : symboles, calendrier, fenêtre des couleurs, réglages du haut de page et des sections, et les barres et
    pieds de page des maquettes, qui servent de référence aux tests ;
  - `start/corps.html`, `styles/start.css`, `scripts/start.js` et `scripts/start-tete.js` : la création rapide
    (`/start/`), tirée de `UIUX/creation-rapide-tour-2-1.html` (voir « La création rapide ») ;
  - `maquettes.json` : pour chaque page, sa maquette, son title, sa description, son JSON-LD et ce qu'elle charge.
- `static/` : icônes du nouveau logo (`UIUX/logos/final`), polices Stack Sans (`static/fonts/LISEZMOI.md`),
  `robots.txt`, `llms.txt`, le logo carré des données structurées (`logo.png`), les images d'aperçu des liens
  (`og/<langue>.jpg`) et la clé IndexNow (`<clé>.txt`).
- `sitemap.py` : le plan du site (`sitemap.xml`) et les liens hreflang des pages.
- `legal/*.md` : le texte des pages légales ; `legal.py` le rend dans le cadre des maquettes (haut, sommaire, texte,
  autres documents), avec l'éditeur masqué dans un aperçu. `python3 apps/web/legal.py`, encore lancé par
  `ops/deploy.sh`, ne fait plus rien : `build.py` construit les pages légales avec les autres.
- `traduction.py` et `i18n/` : les langues (voir plus bas).
- `tracking.js` : le bandeau des cookies et la mesure des visites, ceux de l'app (`docs/TRACKING.md`) ; `build.py` pose
  sur chaque page son réglage et les textes du bandeau (`#suivi-conf`, bloc « consent » de `packages/i18n`), et
  « Gérer les cookies » dans le pied ; ses styles : `sources/styles/suivi.css`.
- `tools/` : le contrôle SEO (`seo.py`), les adresses (`redirections.py`), IndexNow (`indexnow.py`),
  l'accessibilité (`axe.mjs`), le HTML et les données structurées (`html.mjs`), Lighthouse (`lighthouse.mjs`), le
  bandeau des cookies et la mesure (`suivi.mjs`), le site servi par Caddy (`caddy.py`), les images d'aperçu des liens
  (`og.mjs`), la comparaison au pixel (`pixels.mjs`), l'aperçu (`apercu.py`, `artefact.py`) et l'import des maquettes
  (`importer.py`) ; `tools/package.json`, les outils de `html.mjs` et `lighthouse.mjs` (voir « Référencement »).

## Reprendre une maquette

Une maquette modifiée et validée se réimporte : `python3 -I apps/web/tools/importer.py <dossier UIUX>`. L'outil
vérifie que chaque morceau (base, sections, sujets, scripts) se retrouve tel quel dans les maquettes et s'arrête
sinon. Chaque page se vérifie ensuite au pixel contre sa maquette, écran par écran, à 1440, 1366, 768 et 375 px :

```
python3 apps/web/build.py --apercu DOSSIER && python3 -I apps/web/tools/apercu.py DOSSIER
node apps/web/tools/pixels.mjs <dossier UIUX> http://127.0.0.1:8081/ <sortie> [clé…]
```

Quatre pages n'ont pas de maquette et se modifient directement dans `sources/` : Concerts et spectacles, les guides « Organiser »
un concert et un tournoi, et la page d'une adresse qui n'existe pas. L'import récrit `maquettes.json` à partir des seules
maquettes : relire son diff et garder ces pages, comme les textes changés depuis. Les maquettes gardent aussi l'ancien exemple
(le Bal des Lumières) ; celui du site est le Concert acoustique depuis le 30 décembre 2026.

Pour chaque page et chaque largeur, l'outil donne le nombre de pixels qui diffèrent et la première ligne touchée,
à comparer au haut du pied de page ; chaque écran qui diffère est écrit dans `<sortie>` (maquette, site, différence).
La création rapide, hors du plan du site, se compare avec ce que la barre lui envoie (`--requete`), contre l'app :

```
node apps/web/tools/pixels.mjs <dossier UIUX> http://localhost:8081 <sortie> start --largeurs 1440,375 \
  --requete "evenement=Bal%20des%20Lumi%C3%A8res&date=2027-10-09&prix=12&couleur=%231e6bff"
```

## Les langues

Le français est écrit dans les sources ; les 6 autres langues en partent, page par page (`build.py`, classe
`Langue`) :

- `traduction.py` repère les textes de chaque page : les phrases (le texte et ses balises de mise en forme : liens,
  gras, insécables, notes de source, textes pour les lecteurs d'écran), les titres coupés en mots (`sx-fold`, recoupés
  dans la langue), le grand titre de l'accueil, les attributs lus ou affichés (`aria-label`, `alt`, `placeholder`,
  `abbr`, quelques `data-*`), les chaînes des scripts (et leur langue des nombres et des dates, `plan.LOCALES`), les
  noms de `themes.json`, le title, la description et les noms du JSON-LD. Un texte de 3 signes au plus (une initiale,
  « 7 j ») se traduit selon l'endroit où il est.
- `i18n/source.json` : chaque texte, son identifiant (tiré du français : un texte modifié est un nouveau texte), son
  genre, l'endroit où on le lit et ses pages ; `python3 apps/web/build.py --catalogue` le réécrit. `i18n/<langue>.json`
  : `{identifiant: traduction}`. `traduction.verifier()` contrôle chaque traduction (mêmes balises, mêmes `${…}`,
  ponctuation de la langue, longueur du title et de la description) ; un texte sans traduction arrête la construction.
- Les liens d'une page mènent à la même page dans la langue ; ce qui mène à une page sans version dans la langue est
  retiré (Evoly ou HelloAsso, en français seulement), sources devenues inutiles comprises. Les pages légales, les
  pages par type d'événement et HelloAsso n'existent qu'en français.
- Les prix, pourcentages et grands nombres seuls (« 18,00 € », « −15 % ») n'ont pas de traduction :
  `traduction.nombres()` les écrit au format de la langue, celui d'`Intl.NumberFormat`. Les scripts font de même avec
  `EVF` (`sources/scripts/commun.js`) : prix, heure (« 8 pm », « 20 Uhr », « 20:00 ») et date courte d'un billet.
- Les exemples de démonstration (concert, organisateurs, personnes, lieux) sont adaptés au pays principal de chaque
  langue : `i18n/exemples.md`, à reprendre à l'identique dans un texte nouveau.
- Un texte nouveau ou modifié : `python3 apps/web/build.py --catalogue`, puis sa traduction dans chaque
  `i18n/<langue>.json` ; la construction s'arrête tant qu'il en manque une.
- Les traductions de décembre 2026 sont faites par Claude : à faire relire par une personne de la langue avant la mise
  en ligne (`docs/SEO.md`), avec les doutes des traducteurs, listés dans `i18n/relecture.md`. Une seconde relecture
  par Claude, le 23 décembre 2026, en a corrigé les fautes et les juge publiables (`i18n/relecture.md`, « Deuxième
  relecture ») ; ses propositions de style sont dans `i18n/propositions.md`.

## Le premier affichage d'abord

Le navigateur calculait toute la page avant d'en montrer le haut. Deux choses attendent maintenant que le haut de page soit à
l'écran : les scripts (annoncés en fin de page, lancés par `scripts/apres.js`) et les sections sous l'écran (classe `cv`, posée
par `scripts/tete.js`, puis levée section par section). Une page qui doit s'ouvrir plus bas (lien vers une section, retour,
rechargement) garde l'ordre d'avant : ses scripts changent la hauteur de ce qui précède. La création rapide aussi, dont
l'arrivée prolonge celle de l'accueil. Un script ne doit donc rien poser en haut de page qui se voie : les styles le font.

## La page suivante, prête avant le clic

Un lien du site survolé, ou touché du doigt, fait demander sa page par le navigateur (`<link rel="prefetch">`, `scripts/pret.js`) :
au clic, elle est là, ou déjà en route. Le clic n'est jamais intercepté. Elle est valable cinq minutes (`ops/Caddyfile`), et sert
quels que soient les paramètres de l'adresse, sauf `?interne=`, dont la réponse pose un cookie. La création rapide, les liens de
l'app et les fichiers ne sont jamais demandés ainsi. Une page déjà reçue peut s'ouvrir juste après une mise en ligne : les
scripts, polices et images de la version d'avant restent sur le serveur jusqu'à la suivante (`synchroniser` dans `build.py`).

Safari ne connaît pas cette demande. Essayé le 30 décembre 2026 sur un iPhone simulé (Safari 27.2) : une page demandée par `fetch` ou
par `XMLHttpRequest`, avec ou sans délai, n'y sert jamais au clic, elle est redemandée ; les règles de spéculation y sont
annoncées mais sans effet. Rien n'y est donc demandé d'avance ; une page déjà ouverte depuis moins de cinq minutes, elle, y
revient sans rien redemander.

## Référencement

La liste de contrôle de `docs/SEO.md` est faite à la construction :

- La tête de chaque page : title et description de la maquette, ou ceux de `TITRES` et `DESCRIPTIONS` (en haut de
  `build.py`) quand le référencement les change ; canonical ; hreflang des 7 langues et x-default (l'anglais), tirés
  de `sitemap.alternates()` comme dans le plan du site ; Open Graph avec l'image de la langue ; les polices du haut
  préchargées.
- Les données structurées des maquettes, avec la même organisation partout (logo carré, réseaux, 13 pays), WebSite
  sur l'accueil français seulement, le logiciel sur l'accueil et le fil d'Ariane de Fonctionnalités.
- `sitemap.xml` : chaque page de chaque langue, ses hreflang et la date de son contenu, tirée de Git (texte, title,
  description, données structurées et traductions de la page ; jamais la date de la construction).
- À la racine : `robots.txt`, `llms.txt` (liens Markdown), `logo.png` et la clé IndexNow.
- `ops/Caddyfile`, bloc du site : une seule adresse par page (son `index.html`, le fichier de l'accueil et le français
  sous `/fr/` renvoient en 301 vers le dossier), un an de cache pour les fichiers à empreinte, revérifiés à chaque
  visite pour le reste. Une adresse qui n'existe pas répond 404 avec `404.html` ou `<langue>/404.html`
  (`sources/pages/introuvable.html`), à un navigateur qui demande une page ; un script ou une image absents, une réponse
  vide.

Les images d'aperçu se refont quand le titre de l'accueil ou les billets de la connexion (`loginTickets` de `packages/i18n`)
changent : `node apps/web/tools/og.mjs http://127.0.0.1:8081` (le site servi en local). Les vérifications, sur le site
construit servi par le Caddyfile du dépôt :

```
python3 -I apps/web/tools/caddy.py [--image caddy:2]                          # http://127.0.0.1:8081
python3 -I apps/web/tools/seo.py http://127.0.0.1:8081 --site https://evoly.me  # 0 erreur, 0 avertissement
python3 -I apps/web/tools/redirections.py http://127.0.0.1:8081                 # anciennes adresses : un saut
node apps/web/tools/axe.mjs http://127.0.0.1:8081                               # accessibilité, WCAG 2.2 AA
python3 -I apps/web/tools/indexnow.py ANCIEN_SITEMAP NOUVEAU_SITEMAP --essai    # pages à signaler aux moteurs
python3 -I apps/web/tools/caddy.py --arreter
```

La validité du HTML et Lighthouse demandent les outils de `tools/package.json` : installés à part, hors du workspace
pnpm et de l'image de production (111 Mo), avec Lighthouse 13.7.0, html-validate 11.26.0 et le validateur d'Adobe
1.7.1. `html.mjs` passe html-validate (ses règles recommandées, d'accessibilité et de document, avec les choix écrits
dans le script) et le validateur d'Adobe (vocabulaire de schema.org, téléchargé une fois, et exigences de Google) sur
le site construit. `lighthouse.mjs` exige 100 en SEO, Accessibilité et Bonnes pratiques sur chaque page, sur mobile et
sur ordinateur, et au moins 90 en Performances sur mobile pour cinq gabarits (médiane de trois passages) ; il lit un
aperçu construit pour l'adresse où il est servi (`--site` : l'audit des canoniques refuse une canonique sur un autre
domaine), dans `apps/web/essai/`, que Git ignore, comme les rapports :

```
npm ci --prefix apps/web/tools --ignore-scripts
node apps/web/tools/html.mjs                                                      # 0 remarque, 0 problème
python3 apps/web/build.py --apercu apps/web/essai/site --site http://127.0.0.1:8081
python3 -I apps/web/tools/caddy.py apps/web/essai/site
node apps/web/tools/lighthouse.mjs                                                # rapports dans apps/web/essai
```

Une version des outils ne change qu'avec des paquets de plus de 14 jours, dépendances comprises :
`npm install --prefix apps/web/tools --ignore-scripts --before=<date d'il y a 15 jours> <paquet>@<version>`.

Les tests (`test_site.py`, classes `Referencement` et `Prix`) vérifient le plan du site, les données structurées,
l'image d'aperçu, les polices, et que chaque montant des frais de service affiché (dans chaque langue, dans
`llms.txt` et dans le calcul de la barre de création) est celui de la grille des règles
(`packages/core/src/serviceFees.ts`). Après un déploiement, `tools/indexnow.py` signale aux moteurs (Bing, Yandex,
Seznam, Naver, Yep) les pages nouvelles, changées ou retirées.

## Liens vers l'app

`START` (le parcours de création rapide, `/start/` ; `start_de(langue)` dans chaque langue) et `LOGIN`, en haut de
`build.py`. La barre de création, les boutons « Créer mon événement » et le départ animé (`liaison.js`, `barre.js`)
mènent à la création rapide de la langue de la page, avec ce qui est tapé.

## La création rapide (`/start/`)

Une page du site (`page_start` dans `build.py`), dans les 7 langues, hors du plan du site et `noindex` : le parcours
de la maquette validée (`docs/DECISIONS.md`), dont le script appelle l'app (`plan.APP`) : `/api/start/*` (adresse,
lieux, création, détails, publication) et la connexion (code par e-mail, Google, Apple, One Tap). evoly.me et
app.evoly.me sont le même site : l'app n'accepte ces appels que du site (`NEXT_PUBLIC_SITE_URL`), et le cookie de
session reste celui d'app.evoly.me (RG-AUTH-10). Le brouillon est gardé sept jours sur l'appareil.

Après la publication, l'app donne le code QR de la page (ses modules, faits par la bibliothèque des billets) et la
page le dessine en image ; la story Instagram est dessinée par la page sur un canevas de 1080 × 1920 à partir de son
aperçu (mêmes mots, mêmes polices, aux couleurs de l'événement), partagée ou téléchargée ; la première vente est lue
toutes les 20 secondes (`GET /api/start/evenement/:id`) tant que la page est ouverte et visible. Quand la vente
attend Mollie, « Plus tard » propose un seul rappel par e-mail demain à 18 h, à l'heure de l'appareil
(`POST /api/start/evenement/:id/rappel`, avec le fuseau du navigateur ; `DELETE` l'annule ; RG-ONB-07). À qui
s'est connecté par un code, une clé d'accès est proposée une fois (RG-AUTH-11, `/api/auth/passkey/*`, sans
bibliothèque dans la page) ; à l'étape du compte, le navigateur la propose dans le champ de l'adresse.

Le parcours est prêt avant le clic : chaque page du site porte, dans un modèle inerte (`<template id="start-prets">`,
`modele_prets` dans `build.py`), ce que `/start/` de sa langue ajoute à ses fichiers (son script, sa police, son
image). `scripts/liaison.js` le pose au premier survol, toucher ou focus de la barre ou d'un « Créer mon
événement » ; dans Chrome, il précharge aussi la page par une règle de spéculation, qu'il sert à toutes ses adresses
grâce à l'en-tête `No-Vary-Search: params` (bloc du site d'`ops/Caddyfile`).

Les parcours complets de l'app (Playwright) parcourent `/start/` pour de vrai : `tools/site-des-parcours.py` le
construit pour l'app des parcours (`http://localhost:3001`) et le sert à `http://localhost:3000`, l'adresse du site
qu'elle connaît (`NEXT_PUBLIC_SITE_URL`) ; Playwright le démarre et l'arrête lui-même (`apps/app/playwright.config.ts`).
Sa file d'attente est agrandie : les parcours ouvrent leurs pages en même temps, et macOS coupe les connexions en trop.
L'ancienne adresse `app.evoly.me/start` mène à `/start/` dans la langue du visiteur.

Pour l'essayer en local : l'app sur le port 3002, sur une base de test, avec `NEXT_PUBLIC_SITE_URL=http://localhost:8081`
et `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` à `http://localhost:3002` ; le site construit avec `--app
http://localhost:3002` et servi sur `http://localhost:8081` (`tools/caddy.py`). Sans clé Resend, les codes arrivent
dans le dossier des e-mails de l'app (`EMAIL_OUTBOX_DIR`).

Dans un aperçu en artefact (`tools/artefact.py`), sans app, la page est une démonstration, comme sa maquette :
`tools/demo-start.js`, posé avant son script, répond à la place de l'app (aucun e-mail n'est envoyé, tout code à
6 chiffres convient sauf 000 000, rien n'est enregistré hors de l'onglet), et une note remplace ce qui quitterait
l'aperçu (l'espace organisateur, la page de l'événement, Mollie). Le code QR de la publication y est fait par le
script, comme celui de l'app (mêmes modules, vérifié avec la bibliothèque des billets et un lecteur de QR), et une
première vente d'exemple arrive une vingtaine de secondes après la publication d'un événement gratuit. Ce script
n'est jamais dans le site construit.
