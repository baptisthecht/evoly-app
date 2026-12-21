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

- **Nouveau modèle économique** (décidé et codé le 13 décembre 2026, lots 1 à 5 ; pas encore envoyé ni déployé) :
  Evoly gratuit pour l'organisateur, formule unique avec toutes les fonctions, plus d'abonnement ni de commission,
  frais de service de 0,49 € + 3 % (plafond 1,49 €) payés par l'acheteur, jamais affichés à l'organisateur ni
  remboursés. Règles dans `docs/CDC.md` (section 3) ; décisions, valeurs codées par défaut à confirmer et limites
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
- **Pass Wallet** aux couleurs de l'organisateur : sur main, pas encore vérifié sur un vrai téléphone.
- **Prospection** : plan des 100 premiers clients, messages et fiche Explee dans `marketing/` (hors dépôt). Le
  démarchage attend le premier vrai paiement d'un organisateur ; cible : cercles et associations étudiantes de Belgique
  francophone, puis organisateurs de soirées, clubs et associations locales ; jamais hors des 13 pays d'Evoly.
- **Reversements aux lieux partenaires** : en pause (transferts entre soldes Connect à étudier).
- **Site vitrine** : la proposition de refonte du 7 novembre a été écartée par le porteur (`UIUX/archives`) ; quelques
  éléments seront repris plus tard.
- **Suivi des visiteurs** : PostHog (région UE, projet « Evoly ») choisi le 21 décembre 2026 et branché dans
  l'application le jour même (`docs/TRACKING.md`, RG-RGPD-04 et RG-RGPD-05) : mesure sans cookie pour tous, mesure
  complète (compte reconnu, sessions rejouées) après accord, étapes du parcours envoyées par le serveur, relais
  `app.evoly.me/relais`, clé du projet dans `EVOLY_POSTHOG_KEY`, projet réglé par le connecteur PostHog. Google
  Analytics et Google Ads restent tels quels. Le site vitrine actuel ne l'a pas ; le nouveau site et le parcours
  `/start` l'auront.
- **Branches gardées sur GitHub** : `boutique` (à la demande du porteur) et `mollie`, déjà sur main.
