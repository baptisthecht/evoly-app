# Evoly - landing organisateurs

Page d'accueil statique, en un seul fichier HTML, pour la billetterie Evoly.

## Contenu du dossier

- `build.py` : assemble la page (textes, sections, SVG) et produit `dist/evoly-billetterie.html`.
- `styles.css` : tous les styles (charte Evoly, mode sombre, mobile).
- `app.js` : animations et interactions (GSAP 3.15.0 + ScrollTrigger, Lenis 1.3.26).
- `paths.py` : tracés vectoriels du logo et du O perforé, repris de la charte.
- `dist/evoly-billetterie.html` : la page prête à publier.
- `tools/shots.py` et `tools/probe.py` : captures d'écran et mesures avec Playwright, pour vérifier le rendu.

## Construire

```
python3 build.py          # dist/evoly-billetterie.html (Google Fonts + jsDelivr)
python3 build.py --test   # test.html hors ligne, pour les outils de contrôle
```

Pour `--test`, les polices et bibliothèques sont lues en local : `/tmp/fonts` et `/tmp/libs` par défaut, ou les dossiers indiqués par `EVOLY_FONTS` et `EVOLY_LIBS`.

Polices : Archivo Black, Archivo 300/700, Poppins 400/500/600, Yellowtail.

## Où modifier quoi

- Textes et sections : `BODY` dans `build.py`.
- FAQ : liste `FAQ`.
- Tableau « ce qu'on fait de plus » : liste `ROWS`.
- Formule unique (gratuite, toutes les fonctions) : `PLAN_LIST`.
- Les deux questions sur les frais (accueil et pages) : `FAQ_REVENUE` et `FAQ_PAYMENT` dans `pages.py`.
- Moyens de paiement affichés : `PMS`.
- Maquette des e-mails automatiques : `MAILS`.
- Liens vers l'app : `REGISTER` et `LOGIN`, en haut de `build.py`.
- Simulateur : bloc « calculateur » dans `app.js`.
  - Evoly : 0 € facturé à l'organisateur (ni abonnement ni commission, `docs/FRAIS_DE_SERVICE.md`). Les frais de service payés par l'acheteur (0,49 € + 3 %, plafond 1,49 €) n'y figurent pas : ils ne s'expliquent que dans la FAQ et les conditions.
  - Frais bancaires : ceux de Mollie, à la charge de l'organisateur, non comptés par le simulateur (la note sous le simulateur le dit).
  - Tarifs des 9 concurrents : liste `RIVALS`, relevés en septembre 2026.
- Pages de comparaison et de fonctions : `pages.py` (`EVOLY_FEE`, `SERVICE_FEE`, `MOLLIE_FEE`, `PASSED_ON`).
- Textes légaux : `legal/*.md`, version affichée dans `legal.py` (`VERSIONS`).

Au build, la typographie française est ajoutée automatiquement : espaces insécables avant ?, !, :, % et €, et pas de coupure dans « e-mail », « J-7 » ou les formules de prix.

## À savoir

- La page est autonome : aucune image externe, polices Google Fonts, scripts sur jsDelivr.
- Sans JavaScript ou avec « réduire les animations », tout reste lisible et utilisable.
- Le configurateur de marque lit le logo dans le navigateur : rien n'est envoyé.

## Points à valider

- Les réponses de la FAQ : versements, annulation d'un événement, comparaison avec HelloAsso.
- Pages de comparaison : si Weezevent et Billetweb laissent bien l'organisateur reporter leur commission sur l'acheteur (`PASSED_ON` dans `pages.py`), et la note du simulateur (frais de paiement comptés chez les concurrents, pas chez Evoly).
- La démonstration d'achat du haut de page affiche un total sans ligne « Frais de service ».
- Les images d'aperçu (`static/og*.png`) portent encore l'ancienne phrase de l'accueil : les refaire avec `tools/og.mjs`, puis augmenter `OG_VERSION`.
- Les textes légaux du 13 décembre 2026 (`legal/cgu.md`, `legal/conditions-de-vente.md`) : à relire avant la mise en production.
- Les moyens de paiement réellement activés dans Mollie : Evoly demande les cartes, Bancontact et Apple Pay sur le profil Mollie de chaque organisateur, alors que la page cite aussi Google Pay, PayPal, Klarna, TWINT, etc.
