# Maquettes de la refonte A3

Pages HTML autonomes (données fictives), à ouvrir dans un navigateur. Elles ont servi à choisir la direction du
tableau de bord ; les décisions sont dans [`docs/DECISIONS.md`](../docs/DECISIONS.md) et les consignes à suivre dans
[`docs/INTERFACE.md`](../docs/INTERFACE.md).

| Fichier                 | Contenu                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `propositions.html`     | Le constat (tics relevés dans le code) et les trois pistes de départ : A l'outil, B la charte assainie, C Jour J |
| `propositions-a.html`   | La piste A avec plus ou moins de marque (A1 à A4), options à la carte, la frise sur téléphone                    |
| `propositions-a3.html`  | **A3 retenue**, cinq façons de montrer les prochains événements ; l'option 2 (bandeau) est choisie               |
| `pages-a3.html`         | A3 sur Événements, vue d'ensemble d'un événement, Commandes, Tarifs avec une fenêtre, Réglages, téléphone        |
| `pages-a3-suite.html`   | A3 sur Finances, Marketing (campagnes), Équipe (membres et rôles)                                                |
| `wallet-pass.html`      | Pass Apple Wallet et Google Wallet aux couleurs de l'organisateur (21 novembre 2026, option B retenue)           |
| `facture.html`          | Facture Pro en PDF : feuille blanche, filets fins, vrai logo (13 décembre 2026, variante sobre retenue)          |
| `frais-de-service.html` | Frais de service payés par l'acheteur : achat, e-mail, organisateur, site (13 décembre 2026, à valider)          |

## Archives

Propositions écartées, gardées pour mémoire : ce ne sont pas des références à suivre.

| Fichier                      | Contenu                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `archives/site-vitrine.html` | Première proposition de refonte du site vitrine (7 novembre 2026), écartée par le porteur ; quelques éléments à reprendre plus tard |

## Skills de design (Claude Code)

Copiés le 7 novembre 2026 dans [`.claude/skills/`](../.claude/skills/), figés au commit indiqué, avec la licence de chaque auteur : Claude les charge de lui-même dans ce dépôt (par exemple `/impeccable critique`, `/hallmark redesign`). Ce sont des consignes que l'agent suit, au même titre que du code : une mise à jour se recopie depuis la source et se relit avant d'être enregistrée.

**Ordre de priorité.** Sur le tableau de bord, les maquettes A3 ci-dessus et [`docs/INTERFACE.md`](../docs/INTERFACE.md) passent avant ces skills. Les skills servent au site vitrine, aux pages sans maquette et aux revues.

| Skills                                                                                                                                                                                                                                                 | Source (commit)                                                                | Licence    | Usage                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `impeccable`                                                                                                                                                                                                                                           | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (`687bc381bc90`)   | Apache-2.0 | Vocabulaire de design : `critique`, `audit`, `polish`, `typeset`, `layout`, `clarify`, `bolder`, `quieter`, `distill`, `harden`… ; mode « Persuade » pour le site vitrine, « Operate » pour le tableau de bord                                                  |
| `hallmark`                                                                                                                                                                                                                                             | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) (`407fa689f4a2`)       | MIT        | Pages vitrine qui ont l'air conçues, pas générées : un plancher de règles (aucun chiffre ni témoignage inventé, environ 80 mots par écran, focus visible, mouvement réduit respecté…) ; `redesign` et `audit` d'une page existante, seulement quand on le nomme |
| `better-interface`, `better-ui`, `better-typography`, `better-colors`, `better-accessibility`, `better-layout`, `better-writing`, `interface-review`, `variant`, `state-machine`, `explain-interface`                                                  | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) (`f41f027797f7`)   | MIT        | Règles mesurables : typographie, couleurs (OKLCH, contrastes), accessibilité (WCAG 2.2), mise en page, textes de l'interface ; revue d'une branche, variantes et états d'un composant                                                                           |
| `emil-design-eng`, `animate`, `review-animations`, `improve-animations`, `find-animation-opportunities`, `remove-animations`, `animation-performance`, `animation-vocabulary`, `choreograph`, `apple-design`, `mobile-native`, `break-ui`, `prototype` | [emilkowalski/skills](https://github.com/emilkowalski/skills) (`c8a79627b59d`) | MIT        | Finition et mouvement : quand animer et comment (courbes, durées, performance), sensation d'application sur téléphone, interface poussée à bout par des données extrêmes, prototypes à comparer                                                                 |

Laissés de côté :

- **Impeccable** : le lanceur `scripts/impeccable`, qui télécharge un exécutable au premier usage (contraire à [`docs/MAINTENANCE.md`](../docs/MAINTENANCE.md)), et le mode `live` qui en dépend. Sans lui, le skill lit directement `PRODUCT.md` et `DESIGN.md`.
- **Hallmark** : les aperçus des thèmes (5,6 Mo ; la marque Evoly est déjà fixée), les tests, les installateurs et la génération d'images par Together AI. Ses captures d'écran (`sloplint --render`) demandent `puppeteer-core`, absent du dépôt.
- **Jakub Krehel** : `away` (travaille seul sur une branche), `teardown` (illustrations techniques), `build-design` (maquettes Figma), `break` (doublon de `break-ui`).
- **Emil Kowalski** : `animate-expo` et `write-swift` (React Native, Swift), `ask-sonner` (Sonner n'est pas utilisé), `pick-ui-library` (un choix de bibliothèque passe par `docs/MAINTENANCE.md`).
- **Non retenus** : [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) (111 skills de théorie du design, génériques et redondants), [pstack](https://github.com/cursor/plugins/tree/main/pstack) de Cursor (méthode d'ingénierie, pas de design ; sa règle « pas de commentaires » contredit nos conventions), le skill de [shadcn](https://github.com/shadcn-ui/ui/tree/main/skills) (Evoly n'utilise pas shadcn/ui).

## Inspiration

- [recent.design](https://recent.design) : galerie de design récent (sites, interfaces, marques, vidéos de lancement, icônes) et une liste de skills de design.
