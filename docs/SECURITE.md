# Sécurité d'Evoly

Complément de la section 13 du cahier des charges : ce qui est en place, les exceptions assumées et ce qui reste à faire avant le lancement.

## Dépendances

- **Mises à jour** : la garde d'envoi affiche chaque semaine les nouvelles versions, installées après 14 jours (`docs/MAINTENANCE.md`) ; Dependabot ne propose plus que les mises à jour des actions GitHub (`.github/dependabot.yml`).
- **Vulnérabilités connues** : la garde d'envoi bloque toute faille modérée ou plus grave, dans toutes les dépendances (`pnpm audit --audit-level moderate`) ; la tâche `audit` de l'intégration continue fait échouer toute modification qui introduit une vulnérabilité élevée ou critique dans les dépendances de production (`pnpm audit --prod --audit-level high`).

### Exclusions justifiées

Depuis le 18 novembre 2026, sur décision du propriétaire, un avis de picomatch qui vise toutes les versions jusqu'à la dernière, 4.0.7 (publiée le 24 août 2026) : aucune version corrigée n'existe. La faille demande un motif choisi par l'attaquant (extglob répété à une seule branche, comme `+(*)`). picomatch ne sert qu'aux outils de construction, de test et de développement, avec des motifs écrits dans leur configuration : lint-staged, Vite et Vitest (par fdir et tinyglobby). next-intl le tire par @parcel/watcher, qui ne sert qu'à son extracteur de messages, qu'Evoly n'active pas (`apps/app/next.config.ts`), et better-auth par Vitest, une dépendance facultative ; ces deux chemins passent par les dépendances de production, la tâche `audit` de l'intégration continue l'exclut donc aussi. Le code d'Evoly n'importe aucune bibliothèque de motifs. À retirer quand une version corrigée aura 14 jours.

| Avis                        | Paquet            | Pourquoi il ne s'applique pas                                                                                                                           | Retrait                                  |
| --------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| GHSA-fc5q-39xc-vjpf (élevé) | picomatch ≤ 4.0.7 | expression régulière lente avec un motif piégé (extglob répété comme `+(*)`) : les motifs viennent de la configuration des outils, jamais d'un visiteur | quand une version corrigée aura 14 jours |

Plus aucun avis de node-forge n'est exclu : la bibliothèque est retirée depuis le 29 décembre 2026, `node:crypto` signe les pass Apple Wallet à sa place (`docs/MAINTENANCE.md`). L'avis exclu le 28 décembre (GHSA-v27q-xm59-5w47) n'a donc plus d'objet. Les exclusions d'avant étaient déjà retirées : 1.4.3, installée le 18 novembre 2026, corrigeait les 4 avis exclus du 16 au 18 novembre (client TLS, `forge.http`, signatures Ed25519) ; des 9 avis exclus jusqu'au 7 novembre, 8 étaient corrigés depuis 1.4.1 et le neuvième (GHSA-86w9-cpqp-85rv, vérification de signatures RSA) ne visait que les versions jusqu'à 1.4.0.

Toute nouvelle exclusion se déclare dans `package.json` (`pnpm.auditConfig.ignoreGhsas`) et s'explique ici, dans un tableau : avis, paquet, pourquoi il ne s'applique pas, date de retrait.

## Journaux sans données personnelles (RG-RGPD-03)

Les erreurs sont journalisées par `safeError()` (`apps/app/src/lib/redact.ts`) : message seul, jamais l'objet complet, adresses e-mail et numéros masqués. Les erreurs des webhooks de Mollie sont journalisées de la même façon.

## Mesures en place

Authentification par Better Auth (mots de passe hachés en scrypt, vérification d'e-mail, limitation des tentatives, double authentification), fonction d'autorisation unique `can()`, politique de sécurité du contenu et en-têtes de sécurité, cookies `HttpOnly`, `Secure` et `SameSite`, limitation de débit, jetons aléatoires stockés hachés, webhooks idempotents (Resend : signés ; Mollie : identifiant seul, paiement toujours relu chez Mollie), jetons OAuth des comptes Mollie chiffrés en base, journal d'audit.

Lecture de la base depuis un poste (RG-ADM-06, `docs/DEPLOIEMENT.md`) : la protection vient des droits du compte dans PostgreSQL, pas du script. Vérifié le 30 décembre 2026 sur une base d'essai, une trentaine de tentatives toutes refusées par la base : écrire, même en rouvrant la transaction en écriture ; lire un secret ou un acheteur ; changer de compte ; lire un fichier ou lancer un programme ; détourner `psql`. Deux surprises corrigées : un compte sans aucun droit peut créer des « gros objets » dans PostgreSQL, et l'objet d'un e-mail contient le code de connexion.

## Avant le lancement : test d'intrusion externe

À confier à un prestataire indépendant (CDC section 13.1). Périmètre proposé :

- **Application organisateur** (`app.evoly.me`) : authentification et double authentification, cloisonnement entre organisations, rôles et permissions, actions serveur, exports, imports de contacts.
- **Billetterie publique** (sous-domaines et domaines personnalisés) : réservation et paiement, codes promo et de prévente, revente, « retrouver mes billets », liens magiques, protection anti-robots.
- **Scanner** (`scanner.evoly.me`) : liens bénévoles, validation des billets, fonctionnement hors ligne.
- **Points d'entrée techniques** : webhooks de Mollie et des e-mails, retour de l'autorisation Mollie (OAuth), tâches planifiées, téléversement de fichiers.

Hors périmètre : Mollie, Resend et l'hébergeur, testés par leurs propres soins.
