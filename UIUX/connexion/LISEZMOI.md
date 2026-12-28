# Le panneau de la connexion, quatre pistes (23 décembre 2026)

**Verdict du porteur, le jour même** : « le 4 avec les billets », l'éventail, codé dans l'application
(`apps/app/src/components/connexion`) et repris pour l'image de partage du site. Sa phrase de départ, « Toutes vos soirées
sont ici. », n'était « pas hyper beau » : « Votre public vous attend. » la remplace. Les bracelets de la piste 1, qu'il
« adore », sont gardés tels quels pour un service à venir : commander des bracelets depuis l'espace de l'organisateur
(`docs/A_FAIRE.md`, « Plus tard »). Les textes des billets ont changé le 28 décembre 2026 (`docs/DECISIONS.md`) : ceux de
ces maquettes sont les anciens.

Dans le dépôt : ces deux pistes et ce qui les fait marcher. La planche, la piste et la file (10 Mo d'images et de vidéos)
et les sources des rendus restent sur le poste du porteur : leurs liens ne mènent nulle part ici.

Demandé par le porteur (« j'aime pas donc on retravaillera ça uniquement sans toucher au reste ») : le panneau A, le nuage
de « + », est provisoire. Seul le panneau change ; le formulaire est celui de l'application, repris de la page réelle.
`index.html` est la planche, chaque piste s'essaie en vrai (`bracelet.html`, `piste.html`, `file.html`,
`eventail.html` ; « Nuit » dans la barre d'essai, `#jour` et `#nuit` dans l'adresse).

Angles tirés au sort (`tirage.py`, 23 décembre 2026, huit angles) : les bracelets d'entrée (mouvement poussé), la piste de
danse (structure poussée), la file à l'entrée (densité poussée). Le quatrième, l'éventail de billets, vient de son goût :
la section Wallet de l'accueil, « absolument magnifique ». Règle commune : une arrivée courte, puis le panneau répond à ce
que l'on fait (une lettre, un champ) ; aucune boucle, donc pas de bouton pause ; tout est fixe si l'appareil demande moins
d'animations.

Relues par un relecteur neuf avant d'être montrées (`relecture.md`) : deux bloquants et dix constats importants, tous
corrigés. En particulier : la piste change au plus une fois toutes les 400 ms (sinon elle clignotait plus de trois fois
par seconde) et a une version en pleine lumière pour le jour (il a écarté les blocs de nuit du site les 18, 19 et 21
décembre) ; une boîte partagée (`info@`, `tresorerie@`) laisse « Votre nom » ; les phrases parlent à l'organisateur.

Pas vérifié : le clavier ouvert sur un vrai iPhone (Safari peut remonter la page et cacher le bandeau pendant la frappe),
l'adresse remplie par le navigateur, le texte agrandi à 200 %, les six autres langues.

Vérifié : aucun débordement de 320 à 1920 px, le jour et la nuit, dans Chromium et dans le moteur de Safari ; sous une barre
d'état (application installée), l'image descend avec le texte ; animations réduites : tout est fixe.

À faire si « La file » est choisie : prolonger la file vers la gauche (sur un écran bas, elle s'efface avant le bord), et
les images dans les tailles utiles.

## Refaire

- `sources/page.py` assemble les pages, `sources/planche.py` la planche ; `panneaux.css` et `panneaux.js` portent les
  quatre panneaux. Les bracelets sont tissés dans la page (un canevas), sans image.
- Les personnages, la file et la piste sont calculés par un petit lanceur de rayons sans dépendance
  (`sources/traceur.h`, `gens.h`, `file.cpp`, `piste.cpp`), puis mis en images par `png.cjs` (sharp) et en courtes
  vidéos muettes par `video.swift` (macOS). `tout.sh` lance tous les rendus (une heure sur un M5).
- Polices : Stack Sans (`apps/web/static/fonts/LISEZMOI.md`). Billets : la section H1 de la page d'accueil, telle quelle.
