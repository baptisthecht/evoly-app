# Mémoire du projet pour Claude Code

Ce fichier est lu par Claude Code à chaque session dans ce dépôt. Il reprend ce que Claude a appris en travaillant sur
Evoly avec le porteur du projet : façon de travailler, règles du dépôt, poste de travail, envoi, production et état du
moment. Le dépôt GitHub est public : rien de confidentiel ici (ni secret, ni accès au serveur, ni donnée personnelle).

Evoly est une billetterie en ligne en libre-service (monorepo : `apps/app` l'application Next.js, `apps/web` le site
vitrine, `packages/core` les règles pures, `packages/db` Prisma, `packages/i18n` les 7 langues). Les références :

| Document                    | Contenu                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `docs/CDC.md`               | Cahier des charges : récits (US) et règles de gestion (RG)                          |
| `docs/TRACABILITE.md`       | État de chaque US et RG ; `pnpm traceability` vérifie qu'elles sont citées          |
| `docs/A_FAIRE.md`           | Points en attente, par ordre d'urgence, et décisions prises                         |
| `docs/MOLLIE.md`            | Paiements (Mollie Connect pour plateformes), réponses du support de Mollie          |
| `docs/OFFRES.md`            | Offres commerciales (historique : plus proposées depuis le 13 décembre 2026)        |
| `docs/FRAIS_DE_SERVICE.md`  | Nouveau modèle (13 décembre 2026) : gratuit pour l'organisateur, frais à l'acheteur |
| `docs/DEPLOIEMENT.md`       | Serveur de production et déploiement                                                |
| `docs/MAINTENANCE.md`       | Dépendances, règle des 14 jours, exceptions                                         |
| `docs/INTERFACE.md`         | Consignes d'interface                                                               |
| `docs/DECISIONS.md`         | Décisions de design du porteur                                                      |
| `docs/SEO.md`               | Référencement : plan du site, mots clés par langue, liste de contrôle et outils     |
| `UIUX/README.md`            | Maquettes de référence (nouvelle charte), skills de `.claude/skills`, archives      |
| `social-networks/README.md` | Images d'Instagram et de LinkedIn : pistes, règles, formats, outil, légendes        |

## La mémoire du projet : le coffre Obsidian

Depuis le 30 décembre 2026, tout ce que l'on sait d'Evoly est rangé dans un coffre Obsidian, sur le Mac du porteur : `~/Documents/Obsidian Vault`.
C'est la mémoire commune de toutes les sessions : elle survit aux résumés de conversation, et chacune y lit ce que les autres ont appris (la
publicité y trouve les mots clés du référencement). Règle du porteur, pour chaque session et chaque agent :

- **Avant de travailler**, y lire `Mode d'emploi du coffre.md`, `État du moment.md`, `1 Porteur/Règles permanentes.md`, puis la note du sujet et
  celles qu'elle cite. Pour chercher : `python3 -I "$HOME/Documents/Obsidian Vault/Outils/coffre.py" chercher <mots>`. Ne jamais redemander au porteur
  ce qui y est écrit.
- **Pendant le travail**, y écrire dès que c'est établi : une décision du porteur (la date et ses mots), un fait avec sa source, un piège, une
  question qui attend. Une ligne au journal du jour (`coffre.py journal`).
- **En finissant**, corriger `État du moment.md` et la note du sujet, puis garder une version (`coffre.py enregistrer`).
- **Une session ou un agent que l'on ouvre** reçoit cette règle et le nom des notes à lire dans son premier message.
- Le coffre est privé et ce dépôt est public : rien n'est recopié du coffre ici. Dans le coffre, jamais de secret, ni de nom, d'adresse ou de téléphone
  d'une personne.
- Sur un poste sans ce coffre, ce fichier et `docs/` suffisent pour travailler : le dire au porteur.

## Travailler avec le porteur

- **Répondre en français.** Les démarches à faire de son côté (Mollie, serveur, réglages) se guident une étape à la
  fois, avec exactement quoi cliquer ou taper.
- **Finir le travail.** Le porteur veut le travail fait, en production et propre, plutôt que des rappels : quand il
  dit « fais tout maintenant », tout est fait tout de suite. Une exception à une règle du dépôt n'est faite qu'avec des
  contrôles à la place et écrite avec sa raison (par exemple dans `docs/MAINTENANCE.md`).
- **La France d'abord, tous les organisateurs** (28 décembre 2026) : Evoly est européen et se base sur la France (règles,
  prix, exemples, villes, calendrier, réglages par défaut), puis les 12 autres pays. Ses clients sont tous ceux qui vendent
  des entrées : événements sportifs, clubs de sport, groupes, chanteurs, salles, bars, humoristes, sociétés de production,
  festivals, entreprises comprises. Les cercles étudiants et les associations n'en sont qu'une petite part : jamais la cible
  ni l'exemple par défaut, dans le produit, les textes, les publications ou la prospection.
- **Aucun secret dans la conversation.** Les clés vont dans le `.env` (jamais dans un message, jamais affichées). Pour
  vérifier un `.env` sans rien dévoiler, sur le serveur, dans `/opt/evoly` :
  `awk -F= '/^(MOLLIE_[A-Z_]+|EVOLY_LEGAL_ADDRESS|EVOLY_VAT_NUMBER)=/ { v = substr($0, index($0, "=") + 1); gsub(/"/, "", v); if (v == "") s = "vide"; else if ($1 == "MOLLIE_TESTMODE") s = v; else if ($1 == "MOLLIE_API_KEY") s = substr(v, 1, 5) "…"; else if ($1 == "MOLLIE_CLIENT_ID") s = "…" substr(v, length(v) - 3); else s = "renseigné"; print $1 " : " s }' .env`
- **Claude met la production à jour, toujours avec l'accord du porteur** (demandé par lui le 28 décembre 2026) : préparer main,
  demander l'accord pour cette version-là, lancer la mise à jour, puis vérifier de l'extérieur (voir « Production »).
- **Interface conforme aux maquettes** validées de `UIUX/` (nouvelle charte du 16 décembre 2026 ; pour l'application,
  `UIUX/appli-charte/index.html`) : « à 100 % », vérifié par captures et images de différence contre les maquettes ;
  chaque écart restant est listé avec sa raison (`docs/DECISIONS.md`). Un écran sans maquette reprend les composants et
  les formes de ses voisins (rangées de réglages, sections à filets, tableaux, boutons des fenêtres dans le pied). Les
  skills de design de `.claude/skills` passent après les maquettes et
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
- Aucun mot de passe écrit en toutes lettres dans un test, même inventé : il se fabrique par un appel (`rid()`), sinon
  GitGuardian, qui surveille le dépôt, envoie une alerte au porteur. Pour une valeur exacte (le jeton d'exemple d'une
  maquette), `// ggignore` au bout de la ligne.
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
  tests des PDF demandent `pdftotext` (`brew install poppler`). Jamais la clé PostHog d'Evoly dans un essai : le serveur envoie
  lui-même les étapes du parcours, et de faux comptes entrent dans les statistiques (`docs/TRACKING.md`).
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
- Les adresses et les noms des parcours viennent de `uid()` (`apps/app/e2e/helpers.ts`), jamais de l'heure seule : deux
  parcours commencent à la même milliseconde et recevaient parfois la même adresse e-mail.
- Le dépôt est public : les exécutions de la CI se lisent sans `gh`
  (`https://api.github.com/repos/baptisthecht/evoly-app/actions/runs`).

## Production

- Un serveur avec Docker Compose (Caddy, l'application, PostgreSQL), décrit dans `docs/DEPLOIEMENT.md`. Une mise à jour,
  c'est `ops/backup.sh`, puis `ops/deploy.sh` : récupération de main, image, migrations, bascule sans coupure.
- Depuis le Mac du porteur, une clé réservée la lance et ne sait rien faire d'autre (`docs/DEPLOIEMENT.md`, « Depuis un poste, avec
  une clé réservée » ; la commande est dans la mémoire de Claude). Jamais sans l'accord du porteur, jamais pendant un scan ou une
  ouverture des ventes, une seule session à la fois. Le porteur peut toujours le faire à la main, dans `/opt/evoly`
  (utilisateur `evoly`).
- Vérifications de l'extérieur après un déploiement : `https://app.evoly.me/api/health`, les pages, l'en-tête CSP, une
  tâche planifiée qui répond 401 sans secret, les webhooks Mollie (`GET` 405, `POST` sans identifiant 400).
- Le site pendant une mise à jour se mesure avec `ops/mesure.sh`, jamais avec une connexion neuve par seconde : la ligne du Mac
  finit par en perdre, vers n'importe quel site, et Evoly a l'air en panne (`docs/DEPLOIEMENT.md`, section 9).

## État au 30 décembre 2026

- **Modèle économique** (13 décembre 2026, en ligne depuis le 20) : Evoly gratuit pour l'organisateur, formule unique
  avec toutes les fonctions, plus d'abonnement ni de commission ; frais de service de 0,49 € + 3 % (plafond 1,49 €)
  payés par l'acheteur, jamais affichés à l'organisateur ni remboursés, ni mis en avant : une note en petit près de
  « gratuit » et la fin d'une réponse, jamais de section, d'étape, de tableau ni de question qui leur soient consacrés,
  pareil pour Mollie (règle du porteur du 21 décembre 2026). Règles dans `docs/CDC.md` (section 3), décisions et limites
  dans `docs/FRAIS_DE_SERVICE.md`, grille et TVA dans `/admin/frais`. Le porteur n'a pas de comptable : Claude cherche
  et prend position sur la TVA, en disant ce qui reste à confirmer.
- **Mollie** : Evoly encaisse avec Mollie Connect pour plateformes (Stripe a refusé Evoly le 18 novembre 2026) ; compte
  validé (`docs/MOLLIE.md`).
- **Abonnement Pro et offres commerciales** : plus proposés, code gardé, offres désactivées par une migration. Les
  organisations et comptes de test se suppriment depuis leur fiche du back-office (RG-ADM-03). L'**offre Partenaire**,
  qu'un client réel a, ne se fait jamais payer ; ses acheteurs n'ont pas de frais de service.
- **Nouvelle charte** (validée le 16 décembre 2026) : rose vif #FF3D8B, encre #121216, blanc, gris neutres, Stack Sans
  Headline, Text et Notch ; rien de l'ancienne charte. Design system, espacements et composants validés le même soir ;
  logo final dans `UIUX/logos/final/`. Décisions et écarts dans `docs/DECISIONS.md`.
- **Sortie de la nouvelle charte** : en ligne depuis le 23 décembre 2026 : le nouveau site (`apps/web`, 7 langues,
  référencement, mesure) et `/start/`, toute l'application avec la personnalisation de la billetterie, la connexion par
  code et par clé d'accès, les billets PDF, les pass Wallet, le kit de salle et les e-mails (modèle C). Les finitions et
  « Continuer avec Apple » (secret à refaire avant le 21 juin 2027) y sont depuis le 24. Les suites et ce qui n'a jamais
  été vérifié : `docs/A_FAIRE.md`, « Après la sortie de la nouvelle charte ».
- **Publier un événement** (en ligne depuis le 26 décembre 2026) : un brouillon reste sous les yeux, « Aperçu » et « Publier » toujours à l'écran
  au téléphone, un refus dit tout ce qui manque avec un lien vers chaque champ, puis « Prochaines étapes » mène à la
  personnalisation et au partage (RG-EVT-13 à 15, RG-ONB-08, `docs/DECISIONS.md`). En ligne depuis le 29 : quatre corrections de la
  création au téléphone (la liste des lieux, « Modifier » dans l'aperçu, l'adresse après « En ligne », la date de fin sur iPhone ;
  RG-EVT-18), pas encore vues sur un vrai téléphone. En ligne depuis le 30 : deux rappels par e-mail au plus à qui n'a encore
  rien publié (RG-EVT-19, `docs/DECISIONS.md`).
- **Date, heure ou lieu changés** (en ligne depuis le 30 décembre 2026) : les acheteurs reçoivent un seul e-mail, dix minutes
  après la dernière modification ; l'organisateur voit avant qui sera prévenu et quoi remettre pour ne rien envoyer (RG-EVT-05,
  `docs/DECISIONS.md`).
- **Vitesse** : le porteur veut que chaque page s'affiche en 100 ms (30 décembre 2026). En ligne depuis ce jour : le navigateur ne
  reçoit que les textes de la partie visitée, avec une limite de poids testée (`docs/INTERFACE.md`, `page-weight.spec.ts`). Mesurer ce
  que l'œil lit, image par image : une animation d'entrée retarde le texte sans que les outils le voient.
- **Chaque acheteur peut vendre ses propres billets** (en ligne depuis le 28 décembre 2026) : « Vous organisez aussi ? »
  après l'achat, et l'origine « billets » comptée dans Administration › Acquisition (RG-BRD-08). Avec la même sortie : la
  France par défaut dans l'application (RG-ONB-09, RG-EVT-16, `docs/DECISIONS.md`).
- **Numéro de licence de spectacle** (en ligne depuis le 28 décembre 2026) : facultatif, en France ; sur les billets, les
  pass, le bas des pages publiques et des e-mails de campagne, avec celui d'un producteur invité (RG-ORG-09, RG-EVT-17).
- **Connexion** : le panneau est l'éventail de billets, choisi parmi quatre pistes le 23 décembre 2026 (maquette
  `UIUX/connexion`) ; il est à part du formulaire, dans `apps/app/src/components/connexion`. Le même éventail fait
  l'image de partage du site et de la connexion (`apps/web/tools/og.mjs`) ; depuis le 28 décembre 2026, un billet par sorte
  d'organisateur (`loginTickets`), que l'accueil montre aussi depuis le 30.
- **Bracelets tissés** : le porteur « adore » ceux de `UIUX/connexion/bracelet.html`, à garder tels quels pour les vendre
  plus tard depuis l'espace de l'organisateur (`docs/A_FAIRE.md`, « Plus tard »).
- **Site vitrine** : l'ancien site est remplacé par le nouveau ; plan du site, mots clés des 7 langues et
  liste de contrôle dans `docs/SEO.md` ; maquettes de référence dans `UIUX/` (`page-accueil.html`,
  `fonctionnalites.html`, `page-*.html`, `gabarits.html`, `creation-rapide*.html`). Analyse du référencement faite le 29 décembre
  2026 ; en ligne depuis le 30, avec l'accord du porteur : « Concerts et spectacles » et deux guides « Organiser », en français, et un
  concert comme exemple du site, choisi par lui sur des images (`apps/web/i18n/exemples.md`).
- **Suivi des visiteurs** : PostHog (région UE) dans l'application depuis le 22 décembre 2026, sans cookie sans accord,
  complet après accord (`docs/TRACKING.md`, RG-RGPD-04 et 05), et sur le nouveau site. Google Analytics
  et Google Ads restent tels quels, avec des adresses de page nettoyées ; l'origine d'un compte le suit jusqu'à
  Administration › Acquisition (RG-RGPD-08). Tout changement du projet PostHog attend l'accord du porteur. Bannière des cookies refaite,
  en ligne depuis le 26 décembre 2026 : une carte claire qui flotte en bas sans bloquer, choix du porteur (`docs/DECISIONS.md`). Les visites
  d'Evoly ne comptent pas : `evoly.me/?interne=oui` dans chaque navigateur, étiquette « Test » sur les comptes d'essai
  (RG-RGPD-07). Depuis le 30 décembre 2026, un e-mail à l'équipe pour chaque compte, organisation et événement créé (RG-ADM-05).
- **Lire la base de production** (demandé par le porteur le 29 décembre 2026) : en lecture seule, par `ops/lecture.sh`, sans les
  secrets ni l'identité des acheteurs ; ouvert par lui le 30, `ops/lecture.sh fermer` le referme (RG-ADM-06, `docs/DEPLOIEMENT.md`).
- **Réseaux sociaux** : l'éventail retenu pour les profils le 24 décembre 2026 ; trois autres pistes gardées comme exemples.
  Les publications seront fréquentes : partir de `social-networks/README.md` et de ses modèles, jamais d'une feuille
  blanche. Le porteur publie lui-même. Depuis le 25 décembre 2026, une astuce par semaine pour les organisateurs, en
  carrousel, avec un clin d'œil à Evoly à la fin (Instagram, page LinkedIn, profil du porteur) : un sujet concret et vivant,
  vérifié à la source, jamais une règle administrative (`social-networks/README.md`, « L'astuce de la semaine »). Depuis le
  28 décembre 2026, des posts aussi pour ses comptes personnels, Facebook d'abord : un seul à la fois, simple et vivant, comme on
  parle à sa famille et à ses amis, sans phrase sur l'image ; les textes restent hors du dépôt (« Un profil personnel », même document).
- **Prospection** : documents dans `marketing/` (hors dépôt) ; cible corrigée le 28 décembre 2026 : la France d'abord, tous
  les organisateurs, entreprises comprises ; jamais hors des 13 pays d'Evoly. Rien ne part sans l'accord du porteur, lot par lot.
- **Reversements aux lieux partenaires** : en pause (transferts entre soldes Connect à étudier).
- **Branches gardées sur GitHub** : `boutique` (à la demande du porteur) et `mollie`, déjà sur main.
