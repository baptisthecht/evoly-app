# Maintenance des dépendances

## Contrôles obligatoires avant chaque enregistrement

À chaque `git commit`, git lance `ops/precommit.sh`. L'enregistrement est **refusé** si la mise en forme des fichiers enregistrés, les types ou les tests (cœur, traductions, serveur de l'app) échouent. Les tests du serveur ont besoin d'une base PostgreSQL de test (`DATABASE_URL`, par défaut `postgresql://evoly:evoly@localhost:5432/evoly`).

Ces contrôles, comme ceux de l'envoi, ne se contournent jamais (`--no-verify` interdit).

## Contrôles obligatoires avant chaque envoi

À chaque `git push`, git lance `ops/prepush.sh` (installé par `pnpm install`, via simple-git-hooks). L'envoi est **bloqué** si :

1. `pnpm audit` trouve une faille **modérée ou plus grave** (les exceptions justifiées sont listées dans `docs/SECURITE.md`) ;
2. un fichier n'est pas formaté par **Prettier** (`pnpm format` corrige).
3. les **tests** échouent ou la **couverture** passe sous le seuil (`pnpm -r test`) ;
4. la **construction** de l'app ou les **parcours complets** échouent (`bash ops/e2e.sh`, exactement comme l'intégration continue).

Si l'envoi passe ces contrôles, l'intégration continue passe aussi.

Une fois par semaine, le même contrôle affiche les **nouvelles versions** (`ops/versions-check.mjs`).

## Migrer sans casser

1. **Âge minimal de 14 jours.** On n'installe jamais une version publiée depuis moins de 14 jours : une version piégée (attaque de la chaîne d'approvisionnement) est en général repérée et retirée dans ce délai. Jamais de version candidate (alpha, beta, rc).
2. **Mises à jour mineures** : appliquées ensemble, puis vérification complète (types, tests du cœur, des traductions et de l'app, construction). Enregistrées seulement si tout passe.
3. **Versions majeures** : une par une, notes de migration lues, code adapté, vérification complète, enregistrement séparé.
4. **Exceptions** : `@types/node` suit la version de Node du serveur (22) ; une majeure qui demande une réécriture importante (par exemple TypeScript 7) attend que l'écosystème (Next.js, Prisma) la prenne en charge.

## Dependabot

Les dépendances npm passent par la vérification hebdomadaire ci-dessus (âge minimal de 14 jours, majeures une par une) : Dependabot ne propose plus de mises à jour npm, qui contredisaient cette règle. Il garde les actions GitHub (`.github/dependabot.yml`), avec le même délai de 14 jours. Les alertes de sécurité de GitHub restent actives.

## Décisions en cours

| Dépendance                          | Version          | Décision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| node-forge                          | 1.4.0 → 1.4.2    | Installée le 7 novembre 2026, 11 jours après sa publication au lieu de 14, sur décision du propriétaire, pour une mise en production le jour même. Contrôles faits à la place des 3 jours restants : code de `lib/` identique à la version v1.4.2 sur GitHub, empreinte conforme au registre, publiée par le mainteneur habituel, aucun script d'installation. 1.4.2 plutôt que 1.4.1 : 1.4.1 cassait `pem.decode()` sur une entrée qui n'est pas du texte, corrigé le jour même. Les 9 exclusions de `docs/SECURITE.md` sont retirées. |
| node-forge                          | 1.4.2 → 1.4.3    | Installée le 18 novembre 2026, 14 jours après sa publication (4 novembre 2026). Corrige 5 failles, dont aucune ne touchait la signature des pass (vérification de chaînes de certificats, client TLS, `forge.http`, Ed25519). Les 4 que `pnpm audit` signalait depuis le 16 novembre, exclues jusque-là, ne le sont plus (`docs/SECURITE.md`, `package.json`).                                                                                                                                                                          |
| effect (par Prisma)                 | 3.20.0 → 3.22.4  | Imposée le 21 novembre 2026 dans `pnpm.overrides` : faille élevée GHSA-7589-6fvf-x4pw (expression régulière trop coûteuse dans `Schema.TemplateLiteral`), signalée le 20 novembre, corrigée en 3.22.1 ; Prisma 7.10 fixe encore 3.20.0. La 3.22.4, publiée le 22 octobre 2026, est la plus récente des 3.22 âgée d'au moins 14 jours. À retirer quand Prisma l'aura relevée.                                                                                                                                                            |
| cross-spawn (par Prisma)            | 7.0.6 → 7.1.2    | Imposée le 14 décembre 2026 dans `pnpm.overrides` : trois failles (une critique, deux élevées) signalées par la garde d'envoi, toutes sur Windows (injection de commande ou d'argument), corrigées en 7.1.1. Le serveur tourne sous Linux et le paquet ne sert qu'à l'outil de développement de Prisma. La 7.1.2, publiée le 29 novembre 2026, a 15 jours. À retirer quand Prisma l'aura relevée.                                                                                                                                       |
| ws (par jsdom)                      | 8.22.0 → 8.23.1  | Imposée le 14 décembre 2026 dans `pnpm.overrides` : faille élevée GHSA-37g9-w4hg-h9qr (mémoire épuisée par des réponses pong sans limite), corrigée en 8.23.0. jsdom ne sert qu'aux tests de composants. La 8.23.1, publiée le 27 novembre 2026, a 17 jours. À retirer quand jsdom l'aura relevée.                                                                                                                                                                                                                                      |
| node-forge                          | 1.4.3 → 1.4.4    | Installée le 14 décembre 2026, 21 jours après sa publication (23 novembre 2026). Corrige la faille faible GHSA-w73w-hhm4-q25p (clés RSA à plusieurs facteurs premiers lues comme des clés à deux facteurs) ; la signature des pass Wallet utilise des clés RSA ordinaires. Tests des pass Wallet relancés.                                                                                                                                                                                                                              |
| nodemailer                          | 6.10.1 → 10.0.11 | Migrée le 12 octobre 2026 : 16 failles corrigées (6 élevées).                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| prisma                              | 8.0.0            | Version candidate seulement : on attend la version stable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| typescript                          | 7                | Réécriture du compilateur : on attend la prise en charge par Next.js.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| @types/node                         | 26               | Reste en 22, comme Node sur le serveur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| vitest, @vitest/coverage-v8         | 5                | À migrer ensemble.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| dotenv, imapflow, @types/nodemailer | 18, 2, 8         | À migrer une par une.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Couverture de tests

`pnpm test` mesure la couverture (cœur et code serveur de l'app) et échoue sous le seuil ; l'intégration continue le lance à chaque envoi.

**Cliquet** : après chaque série de tests ajoutés, les seuils sont relevés ; ils ne sont jamais abaissés. Chaque seuil vaut la mesure moins un demi-point, arrondie à l'entier inférieur : une petite différence d'environnement (la base neuve de l'intégration continue) ne fait pas échouer un envoi. Le 12 octobre, un seuil réglé sans marge (70 % des branches pour 70,11 % mesurés en local, 69,94 % dans l'intégration continue) a fait échouer l'intégration continue : d'où cette règle, et la base neuve de la garde. Objectif : s'approcher de 100 %.

| Partie                                              | Instructions | Branches | Fonctions | Lignes | Mesuré le                                                                                                                                                                                |
| --------------------------------------------------- | ------------ | -------- | --------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cœur (`packages/core`)                              | 98,8 %       | 94,1 %   | 100 %     | 99,5 % | 12 octobre 2026                                                                                                                                                                          |
| Serveur de l'app (`apps/app/src/server`, `src/lib`) | 82,5 %       | 70,1 %   | 83,8 %    | 87,7 % | 12 octobre 2026, après les séries « argent et sécurité », « événements, tarifs, e-mails et finances », « équipe, questions, campagnes, back-office, domaines, marque, scanner, revente » |

Les écrans sont couverts par les parcours complets (Playwright, `apps/app/e2e`). `pnpm traceability` liste les règles du cahier des charges qu'aucun test ne cite : chaque nouveau test nomme la règle qu'il vérifie (par exemple « RG-POS-04 »).

## Tests des composants du navigateur (depuis le 18 octobre 2026)

Les composants React sont testés dans un navigateur simulé (Vitest, jsdom, Testing Library), sans base de données :
`pnpm --filter @evoly/app test:components`, lancé aussi par `pnpm -r test` et donc par la CI. La couverture est mesurée
sur tous les composants de `src/components`, y compris ceux qui n'ont pas encore de test : le chiffre est bas au départ,
mais honnête. Même cliquet que pour le serveur : les planchers de `vitest.components.config.ts` sont relevés à chaque
série de tests ajoutés, jamais abaissés. Un bug corrigé dans un composant reçoit un test qui échoue avec l'ancien code
(vérifié en remettant l'ancien code le temps d'un essai), comme celui de la caméra du scanner.

Depuis le 18 octobre 2026, la mesure des composants couvre aussi les écrans du tableau de bord (`src/app/**/[A-Z]*.tsx`,
les fichiers de route en minuscules exclus). Le pourcentage a baissé ce jour-là parce que la mesure est devenue complète,
pas parce que des tests ont disparu : les planchers ont été fixés sur cette nouvelle mesure, et le cliquet reprend de là.
