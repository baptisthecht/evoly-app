# Offres commerciales

> **Historique depuis le 13 décembre 2026.** Avec la formule unique ([`FRAIS_DE_SERVICE.md`](FRAIS_DE_SERVICE.md)),
> toutes les fonctions sont ouvertes à toutes les organisations : le Pro que donne une offre n'apporte plus rien, et
> l'abonnement n'est plus proposé. Les offres en cours, dont l'offre payante à 1 €, sont à désactiver dans
> l'administration au déploiement. Le code décrit ici reste en place. Les pages Offres du back-office sont retirées
> le 23 décembre 2026 : le code serveur des offres reste, pour une offre future.

Gérées depuis l'administration (**Administration › Offres**, `/admin/offres`), sans déploiement : création, modification,
suspension, statistiques. Une offre donne le Pro pendant une durée à une nouvelle organisation qui remplit ses
conditions, **une seule fois par organisation**, sans carte bancaire ; l'organisation redevient Free toute seule à la fin
(abonnement attribué par Evoly) et son propriétaire est prévenu 3 jours avant. Une offre **payante** (prix renseigné)
n'est accordée qu'une fois son prix payé : voir « Offre payante ».

## Options d'une offre

| Option               | Effet                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------- |
| Code de campagne     | Identifiant, lien `https://app.evoly.me/start?offre=CODE` et statistiques                    |
| Active               | Suspendre ou réactiver à tout moment ; les offres déjà attribuées ne changent pas            |
| Durée                | En mois ou en jours de Pro                                                                   |
| Prix                 | Vide : offerte. Sinon payé une fois sur Mollie (au moins 0,02), sans prélèvement ensuite     |
| Début, fin           | Heure de Bruxelles ; vides : dès maintenant, sans fin                                        |
| Public               | Toute nouvelle organisation, ou seulement par le lien de la campagne                         |
| Pays, types, sources | Pays de l'organisation, type (association, entreprise…), `utm_source` de la visite           |
| Nombre maximal       | Plafond d'organisations, jamais dépassé, même pour des inscriptions simultanées              |
| Par organisateur     | Nombre d'organisations d'un même organisateur qui en profitent                               |
| Priorité             | La plus haute l'emporte si plusieurs offres s'appliquent (puis la campagne, la plus récente) |
| Annoncer sur le site | Bandeau du site vitrine, de l'inscription et de la création rapide                           |
| Textes (7 langues)   | Bandeau (l'offre et ses conditions), mention courte (encadré Pro), bouton                    |

## Où elle apparaît

- **Site vitrine** : `apps/web/offer.js` lit l'offre en cours (`GET /api/public/offer?lang=fr&offre=CODE`) et remplit le
  bandeau, l'encadré Pro et les boutons Pro ; sans offre, les textes habituels restent (essai Pro de 14 jours).
- **Application** : l'inscription (`/register`) affiche l'offre de la campagne suivie, sinon l'offre publique. La
  création rapide de l'app (`/start`) ne s'ouvre plus qu'au lien d'une offre en cours ; sinon, elle mène à celle du
  site (`evoly.me/start/`), qui ne connaît pas les offres (`docs/DECISIONS.md`, nouveau site, lot 13).
- **Code de campagne** : `?offre=CODE` sur le site ou l'application, mémorisé 60 jours (cookie nécessaire `evoly_offer`).

## Où elle est attribuée

À un seul endroit : la création d'une organisation (`createOrganization`, `apps/app/src/server/onboarding.ts`), qui
cherche l'offre applicable (`findPromotionFor`) et l'attribue de façon atomique (`redeemPromotion`). Règles pures :
`packages/core/src/promotions.ts` ; serveur : `apps/app/src/server/promotions.ts`.

Offre payante : retenue à la création (`Subscription.offerPromotionId`), puis accordée au paiement, dans la même
transaction que celui-ci (`grantPaidOffer`, `apps/app/src/server/proBilling.ts`).

## Offre payante (RG-SUB-09)

Décidée par le porteur le 23 novembre 2026 : le Pro offert reste aux associations, les autres organisations ont
**3 mois de Pro pour 1 €**. Le premier paiement d'un client sur le compte Mollie d'Evoly est ce qui lance la vérification
de ce compte par Mollie (les ventes des organisateurs, sur leurs propres comptes, ne comptent pas).

- **À la création** : l'organisation naît en Free et garde l'offre en attente. Sur la page Abonnement, le bouton de
  l'offre (« 3 mois de Pro pour 1 € ») remplace l'essai de 14 jours, qui est refusé tant que l'offre court ;
  l'abonnement au prix normal reste proposé en second.
- **Paiement** : paiement unique sur la page de Mollie (carte, Bancontact, Apple Pay), sans mandat, dans la devise de
  l'organisation, sur le compte d'Evoly. Payé (retour sur la page Abonnement ou webhook `/api/webhooks/mollie/pro`),
  il ouvre le Pro du paiement à la fin de l'offre ; une facture est émise (ligne « Evoly Pro, offre promotionnelle »,
  sans périodicité). Ensuite rien n'est prélevé : l'organisation redevient Free, prévenue 3 jours avant, sauf si elle
  s'abonne (paiement de vérification de 0,02 €, premier prélèvement à la fin de l'offre).
- **Remboursement** : offre épuisée, suspendue ou déjà accordée au moment du paiement, ou Pro déjà actif : le paiement
  est remboursé une seule fois (repris par la tâche horaire si Mollie ne répond pas), sans facture.
- **Fin de l'offre** : une offre terminée, suspendue ou épuisée n'est plus proposée ; l'essai revient.
- **Partenaires** : l'offre Partenaire, attribuée par Evoly, n'est jamais concernée (ni bouton, ni paiement).

## Statistiques

Par offre : bénéficiaires (et plafond), encore sous l'offre, ont publié un événement, ont vendu, sont passés au Pro
payant après l'offre. Offre payante : les bénéficiaires sont celles qui l'ont payée ; celles qui l'ont retenue sans la
payer encore sont comptées à part (« en attente de paiement »). Voir aussi **Administration › Acquisition** pour la
source des inscriptions.

## Offre de lancement

Reprise en base par la migration `20261021090000_promotions` (code `lancement-2026`, 3 mois de Pro, jusqu'au
31 mars 2027 à 23 h 59, textes dans les 7 langues). À l'échéance, elle s'arrête d'elle-même, sur le site comme dans
l'application.
