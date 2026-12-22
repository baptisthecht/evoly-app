# Mémoire du projet pour Claude Code

Ce fichier est lu par Claude Code à chaque session dans ce dépôt. Il reprend ce que Claude a appris en travaillant sur
Evoly avec le porteur du projet : façon de travailler, règles du dépôt, poste de travail, envoi, production et état du
moment. Le dépôt GitHub est public : rien de confidentiel ici (ni secret, ni accès au serveur, ni donnée personnelle).

Evoly est une billetterie en ligne en libre-service (monorepo : `apps/app` l'application Next.js, `apps/web` le site
vitrine, `packages/core` les règles pures, `packages/db` Prisma, `packages/i18n` les 7 langues). Les références :

| Document                   | Contenu                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `docs/CDC.md`              | Cahier des charges : récits (US) et règles de gestion (RG)                          |
| `docs/TRACABILITE.md`      | État de chaque US et RG ; `pnpm traceability` vérifie qu'elles sont citées          |
| `docs/A_FAIRE.md`          | Points en attente, par ordre d'urgence, et décisions prises                         |
| `docs/MOLLIE.md`           | Paiements (Mollie Connect pour plateformes), réponses du support de Mollie          |
| `docs/OFFRES.md`           | Offres commerciales (historique : plus proposées depuis le 13 décembre 2026)        |
| `docs/FRAIS_DE_SERVICE.md` | Nouveau modèle (13 décembre 2026) : gratuit pour l'organisateur, frais à l'acheteur |
| `docs/DEPLOIEMENT.md`      | Serveur de production et déploiement                                                |
| `docs/MAINTENANCE.md`      | Dépendances, règle des 14 jours, exceptions                                         |
| `docs/INTERFACE.md`        | Consignes d'interface                                                               |
| `docs/DECISIONS.md`        | Décisions de design du porteur                                                      |
| `docs/SEO.md`              | Référencement : plan du site, mots clés par langue, liste de contrôle et outils     |
| `UIUX/README.md`           | Maquettes de référence (refonte A3), skills de design de `.claude/skills`, archives |

## Travailler avec le porteur

- **Répondre en français.** Les démarches à faire de son côté (Mollie, serveur, réglages) se guident une étape à la
  fois, avec exactement quoi cliquer ou taper.
- **Finir le travail.** Le porteur veut le travail fait, en production et propre, plutôt que des rappels : quand il
  dit « fais tout maintenant », tout est fait tout de suite. Une exception à une règle du dépôt n'est faite qu'avec des
  contrôles à la place et écrite avec sa raison (par exemple dans `docs/MAINTENANCE.md`).
- **Aucun secret dans la conversation.** Les clés vont dans le `.env` (jamais dans un message, jamais affichées). Pour
  vérifier un `.env` sans rien dévoiler, sur le serveur, dans `/opt/evoly` :
  `awk -F= '/^(MOLLIE_[A-Z_]+|EVOLY_LEGAL_ADDRESS|EVOLY_VAT_NUMBER)=/ { v = substr($0, index($0, "=") + 1); gsub(/"/, "", v); if (v == "") s = "vide"; else if ($1 == "MOLLIE_TESTMODE") s = v; else if ($1 == "MOLLIE_API_KEY") s = substr(v, 1, 5) "…"; else if ($1 == "MOLLIE_CLIENT_ID") s = "…" substr(v, length(v) - 3); else s = "renseigné"; print $1 " : " s }' .env`
- **La production est déployée par le porteur.** Claude prépare main, puis vérifie de l'extérieur après son
  déploiement (voir « Production »).
- **Interface conforme aux maquettes** de `UIUX/` (refonte A3, choisie le 6 novembre 2026) : « à 100 % », vérifié par
  captures et images de différence contre les maquettes ; chaque écart restant est listé avec sa raison
  (`docs/DECISIONS.md`). Une page sans maquette reprend les formes A3 (rangées de réglages, sections à filets, tableaux
  A3, boutons des fenêtres dans le pied). Les skills de design de `.claude/skills` passent après les maquettes A3 et
  `docs/INTERFACE.md`. Le porteur garde aussi un kit de design personnel hors dépôt (dossier `unslop`) : une ressource
  de design retenue pour Evoly y est aussi ajoutée (clone du dépôt dans `sources/skills`, `sources/INDEX.md`, compte du
  `README.md`), sans jamais lancer ses scripts.
- **Maquettes relues avant d'être montrées** (22 décembre 2026) : apparence Evoly par défaut, jamais le fond crème avec
  empattements et terracotta ; tous les écrans relus par un relecteur neuf avec le skill desaign (`~/dev/desaign`) et la
  charte, alignements mesurés dans la page. La personnalisation offerte aux organisateurs suit aussi desaign, même quand
  elle sort de la charte.

## Règles du dépôt

- Aucun tiret long ni demi-cadratin, nulle part (tests `no-long-dashes`, `no-mark-characters`) ; seules exceptions :
  les skills d'autres auteurs (`.claude/skills`) et l'archive `legacy/`.
- Un commit par lot, message en français (titre qui résume le lot, puis le détail), terminé par la ligne
  `Co-Authored-By` de Claude. Interface en 7 langues, tests des règles de gestion, documentation à jour (CDC,
  traçabilité, document du domaine, `docs/A_FAIRE.md`).
- Migrations Prisma propres : écrites avec `prisma migrate diff --from-config-datasource --to-schema` contre une base
  au niveau de main, avec un en-tête en français et les contraintes `CHECK` ajoutées à la fin de la migration.
  Seulement des ajouts dans un même déploiement (le déploiement fait tourner l'ancienne version quelques secondes).
- Dans `docs/TRACABILITE.md`, Prettier recadre tout le tableau si la cellule la plus large change : garder les largeurs
  de colonnes (énoncé coupé à 120 caractères) et recalculer la ligne « Bilan ».
- Jamais `--no-verify` (ni commit, ni envoi). Une dépendance ajoutée ou mise à jour a au moins 14 jours
  (`npm_config_minimum_release_age=20160 pnpm install`, date de chaque version vérifiée) ; sinon, exception datée dans
  `docs/SECURITE.md`.
- `apps/app/AGENTS.md` est réécrit par `next dev` : le supprimer avant un commit, ne jamais l'enregistrer. Le dossier
  `marketing/` reste hors du dépôt (public) : le porteur le garde lui-même.
- main a un historique linéaire : une branche s'y ajoute en avance rapide (`git push origin <branche>:main`).

## Poste de travail

- **Base de test** : conteneur Docker `evoly-dev-db`. Sur un nouveau poste :
  `docker run -d --name evoly-dev-db -e POSTGRES_USER=evoly -e POSTGRES_PASSWORD=evoly -e POSTGRES_DB=evoly -p 5432:5432 postgres:16`.
  Une base se prépare avec `prisma migrate deploy` (dans `packages/db`), puis
  `packages/db/prisma/sql/constraints.sql`, puis `pnpm db:seed`. Prisma 7 demande `DATABASE_URL` même pour
  `pnpm db:generate`.
- **Une base neuve par série de tests** : tous les fichiers de test partagent une base, et les restes d'une série
  précédente faussent certains tests (les tâches régulières, par exemple `wallet-updates.test.ts`). Une offre
  commerciale laissée active par un test fait naître en Pro les organisations des fichiers suivants : un test qui en crée
  une la suspend à la fin.
- **Variables des tests** : celles du bloc `env` du travail `verify` de `.github/workflows/ci.yml`, plus des
  identifiants Wallet de test générés comme à l'étape de la CI (deux `openssl`, valeurs en base64 sur une ligne). Les
  tests des PDF demandent `pdftotext` (`brew install poppler`).
- **psql** : absent du Mac. Un petit script `psql` placé en tête du `PATH` appelle celui du conteneur
  (`docker exec -i evoly-dev-db psql "$@"`), en passant un fichier `-f` sur l'entrée standard et en gardant l'adresse de
  connexion donnée (la garde d'envoi crée sa propre base `evoly_garde_<pid>`).
- **Serveur de développement** : `cd apps/app`, charger le `.env` racine (`set -a; . ../../.env; set +a`), puis
  `npx next dev -p 3001` ; pour les pages publiques en local, `NEXT_PUBLIC_BASE_DOMAIN=localhost:3001`. Sans clé
  Resend, les e-mails (dont la confirmation d'adresse) arrivent dans `/tmp/evoly-outbox`. Page qui se recharge en
  boucle : arrêter tout l'arbre `next dev` (parent compris), supprimer `apps/app/.next`, relancer.
- **Parcours complets** : `bash ops/e2e.sh [spec]` (construit, démarre sur 3001 avec les variables de la CI, lance
  Playwright), jamais contre le serveur de développement ; le port 3001 doit être libre.
- **Mollie en local** : clé de test et application Connect de développement dans le `.env` racine ; les webhooks ne
  partent pas vers localhost, le retour sur Evoly valide les paiements. Pour jouer un organisateur, une deuxième
  organisation Mollie (Mollie refuse les frais d'application sur l'organisation qui possède l'application).

## Envoi sur GitHub

- `git push` lance `ops/prepush.sh` (environ 30 minutes) : audit des dépendances, Prettier, base neuve, `pnpm -r test`
  avec les seuils de couverture (les fonctions du cœur à 100 %), parcours complets. Il faut Docker et `evoly-dev-db`
  démarrés, le port 3001 libre, les variables de la CI chargées et le script `psql` dans le `PATH`. La garde tourne même
  pour une suppression de branche : grouper les références dans un seul envoi.
- Pour continuer à travailler pendant la garde : envoyer depuis une copie détachée
  (`git worktree add --detach <dossier> <commit>`, `pnpm install --frozen-lockfile --prefer-offline`,
  `pnpm db:generate`), puis la supprimer (`git worktree remove --force`).
- Un parcours complet qui échoue sur un clic ou une saisie juste après un chargement de page révèle le plus souvent un
  vrai défaut (action faite avant l'hydratation de React, formulaire natif bloqué par la CSP), pas un test instable :
  ouvrir `apps/app/test-results/<test>/trace.zip` et lire ses fichiers `*-trace.network` et `*-trace.trace` (un POST sans
  en-tête `next-action` est un envoi natif avant l'hydratation). Corriger l'application (boutons désactivés jusqu'à
  l'hydratation avec `useHydrated()`), et prouver la correction par un test qui échouait avant.
- Le dépôt est public : les exécutions de la CI se lisent sans `gh`
  (`https://api.github.com/repos/baptisthecht/evoly-app/actions/runs`).

## Production

- Un serveur avec Docker Compose (Caddy, l'application, PostgreSQL), décrit dans `docs/DEPLOIEMENT.md`. Le porteur
  s'y connecte et, dans `/opt/evoly` (utilisateur `evoly`), lance éventuellement `ops/backup.sh`, puis
  `ops/deploy.sh` : récupération de main, image, migrations, bascule sans coupure.
- Vérifications de l'extérieur après un déploiement : `https://app.evoly.me/api/health`, les pages, l'en-tête CSP, une
  tâche planifiée qui répond 401 sans secret, les webhooks Mollie (`GET` 405, `POST` sans identifiant 400).

## État au 13 décembre 2026

- **Nouveau modèle économique** (décidé et codé le 13 décembre 2026, lots 1 à 5 ; en ligne, vu le 20 décembre) :
  Evoly gratuit pour l'organisateur, formule unique avec toutes les fonctions, plus d'abonnement ni de commission,
  frais de service de 0,49 € + 3 % (plafond 1,49 €) payés par l'acheteur, jamais affichés à l'organisateur ni
  remboursés, ni mis en avant sur le site : une note en petit près de « gratuit » et la fin d'une réponse, jamais de
  section, d'étape, de tableau ni de question qui leur soient consacrés, pareil pour Mollie (règle du porteur du 21
  décembre 2026). Règles dans `docs/CDC.md` (section 3) ; décisions, valeurs codées par défaut à confirmer et limites
  connues dans `docs/FRAIS_DE_SERVICE.md` ; étapes du déploiement dans `docs/A_FAIRE.md`. Grille et TVA des frais :
  `/admin/frais`. Le porteur n'a pas de comptable : Claude cherche et prend position sur la TVA, en disant ce qui reste
  à confirmer.
- **Mollie** : Evoly encaisse avec Mollie Connect pour plateformes (Stripe a refusé Evoly le 18 novembre 2026). Le
  compte Mollie d'Evoly est validé depuis qu'une association a payé l'offre à 1 € (détail dans `docs/MOLLIE.md`).
- **Abonnement Pro et offres commerciales** : plus proposés, code gardé. Les offres, dont l'offre payante (3 mois de
  Pro pour 1 €, RG-SUB-09, sans renouvellement), sont désactivées par une migration. Les organisations et comptes de
  test se suppriment depuis leur fiche du back-office (RG-ADM-03).
- **Facture Pro en PDF** : nouvelle mise en page (maquette `UIUX/facture.html`).
- **Offre Partenaire** : un client réel l'a ; ne jamais la faire payer. Elle est gardée dans le nouveau modèle (sans
  frais de service pour ses acheteurs).
- **Billets PDF et pass Wallet** dans la nouvelle charte (22 décembre 2026) : maquette validée, code prêt à sortir
  avec le reste de la charte, pass essayé sur un vrai iPhone ; carte Google pas encore vue sur un vrai Android. Le kit
  de salle (étiquettes, page test, guide de pose) aussi (`UIUX/kit-de-salle.html`) ; la facture Pro n'est pas refaite.
- **Prospection** : plan des 100 premiers clients, messages et fiche Explee dans `marketing/` (hors dépôt). Le
  démarchage attend le premier vrai paiement d'un organisateur ; cible : cercles et associations étudiantes de Belgique
  francophone, puis organisateurs de soirées, clubs et associations locales ; jamais hors des 13 pays d'Evoly.
- **Reversements aux lieux partenaires** : en pause (transferts entre soldes Connect à étudier).
- **Site vitrine** : la proposition de refonte du 7 novembre a été écartée par le porteur (`UIUX/archives`) ; quelques
  éléments seront repris plus tard. Nouvelle page d'accueil proposée le 14 décembre 2026, partie d'une feuille blanche
  (`UIUX/page-accueil.html`, avec le nouveau logo depuis le 15 décembre), mise au design system le 17 décembre :
  textes et sections gardés, composants, écarts et écrans du système, sauf les pastilles des moyens de paiement,
  gardées telles quelles à la demande du porteur (version du 14 dans `UIUX/archives`, générateur dans
  `UIUX/charte/accueil-sources.zip`). En attente de son avis. Huit propositions de haut de page le 17 décembre,
  tirées au sort avec la méthode desaign sur le design system (`UIUX/page-accueil-haut.html`, sources dans
  `UIUX/charte/page-accueil-haut-sources.zip`). Verdict du porteur le soir même : mélange des pistes 7 et 8,
  téléphone incliné en 3D qui reprend la saisie, barre de création en bas qui devient flottante, titre sans « prête ».
  Deuxième tour le jour même : sept propositions, une page entière chacune (`UIUX/haut-de-page.html`, puis
  `haut-de-page-1.html` à `-7.html` ; sources dans `UIUX/charte/haut-de-page-sources.zip`), six titres à essayer
  dans leurs réglages. Son retour le soir même : on garde la 6 (ses petits éléments, PayPal à la place de
  Bancontact) avec le billet devant de la 3, décalé du téléphone ; un vrai iPhone ; titre « Votre billetterie, en 2
  minutes. » sans petit billet ; halo gris ; calendrier maison ; couleurs à choisir sur l'aperçu ; barre en verre ;
  jamais de contour noir au clic ; l'anneau rose de la 7 est détesté. « Vendez vos billets dès ce soir » et « Simple,
  du premier billet au dernier scan » (section du scanner) sont gardés pour plus bas, comme les trois objets de la 5.
  Troisième tour le jour même : cinq propositions qui ne diffèrent que par la façon de dire que tout se personnalise
  (`UIUX/haut-de-page-tour-3.html`, puis `haut-de-page-tour-3-1.html` à `-5.html` ; sources dans
  `UIUX/charte/haut-de-page-tour-3-sources.zip`), deux comportements de la barre au défilement à comparer dans leurs
  réglages. Son choix le soir même : la 1, la même barre qui se pose en bas, « Bal des Lumières », Mastercard, verre
  très transparent, billet devant côté texte. Maquette finale dans `UIUX/page-accueil.html` (page du 17 décembre
  archivée dans `UIUX/archives`, sources dans `UIUX/charte/haut-de-page-final-sources.zip`) : la barre ne vient plus
  de la droite en se détachant, notification collée au téléphone et presque de face, barre de création blanche en
  relief, halo resserré derrière la scène (plus de démarcation sous la barre du site), case active transparente dans
  le verre. Une relecture neuve a fait corriger un saut de 16 px de la barre, un texte du verre à 4,41:1 et les
  exemples de la barre posée, qui y affiche désormais le nom des cases (`relecture.md` dans le zip). Haut de page
  validé le soir même, après trois derniers retours : plus de barre d'adresse dans l'iPhone, aucune surbrillance de la
  case active (un anneau au clavier seulement), Apple Pay devant et Mastercard derrière. Ses décisions sont dans
  `docs/DECISIONS.md`. Sections sous le haut de page proposées le 18 décembre : 14 sujets, 37 variantes, trois
  parcours (`UIUX/accueil-sections.html`, puis `accueil-sections-1.html` à `-3.html`, avec « Réglages » ; sources
  et relectures dans `UIUX/charte/accueil-sections-sources.zip`). Son verdict sur chaque variante le jour même
  (`docs/DECISIONS.md`) ; deuxième tour le jour même : 31 variantes et trois ordres, le 1 recommandé, sans section
  de nuit (`UIUX/accueil-sections-tour-2.html`, puis `-tour-2-1.html` à `-3.html` ; sources et relecture dans
  `UIUX/charte/accueil-sections-tour-2-sources.zip`). Son choix le soir même, sujet par sujet (`docs/DECISIONS.md`) ;
  troisième tour le 19 décembre, avec seulement ce qu'il a retenu : l'accueil (`UIUX/accueil-sections-tour-3.html`,
  rappels et campagnes en miroir, jour J de nuit, tableau des ventes dans l'appel final) et une page Fonctionnalités
  avec le bento (`UIUX/fonctionnalites-tour-3.html`) ; sources et relecture dans
  `UIUX/charte/accueil-sections-tour-3-sources.zip`. Son choix le jour même : rappels et campagnes en miroir (G7), le
  scanner à essayer en clair (C2) et l'ordre allégé (le prix juste après l'espace organisateur, l'assistant sur la
  page Fonctionnalités). Page complète dans `UIUX/page-accueil.html` et `UIUX/fonctionnalites.html` (la page du haut
  validé est archivée dans `UIUX/archives/page-accueil-17-decembre-soir.html` ; sources dans
  `UIUX/charte/page-accueil-final-sources.zip`). Validée le jour même. Avant de publier le nouveau site :
  référencement, suivi des visiteurs, autres pages, suite de la barre de création, application à la nouvelle charte
  (`docs/A_FAIRE.md`). Suite de la barre : quatre parcours proposés le 19 décembre (`UIUX/creation-rapide.html`, puis
  `creation-rapide-1.html` à `-4.html` ; sources, recherche et relecture dans
  `UIUX/charte/creation-rapide-sources.zip`). Il garde le 2 (une question à la fois), avec sa règle : tout le
  parcours s'optimise pour le taux de conversion, jamais par une pratique trompeuse. Deuxième tour le jour même : le
  parcours 2 raccourci (« Plus tard », One Tap), relié à la page d'accueil par une animation, et 26 propositions
  (`UIUX/creation-rapide-tour-2.html` et `-tour-2-1.html` ; étude, veille et relecture dans
  `UIUX/charte/creation-rapide-tour-2-sources.zip`). Son verdict le 20 décembre : toutes retenues, oui aux six
  décisions (`/start` sous evoly.me, One Tap, la page en ligne avant Mollie, un rappel, « Créez votre billetterie »
  sur la confirmation de commande, une clé d'accès). Intégré le jour même (la confirmation de commande dans
  `-tour-2-2.html`) ; ce dont il doute s'essaie dans les réglages du parcours ; la mesure de chaque marche devient un
  chantier à part. Une relecture neuve a fait corriger le brouillon (repris au rechargement), « Se connecter », la
  pastille sur tablette et la place de la carte B (`relecture-verdict.md` dans le zip). Ses choix après essai, le
  jour même : « Voir ma page » avant le compte et les trois lignes après le compte (`docs/DECISIONS.md`).
  Référencement : veille complète le 20 décembre 2026, d'où le plan du site, les mots clés des 7 langues, la liste
  de contrôle pour le code et les outils de test (`docs/SEO.md` ; rapport et notes dans `marketing/seo/`). Plan du
  site accepté le jour même ; le site actuel est figé (il va disparaître, tout l'effort va au nouveau). Maquettes des
  nouvelles pages le 21 décembre, un gabarit par type de page (`UIUX/gabarits.html`, sources dans
  `UIUX/charte/gabarits-sources.zip`). Son choix le jour même : le guide pas à pas et les tarifs « le 0 € » (autres
  variantes dans `UIUX/archives`), avec sa règle sur les frais et Mollie, appliquée à toutes les maquettes du site.
  Les autres pages de chaque famille le jour même : vingt maquettes (`UIUX/page-*.html`, regroupées par famille dans
  `UIUX/gabarits.html`). Jugées sages, avec un tableau « en bref » bizarre en haut à droite : sur une maquette de la
  page Cercles et TD (`UIUX/archives/essai-couleurs-et-vie.html`), il valide le soir même un haut « en guide » (iPhone
  incliné seul aux couleurs d'un événement, sans section de nuit, barre de création visible dès l'arrivée, « Dans ce
  guide » numéroté et le numéro au-dessus de chaque partie, un seul signe de vie), posé sur les 27 pages et relu
  (`docs/DECISIONS.md`) ; validé par lui le soir même. Code du nouveau site commencé le 22 décembre 2026 dans
  `apps/web`, sur sa branche (pas sur main tant que le porteur ne publie pas : `ops/deploy.sh` reconstruit le site en
  ligne) : pages, 7 langues, référencement, suivi et `/start/` (lots 1 à 19 ; l'ancien `/start` de l'app y mène, et
  les parcours complets le servent sur le port 3000, qui doit être libre ; le rappel du lendemain part avec la tâche
  de la publication ; la clé d'accès appartient au domaine du site ; la page de connexion de l'app propose aussi le
  code et la clé, et Compte > Sécurité montre et retire les clés ; le pas à pas du jour J est dans `docs/A_FAIRE.md`).
- **Logo** : neuf propositions du 15 décembre 2026, dessinées sur les lettres de Stack Sans Headline à partir du
  prototype n° 3 du porteur dans Figma (les 8 et 9 reprennent le 1 et le 5 en plus épais, graisse prolongée
  jusqu'à 900). Le porteur préfère le 8 en rose vif : version travaillée le jour même (coupure de l'anneau de
  l'épaisseur des lettres, tracés fusionnés). Parmi six cercles, il garde le A : un anneau fin à la hauteur du e,
  dont la coupure a l'épaisseur de la barre du e ; le e a la hauteur du O (il dépasse des capitales comme lui). Son
  jeu final (couleur, noir, blanc, symbole, icônes aux noms des fichiers du dépôt, favicon, BIMI, guide
  `LISEZMOI.md`) est dans `UIUX/logos/final/` et en zip dans l'artefact. Seule la maquette de la page d'accueil le
  porte : l'ancien logo (celui de `packages/ui`) reste dans l'application et sur le site en ligne. Fichiers et outils
  de dessin dans `UIUX/logos/` (pas dans Git).
- **Charte graphique** : validée le 16 décembre 2026. Rien de l'ancienne charte (charbon, crème, lilas, rose pâle,
  Archivo Black, Archivo, Yellowtail, Poppins) : rose vif #FF3D8B, encre #121216 (le gris foncé des nouvelles icônes,
  aussi fond du thème de nuit), blanc, les gris neutres de la page d'accueil, et Stack Sans Headline, Text et Notch.
  Planche autonome `UIUX/charte-graphique.html` (pas dans Git) ; jetons, composants, logos et pictogrammes dans un
  artefact Design System ; sources du générateur dans `UIUX/charte/sources.zip`. Jugée « trop IA », elle a été refaite
  le jour même sur le modèle du site de Mollie, que le porteur aime : ses boutons (50 px, coins en super-ellipse, bouton
  secondaire gris), titres légers, cartes plates, beaucoup d'air. Choix du porteur : titres en graisse 400, pictogrammes
  seuls pour les fonctions, badges d'état A (texte en encre sur gris, pastilles pleines tirées de Hugeicons, marque
  blanche le jour, y compris sur l'orange de l'alerte). Fond rose du bloc de nuit, après trois tours
  (`UIUX/charte-fonds-nuit.html`, `-2` et `-3`) : il garde B (trame en nuage), D (nuage de « + ») et H (logo entier) ;
  seul D est posé sur la planche, en un seul gros blob (forme 1, le nuage doux, choisie le jour même parmi cinq). Design
  system validé le même soir : `UIUX/charte-situations.html` met les composants en situation (connexion, barres,
  espace organisateur, commandes, formulaires, fenêtres, achat, jour J, e-mail), fixe l'espacement (une échelle en
  quatre niveaux : 4, 8, 12, 16, 24, 32, 48, 96 et 128 px ; 16 px entre deux champs, choisis parmi 16, 20 et 24 dans
  `UIUX/charte-ecarts.html` ; commandes de 50, 42 et 34 px) et liste vingt ajustements du système. Retouches de la
  validation : initiales en carré très arrondi (jamais de cercle), bouton des e-mails à 18 px (jamais la pilule). Le
  porteur adore la page de l'événement (en-tête à lueur bleue) et la page de vente : à garder telles quelles. Cinq
  pictogrammes et les boutons Google, Apple et Apple Wallet restent provisoires. Pas encore codée : l'application et le
  site en ligne gardent l'ancienne charte.
- **Suivi des visiteurs** : PostHog (région UE, projet « Evoly ») choisi le 21 décembre 2026 et branché dans
  l'application le jour même (`docs/TRACKING.md`, RG-RGPD-04 et RG-RGPD-05) : mesure sans cookie pour tous, mesure
  complète (compte reconnu, sessions rejouées) après accord, étapes du parcours envoyées par le serveur, relais
  `app.evoly.me/relais`, clé du projet dans `EVOLY_POSTHOG_KEY`, projet réglé par le connecteur PostHog. Google
  Analytics et Google Ads restent tels quels. Le site vitrine actuel ne l'a pas ; le nouveau site l'a sur sa branche
  (22 décembre 2026), le parcours `/start` l'aura.
- **Branches gardées sur GitHub** : `boutique` (à la demande du porteur) et `mollie`, déjà sur main.
