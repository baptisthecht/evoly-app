# Evoly - Cahier des charges v2

> Document de référence pour la reconstruction de l'app organisateurs, de la billetterie publique et du scanner.
> Toute décision d'implémentation doit être cohérente avec ce document. Toute évolution doit y être reportée.
> Remplace `CDC Evenly.md` (v1). Le schéma de données correspondant est `packages/db/prisma/schema.prisma`.

|         |                                                 |
| ------- | ----------------------------------------------- |
| Version | 2.0                                             |
| Date    | 28 septembre 2026                               |
| Éditeur | Evoly Solutions                                 |
| Statut  | À valider (voir section 17, décisions ouvertes) |

---

## Sommaire

1. [Objet du document et conventions](#1-objet-du-document-et-conventions)
2. [Vision et positionnement](#2-vision-et-positionnement)
3. [Modèle économique](#3-modèle-économique)
4. [Offres et fonctionnalités](#4-offres-et-fonctionnalités)
5. [Périmètre et priorités](#5-périmètre-et-priorités)
6. [Architecture technique](#6-architecture-technique)
7. [Exigences transversales](#7-exigences-transversales)
8. [Modèle de données](#8-modèle-de-données)
9. [Parcours et fonctionnalités](#9-parcours-et-fonctionnalités)
10. [Catalogue des e-mails](#10-catalogue-des-e-mails)
11. [Tâches planifiées](#11-tâches-planifiées)
12. [Webhooks Mollie](#12-webhooks-mollie)
13. [Sécurité](#13-sécurité)
14. [Qualité et tests](#14-qualité-et-tests)
15. [Reprise de la v1](#15-reprise-de-la-v1)
16. [Plan de réalisation](#16-plan-de-réalisation)
17. [Décisions à valider](#17-décisions-à-valider)

- [Annexe A - Glossaire](#annexe-a--glossaire)
- [Annexe B - Rôles système et permissions](#annexe-b--rôles-système-et-permissions)
- [Annexe C - Calculs de référence](#annexe-c--calculs-de-référence)
- [Annexe D - Liens et textes de référence](#annexe-d--liens-et-textes-de-référence)
- [Annexe E - Sort des fonctionnalités de la v1](#annexe-e--sort-des-fonctionnalités-de-la-v1)

---

## 1. Objet du document et conventions

### 1.1 Objet

Ce cahier des charges décrit l'intégralité du produit Evoly côté organisateurs, participants et contrôle d'accès : fonctionnalités, règles de gestion, modèle économique, architecture, données, sécurité et qualité. Il sert de base au développement de la nouvelle app, qui repart du monorepo existant sans en reprendre l'interface ni les parcours d'argent (voir section 15).

### 1.2 Ce qui change par rapport à la v1

| Sujet                    | v1                                                                                          | v2                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Commission               | 5 % (Free) ou 2,5 % (Pro) au-delà d'un quota mensuel de billets offerts                     | 0,29 € + 2 % par billet payant, plafonnée à 2,50 € (Free) ou 1 € (Pro), sans quota |
| Frais bancaires          | Payés par Evoly (charges de destination)                                                    | Payés par l'organisateur, au coût réel, prélevés directement par Mollie            |
| Qui paie                 | Commission affichée à l'acheteur                                                            | Tout est inclus dans le prix du billet : l'acheteur paie le prix affiché           |
| Argent des organisateurs | Solde interne, réserve de 20 %, virements manuels                                           | Aucun solde interne : Mollie verse directement l'organisateur                      |
| Revente                  | Argent versé à l'organisateur, vendeur non remboursé, prix jusqu'à 2 fois le prix d'origine | Nouvelle commande pour l'acheteur, vendeur remboursé, prix plafonné au prix payé   |
| Prix dynamiques          | Absents                                                                                     | Paliers automatiques par date ou par quantité (Pro)                                |
| Membres et rôles         | Toutes offres                                                                               | Pro                                                                                |
| International            | Français et euros codés en dur                                                              | Langues et devises dès la conception                                               |
| Design                   | Aucun design system                                                                         | Design system repris de la charte Evoly                                            |
| Slogan                   | « La billetterie honnête »                                                                  | « Ton prochain souvenir t'attend »                                                 |

Depuis le 13 décembre 2026, la commission, l'abonnement Pro et les fonctions réservées au Pro de la colonne v2 sont remplacés par une formule unique et gratuite, avec des frais de service payés par l'acheteur (section 3).

### 1.3 Conventions

- **Priorités** : **P0** = indispensable au lancement ; **P1** = dans les mois qui suivent le lancement ; **P2** = plus tard.
- **Règles de gestion** : numérotées `RG-DOMAINE-NN` (exemple : `RG-PAY-03`). Elles sont normatives.
- **User stories** : `US-DOMAINE-NN`, au format « En tant que…, je peux… ».
- **⚠** signale une décision encore à valider. La liste complète est en section 17. En attendant, la valeur indiquée est celle à implémenter.
- **Vocabulaire** : organisateur (client d'Evoly), participant ou acheteur (achète des billets), tarif (type de billet), palier (prix dynamique d'un tarif), commande, billet, revente, frais de service (part d'Evoly, payée par l'acheteur), frais bancaires (part de Mollie), commission (part d'Evoly dans l'ancien modèle, prise à l'organisateur).
- **Montants** : sauf mention contraire, exprimés en euros. Le prix d'un billet est celui que l'organisateur a fixé ; l'acheteur paie en plus les frais de service (section 3.2).

---

## 2. Vision et positionnement

### 2.1 Le produit

Evoly est une billetterie en ligne en libre-service. Un organisateur crée son événement en une minute, le vend sur sa propre page, encaisse sur son propre compte Mollie et contrôle les entrées avec un téléphone. Les participants achètent en un tap, avec Apple Pay, Google Pay, leur carte ou le moyen de paiement local de leur pays.

### 2.2 Promesse

- Créer un événement en 60 secondes, sans formation.
- Evoly est 100 % gratuit pour l'organisateur : ni abonnement, ni commission, toutes les fonctions.
- Un achat en un tap pour les participants ; des frais de service plafonnés, annoncés avant le paiement.
- La revente entre participants par un simple lien, sans messages ni négociation.
- Des statistiques en direct, du premier billet vendu au dernier scan.

### 2.3 Identité

- **Slogan** : « Ton prochain souvenir t'attend. » (tutoiement assumé dans le slogan uniquement).
- **Ton** : vouvoiement pour les organisateurs dans toute l'app et le site. Phrases courtes, concrètes, sans jargon.
- **Charte** : voir section 7.2.

### 2.4 Cibles

Tous ceux qui vendent des entrées, entreprises comprises (décision du porteur, 28 décembre 2026) :

- Événements sportifs et clubs de sport ; groupes, chanteurs, humoristes et sociétés de production.
- Salles, bars, clubs et autres lieux de vie nocturne ; festivals ; entreprises, collectifs et indépendants.
- Associations, comités, cercles et associations étudiantes : une petite part, jamais la cible ni l'exemple par défaut.

### 2.5 Marchés

Le produit est conçu pour l'Europe puis le reste du monde. Ordre de déploiement commercial indicatif :

1. La France d'abord, puis le reste du socle francophone : Belgique, Luxembourg, Suisse romande.
2. Royaume-Uni et Irlande.
3. Pays-Bas et pays nordiques.
4. Allemagne, Espagne, Italie.
5. Amérique du Nord et Australie.

Le détail des conditions par pays (devise, part fixe et plafond des frais de service, moyens de paiement mis en avant, fiscalité) est traité pays par pays avant chaque ouverture.

### 2.6 Positionnement concurrentiel

- **Référence mondiale** : Eventbrite, seul concurrent en libre-service présent presque partout.
- **Champions locaux** : Weezevent, Billetweb, Yurplan, Shotgun, HelloAsso (France et Belgique), Ticket Tailor (Royaume-Uni), Billetto (pays nordiques), Weeztix (Pays-Bas), Luma (événements communautaires).
- Evoly est gratuit pour l'organisateur, qui choisit la billetterie : l'essai ne lui coûte rien. Evoly se rémunère par des frais de service payés par l'acheteur, plafonnés à 1,49 € par billet.
- Evoly reste « honnête par conception » : frais de service plafonnés, affichés avec le total avant le paiement, revente au prix payé, prix dynamiques annoncés à l'avance. La réglementation évolue vers l'affichage du prix total dès le premier écran (États-Unis, Royaume-Uni, Digital Fairness Act européen en préparation) : le réglage « prix frais compris » de RG-FEE-22 est prévu pour cela.

---

## 3. Modèle économique

> **Modèle du 13 décembre 2026.** Evoly est gratuit pour l'organisateur : ni abonnement ni commission. L'acheteur paie
> des frais de service en plus du prix du billet. Cette section décrit ce modèle ; ses décisions, ses limites connues
> et les points à confirmer sont dans [`FRAIS_DE_SERVICE.md`](FRAIS_DE_SERVICE.md). Les commandes réservées avant ce
> modèle gardent leur commission et leurs relevés.

### 3.1 Offres

|                             | Formule unique                                                      | Offre Partenaire                        |
| --------------------------- | ------------------------------------------------------------------- | --------------------------------------- |
| Prix pour l'organisateur    | 0 €, sans carte bancaire, toutes les fonctions                      | 0 €, attribuée par Evoly                |
| Billets gratuits            | Sans frais de service, sans limite                                  | Sans frais de service, sans limite      |
| Frais de service par billet | 0,49 € + 3 % du prix payé, plafonnés à 1,49 €, payés par l'acheteur | Aucun                                   |
| Frais bancaires             | Ceux de Mollie, prélevés sur le compte Mollie de l'organisateur     | Ceux de Mollie, prélevés sur son compte |

Les paramètres sont stockés en base (`Plan.serviceFeeRateBps`, `PlanCurrencyTerms.serviceFeeFixedMinor` et `serviceFeeCapMinor`) et réglables sans redéploiement, depuis l'administration (section 9.24). Les offres Free et Pro existent encore en base et portent la même grille ; elles ne se distinguent plus pour l'organisateur (section 3.5).

### 3.2 Frais de service

- **RG-FEE-01** : pour chaque billet payant, frais de service = arrondi(part fixe + prix payé × taux), plafonnés. Arrondi au centime le plus proche, 0,5 arrondi vers le haut.
- **RG-FEE-02** : le prix payé est le prix effectif du billet, après palier et après code promo.
- **RG-FEE-03** : un billet gratuit (prix payé égal à 0, code de gratuité compris) n'a aucun frais de service.
- **RG-FEE-04** : la grille prise en compte est celle de l'organisation au moment où la commande est réservée (formule gratuite ou offre Partenaire). Elle est figée dans la commande, avec la TVA appliquée (`Order.serviceFeeSnapshot`). Une grille modifiée en administration, dans les bornes de `SERVICE_FEE_LIMITS`, ne vaut que pour les commandes à venir.
- **RG-FEE-05** : part fixe, taux et plafond sont définis par devise (`PlanCurrencyTerms`). En euros (grille de décembre 2026) : part fixe 0,49 €, taux 3 %, plafond 1,49 €. Livre sterling : 0,42 £ et 1,27 £ ; franc suisse : les montants de l'euro. Offre Partenaire : 0.
- **RG-FEE-06** : les frais de service de la commande sont la somme des frais de ses billets et de ses options (RG-OPT-06). L'acheteur paie le prix des billets (`Order.totalMinor`) plus ces frais (`Order.serviceFeeMinor`), en un seul paiement créé sur le compte Mollie de l'organisateur ; les frais sont transmis à Mollie en frais d'application (`applicationFee`), versés sur le solde d'Evoly. Le plafond de Mollie sur les frais d'application reste appliqué (montant du paiement moins 0,35 € et 6 % de ce montant).
- **RG-FEE-07** : plus aucune commission n'est prélevée à l'organisateur : `Order.applicationFeeMinor` et `unitFeeMinor` valent 0 pour toute nouvelle commande ; une commande réservée avant le 13 décembre 2026 garde ses montants. Il n'existe ni quota de billets offerts ni compteur mensuel.

Exemples (euros) :

| Prix du billet | Frais de service | Total payé par l'acheteur |
| -------------- | ---------------- | ------------------------- |
| 1,00           | 0,52             | 1,52                      |
| 5,00           | 0,64             | 5,64                      |
| 10,00          | 0,79             | 10,79                     |
| 20,00          | 1,09             | 21,09                     |
| 30,00          | 1,39             | 31,39                     |
| 33,17 et plus  | 1,49 (plafond)   | prix + 1,49               |

### 3.3 Frais bancaires

- **RG-FEE-10** : les paiements sont créés sur le compte Mollie de l'organisateur, qui les encaisse. Mollie y prélève ses frais selon sa propre grille, au coût réel. Evoly ne touche aucune marge sur ces frais.
- **RG-FEE-11** : les frais dépendent du moyen de paiement et du pays du compte Mollie. Repères pour un compte belge (grille Mollie relevée le 18 novembre 2026, celle des estimations d'Evoly) : carte européenne de particulier 1,8 % + 0,25 € ; carte professionnelle européenne 2,9 % + 0,25 € ; carte hors Europe 3,25 % + 0,25 € ; Bancontact 0,39 € ; iDEAL 0,32 €. Un remboursement coûterait 0,25 € (selon des sources tierces, à confirmer avec Mollie).
- **RG-FEE-12** (supprimée de l'interface le 13 décembre 2026) : les frais bancaires ne sont plus affichés à l'organisateur ni portés sur un relevé ; ils se lisent chez Mollie. `Order.paymentFeeMinor` et l'estimation d'après la grille de Mollie (RG-FEE-11) ne servent plus qu'aux retenues de RG-REF-10 et de RG-FEE-51.
- **RG-FEE-13** : le montant payé par l'acheteur, frais de service compris, est le même quel que soit le moyen de paiement. Aucun surcoût selon le moyen de paiement (interdit dans l'Union européenne pour les cartes des particuliers).

### 3.4 Qui paie

- **RG-FEE-20** : les frais de service sont payés par l'acheteur, en plus du prix du billet. Les frais bancaires de Mollie restent à l'organisateur, prélevés par Mollie sur son compte (RG-FEE-10, 11 et 13) ; ils portent sur le montant payé, frais de service compris, soit de 0 à 3 centimes de plus par billet payé par carte européenne de particulier, et de 1 à 5 avec les autres cartes.
- **RG-FEE-21** : les pages de l'organisateur sont au prix du billet : tarifs, commandes, recettes, exports et statistiques. Elles n'affichent ni frais de service, ni frais bancaires, ni montant net ; le champ « Vous percevez », les prix ronds et l'estimation par tarif sont retirés, comme la rubrique « Vos frais » des réglages des paiements.
- **RG-FEE-22** : côté acheteur, le prix affiché d'un tarif est le prix du billet. Dès qu'un billet payant est choisi, le récapitulatif montre une ligne « Frais de service » et le total à payer, toujours avant le bouton de paiement (sélecteur de billets et panier), avec la mention « non remboursables ». Un réglage de la plateforme permettra d'afficher le prix frais compris dès la liste des tarifs, le jour où il le faudra (pas encore codé). L'offre Partenaire n'a aucun frais de service.
- **RG-FEE-23** : l'e-mail de confirmation et la page de la commande de l'acheteur détaillent le prix des billets, les frais de service et le total. Les frais y sont présentés comme vendus par Evoly, avec son nom, son adresse, son numéro de TVA (`EVOLY_LEGAL_NAME`, `EVOLY_LEGAL_ADDRESS`, `EVOLY_VAT_NUMBER`) et la TVA comprise.
- **RG-FEE-24** : les frais de service sont expliqués dans la FAQ du site et dans les conditions d'utilisation des organisateurs (site vitrine, section 9.25).

Exemple : billet à 10 € pour un événement en Belgique. L'acheteur paie 10,79 € ; l'organisateur reçoit 10 € moins les frais de Mollie ; Evoly reçoit 0,79 €, dont 0,14 € de TVA, soit 0,65 € hors TVA.

### 3.5 Abonnement Pro (plus proposé)

Formule unique depuis le 13 décembre 2026 : plus d'abonnement Pro, d'essai ni d'offre payante à l'écran. Toutes les fonctions jusque-là réservées au Pro sont ouvertes à toutes les organisations (`getPlans()` donne toutes les fonctions à toutes les offres) : membres et rôles, plusieurs organisations, paliers de prix, marque et domaines personnalisés, e-mails marketing et automatisations, plan de salle, billetterie intégrable, ambassadeurs, options, tables, boutique. Les plafonds existants restent (RG-MKT-07). Le code de l'abonnement (essai, paiement, renouvellement) reste en place sans être proposé, pour une offre payante future : les règles RG-SUB-01 à 06 et 09 décrivent ce code et ne valent que pour un abonnement déjà en cours ; là où elles parlent d'un retour en Free, l'organisation garde toutes les fonctions. L'offre Partenaire reste attribuée par un administrateur : ses acheteurs ne paient aucun frais de service.

- **RG-SUB-01** : l'abonnement Pro est vendu par Evoly sur son propre compte Mollie (pas sur le compte de l'organisateur), avec un client Mollie par organisation, créé au premier paiement. Evoly tient les périodes et prélève chaque renouvellement sur le mandat de l'organisation (paiements récurrents), sans l'API des abonnements de Mollie.
- **RG-SUB-02** : essai de 14 jours sans carte bancaire, une seule fois par organisation (jamais après un abonnement payé) ; à sa fin, sans abonnement, retour en Free sans rien perdre. S'abonner sans période en cours : la première période (mensuelle ou annuelle) commence tout de suite et se paie sur la page de Mollie (carte, Bancontact…), qui crée le mandat des renouvellements (carte, ou prélèvement SEPA après Bancontact). S'abonner pendant une période en cours (essai, Pro offert, offre de lancement) : rien à payer avant sa fin ; la page de Mollie demande seulement un paiement de vérification de 0,02 €, remboursé aussitôt et jamais facturé, qui enregistre le moyen de paiement ; le premier prélèvement a lieu à la fin de la période, comme un renouvellement, annoncé par un e-mail de confirmation puis un rappel 7 jours avant. Payée après la fin de la période, la vérification déclenche le premier prélèvement tout de suite.
- **RG-SUB-03** : une notification prévient le propriétaire 3 jours avant la fin d'un essai, avec l'invitation à s'abonner (plus d'e-mail depuis le 22 décembre 2026, avec ceux de l'ancien modèle). Depuis le 13 décembre 2026, le préavis de fin d'un Pro offert par Evoly n'est plus envoyé (tâche arrêtée) : cette fin ne retire plus rien.
- **RG-SUB-04** : résiliation possible à tout moment depuis l'espace de facturation : plus aucun prélèvement. Elle prend effet à la fin de la période payée, sans remboursement au prorata ; l'organisation repasse alors en Free. L'abonnement peut être repris d'ici là, sans paiement.
- **RG-SUB-05** : passage du mensuel à l'annuel (ou l'inverse) possible à tout moment : il prend effet au prochain renouvellement, sans prorata ; revenir au choix en cours annule le changement. Un rappel part 7 jours avant le prélèvement d'un renouvellement annuel ou d'un changement de périodicité ; la facture de chaque paiement annonce la date et le montant du suivant.
- **RG-SUB-06** : renouvellement prélevé au plus tôt la veille de l'échéance. Paiement échoué : abonnement impayé, notification à chaque échec (plus d'e-mail depuis le 22 décembre 2026), bandeau dans l'app ; Evoly retente le prélèvement 3 jours puis 6 jours après le premier échec, et l'organisateur peut régler la période impayée sur la page de Mollie, avec un nouveau moyen de paiement. Un paiement contesté auprès de la banque rend sa période de nouveau due. Au-delà de 7 jours d'impayé, l'abonnement prend fin : rétrogradation automatique en Free.
- **RG-SUB-07** (supprimée le 13 décembre 2026) : le passage en Pro ne change plus rien aux nouvelles commandes ; la grille des frais de service est la même pour les offres Free et Pro (RG-FEE-05).
- **RG-SUB-08** (supprimée le 13 décembre 2026) : le retour en Free ne retire plus aucune fonction : ni domaines désactivés, ni marque masquée, ni automatisations arrêtées, ni membres suspendus, ni organisation en lecture seule. L'e-mail de retour en Free n'est plus envoyé.
- **RG-SUB-09** (plus proposée depuis le 13 décembre 2026 : le Pro qu'elle ouvre n'apporte plus rien, et les offres commerciales sont à désactiver dans l'administration au déploiement) : offre payante (docs/OFFRES.md) : une offre commerciale peut avoir un prix, payé une fois sur la page de Mollie, sans mandat. L'organisation qui la reçoit naît en Free avec l'offre en attente, qui remplace l'essai (RG-SUB-02) tant qu'elle court ; payée, elle ouvre le Pro jusqu'à la fin de l'offre, avec une facture, puis l'organisation redevient Free sans aucun prélèvement (avertissement de RG-SUB-03). Offre épuisée, retirée ou déjà accordée au moment du paiement : paiement remboursé, une seule fois. L'offre Partenaire n'est jamais concernée. Décidé le 23 novembre 2026 : Pro offert aux associations, 3 mois de Pro pour 1 € aux autres organisations (le premier paiement d'un client sur le compte Mollie d'Evoly lance la vérification de ce compte par Mollie).

### 3.6 Facturation de la commission (anciens relevés)

- **RG-FEE-30** (historique depuis le 13 décembre 2026) : plus de relevé de commissions pour les nouvelles commandes, qui n'ont plus de commission. Pour les commandes d'avant, un relevé par mois, par organisation et par devise (`CommissionStatement`) vaut facture et porte un numéro séquentiel ; la tâche mensuelle émet encore ceux des mois qui portent une commission, puis n'a plus rien à émettre.
- **RG-FEE-31** (historique depuis le 13 décembre 2026) : la page Finances ne liste plus les anciens relevés (nouvelle charte, 23 décembre 2026) ; chacun reste téléchargeable en PDF à l'adresse donnée par son e-mail.
- La mention de TVA appliquée à la commission reste enregistrée sur chaque ancien relevé.

### 3.6 bis TVA des frais de service

- **RG-FEE-32** : les frais de service payés par l'acheteur (docs/FRAIS_DE_SERVICE.md) sont vendus par Evoly, TVA comprise. Evoly vend le billet au nom de l'organisateur : la TVA de ses frais est celle du pays où l'événement a lieu, à son taux normal ; un événement sans pays (en ligne) prend le pays de l'organisation.
- **RG-FEE-33** : événement en Belgique : TVA belge de 21 %, dans la déclaration belge. Événement dans un autre pays de l'Union : taux normal de ce pays, déclaré par le guichet unique (OSS), dès le premier euro. Pays hors de l'Union : non étudiés, aucune TVA calculée. Le pays et le taux sont figés dans la commande (`Order.serviceFeeVatCountry`, `serviceFeeVatBps`).
- **RG-FEE-34** : l'administration exporte, par trimestre, les frais de service par pays d'événement : montant TTC, TVA, hors TVA, frais restés acquis sur des billets remboursés (`/admin/frais`, export CSV, section 9.24).

### 3.7 Remboursements et frais de service

- **RG-FEE-40** : un remboursement rend le prix du billet, jamais les frais de service, y compris quand l'événement est annulé. Les frais bancaires de la vente d'origine ne sont pas rendus à l'organisateur. Seule exception : le remboursement automatique d'un paiement qui n'a donné aucun billet (arrivé trop tard, RG-BUY-02 ; carte bloquée, RG-BLK-02 ; réservation annulée pendant le paiement) rend tout ce qui a été payé, frais de service compris (RG-FEE-42).
- **RG-FEE-41** : c'est écrit dans les conditions de vente, rappelé à l'acheteur avant le paiement (RG-FEE-22) et à l'organisateur au moment de rembourser.
- **RG-FEE-42** : un paiement remboursé automatiquement en entier (RG-FEE-40) ne coûte pas les frais de service à l'organisateur. Mollie lui reprend tout et ne rend jamais les frais d'application : Evoly note ce qu'elle a reçu et le lui rend sur ses ventes suivantes, en frais d'application plus bas, sans rien changer pour l'acheteur ni pour la TVA des frais. Le reste à rendre, par organisation, est affiché dans l'administration (section 9.24).

### 3.8 Revente

- **RG-FEE-50** : chaque revente est un nouveau paiement sur le compte de l'organisateur. Le nouvel acheteur paie le prix de revente plus les frais de service, calculés comme pour un achat (RG-FEE-01).
- **RG-FEE-51** : le vendeur ne paie aucun frais à Evoly. Les frais bancaires de la revente (paiement de l'acheteur, estimés sur le prix et les frais de service, et remboursement du vendeur chez Mollie) restent déduits du montant qui lui est rendu : l'organisateur reste neutre.
- **RG-FEE-52** : les frais de service de l'achat d'origine ne sont pas rendus au vendeur.

Exemple : billet acheté 30 €, revendu 30 € et payé par carte européenne standard. L'acheteur paie 31,39 € (1,39 € de frais de service) ; frais de Mollie de ce paiement 0,82 € ; le vendeur récupère 29,18 €, moins les frais du remboursement chez Mollie quand il avait payé en ligne (0,25 €, à confirmer avec Mollie), soit 28,93 € ; l'organisateur n'y gagne ni n'y perd.

### 3.9 Cohérence avec le site

Le site annonce la gratuité pour l'organisateur et la grille des frais de service. Ses montants doivent rester alignés sur `PlanCurrencyTerms` : toute modification de la grille est reportée dans le site le même jour.

---

## 4. Offres et fonctionnalités

Une seule formule depuis le 13 décembre 2026 : toutes les fonctions sont ouvertes à toutes les organisations. Les mentions « Pro » ou « Free » qui restent ailleurs dans ce document désignent d'anciennes limites d'offre, qui ne s'appliquent plus.

| Fonctionnalité                                                            | Priorité |
| ------------------------------------------------------------------------- | -------- |
| Événements et tarifs illimités                                            | P0       |
| Billets gratuits sans frais de service, sans limite                       | P0       |
| Frais de service payés par l'acheteur, plafonnés à 1,49 € par billet      | P0       |
| Frais bancaires de Mollie sur le compte de l'organisateur                 | P0       |
| Paiement Apple Pay, Google Pay, cartes et moyens locaux                   | P0       |
| Page de vente sur `mon-asso.evoly.me`                                     | P0       |
| Revente entre participants par lien                                       | P0       |
| Section Revente sur la page de vente                                      | P0       |
| Statistiques en direct                                                    | P0       |
| Scanner, liens bénévoles sans compte, mode hors ligne                     | P0       |
| E-mails transactionnels                                                   | P0       |
| Codes promo                                                               | P0       |
| Questions à l'achat, billets nominatifs                                   | P0       |
| Remboursements et politique par événement                                 | P0       |
| Billets offerts                                                           | P1       |
| Apple Wallet et Google Wallet                                             | P1       |
| Prix dynamiques (paliers par date ou quantité)                            | P0       |
| Rappels automatiques J-7, J-1, jour J                                     | P0       |
| E-mail après l'événement, campagnes ciblées, statistiques d'ouverture     | P0       |
| Couleurs et logo                                                          | P0       |
| Mention d'Evoly retirable une fois la marque réglée (RG-BRD-03)           | P0       |
| Domaine personnalisé avec SSL                                             | P0       |
| Sous-domaine dédié par événement                                          | P1       |
| Membres, rôles système et rôles personnalisés                             | P0       |
| Plusieurs organisations sur un compte                                     | P0       |
| Plan de salle et placement numéroté                                       | P2 ⚠     |
| Parrainage (en sommeil, section 9.22)                                     | P2       |
| Espace participant avec compte                                            | P2       |
| Billetterie intégrable au site de l'organisateur                          | P1       |
| Vente sur place : paiement par QR code et espèces                         | P1       |
| Vente sur place : sans contact sur le téléphone de l'équipe               | P1       |
| Ambassadeurs et classement des ventes                                     | P1       |
| Options et consommations prépayées                                        | P1       |
| Liste d'attente                                                           | P1       |
| Tables et forfaits                                                        | P1       |
| Boutique en ligne sans frais de service (produits, stock, retrait, envoi) | P1       |

Le contrôle d'accès aux fonctionnalités passe toujours par la fonction unique `hasFeature(organisation, fonctionnalité)` (voir section 6.4) ; `getPlans()` lui donne maintenant toutes les fonctions, quelle que soit l'offre.

---

## 5. Périmètre et priorités

### 5.1 P0 - lancement

- Comptes (e-mail et mot de passe, Google, Apple), vérification d'e-mail, réinitialisation, onboarding.
- Organisations, sous-domaine Evoly, membres et rôles, plusieurs organisations.
- Compte Mollie de l'organisateur (liaison par OAuth, états, lien vers son tableau de bord Mollie).
- Événements : assistant en 3 étapes avec sauvegarde automatique, gestion, publication, annulation, duplication.
- Tarifs, prix dynamiques, questions à l'achat, billets nominatifs, codes promo.
- Page de vente publique, section Revente, page d'organisation.
- Achat avec réservation temporaire du stock, paiement sur la page de paiement de Mollie, commandes gratuites.
- Confirmation, e-mail avec billets, PDF, lien magique, « retrouver mes billets ».
- Revente par lien et sur la page de vente.
- Remboursements (demande, validation, traitement), annulation d'événement avec remboursements automatiques.
- Scanner (repris de la v1 et corrigé) : liens bénévoles, connexion membre, mode hors ligne, statistiques.
- Statistiques en direct (organisation et événement), exports CSV.
- Finances : ventes, remboursements, total, puis une phrase qui renvoie à Mollie (solde et versements s'y lisent).
- Marque, domaine personnalisé, rappels, e-mail après l'événement, campagnes.
- Notifications dans l'app et par e-mail.
- Français et anglais, euros.
- Pages légales, bandeau cookies, conformité RGPD.

### 5.2 P1

- Apple Wallet et Google Wallet.
- Billets offerts par l'organisateur.
- Sous-domaines d'événement.
- Back-office Evoly.
- Double authentification pour les propriétaires et administrateurs.
- Import de contacts, préférences de notification par membre.
- Annonce du prochain palier de prix sur la page de vente.
- Reçus avec TVA pour les acheteurs professionnels.
- Protection anti-robots sur les ventes à forte demande.
- Néerlandais ; livre sterling et franc suisse.

### 5.3 P2

- Plan de salle et placement numéroté.
- Espace participant avec compte.
- Parrainage.
- Événements récurrents et sessions multiples, liste d'attente.
- Vente sur place (terminal ou Tap to Pay), widget intégrable, API publique et webhooks pour les organisateurs.
- Traductions des contenus d'événement, allemand et espagnol.
- Affichage du prix frais compris dès la liste des tarifs (réglage de RG-FEE-22).
- Domaine d'envoi d'e-mails personnalisé.

### 5.4 Hors périmètre

- Prix variables selon la demande en temps réel (« surge pricing »).
- Revente au-dessus du prix payé.
- Place de marché publique d'événements (découverte grand public).
- Conservation de fonds par Evoly pour le compte des organisateurs.

---

## 6. Architecture technique

### 6.1 Vue d'ensemble

```
evoly.me, www.evoly.me          → apps/web      site vitrine (déjà refait)
app.evoly.me                    → apps/app      tableau de bord, billetterie publique, API, webhooks
scanner.evoly.me                → apps/scanner  PWA de contrôle d'accès
[organisation].evoly.me         → apps/app      page de l'organisation et de ses événements
[événement].evoly.me (Pro)      → apps/app      page d'un événement
[domaine personnalisé] (Pro)    → apps/app      page de l'organisation ou d'un événement
evoly.me/e/[code]               → apps/app      lien court global vers un événement
evoly.me/r/[code]               → apps/app      lien de revente
```

### 6.2 Monorepo

```
evoly/
├── apps/
│   ├── web/         site vitrine (statique, déjà livré)
│   ├── app/         nouvelle app (réécrite)
│   └── scanner/     PWA scanner (reprise de la v1, corrigée)
├── packages/
│   ├── db/          schéma Prisma, migrations, client, données de départ
│   ├── core/        logique métier pure : calculs, règles, états
│   ├── ui/          design system (jetons, composants)
│   ├── email/       modèles React Email
│   ├── i18n/        messages traduits, formats
│   └── config/      TypeScript, ESLint, Prettier partagés
└── docs/
    └── CDC.md       ce document
```

### 6.3 Pile technique

| Couche           | Choix                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| Framework        | Next.js 16 (App Router), React 19, TypeScript en mode strict                                       |
| Base de données  | PostgreSQL 16 ou plus, Prisma 7 avec l'adaptateur PostgreSQL                                       |
| Authentification | Better Auth (adaptateur Prisma, sessions en base, limitation des tentatives en base)               |
| Paiements        | Mollie Connect pour plateformes (comptes des organisateurs), compte Mollie d'Evoly (offre Pro)     |
| E-mails          | Resend et React Email                                                                              |
| Fichiers         | Cloudflare R2 (images d'événements, logos, PDF)                                                    |
| Tâches de fond   | File de tâches sur PostgreSQL ⚠ (par exemple pg-boss), déclenchée par un planificateur             |
| Styles           | Tailwind CSS 4 alimenté par les jetons du design system                                            |
| Traductions      | next-intl                                                                                          |
| Validation       | Zod                                                                                                |
| Tests            | Vitest (logique), Playwright (parcours complets)                                                   |
| Suivi d'erreurs  | Sentry                                                                                             |
| Hébergement      | Serveurs dans l'Union européenne ⚠ (Coolify sur VPS ou équivalent), CDN devant les pages publiques |

### 6.4 Règles d'architecture

- **RG-ARC-01** : `packages/core` n'importe ni Next.js, ni React, ni Prisma. Il contient les calculs (commission, prix effectif, codes promo, remboursements, montants de revente, disponibilité) et les transitions d'états. Il est couvert par des tests unitaires.
- **RG-ARC-02** : l'app n'effectue aucun calcul d'argent en dehors de `packages/core`. Il n'existe qu'une seule implémentation de chaque règle.
- **RG-ARC-03** : chaque action serveur et chaque route d'API suit le même ordre : validation Zod, authentification, autorisation (`can(utilisateur, organisation, permission)`), contrôle de l'offre (`hasFeature`), vérification que la ressource appartient à l'organisation, puis exécution dans une transaction.
- **RG-ARC-04** : les montants, prix et remises ne sont jamais acceptés depuis le navigateur. Ils sont recalculés côté serveur.
- **RG-ARC-05** : tout traitement déclenché par Mollie est idempotent : le webhook ne porte que l'identifiant du paiement, relu chez Mollie avant tout changement ; une commande n'est validée qu'une fois (RG-BUY-07), l'état d'un paiement Pro n'est appliqué qu'une fois, et les appels qui créent un paiement ou un remboursement chez Mollie portent une clé d'idempotence.
- **RG-ARC-06** : les envois d'e-mails, PDF, statistiques et appels externes non bloquants passent par la file de tâches, avec reprise automatique.
- **RG-ARC-07** : les requêtes sont toujours filtrées par organisation. Aucune route ne retrouve une ressource par un identifiant seul sans vérifier son organisation.

### 6.5 Routage des domaines

- **RG-DOM-01** : le middleware lit l'hôte de la requête et oriente vers la bonne route interne : site, app, scanner, sous-domaine d'organisation, sous-domaine d'événement, domaine personnalisé, redirection d'un ancien sous-domaine (`HostRedirect`, 301 pendant 6 mois). Le proxy d'entrée envoie `evoly.me/e/*` et `evoly.me/r/*` vers `apps/app`, le reste de `evoly.me` restant servi par `apps/web`.
- **RG-DOM-02** : sous-domaines réservés : `app`, `api`, `www`, `scanner`, `admin`, `mail`, `support`, `blog`, `help`, `docs`, `status`, `evoly`, `auth`, `login`, `register`, `start`, `static`, `cdn`, `files`, `domains`, `r`, `e`.
- **RG-DOM-03** : les certificats des domaines personnalisés sont émis automatiquement à la demande par le proxy d'entrée, uniquement pour les domaines présents en base et actifs. Les adresses en `*.evoly.me` partagent un seul certificat, prouvé par le DNS, une fois `ops/certificat.sh` passé sur le serveur ; avant, chacune a le sien, comme un domaine personnalisé.
- **RG-DOM-04** : le paiement se fait sur la page de paiement de Mollie, quel que soit l'hôte de la page de vente (sous-domaine ou domaine personnalisé) : aucun domaine de paiement n'est à déclarer, pas même pour Apple Pay (que Mollie n'active qu'avec les cartes sur le profil de l'organisateur).
- **RG-DOM-05** : un domaine inconnu ou désactivé affiche une page d'erreur Evoly avec un lien vers l'adresse par défaut de l'organisation.
- **RG-DOM-06** : l'URL canonique d'un événement est celle de son domaine le plus spécifique actif (domaine personnalisé, puis sous-domaine d'événement, puis sous-domaine d'organisation).

### 6.6 Paiements

- **RG-PAY-01** : chaque organisateur a son propre compte Mollie, qu'il crée ou relie depuis Evoly par une autorisation OAuth (Mollie Connect pour plateformes). Mollie le vérifie et lui facture directement ses frais ; Evoly ne paie pas les frais de traitement de ce compte. À la liaison, Evoly crée le profil de site de l'organisateur (sa page publique) et y demande les cartes, Bancontact et Apple Pay. Le compte est prêt à encaisser quand il est relié, que Mollie a accepté l'inscription et vérifié le profil, et qu'au moins un moyen de paiement est actif (en mode test, dès qu'un moyen de paiement est actif). Mollie n'envoyant pas d'événement pour l'inscription, Evoly relit l'état du compte chaque heure tant qu'il n'est pas prêt (une fois par jour ensuite) et à l'ouverture de la page Paiements des Paramètres ; une autorisation retirée chez Mollie rend le compte à relier, et l'organisateur en est prévenu.
- **RG-PAY-02** : les paiements de billets sont créés sur le compte Mollie de l'organisateur (son profil de site), du prix des billets plus les frais de service, avec ces frais en frais d'application pour Evoly (`applicationFee`, RG-FEE-06). L'organisateur est le vendeur des billets ; Evoly est le vendeur des frais de service (RG-FEE-32).
- **RG-PAY-03** : l'acheteur paie sur la page de paiement de Mollie (redirection), qui propose les moyens de paiement actifs sur le profil de l'organisateur et gère l'authentification forte ; il revient ensuite sur la page de ses billets, sur le site qu'il visitait.
- **RG-PAY-04** : les virements vers la banque de l'organisateur sont faits par Mollie (règlements), selon les réglages de son compte Mollie. Le solde et les versements se lisent chez Mollie (US-FIN-02) ; Evoly n'en déclenche jamais un.
- **RG-PAY-05** : les remboursements sont pris sur le solde Mollie de l'organisateur ; les rétrofacturations (contestations) arrivent sur son compte Mollie, où il y répond. Evoly les apprend par le webhook du paiement et les affiche.
- **RG-PAY-06** : l'abonnement Pro (plus proposé, section 3.5) est encaissé sur le compte Mollie d'Evoly : premier paiement sur la page de Mollie, renouvellements prélevés par Evoly sur le mandat ; changement de périodicité, de moyen de paiement, résiliation et factures se gèrent dans Evoly (RG-SUB-01 à 06).
- **RG-PAY-07** : Mollie appelle trois points d'entrée, dont l'adresse est donnée à chaque paiement (rien à configurer chez Mollie) : un pour les paiements des billets et un pour ceux de la boutique (comptes des organisateurs), un pour ceux de l'offre Pro (compte d'Evoly). Ils ne reçoivent que l'identifiant du paiement, toujours relu chez Mollie avant tout changement (section 12).

### 6.7 Tâches de fond

La liste complète est en section 11. Principes : planificateur unique, verrou pour éviter les doubles exécutions, journal de chaque exécution, alerte en cas d'échec répété.

### 6.8 Fichiers et images

- Images d'événement et logos stockés sur R2, redimensionnés en plusieurs tailles, servis par le CDN.
- **RG-FILE-01** : formats acceptés JPEG, PNG, WebP, SVG pour les logos (SVG nettoyé de tout script ou converti en PNG). Taille maximale 5 Mo.
- **RG-FILE-02** : les PDF de billets sont générés à la demande et mis en cache, jamais stockés avec un nom devinable.

### 6.9 E-mails

- Envoi via Resend depuis un domaine authentifié (SPF, DKIM, DMARC).
- Expéditeur : « Nom de l'organisation via Evoly » en Free et pour les e-mails système, nom défini dans la marque en Pro. Adresse de réponse : l'e-mail de contact de l'organisation.
- Un seul gabarit HTML pour tous les e-mails (tableaux et styles en ligne, thème sombre et ancien Outlook compris), fait de blocs, au thème d'Evoly ou à la marque de l'organisateur (RG-BRD-02, RG-BRD-03) ; la maquette `UIUX/emails.html` fait foi (un test compare chaque e-mail au caractère près). Textes en 7 langues dans `packages/i18n/emails` (en français seulement pour l'équipe d'Evoly, RG-ADM-05), avec une version texte.
- Chaque envoi est journalisé (`EmailMessage`) ; les événements de délivrabilité (délivré, ouvert, cliqué, rebond, plainte) sont reçus par webhook.

### 6.10 Temps réel

- **RG-RT-01** : les statistiques en direct se mettent à jour en moins de 5 secondes (flux serveur ou interrogation toutes les 5 secondes).
- **RG-RT-02** : le scanner synchronise ses scans en continu quand il est en ligne et en différé hors ligne.

### 6.11 Environnements et déploiement

- Trois environnements : développement, préproduction (Mollie en mode test), production.
- Migrations appliquées par `prisma migrate deploy` avant le démarrage de chaque version. Jamais de `db push` en production.
- Activation progressive des nouveautés par `FeatureFlag`.
- Sauvegardes chiffrées de la base toutes les 24 heures au minimum, conservées 30 jours ; restauration testée chaque trimestre. Objectifs : perte de données maximale 1 heure (journal de transactions archivé), remise en service en moins de 4 heures.

### 6.12 Observabilité

- Sentry sur les trois apps, avec suppression des données personnelles.
- Journaux structurés, métriques (commandes, paiements, erreurs de Mollie, file de tâches, délivrabilité), surveillance de disponibilité des pages publiques et du point d'entrée des webhooks.
- Alertes : taux d'erreur de paiement, webhooks en échec, file de tâches bloquée, certificat en échec.

---

## 7. Exigences transversales

### 7.1 Mobile d'abord

- Toutes les interfaces sont conçues d'abord pour le téléphone. Points de rupture : moins de 768 px, 768 à 1024 px, plus de 1024 px.
- Les tableaux deviennent des listes de cartes sur téléphone. Les panneaux et fenêtres occupent tout l'écran sur téléphone.
- Les actions principales restent atteignables au pouce (barre d'action en bas d'écran sur téléphone).

### 7.2 Design system

Repris de la charte Evoly et du site. Il est implémenté une seule fois dans `packages/ui` et utilisé par l'app, la billetterie publique et le scanner.

- **Couleurs** : charbon `#222222`, crème `#FFF6F0`, lilas `#F3D9F0`, rose pop `#FFB8E8` (accent), graphite `#3D3D3D`, rose bulle `#FBE3F5`. Mode sombre fourni.
- **Typographies** : Archivo Black (titres, minuscules serrées), Archivo 300 et 700 (étiquettes), Yellowtail (un seul mot ou fragment manuscrit par titre), Poppins (textes).
- **Signature** : le O perforé du logo, les formes billet (encoches, perforations), les autocollants (blob, étincelle, spirale).
- **Composants minimum** : boutons, champs, sélecteurs, cases, interrupteurs, curseurs, onglets, étapes, pastilles, étiquettes, cartes, cartes billet, tableaux, listes, fenêtres, panneaux latéraux, notifications éphémères, bandeaux, états vides, squelettes de chargement, graphiques, sélecteur de couleur, import de fichier.
- **Jetons** : couleurs, espacements, rayons, ombres, typographies, durées d'animation, exposés en variables CSS et dans Tailwind.
- **RG-UI-01** : les pages publiques d'un organisateur Pro utilisent ses couleurs et son logo, avec contrôle du contraste (texte blanc ou charbon choisi automatiquement).
- **RG-UI-02** : aucune couleur ni typographie codée en dur hors du design system.
- **RG-UI-03** : une adresse qui n'existe pas répond en 404 avec une page dans la langue du visiteur : sur le site d'un organisateur (événement retiré, lien de billets mal recopié), sa page, avec « Voir les événements » et « Retrouver mes billets » ; dans l'espace d'un organisateur, la navigation reste ; sur le site vitrine, une page dans la langue de l'adresse, avec « Retrouver mes billets » ; ailleurs, une petite page d'Evoly. Seule exception : tant que les adresses n'ont pas de certificat commun (RG-DOM-03), un sous-domaine que personne n'utilise n'en a pas, donc le navigateur affiche sa propre erreur. Une photo qui ne se charge pas laisse la place à la teinte de la page, à un fond neutre ou aux initiales du logo, jamais à l'icône d'image cassée.

### 7.3 International

- **Langues** : français et anglais au lancement ⚠, néerlandais en P1, allemand et espagnol en P2. Toutes les chaînes passent par `packages/i18n`.
- **Langue affichée** : pour l'organisateur, celle de son compte ; pour l'acheteur, celle de son navigateur si elle est disponible, sinon celle de l'événement. Choix mémorisé.
- **Devises** : euro au lancement ⚠. Le modèle accepte toute devise gérée par Mollie ; la devise d'un événement est celle de l'organisation, figée à la première vente.
- **RG-I18N-01** : les montants sont stockés en unités mineures avec leur devise et formatés selon la langue affichée.
- **RG-I18N-02** : les dates sont stockées en UTC et affichées dans le fuseau de l'événement, avec le fuseau indiqué quand il diffère de celui de l'acheteur.
- **RG-I18N-03** : les e-mails partent dans la langue de l'acheteur (`Order.buyerLocale`) ; ceux d'une organisation
  (notifications, alertes), dans la langue de l'organisation ; ceux d'un compte, dans la langue de son utilisateur.

### 7.4 Accessibilité

- Conformité WCAG 2.2 niveau AA, sur l'app, la billetterie publique et le scanner.
- Navigation complète au clavier, libellés pour tous les éléments interactifs, contrastes AA, animations réduites si demandé par le système.
- Le parcours d'achat est testé avec un lecteur d'écran à chaque version.

### 7.5 Performance

- Pages publiques : premier affichage utile en moins de 2,5 secondes sur un réseau mobile moyen, score Lighthouse Performance d'au moins 90.
- D'une page d'Evoly à la suivante : moins de 100 ms entre le clic et la page. Elle est préparée quand on s'approche de son lien, ne compte une visite qu'une fois ouverte, et se relit aussitôt affichée si elle a plus de deux secondes : jamais un prix ni un nombre de places périmé.
- Une photo d'organisateur arrive à la taille où elle s'affiche, jamais en entier pour une vignette.
- Le navigateur ne reçoit que les textes de sa langue et de la partie visitée (billetterie, scanner, connexion et compte, espace organisateur), jamais tout le catalogue. Une page de vente reste sous 45 Ko et son code sous 300 Ko, compressés.
- Paiement : moins de 500 ms côté serveur pour créer une réservation, hors appel à Mollie.
- Tenue en charge : 2 000 achats en 5 minutes sur un même événement sans survente ni erreur.

### 7.6 Retour haptique

- Sur les actions clés uniquement : paiement confirmé, scan valide, scan refusé, publication. Désactivé si l'utilisateur a demandé moins d'animations.

### 7.7 RGPD

- Données hébergées dans l'Union européenne.
- Evoly est responsable de traitement pour les comptes des organisateurs ; elle agit comme sous-traitant de l'organisateur pour les données des participants. Un accord de sous-traitance est annexé aux conditions d'utilisation.
- Liste des sous-traitants publiée (Mollie, Resend, Cloudflare, hébergeur, Sentry, PostHog).
- **RG-RGPD-01** : consentement marketing recueilli par une case non cochée lors de l'achat, horodaté, avec sa source (`Contact`).
- **RG-RGPD-02** : droit d'accès, de rectification, d'effacement et d'export traités sous 30 jours. Les données comptables (commandes) sont anonymisées plutôt que supprimées pendant la durée légale de conservation.
- **RG-RGPD-03** : aucune donnée personnelle dans les journaux techniques et les outils de suivi d'erreurs.
- **RG-RGPD-04** : bandeau cookies : sans accord, seulement les cookies nécessaires et une mesure d'audience sans cookie ni stockage sur l'appareil (PostHog : visiteurs du jour comptés par une empreinte, sans compte reconnu ni session enregistrée) ; avec accord, la mesure complète (Google Analytics, cookie de PostHog, compte reconnu, sessions enregistrées sans les saisies ni les textes de l'espace organisateur) et la publicité (Google Ads mesure les inscriptions venues des annonces, sans annonce personnalisée) ; à la création rapide comme sur les pages du site, ce que la page redit de la saisie (événement, date, lieu, prix, organisation, nom et adresse e-mail du visiteur) ne part ni dans un clic ni dans une session enregistrée, et une adresse e-mail affichée pendant une connexion non plus ; jamais sur les pages des acheteurs, la billetterie intégrée, le scanner, le back-office ni les liens à jeton ; adresses transmises, à PostHog comme à Google, réduites aux paramètres de campagne, et hors d'Evoly au site seul ; Google ne se charge ni sur une recherche de l'espace organisateur, ni sur la connexion qui y mène ou qui mène à un lien à jeton. Le bandeau flotte en bas sans bloquer la page et reste là jusqu'à la réponse ; un geste suffit pour accepter comme pour refuser, rien n'est coché d'avance, et le choix se change à tout moment (« Gérer les cookies »).
- **RG-RGPD-05** : étapes du parcours d'un organisateur (inscription, adresse vérifiée, organisation créée, événement créé puis publié, Mollie relié puis prêt, premier billet vendu) envoyées par le serveur à PostHog sous l'identifiant interne du compte, jamais son adresse e-mail ni une donnée d'acheteur ; une panne de PostHog ne bloque rien ; aucune pour un compte de test (RG-RGPD-07).
- **RG-RGPD-06** : tests A/B du parcours de création : chaque bras est une version complète du service ; le bras d'une unité (organisation ou brouillon) vient d'une empreinte de la clé du test et de son identifiant, modulo 100, moitié-moitié, toujours le même pour la même unité ; aucune donnée sur la personne n'entre dans le tirage.
- **RG-RGPD-07** : les appareils et les comptes d'Evoly ne sont pas comptés. Un cookie nécessaire (`evoly_interne`, un an, sur tout evoly.me) marque l'appareil où un compte de l'équipe se connecte ou ouvre le back-office, ou celui qui ouvre `evoly.me/?interne=oui` (`?interne=non` l'enlève), navigateur par navigateur : ni PostHog, ni Google Analytics, ni Google Ads ne s'y chargent, sur le site comme dans l'application, et le bandeau s'y affiche comme ailleurs. Un compte créé sur un tel appareil, ou de l'équipe, est un compte de test : aucune étape n'est envoyée à PostHog (RG-RGPD-05), même plus tard, et son organisation ne compte ni dans « Acquisition » ni dans l'export pour Google Ads. L'étiquette « Test » se met et s'enlève dans « Comptes » (RG-ADM-04).
- **RG-RGPD-08** : l'origine d'une organisation (campagne, site d'origine, clic sur une annonce) est celle de la première visite, gardée 90 jours avec un accord donné dans le bandeau, puis inscrite sur l'organisation à sa création, dans l'application comme à la création rapide, où un accord donné en chemin par son propriétaire la complète jusqu'à la publication. Elle ne change plus ensuite ; sans accord, elle reste inconnue. Tant que le bandeau attend sa réponse, la campagne suit les liens d'Evoly dans leur adresse, et rien n'est gardé sur l'appareil. Une page d'Evoly, ou la connexion chez Google ou Apple dont on revient, n'est jamais une origine. L'inscription et l'organisation créée sont transmises une seule fois, à Google Analytics avec un accord et à Google Ads avec l'accord à la publicité.

### 7.8 Conformité commerciale

- **RG-LEG-01** : le prix affiché dès le premier écran est le prix final payé par l'acheteur.
- **RG-LEG-02** : aucun surcoût selon le moyen de paiement.
- **RG-LEG-03** : revente limitée au prix payé pour le billet (interdiction de revendre au-dessus du prix d'origine, notamment en Belgique, en Irlande et bientôt au Royaume-Uni).
- **RG-LEG-04** : les paliers de prix dynamiques sont définis à l'avance ; le prix ne change jamais pendant une réservation.
- **RG-LEG-05** : l'acheteur accepte les conditions de vente de l'organisateur et les conditions d'utilisation d'Evoly avant de payer ; la version acceptée est enregistrée (`Order.termsVersion`). L'organisateur accepte les conditions d'utilisation et l'accord de sous-traitance à la création de l'organisation (`Organization.termsVersion`).
- **RG-LEG-06** : les documents légaux à produire sont listés en section 9.25.

### 7.9 Référencement

- Pages d'événement rendues côté serveur, balises Open Graph et données structurées `Event`, plan du site par organisation, `robots.txt`.
- Événements en brouillon, privés ou non listés : non indexés.

---

## 8. Modèle de données

### 8.1 Principes

- Montants en unités mineures, devises ISO 4217, taux en points de base, dates en UTC.
- Jetons secrets (liens magiques, invitations, réinitialisations) stockés sous forme de hachage.
- Contenu des QR codes aléatoire, d'au moins 128 bits ; code court de 8 caractères pour la saisie manuelle.
- Mollie est la source de vérité pour l'argent (paiements, remboursements, soldes, versements) ; la base en garde une copie pour l'affichage et les relevés. Les périodes de l'abonnement Pro sont tenues par Evoly.
- Toute donnée métier est rattachée à une organisation, directement ou via son événement.

### 8.2 Carte des entités principales

```mermaid
erDiagram
  User ||--o{ OrganizationMember : "est membre"
  Organization ||--o{ OrganizationMember : "a"
  Role ||--o{ OrganizationMember : "attribue"
  Organization ||--|| Subscription : "a"
  Organization ||--o| MollieAccount : "encaisse via"
  Organization ||--o| OrganizationBrand : "personnalise"
  Organization ||--o{ Event : "organise"
  Event ||--o{ TicketType : "propose"
  TicketType ||--o{ PriceTier : "paliers"
  Event ||--o{ PromoCode : "codes"
  Event ||--o{ CheckoutQuestion : "questions"
  Event ||--o{ Order : "reçoit"
  Order ||--o{ OrderItem : "contient"
  OrderItem ||--o{ Ticket : "génère"
  Ticket ||--o{ CheckIn : "scans"
  Ticket ||--o{ ResaleListing : "mis en revente"
  ResaleListing ||--o| Order : "commande de l'acheteur"
  Order ||--o{ Refund : "remboursements"
  Event ||--o{ ScannerLink : "liens bénévoles"
  Organization ||--o{ Contact : "contacts"
  Organization ||--o{ EmailCampaign : "campagnes"
  Event ||--o{ EmailAutomation : "automatisations"
  Organization ||--o{ CustomDomain : "domaines"
  Organization ||--o{ CommissionStatement : "relevés"
```

### 8.3 Domaines et modèles

| Domaine                   | Modèles                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Comptes                   | `User`, `Account`, `Session`, `Verification`, `RateLimit`                                                                          |
| Offres et abonnement      | `Plan`, `PlanCurrencyTerms`, `Subscription`, `SubscriptionPayment`, `ProInvoice`                                                   |
| Organisations             | `Organization`, `MollieAccount`, `OrganizationBrand`, `Role`, `OrganizationMember`, `Invitation`, `Venue`                          |
| Événements                | `Event`, `EventTranslation`, `TicketType`, `TicketTypeTranslation`, `PriceTier`, `CheckoutQuestion`, `QuestionAnswer`, `PromoCode` |
| Plan de salle (P2)        | `SeatingMap`, `SeatingCategory`, `SeatingRow`, `Seat`                                                                              |
| Ventes                    | `Order`, `OrderItem`, `Ticket`, `WalletPass`                                                                                       |
| Revente et remboursements | `ResaleListing`, `Refund`, `RefundItem`                                                                                            |
| Contrôle d'accès          | `ScannerLink`, `CheckIn`                                                                                                           |
| Finances                  | `CommissionStatement`, `Dispute`, `EventDailyStat`                                                                                 |
| Domaines                  | `CustomDomain`, `HostRedirect`                                                                                                     |
| Marketing                 | `Contact`, `EmailTemplate`, `EmailAutomation`, `EmailCampaign`, `EmailMessage`, `EmailSuppression`                                 |
| Divers                    | `Notification`, `Referral`, `AuditLog`, `FeatureFlag`                                                                              |

### 8.4 Cycles de vie

**Événement** (`EventStatus`)

```
DRAFT → PUBLISHED ⇄ SALES_PAUSED
PUBLISHED | SALES_PAUSED → CANCELLED
PUBLISHED | SALES_PAUSED → ENDED (automatique à la fin de l'événement)
ENDED | CANCELLED → ARCHIVED
DRAFT → supprimé (logiquement) si aucune commande
```

**Commande** (`OrderStatus`)

```
PENDING → PAID            paiement confirmé (retour de l'acheteur ou webhook) ou commande gratuite
PENDING → EXPIRED         réservation expirée
PENDING → FAILED          paiement refusé définitivement
PAID → PARTIALLY_REFUNDED → REFUNDED
PAID → CANCELLED          commande gratuite annulée par l'organisateur
```

**Billet** (`TicketStatus`)

```
VALID → CHECKED_IN
CHECKED_IN → VALID (annulation d'entrée par un responsable, P1)
VALID → VOID (revendu, annulé)
VALID → REFUNDED
```

**Annonce de revente** (`ResaleStatus`)

```
ACTIVE → RESERVED (un acheteur paie) → SOLD
RESERVED → ACTIVE (réservation expirée)
ACTIVE → CANCELLED | EXPIRED
RESERVED → FAILED (remboursement du vendeur impossible, traitement manuel)
```

**Remboursement** (`RefundStatus`)

```
REQUESTED → APPROVED → PROCESSING → SUCCEEDED | FAILED
REQUESTED → REJECTED
(organisateur ou système) → PROCESSING directement
```

**Abonnement** (`SubscriptionStatus`) : `NONE → TRIALING → ACTIVE ⇄ PAST_DUE → CANCELED`, retour à `NONE` (Free) à la fin de la période.

**Domaine personnalisé** (`DomainStatus`) : `PENDING_DNS → ACTIVE ⇄ ERROR`, `ACTIVE → DISABLED` (rétrogradation), `DISABLED → ACTIVE` (retour en Pro).

### 8.5 Contraintes ajoutées en SQL

À écrire dans la première migration, car Prisma ne sait pas les exprimer :

- Une seule annonce de revente `ACTIVE` ou `RESERVED` par billet (index unique partiel).
- Quantités vendues et réservées jamais négatives (`CHECK`) sur `TicketType` et `PriceTier`.
- Prix de revente inférieur ou égal à la valeur faciale (`CHECK`).
- Séquence de numérotation des relevés de commissions, sans trou (`CommissionStatement.number`).

### 8.6 Données de départ

`packages/db/prisma/seed.ts` crée les offres Free et Pro, leurs conditions en euros et les six rôles système (annexe B).

---

## 9. Parcours et fonctionnalités

### 9.1 Comptes et connexion (P0)

**User stories**

- US-AUTH-01 : en tant que visiteur, je peux créer un compte avec mon e-mail et un mot de passe.
- US-AUTH-02 : en tant que visiteur, je peux créer un compte ou me connecter avec Google ou Apple.
- US-AUTH-03 : en tant que nouvel utilisateur inscrit par e-mail, je confirme mon adresse avant d'accéder au tableau de bord.
- US-AUTH-04 : en tant qu'utilisateur, je peux réinitialiser mon mot de passe.
- US-AUTH-05 : en tant qu'utilisateur, je choisis la langue de mon interface.
- US-AUTH-06 (P1) : en tant que propriétaire ou administrateur, j'active la double authentification.
- US-AUTH-07 : en tant que visiteur du parcours de création (`evoly.me/start`), je crée mon compte ou je me connecte sans mot de passe : un code reçu par e-mail, Google (One Tap compris) ou Apple.
- US-AUTH-08 : en tant qu'utilisateur, je me connecte à l'app sans mot de passe : un code reçu par e-mail, ou ma clé d'accès, que mon navigateur propose.
- US-AUTH-09 : en tant qu'utilisateur, je vois les clés d'accès de mon compte et je retire celle d'un appareil perdu ou que je n'utilise plus ; un e-mail me prévient quand une clé est ajoutée ou retirée.

**Routes** : `/login`, `/register` (accepte `?plan=pro` et `?ref=code`), `/verify-email`, `/forgot-password`, `/reset-password`.

**Règles**

- RG-AUTH-01 : e-mails normalisés en minuscules ; un compte par adresse.
- RG-AUTH-02 : mot de passe d'au moins 10 caractères, vérifié contre les mots de passe connus comme compromis ; haché avec Argon2id (stocké dans `Account.password`).
- RG-AUTH-03 : lien de vérification valable 24 heures ; lien de réinitialisation valable 1 heure et utilisable une seule fois. Les identifiants de ces jetons sont stockés hachés (`Verification`).
- RG-AUTH-04 : un compte Google ou Apple est considéré comme vérifié. Si un compte e-mail existe déjà avec la même adresse vérifiée, les deux sont reliés.
- RG-AUTH-05 : 5 tentatives de connexion échouées en 15 minutes bloquent temporairement l'adresse et l'IP (délai progressif).
- RG-AUTH-06 : la réinitialisation, le renvoi de l'e-mail de confirmation et la demande d'un code de connexion ne révèlent jamais si une adresse possède un compte, ni par leur réponse ni par leur délai : ce qui dépend du compte (sa recherche, le lien ou le code, l'e-mail) se fait après la réponse, et la vérification d'un code passe par les mêmes réponses pour une adresse sans compte (code faux, essais épuisés, code expiré).
- RG-AUTH-07 : la session mémorise la dernière organisation ouverte (`Session.activeOrganizationId`).
- RG-AUTH-08 : `?plan=pro` enchaîne sur l'essai Pro après l'onboarding ; `?ref=code` enregistre le parrainage (P2).
- RG-AUTH-09 : code de connexion par e-mail : 6 chiffres, valable 10 minutes, 5 essais, une seule utilisation, gardé chiffré ; un renvoi redonne le même code (une demande faite par un autre n'annule pas celui qu'on a reçu) ; 5 e-mails au plus par quart d'heure vers une même adresse et 5 demandes par quart d'heure par IP. Le code vérifie l'adresse et crée le compte s'il n'existe pas, dans la langue de la page ; il ne change ni le mot de passe ni l'adresse et ne remplace pas la double authentification. L'e-mail n'a ni bouton ni lien : le code se tape.
- RG-AUTH-10 : connexion depuis le site vitrine : l'envoi du code, la connexion par code et Google One Tap ne s'acceptent que depuis l'app ou `evoly.me` (même site), comme les appels du parcours qui créent, complètent ou publient l'événement ; les réponses de l'app ne sont lisibles que par ces origines ; le cookie de session reste celui d'`app.evoly.me`, jamais posé sur tout `evoly.me` (il partirait aussi vers `files.evoly.me` et les pages des organisateurs).
- RG-AUTH-11 : clé d'accès (WebAuthn) : proposée une fois sur l'appareil, après la publication sur `evoly.me/start`, à qui s'est inscrit ou connecté par un code, si l'appareil sait en garder une ; jamais imposée, le code reste toujours possible. Elle appartient au domaine du site (evoly.me), que l'app partage : seules les origines du site et de l'app sont admises, jamais une page d'organisateur. Une clé découvrable, que le navigateur propose dans le champ de l'adresse ; seule sa clé publique est gardée, supprimée avec le compte. La connexion par une clé ne s'accepte que depuis l'app ou le site (RG-AUTH-10) ; la double authentification reste demandée à qui l'a activée.
- RG-AUTH-12 : connexion de l'app (`/login`) sans mot de passe : sous le bouton, « Sans mot de passe ? Recevoir un code par e-mail » (le code de RG-AUTH-09) ; la clé d'accès (RG-AUTH-11) proposée dans le champ de l'adresse. Le code n'est envoyé qu'à une adresse qui a un compte, avec la même réponse et le même délai pour toutes (RG-AUTH-06), et la connexion ne crée jamais de compte, même avec un code demandé sur `evoly.me/start` ; l'e-mail part dans la langue de l'interface ; 5 demandes et 10 essais par quart d'heure et par IP. La page demandée avant la connexion (`next`) n'est suivie que si elle est dans l'app, comme pour le mot de passe. Une session ouverte par un code ou une clé passe par la double authentification de qui l'a activée (validée pour chaque session, back-office compris), et une session qui ne l'a pas passée n'enregistre pas de clé d'accès. Le mot de passe reste toujours possible.
- RG-AUTH-13 : les clés d'accès du compte se voient dans Compte > Sécurité, la plus récente d'abord : l'appareil de leur ajout (lu par le serveur dans l'en-tête User-Agent, en noms de produits jamais traduits, « iPhone · Safari » ; jamais un nom envoyé par la page ; sinon le gestionnaire de clés, sinon « Clé d'accès ») et leur date d'ajout. Chacune s'y retire après confirmation, et seulement après la double authentification de qui l'a activée (validée pour la session) ; aucun autre chemin ne les montre, ne les renomme ni ne les retire (appels directs à la connexion fermés). Retirer la clé d'un autre compte, ou une clé déjà retirée, ne change rien et répond de même. Un e-mail de sécurité prévient de chaque ajout et de chaque retrait, avec l'appareil d'où il a été fait (lu par le serveur dans la requête : l'indice utile en cas d'intrusion), dans la langue et le fuseau du compte ; un échec d'envoi n'annule rien.
- RG-AUTH-14 : l'entrée de l'application (`app.evoly.me`, `/login`) partagée sur un réseau social mène au site vitrine, dans la langue du visiteur, au lieu d'un formulaire de connexion ; sa provenance est notée (`utm_source`, campagne `lien-connexion`). Seulement sans session, sans raison précise dans l'adresse (page demandée, lien d'un e-mail, parrainage, offre) et jamais depuis le site lui-même, où « Se connecter » reste proposé. Partagées, la connexion et l'inscription montrent la promesse et l'image du site.
- RG-AUTH-15 : le lien de confirmation de l'adresse n'ouvre la session qu'à son premier passage. Ouvert de nouveau (par l'antivirus d'une messagerie avant la personne, ou demandé deux fois par le navigateur), il mène à la connexion, qui dit que l'adresse est confirmée puis reprend la suite ; expiré ou abîmé, il mène à la demande d'un nouveau lien, avec l'adresse à saisir.

### 9.2 Onboarding (P0)

**User stories**

- US-ONB-01 : en tant que nouvel utilisateur, je suis guidé pour créer mon organisation en trois étapes.
- US-ONB-02 : en tant que nouvel utilisateur, je peux reporter la liaison de mon compte Mollie.
- US-ONB-03 : en tant que visiteur du site, je crée mon événement depuis la page d'accueil (`evoly.me/start`), une question à la fois, chaque détail pouvant attendre, et je le publie avant de relier Mollie.

**Étapes**

1. **Organisation** : nom (obligatoire), adresse de la page (`[sous-domaine].evoly.me`, générée depuis le nom, modifiable, disponibilité vérifiée en direct), pays (détermine la devise et la langue par défaut), type (particulier, association, entreprise, organisme public).
2. **Encaissement** : téléphone de l'organisation au format international (exigé par Mollie), puis « Créer mon compte Mollie » ou « J'ai déjà un compte Mollie » (autorisation chez Mollie, retour dans Evoly), ou « Plus tard ».
3. **Premier événement** : lancement direct de l'assistant de création (section 9.5), ou accès au tableau de bord.

**Règles**

- RG-ONB-01 : l'utilisateur devient propriétaire (`OWNER`) de l'organisation créée.
- RG-ONB-02 : l'organisation démarre en Free (`Subscription.status = NONE`), ou en essai Pro si l'inscription vient de `?plan=pro`.
- RG-ONB-03 : sans compte Mollie prêt à encaisser (RG-PAY-01), l'organisateur crée et publie ses événements, gratuits ou payants. En ligne, ses tarifs payants s'affichent « bientôt en vente », sans panier ni commande, jusqu'à ce que Mollie accepte ses paiements : la vente s'ouvre alors d'elle-même. Tant que tous ses tarifs actifs l'attendent, l'événement est « En ligne », pas « En vente ». Ses tarifs gratuits sont ouverts, comme la vente sur place en espèces, qui ne passe pas par Mollie (la caisse ne propose alors pas le paiement par QR code). Un bandeau le lui rappelle (décision du 20 décembre 2026 : la page en ligne avant Mollie).
- RG-ONB-04 : l'onboarding reprend à l'étape en cours s'il est interrompu.
- RG-ONB-05 : création rapide (`evoly.me/start`) : l'adresse de l'événement vient de son nom (œ, æ et ß transcrits) ; si elle est prise, trop courte ou réservée, son nom suivi de l'année de l'événement, puis d'un numéro de 2 à 9, puis de quatre caractères tirés au hasard.
- RG-ONB-06 : création rapide (`evoly.me/start`) : le prix, l'heure et le lieu peuvent attendre (« Plus tard ») ; le nom de l'organisation créée avec l'événement se demande après le compte. En attendant, l'organisation porte le titre de l'événement et une adresse provisoire, jamais montrée, remplacée par celle de son nom une fois confirmé ; l'heure est 00:00, jamais écrite nulle part (la date seule, et « Heure à choisir » dans les réglages) ; aucun lieu ni tarif. L'événement reste en brouillon et ne se publie qu'une fois les quatre donnés (RG-EVT-02). Dans l'app, l'heure est donnée quand une autre heure que 00:00 est choisie, et une page restée sur « Heure à choisir » ne la remplace plus ; le lieu dès qu'il est saisi ; le nom dès que les paramètres de l'organisation sont enregistrés, où son champ reste vide tant qu'il est provisoire. Le nom du compte Google ou Apple est proposé pour l'organisation, jamais pris d'office (il s'afficherait en public). L'organisation créée est une association, en Belgique sauf si le lieu est dans un autre pays d'Evoly ; son premier tarif s'appelle « Entrée » dans la langue de la page.
- RG-ONB-07 : création rapide (`evoly.me/start`) : sur la page publiée d'un événement payant dont la vente attend Mollie, après « Plus tard », « Me le rappeler demain à 18 h » prévoit un seul e-mail, le lendemain à 18 h à l'heure de l'appareil (à défaut, celle de l'événement), à l'adresse du compte et dans la langue de la page. Seul un membre qui peut relier Mollie le demande ; redemandé avant l'heure, il se reprogramme ; parti, il ne se redemande plus. Il s'annule sur la page, depuis le lien de l'e-mail (une page qui demande de confirmer) ou en un clic depuis la messagerie. À l'heure dite, il ne part que s'il sert encore : événement en ligne et à venir, vente toujours en attente de Mollie, compte qui peut encore la relier. Il s'efface 30 jours après.
- RG-ONB-08 : création rapide (`evoly.me/start`) : le même envoi répété (double appui, retour de Google ou d'Apple, réseau lent) rend l'événement déjà créé, sans deuxième événement ni deuxième organisation. Il est reconnu pendant un quart d'heure, pour le même compte, au même nom, à la même date, à la même heure, au même lieu et au même prix, tant que l'événement est resté en brouillon et tel quel.
- RG-ONB-09 : le pays d'une nouvelle organisation donne sa devise, son fuseau horaire et sa langue. À la création rapide, c'est celui du lieu de l'événement ; si le lieu attend, celui du fuseau horaire de l'appareil ; hors des pays d'Evoly, la France. À l'inscription, la liste des pays s'ouvre de même sur celui de l'appareil. Tout se change ensuite dans les paramètres (la devise, jusqu'à la première vente).

### 9.3 Organisations, membres et rôles (P0)

**User stories**

- US-ORG-01 : en tant que propriétaire, je modifie les informations de mon organisation.
- US-ORG-02 : en tant qu'administrateur, j'invite des membres par e-mail avec un rôle.
- US-ORG-03 : en tant qu'administrateur, je crée des rôles personnalisés en cochant des permissions.
- US-ORG-04 : en tant qu'utilisateur, j'appartiens à plusieurs organisations et je passe de l'une à l'autre.
- US-ORG-05 : en tant que propriétaire, je transfère la propriété ou je supprime l'organisation.

**Page Paramètres** : nom, raison sociale, numéro de licence de spectacle (en France, RG-ORG-09), description, e-mail de contact (affiché aux participants), téléphone, site, pays, devise (non modifiable après la première vente), langue, fuseau horaire, adresse et numéro de TVA (pour les documents émis à son nom), adresse de la page.

**Page Membres et rôles**

- Onglet Membres : nom, e-mail, rôle, date d'arrivée, statut ; changer le rôle, retirer. Invitations en attente : renvoyer, révoquer.
- Onglet Rôles : rôles système en lecture seule (annexe B) ; rôles personnalisés à créer, modifier, supprimer.

**Règles**

- RG-ORG-01 : une organisation a toujours exactement un propriétaire. Le propriétaire ne peut pas quitter l'organisation sans avoir transféré la propriété.
- RG-ORG-02 : invitation valable 48 heures, à usage unique. Sans compte, l'invité s'inscrit puis rejoint automatiquement ; avec un compte, il accepte depuis une page dédiée. L'adresse du compte doit correspondre à celle de l'invitation.
- RG-ORG-03 : un rôle personnalisé ne peut pas être supprimé tant qu'un membre l'utilise.
- RG-ORG-04 (supprimée le 13 décembre 2026) : un compte crée autant d'organisations qu'il veut, et aucune ne passe en lecture seule à cause de son offre.
- RG-ORG-05 (supprimée le 13 décembre 2026) : toute organisation peut avoir des membres. Les bénévoles peuvent toujours scanner via des liens sans compte (section 9.17).
- RG-ORG-06 : suppression de l'organisation : réservée au propriétaire, double confirmation, impossible tant qu'un événement a des ventes à venir ou qu'un abonnement Pro est actif. Données anonymisées selon la section 7.7.
- RG-ORG-07 : les permissions sont vérifiées côté serveur à chaque action. Les éléments d'interface non autorisés sont masqués, mais le masquage n'est jamais la seule protection.
- RG-ORG-08 : changement d'adresse de page : l'ancien sous-domaine redirige pendant 6 mois (`HostRedirect`), puis il est libéré.
- RG-ORG-09 : numéro de licence de spectacle, que la France demande sur la billetterie d'un spectacle vivant (code du travail, R7122-12). Facultatif : sans numéro, rien ne change et rien n'est bloqué. Six au plus, séparés par une virgule. Evoly met au propre ce qui est tapé et vérifie la forme (« 2-123456 », ou les anciennes « PLATESV-D-2019-001172 » et « L-D-19-1172 »), jamais la validité ; un numéro de dossier est refusé, sous le champ. Il s'affiche sur les billets PDF et les pass (y compris ceux déjà ajoutés), sous l'organisateur, dont la raison sociale suit alors le nom entre parenthèses si elle dit autre chose, en bas des pages publiques et des e-mails de campagne. Le champ n'est montré qu'à une organisation en France, ou qui a déjà un numéro.

### 9.4 Tableau de bord et statistiques en direct (P0)

**User stories**

- US-STAT-01 : en tant qu'organisateur, je vois mes ventes, ma recette et mon remplissage en temps réel.
- US-STAT-02 : en tant qu'organisateur, je suis le jour J les entrées scannées en direct.
- US-STAT-03 : en tant qu'organisateur, j'exporte mes commandes et mes participants.
- US-STAT-04 : en tant que membre, j'accède aux chiffres selon mon rôle.

**Navigation (barre latérale)**

```
[Sélecteur d'organisation]
Accueil
Événements
Commandes
Revente
Contacts et e-mails
Finances
────────────
Membres et rôles
Marque et domaines
Paramètres
────────────
[Compte, langue, déconnexion]
```

**Accueil de l'organisation**

- Indicateurs sur 30 jours glissants, avec variation par rapport aux 30 jours précédents : recette nette, billets vendus, événements en vente, taux de présence moyen.
- Courbe des ventes par jour (bascule recette ou nombre de billets).
- Prochains événements avec leur remplissage.
- Activité récente : ventes, reventes, remboursements, scans (20 dernières entrées, lien « tout voir »).

**Vue d'un événement** (onglet Aperçu, voir 9.5)

- Compteurs en direct : billets vendus sur la jauge, recette brute, commission, frais bancaires, net estimé, par tarif et par palier.
- Reventes (en cours, conclues), remboursements, billets offerts.
- Le jour J : présents sur vendus, taux, répartition par tarif et par entrée, derniers scans.
- Courbe des ventes dans le temps.

**Règles**

- RG-STAT-01 : mise à jour en moins de 5 secondes (RG-RT-01).
- RG-STAT-02 : événements en brouillon exclus des chiffres de l'organisation.
- RG-STAT-03 (supprimée le 13 décembre 2026) : la page Finances n'affiche plus de montant net ni de frais (RG-FEE-21) ; il n'y a plus de net estimé à signaler.
- RG-STAT-04 : exports CSV des commandes, des billets et des participants (réponses aux questions comprises), réservés à la permission `CONTACTS_EXPORT`. Chaque export est journalisé.
- RG-STAT-05 : les chiffres respectent les permissions : sans `FINANCE_VIEW`, les montants sont masqués.

### 9.5 Événements (P0)

**User stories**

- US-EVT-01 : en tant qu'organisateur, je crée un événement en moins de 60 secondes.
- US-EVT-02 : en tant qu'organisateur, mon brouillon est sauvegardé automatiquement.
- US-EVT-03 : en tant qu'organisateur, je publie, mets en pause, annule, duplique ou archive un événement.
- US-EVT-04 : en tant qu'organisateur, je prévisualise la page de vente avant de publier.

**Assistant de création**

1. **L'essentiel** : titre, date et heure de début, date et heure de fin (facultatif), fuseau (celui de l'organisation par défaut), image (facultatif), description courte.
2. **Le lieu** : sur place (adresse avec autocomplétion et coordonnées, ou lieu enregistré), en ligne (lien révélé après achat), ou les deux.
3. **Les billets** : un premier tarif prérempli (nom, prix, quantité), puis aperçu et « Publier » ou « Enregistrer le brouillon ».

**Onglets de gestion d'un événement**

| Onglet        | Contenu                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------- |
| Aperçu        | Statut, liens publics (copier, partager, QR code de la page), statistiques en direct, actions |
| Billets       | Tarifs, paliers (Pro), jauge, questions à l'achat                                             |
| Codes promo   | Liste et création                                                                             |
| Commandes     | Liste, recherche, détail, actions                                                             |
| Revente       | Annonces en cours et conclues, réglages de revente                                            |
| Entrées       | Liens bénévoles, liste de contrôle, statistiques de présence, ouvrir le scanner               |
| E-mails (Pro) | Automatisations, campagnes liées à l'événement                                                |
| Page          | Description riche, image, FAQ, message de confirmation, couleurs (Pro), sous-domaine (Pro)    |
| Réglages      | Dates, lieu, visibilité, ventes, remboursements, revente, annulation                          |

**Réglages d'un événement**

- Visibilité : publique, non listée, privée avec code d'accès.
- Ventes : ouverture et fermeture, nombre maximum de billets par commande, durée de réservation (10 minutes par défaut).
- Remboursements : non remboursable, jusqu'à une date limite, sur demande, toujours remboursable.
- Revente : activée ou non, fin de la revente (2 heures avant le début par défaut), affichage de la section Revente.

**Règles**

- RG-EVT-01 : sauvegarde automatique toutes les secondes d'inactivité, avec indicateur « Enregistré ». Reprise à l'étape en cours. Chaque partie des réglages (Général, Lieu, Vente) n'enregistre que ses champs ; une saisie part aussi quand la page est quittée avant cette seconde. « En ligne » puis « Sur place » retrouve le lieu et l'adresse déjà donnés, et de même le lien : masqués, ils restent dans la page sans être envoyés. Sur iPhone, l'heure que le téléphone écrit seul en ouvrant le calendrier d'un champ vide ne compte pas : elle n'est pas enregistrée et s'efface si rien n'est choisi ; une date choisie s'enregistre une fois le calendrier fermé, ou avec « Publier » et la page quittée.
- RG-EVT-02 : publication impossible sans au moins un tarif actif, ni tant qu'un détail laissé à plus tard à la création rapide reste à donner (RG-ONB-06). Mollie n'est pas demandé pour publier : les tarifs payants restent « bientôt en vente » jusque-là (RG-ONB-03).
- RG-EVT-03 : un brouillon n'est jamais accessible publiquement (page 404). Seul son lien d'aperçu, que l'organisation crée et désactive sur la page « Publication », ouvre sa page complète, sous un bandeau qui le dit : sans achat, hors des moteurs de recherche, et seulement tant qu'il est un brouillon. Dans l'aperçu de l'espace organisateur, et là seulement, « Modifier » mène de la date, du lieu et des billets à leur réglage, pour qui a le droit de les changer.
- RG-EVT-04 : événement complet (plus aucun billet disponible) : la page affiche « Épuisé » et met en avant la section Revente si elle contient des places.
- RG-EVT-05 : changement de date, d'heure ou de lieu d'un événement publié : e-mail automatique aux acheteurs, avec l'ancienne et la nouvelle valeur, et possibilité de demander un remboursement pendant 14 jours ⚠ (motif `EVENT_CHANGED`, à partir de `Event.lastMajorChangeAt`). L'e-mail part dix minutes après la dernière modification : une fois par commande encore valable, dans la langue de l'acheteur, à ceux qui ont réservé ou payé quand la page affichait autre chose, avec la valeur qu'eux connaissaient. L'ancienne valeur remise d'ici là, rien ne part et le délai de remboursement redevient ce qu'il était ; seuls ceux qui ont commandé entre-temps sont prévenus, et peuvent être remboursés. Une réservation encore en paiement reçoit l'e-mail une fois payée. Un e-mail en échec ne repart pas s'il est devenu faux (événement annulé, terminé ou changé encore). Seul compte ce qui empêcherait l'acheteur de venir au bon endroit au bon moment : ni une faute corrigée, ni une adresse, une fin ou un lien ajoutés, ni un fuseau corrigé pour une salle. L'annonce attend tant que la date choisie est déjà passée ou que l'organisation est suspendue (un mois au plus) ; un événement annulé ou déjà terminé n'en envoie pas. Dans les réglages, onglets Général et Lieu, l'organisateur voit combien d'acheteurs seront prévenus, à quelle heure, et tout ce qu'il faut remettre pour que rien ne parte ; puis, sous ce qui a changé, qu'ils l'ont été.
- RG-EVT-06 : fin de l'événement (`endsAt`, ou `startsAt` + 6 heures à défaut) : passage automatique en `ENDED`.
- RG-EVT-07 : duplication : copie des textes, du lieu, des tarifs, des paliers, des questions et des réglages, sans commandes, en brouillon, avec des dates à redéfinir.
- RG-EVT-08 : suppression possible uniquement pour un brouillon sans commande. Sinon : archivage.
- RG-EVT-09 : le code court (`publicCode`) est unique pour toute la plateforme ; l'adresse `evoly.me/e/[code]` redirige vers l'URL canonique (RG-DOM-06).
- RG-EVT-10 : deux membres modifient le même événement : la dernière sauvegarde l'emporte, et l'autre membre voit un avertissement « Modifié par [nom] » avec la possibilité de recharger.
- RG-EVT-11 : l'annulation est traitée en section 9.14.
- RG-EVT-12 : le lieu s'écrit sans rien redire : une rue donnée comme nom du lieu n'est pas répétée dans l'adresse, une ville déjà dans le nom n'est pas ajoutée ; la même règle sur la page, les billets, les pass, les e-mails, l'agenda et l'espace organisateur.
- RG-EVT-13 : un brouillon ne se perd pas de vue. Quand rien n'est encore en ligne, l'accueil s'ouvre sur le brouillon à venir touché en dernier (son nom, sa date, son lieu, « Personne ne peut encore voir sa page. »), jamais sur « Aucun événement » ; les autres sont dans « À faire ». « Aperçu » et « Publier » sont sur toutes les pages d'un brouillon : dans l'en-tête sur ordinateur, dans une rangée toujours visible au-dessus des onglets au téléphone. « Publier » enregistre d'abord ce qui vient d'être tapé dans les réglages ; s'il manque des détails (RG-EVT-02), il les dit tous d'un coup, chacun avec le lien qui mène à son champ, sans rien publier. À la création rapide, il attend de même la réponse tapée ou en cours d'enregistrement. Sans le droit de publier, ou en lecture seule, « Aperçu » reste seul. Le tarif d'un brouillon est « Pas encore en vente ».
- RG-EVT-14 : la page « Publication » d'un brouillon le publie (« Dès maintenant ») ou le programme (« À une date précise ») ; s'il manque un détail (RG-EVT-02), rien n'est enregistré. Une date déjà passée ne programme rien : la page s'ouvre sur « Dès maintenant ». Elle ne dit jamais public un événement encore en brouillon. Publié pour une date à venir, un événement est « Programmé » jusqu'à elle, et ne compte pas parmi les événements en ligne.
- RG-EVT-15 : après la publication, la vue d'ensemble montre les prochaines étapes à la place de « Avant de publier » : la page en ligne (ou programmée), personnaliser la page, relier Mollie si un tarif payant l'attend, partager le lien. « Personnaliser » est l'action principale tant que la page a l'apparence d'Evoly ; elle est personnalisée dès qu'un réglage ou une image vient de l'organisateur, sur l'événement ou sur sa marque (logo compris). Ces étapes s'arrêtent à la première commande d'un acheteur, gratuite ou payante (ni billet offert ni liste importée), ou au début de l'événement. La personnalisation reste dans « À faire » de l'accueil. La création rapide la propose aussi après la publication ; quand des billets payants attendent Mollie, elle propose d'abord de le relier, et « Plus tard » rend l'action principale à « Personnaliser ».
- RG-EVT-16 : les lieux et adresses proposés pendant la saisie sont cherchés en Europe, d'abord autour de la plus grande ville du pays de l'événement (à la création rapide, du pays de l'appareil, RG-ONB-09), jamais autour du serveur d'Evoly. Le pays n'est écrit que pour un lieu situé dans un autre. La rue s'écrit dans l'ordre du pays : numéro avant la rue en France, au Luxembourg, en Irlande et au Royaume-Uni, après la rue ailleurs.
- RG-EVT-17 : licence d'un producteur invité : quand un autre producteur présente le spectacle, son numéro (mêmes formes que RG-ORG-09) s'écrit dans les réglages généraux de l'événement et s'ajoute à ceux de l'organisation, sans doublon, sur les billets, les pass, la page de l'événement, celles de ses billets et de ses reventes, et les e-mails de campagne qui l'annoncent. La duplication le garde. Le champ n'est montré que si l'organisation ou l'événement est en France, ou s'il est déjà rempli.
- RG-EVT-18 : au téléphone, la liste des lieux proposés (RG-EVT-16) se voit en entier : si le clavier en cache la fin, la page défile une fois et le champ vient en haut ; la liste ne défile en elle-même que si l'écran est trop court pour elle. Fermer le clavier ou faire défiler la page ne la ferme pas, et une réponse arrivée entre-temps s'affiche. Elle se ferme au choix, à Échap, au toucher à côté ou quand un autre champ prend la main. Toucher de nouveau le champ la rouvre, sauf pour un lieu déjà choisi. Même règle à la création rapide et dans l'application ; sur un ordinateur, la page ne bouge pas.
- RG-EVT-19 : un événement resté en brouillon est rappelé par e-mail à la personne qui l'a créé, deux fois au plus : trois heures après son dernier changement (l'événement, ses tarifs, son apparence), entre 9 h et 20 h à l'heure de l'événement, puis trois jours plus tard. Seulement à une personne qui n'a encore rien publié, seule ou dans une de ses organisations, et qui peut publier. Un seul événement à la fois, le dernier touché ; un événement créé depuis prend la place du précédent. L'e-mail dit qu'il ne reste qu'à publier, avec un bouton vers l'aperçu, ou ce qui manque (RG-EVT-02), avec un bouton vers l'événement ; il ne vante rien, et ne cite Mollie que si un tarif payant attend un compte à relier. Rien une fois l'événement publié, supprimé ou passé, même pour un envoi en échec à refaire (RG-ARC-06), ni à un compte de test ou de l'équipe (RG-RGPD-07), ni pour un brouillon d'avant cette règle ; rien non plus trop tard, plus de deux jours après ce changement pour le premier, plus de quatorze jours après le premier pour le dernier. « Ne plus recevoir de rappels », dans l'e-mail (une page qui demande de confirmer) ou en un clic depuis la messagerie, vaut pour toujours, comme un rappel signalé indésirable ou une adresse qui n'existe plus.

### 9.6 Tarifs et prix dynamiques

**User stories**

- US-TKT-01 (P0) : en tant qu'organisateur, je crée plusieurs tarifs par événement.
- US-TKT-02 (retirée le 13 décembre 2026) : l'organisateur ne voit plus d'estimation de ce qu'il touche par billet ; un billet à 10 € est une vente de 10 € (RG-FEE-21).
- US-TKT-03 (P0) : en tant qu'organisateur, je programme des paliers de prix par date ou par quantité.
- US-TKT-04 (P1) : en tant qu'acheteur, je vois le prochain palier et sa date.

**Tarif** : nom, description, prix du billet (0 = gratuit), quantité (vide = illimitée dans la jauge), dates de vente, minimum et maximum par commande, visibilité (visible, masqué, réservé aux codes), nominatif, revente autorisée, taux de TVA de l'organisateur (pour les reçus, P1).

**Palier** : nom (« Prévente », « Normal », « Jour J »), prix, période (début, fin) et/ou quota (les N premiers billets), ordre.

**Règles**

- RG-TKT-01 : le prix minimum d'un billet payant est de 1,00 € ⚠ (ou l'équivalent dans la devise).
- RG-TKT-02 : l'écran d'un tarif demande le prix du billet, dans un seul champ : ni commission, ni frais bancaires, ni montant perçu, ni prix arrondi proposé (RG-FEE-21).
- RG-TKT-03 : disponibilité d'un tarif = min(quantité du tarif − vendus − réservés, jauge de l'événement − vendus − réservés sur tous les tarifs).
- RG-TKT-04 : ordre d'affichage modifiable par glisser-déposer.
- RG-TKT-05 : après la première vente, le prix de base d'un tarif est figé ; la quantité peut être augmentée ou réduite jusqu'au nombre déjà vendu.
- RG-TKT-06 : un tarif avec des ventes ne peut pas être supprimé, seulement masqué ou archivé. Les billets vendus restent valides.
- RG-TKT-07 : prix effectif : le premier palier, dans l'ordre, dont la période est en cours et dont le quota n'est pas atteint. Sans palier applicable, le prix de base.
- RG-TKT-08 : le prix effectif est calculé au moment de la réservation et reste garanti pendant toute sa durée (RG-LEG-04).
- RG-TKT-09 : le prix d'un palier ayant déjà des ventes est figé ; ses dates et quotas futurs restent modifiables. Un palier à venir est entièrement modifiable.
- RG-TKT-10 : l'interface signale les trous de calendrier (période sans palier) et les chevauchements.
- RG-TKT-11 : les statistiques détaillent les ventes par palier.

### 9.7 Questions à l'achat et billets nominatifs (P0)

- US-QST-01 : en tant qu'organisateur, j'ajoute des questions au formulaire d'achat (texte, choix, case, nombre, date, téléphone, e-mail), obligatoires ou non, par commande ou par billet, pour tous les tarifs ou certains.
- US-QST-02 : en tant qu'organisateur, je rends un tarif nominatif : chaque billet porte le nom de son titulaire.
- RG-QST-01 : pour un tarif nominatif, l'acheteur renseigne prénom, nom et, si demandé, e-mail de chaque titulaire. Le premier billet peut reprendre ses propres coordonnées en un clic.
- RG-QST-02 : l'acheteur peut modifier le nom d'un titulaire depuis la page de ses billets jusqu'au début de l'événement, sauf si l'organisateur l'a interdit (`Event.allowHolderChange`).
- RG-QST-03 : une question ayant des réponses ne peut pas être supprimée, seulement archivée.

### 9.8 Codes promo (P0)

- US-PRM-01 : en tant qu'organisateur, je crée des codes : pourcentage, montant fixe par billet, ou gratuité.
- Champs : code (saisi ou généré), type, valeur, tarifs concernés, nombre d'utilisations total et par e-mail, dates de validité, déblocage des tarifs réservés aux codes.
- RG-PRM-01 : le code est vérifié uniquement côté serveur : appartenance à l'événement, actif, dates, limites totale et par e-mail, tarifs concernés.
- RG-PRM-02 : la remise s'applique au prix effectif (palier compris). Le prix après remise ne peut pas être négatif.
- RG-PRM-03 : le compteur d'utilisations est incrémenté au paiement, dans la même transaction que la validation de la commande, sans dépasser la limite.
- RG-PRM-04 : un code déjà utilisé ne peut pas être supprimé, seulement désactivé.
- RG-PRM-05 : un code de gratuité rend la commande gratuite : aucun paiement, aucun frais de service.

### 9.9 Plan de salle (P2, Pro ⚠)

- Catégories (nom, couleur, tarif associé), rangs, sièges (libellés automatiques ou manuels), sièges bloqués, choix du siège par l'acheteur activé ou non (sinon attribution automatique au paiement).
- RG-SEAT-01 : un siège est réservé avec le panier et libéré à l'expiration.
- RG-SEAT-02 : les sièges vendus ne sont plus modifiables ; un rang avec des sièges vendus ne peut pas être supprimé.
- RG-SEAT-03 : une modification du plan pendant la vente prévient les acheteurs concernés.

### 9.10 Page de vente publique (P0)

**User stories**

- US-PUB-01 : en tant qu'acheteur, je trouve toutes les informations sur une seule page.
- US-PUB-02 : en tant qu'acheteur, je choisis mes billets et je paie sans quitter la page.
- US-PUB-03 : en tant qu'acheteur, je n'ai pas besoin de créer de compte.
- US-PUB-04 : en tant qu'acheteur, je vois les places proposées en revente.

**Structure**

```
En-tête (ordinateur) : la marque de l'organisation, logo ou initiales ; au téléphone, la page commence par son haut
Haut de page réglé dans l'Apparence (RG-BRD-04) : en-tête de couleur, bannière, plein écran ou affiche, avec le titre
[Ordinateur : deux colonnes]         [Téléphone : une colonne]
Colonne principale :                  Titre, organisateur, date, lieu, puis le bloc Billets ;
- Date et heures, lieu, itinéraire    barre d'achat fixe en bas de l'écran (total, bouton)
- Sections de l'Apparence, dans leur ordre (RG-BRD-06) : description (trois lignes, puis « Lire la suite »),
  photos, lieu, questions fréquentes (10 au plus), organisateur (caché par défaut)
- Règle de remboursement (RG-REF-11)
Colonne d'achat (fixe au défilement) :
- Section Billets : tarifs, prix, disponibilité, quantités
- Section Revente : places revendues, regroupées par tarif
- Lien « J'ai un code promo »
- Total et bouton d'achat (texte réglable dans l'Apparence)
Pied de page : © de l'organisation, ses réseaux, « Billetterie propulsée par Evoly » (masquable)
```

**Règles**

- RG-PUB-01 : rendu côté serveur, mis en cache quelques secondes, disponibilités et prix actualisés en direct.
- RG-PUB-02 : disponibilité affichée : « Plus que N » sous un seuil (10 % ou 20 places), « Épuisé » à zéro.
- RG-PUB-03 : les prix affichés sont les prix finaux (RG-LEG-01), sans ligne de frais.
- RG-PUB-04 : la section Revente regroupe les annonces actives par tarif (« Fosse : 2 places à 24 € »), triées par prix puis par ancienneté. Elle est masquée si elle est vide ou désactivée.
- RG-PUB-05 : événement annulé : page dédiée expliquant l'annulation et le remboursement. Événement terminé : page d'archive avec les événements à venir de l'organisation.
- RG-PUB-06 : événement privé : saisie du code d'accès avant affichage.
- RG-PUB-07 : la page de l'organisation (`mon-asso.evoly.me`) liste ses événements publics à venir, puis les événements passés.

### 9.11 Achat et moyens de paiement (P0)

**User stories**

- US-BUY-01 : en tant qu'acheteur, je paie en un tap avec Apple Pay, Google Pay, ma carte ou le moyen local de mon pays.
- US-BUY-02 : en tant qu'acheteur, mes places sont garanties pendant que je paie.

**Déroulé**

1. L'acheteur choisit ses quantités (et son siège en P2) et saisit un éventuel code promo. Dès qu'un billet payant est choisi, la ligne « Frais de service » et le total à payer s'affichent (RG-FEE-22).
2. « Continuer » crée la réservation : commande `PENDING`, quantités réservées, prix figés, compte à rebours de 10 minutes affiché.
3. Formulaire sur la même page : prénom, nom, e-mail (avec détection des fautes courantes de domaine), téléphone si l'organisateur l'exige ⚠ (`Event.requireBuyerPhone`), titulaires des billets nominatifs, questions, case non cochée « Recevoir les actualités de [organisation] », mention d'acceptation des conditions.
4. Paiement sur la page de paiement de Mollie : le paiement, du prix des billets plus les frais de service, est créé sur le compte Mollie de l'organisateur, avec les frais de service en frais d'application ; la réservation est prolongée à 15 minutes, durée d'un paiement par carte chez Mollie. Un paiement encore ouvert est repris ; annulé, expiré ou refusé, un nouveau est créé.
5. Retour sur la page des billets du site visité : le paiement est relu chez Mollie, et la commande passe `PAID` dès qu'il est payé, au retour de l'acheteur ou à réception du webhook.

**Règles**

- RG-BUY-01 : la réservation est atomique : elle vérifie et incrémente les quantités réservées du tarif, du palier et de la jauge dans une seule transaction avec condition, pour rendre la survente impossible.
- RG-BUY-02 : à expiration, les quantités sont libérées et la commande passe `EXPIRED` (tâche toutes les minutes, et vérification à chaque lecture). Si un paiement arrive après l'expiration et que les places sont toujours disponibles, la commande est honorée ; sinon, le paiement est remboursé intégralement chez Mollie et l'acheteur est prévenu.
- RG-BUY-03 : les montants, remises et frais de service sont calculés côté serveur par `packages/core` (RG-ARC-02, RG-ARC-04).
- RG-BUY-04 : commande gratuite (tous les prix à 0 ou code de gratuité) : aucun paiement, validation immédiate, mêmes contrôles de disponibilité et de code promo.
- RG-BUY-05 : montant minimum d'une commande payante, par devise (0,50 € en euros, `MINIMUM_CHARGE`) : il se compare au montant à payer, frais de service compris.
- RG-BUY-06 : paiement refusé, abandonné ou expiré chez Mollie : au retour, la page des billets le dit clairement et propose de réessayer tant que la réservation tient. Authentification forte (3-D Secure) gérée par la page de paiement de Mollie.
- RG-BUY-07 : validation de la commande quand le paiement, relu chez Mollie (retour de l'acheteur ou webhook), est payé, du montant et dans la devise de la commande ; une seule fois (RG-ARC-05) : statut `PAID`, quantités réservées converties en vendues, billets créés avec leurs codes, moyen de paiement et empreinte de la carte enregistrés, contact mis à jour, compteur du code promo incrémenté, e-mail de confirmation mis en file, notification, statistiques.
- RG-BUY-08 : au retour de Mollie, la page des billets relit le paiement ; tant qu'il n'est pas confirmé, elle affiche « Paiement en cours de confirmation » et se rafraîchit d'elle-même.
- RG-BUY-09 : nombre maximum de billets par commande (10 par défaut, `Event.maxTicketsPerOrder`) ; limite facultative par adresse e-mail et par événement (P1, `Event.maxTicketsPerBuyer`).
- RG-BUY-10 : limitation du nombre de réservations par IP et par appareil ; protection anti-robots activable sur les événements à forte demande (P1).
- RG-BUY-11 : moyens de paiement mis en avant par pays : Apple Pay et Google Pay partout ; Bancontact (Belgique), iDEAL | Wero (Pays-Bas), Cartes Bancaires (France), TWINT (Suisse), BLIK (Pologne), Swish (Suède), MB WAY (Portugal), Bizum (Espagne) ; PayPal, Klarna et Revolut Pay selon l'activation du compte de l'organisateur. La page de paiement de Mollie propose les moyens actifs sur le profil de l'organisateur : Evoly y demande les cartes, Bancontact et Apple Pay à la liaison du compte ; les autres moyens de son pays s'activent dans son compte Mollie, selon ce que Mollie propose.

### 9.12 Après l'achat (P0)

**User stories**

- US-POST-01 : en tant qu'acheteur, je reçois mes billets par e-mail et je les retrouve via un lien.
- US-POST-02 : en tant qu'acheteur, je retrouve mes billets avec mon adresse e-mail si j'ai perdu l'e-mail.
- US-POST-03 (P1) : en tant qu'acheteur, j'ajoute mes billets à Apple Wallet ou Google Wallet.

**Page de confirmation** : récapitulatif (événement, date, lieu, billets, frais de service, total, RG-FEE-23), accès aux billets, ajout au calendrier (fichier ICS), partage, bouton wallet (P1).

**E-mail de confirmation** : récapitulatif (billets, frais de service et leur vendeur, total, RG-FEE-23), lien magique vers les billets, PDF joint (un fichier pour la commande, une page par billet), fichier ICS, informations pratiques, lien en ligne pour les événements en ligne.

**Page des billets** (lien magique) : un QR code par billet avec son code court et son titulaire, bouton de mise en revente, demande de remboursement (selon la politique), modification des titulaires, téléchargement du PDF, ajout au wallet (P1), informations de l'événement.

**PDF d'un billet** (une page par billet, maquette `UIUX/billets-wallet.html`) : en haut, un bandeau dans une couleur profonde tirée de la couleur de l'événement, avec la pastille de l'organisateur, ce qu'est la page (« Billet 1 sur 2 », « Retrait des options », « Billet désactivé · Revendu »), le nom de l'événement dans la police de son style et le jour en grand ; dessous, la date et l'heure, l'ouverture des portes, le lieu et son adresse, le tarif et son prix, le titulaire, la place et la table, le QR code grand format avec le code court, la référence de commande, les consignes d'entrée, les conditions de remboursement de l'événement, l'organisateur et son adresse de contact, les numéros de licence de spectacle (RG-ORG-09), et la mention « Billetterie propulsée par Evoly » selon RG-BRD-03. Un champ n'est montré que s'il a une valeur. Un billet qui ne vaut plus est grisé, sans QR code, sans consignes ni conditions, avec la raison donnée par le scanner. Textes dans la langue de l'acheteur, en Stack Sans. Le nom de l'organisateur, en haut, s'arrête (« … ») avant la partie claire de la lueur s'il y passait sous 4,5:1 (RG-BRD-01) ; il est en entier dans « Organisé par ».

**Pass wallet d'un billet** (Apple Wallet, Google Wallet, même maquette) : QR code et code court, événement, date et heure, ouverture des portes, lieu et adresse, tarif et prix, place, titulaire, référence de commande, consignes d'entrée, conditions de remboursement, organisateur et numéros de licence de spectacle (RG-ORG-09), dans la langue de l'acheteur. Sur Apple, la date en grand à côté du nom ; sur la face, la date, l'heure, la ville, la place, le tarif, le prix et le titulaire, et tout en entier au dos. Sur Google, ses propres champs (date, heure, portes, tarif, rang, place, titulaire) et le reste dans les détails. Il porte l'identité de l'organisateur avec la règle de la page des billets et du PDF (RG-BRD-02, RG-BRD-03) : le nom affiché, le logo de la marque sur une pastille blanche (un logo qui ne se lit que sur la couleur, un logo blanc par exemple, à même la couleur ; un logo opaque, un JPEG par exemple, devient lui-même la pastille, son fond prolongé jusqu'aux coins ; illisible partout, l'initiale du nom), le favicon en icône (sur Google, sur le disque blanc du rond de la carte ; sans favicon, le logo dans le rond, comme sur sa pastille), la couleur profonde en fond (Google, qui n'accepte qu'un aplat, garde la couleur exacte) et la couleur d'accent sur les libellés quand elle se lit, sinon un blanc adouci ; le style propre de l'événement remplace la marque réglage par réglage. Sans marque réglée, le thème d'Evoly : l'encre, les libellés en rose, l'anneau du logo d'Evoly dans la pastille et son icône. La mention « Propulsée par Evoly » y figure quand la page et le PDF l'affichent. Un billet désactivé donne un pass annulé, grisé, sans QR code, avec la raison donnée par le scanner (sur Google, un pass inactif, rangé dans les passes expirées).

**Règles**

- RG-POST-01 : le lien magique est un jeton aléatoire dont seul le hachage est stocké. Il ne donne accès qu'à une commande.
- RG-POST-02 : « Retrouver mes billets » : l'acheteur saisit son e-mail et reçoit un nouveau lien pour chacune de ses commandes à venir. Réponse identique que l'adresse existe ou non. Limité à 3 demandes par heure et par adresse.
- RG-POST-03 : un billet désactivé (revendu, remboursé, annulé) affiche son statut à la place du QR code.
- RG-POST-04 (P1) : un pass wallet par billet ; mis à jour si l'événement change ; invalidé si le billet est désactivé.

### 9.13 Revente (P0)

**User stories**

- US-RSL-01 : en tant que participant qui ne peut plus venir, je mets ma place en revente et je partage un lien, sans rien d'autre à faire.
- US-RSL-02 : en tant que participant, je vois les places en revente dans une section dédiée de la page de vente.
- US-RSL-03 : en tant qu'acheteur d'une place en revente, je paie en un tap et je reçois un billet à mon nom.
- US-RSL-04 : en tant que vendeur, je suis remboursé automatiquement dès que ma place est vendue.
- US-RSL-05 : en tant qu'organisateur, je suis les reventes, je les désactive ou je retire une annonce.

**Mise en revente** (depuis la page des billets)

1. Le participant choisit le billet et le prix, proposé par défaut au prix qu'il a payé et jamais au-dessus.
2. Evoly affiche le montant qu'il récupérera (prix moins les frais bancaires de la revente, RG-FEE-51 ; plus aucune commission).
3. Le lien est créé (`evoly.me/r/[code]`), prêt à être copié ou partagé. L'annonce apparaît aussi dans la section Revente de la page de vente.

**Achat d'une place en revente**

1. L'acheteur ouvre le lien ou choisit une place dans la section Revente.
2. L'annonce est réservée 10 minutes (`RESERVED`) ; les autres visiteurs la voient indisponible.
3. L'acheteur paie comme pour un achat classique, sur la page de paiement de Mollie (au départ vers Mollie, la réservation de l'annonce est prolongée à 15 minutes) ; il paie le prix de revente plus les frais de service (RG-FEE-50) ; le paiement est créé sur le compte Mollie de l'organisateur, avec ces frais en frais d'application.
4. À la confirmation du paiement, dans une seule transaction : l'ancien billet passe `VOID` (motif `RESOLD`), une commande `RESALE` est créée pour l'acheteur avec un nouveau billet et un nouveau code, l'annonce passe `SOLD`.
5. Le remboursement partiel du vendeur est fait sur le paiement Mollie de sa commande d'origine, du montant calculé en 2 de la mise en revente : prix moins les frais du paiement de l'acheteur (réels, ou estimés d'après la grille de Mollie sur le prix et les frais de service) et les frais du remboursement chez Mollie (RG-FEE-51).
6. E-mails : billets à l'acheteur, confirmation et montant remboursé au vendeur. Notification `RESALE_SOLD` à l'organisateur.

**Règles**

- RG-RSL-01 : peuvent être revendus les billets `VALID`, non scannés, d'un tarif autorisant la revente, d'un événement où la revente est activée, avant la fin de la revente (2 heures avant le début par défaut).
- RG-RSL-02 : prix de revente inférieur ou égal au prix payé pour ce billet (`Ticket.faceValueMinor`), contrôlé en base (section 8.5) et côté serveur (RG-LEG-03).
- RG-RSL-03 : une seule annonce ouverte par billet (section 8.5).
- RG-RSL-04 : un billet gratuit se revend à 0 € : il s'agit d'un transfert, sans paiement ni remboursement.
- RG-RSL-05 : avant de créer l'annonce, Evoly vérifie que le paiement d'origine peut encore être remboursé (moyen de paiement, ancienneté). Sinon, la revente est refusée avec une explication.
- RG-RSL-06 : si le remboursement du vendeur échoue malgré tout, l'annonce passe `FAILED`, le support Evoly est alerté et traite le cas à la main. L'acheteur garde son billet.
- RG-RSL-07 : le vendeur peut retirer une annonce `ACTIVE` à tout moment ; une annonce `RESERVED` ne peut pas être retirée.
- RG-RSL-08 : à la fin de la revente, les annonces ouvertes passent `EXPIRED` et les vendeurs sont prévenus.
- RG-RSL-09 : l'organisateur peut désactiver la revente d'un événement ou d'un tarif : les annonces ouvertes sont retirées et les vendeurs prévenus. Il peut aussi retirer une annonce précise.
- RG-RSL-10 : pour un tarif nominatif, le nouveau billet porte le nom de l'acheteur.
- RG-RSL-11 : un billet acheté en revente peut être revendu à son tour, dans les mêmes conditions (valeur faciale = prix payé en revente).
- RG-RSL-12 : l'organisateur ne gagne ni ne perd rien sur une revente (RG-FEE-51 à 52) ; Evoly ne prend rien au vendeur. Les montants sont calculés par `packages/core` (annexe C).

### 9.14 Remboursements et annulation (P0)

**User stories**

- US-REF-01 : en tant qu'acheteur, je demande le remboursement de tout ou partie de mes billets si la politique de l'événement le permet.
- US-REF-02 : en tant qu'organisateur, j'accepte ou je refuse une demande, avec un message.
- US-REF-03 : en tant qu'organisateur, je rembourse une commande ou certains billets à tout moment.
- US-REF-04 : en tant qu'acheteur, je suis remboursé automatiquement si l'événement est annulé.
- US-REF-05 : en tant qu'organisateur, je choisis si un remboursement demandé par l'acheteur est intégral, ou diminué des frais (coût neutre pour moi).

**Règles**

- RG-REF-01 : la demande est possible selon la politique : jamais (non remboursable), jusqu'à la date limite, sur demande (étudiée par l'organisateur), toujours. Une demande hors délai est acceptée comme demande mais marquée « Hors délai ».
- RG-REF-02 : un remboursement porte sur des billets précis ; le montant est le prix payé pour ces billets.
- RG-REF-03 : les billets concernés passent `REFUNDED` dès l'envoi du remboursement à Mollie, pour qu'ils ne puissent plus être utilisés. L'état du remboursement suit ensuite le webhook du paiement. En cas d'échec chez Mollie, l'organisateur est alerté et peut relancer.
- RG-REF-04 : un billet scanné ne peut être remboursé que par l'organisateur.
- RG-REF-05 : frais de service et frais de Mollie non restitués (RG-FEE-40), mention faite avant validation.
- RG-REF-06 : les remboursements sont pris sur le solde Mollie de l'organisateur. Si le solde est insuffisant, Mollie met le remboursement en attente, et il reste « en cours » dans Evoly jusqu'à ce que Mollie l'effectue ; un refus de Mollie s'affiche en échec, que l'organisateur peut relancer.
- RG-REF-07 : annulation d'un événement : double confirmation avec un motif ; puis, automatiquement, toutes les commandes payées sont remboursées du prix de leurs billets et de leurs options non retirées, achetées avec un billet payant, avec un billet gratuit ou seules (les frais de service restent acquis, RG-FEE-40), les annonces de revente sont retirées, les campagnes et automatisations sont annulées, un e-mail est envoyé à tous les acheteurs, et la page affiche l'annulation.
- RG-REF-08 : chaque remboursement est journalisé (`AuditLog`) avec son auteur.
- RG-REF-09 : remboursement à coût neutre (décidé le 16 novembre 2026) : réglage par événement, « Remboursement intégral » (par défaut, comportement d'origine) ou « Remboursement moins les frais », avec une valeur par défaut au niveau de l'organisation (Paramètres, Paiements), reprise à la création de l'événement. Le réglage est figé sur la commande à la réservation : la règle affichée avant l'achat est celle qui s'applique. Il ne vaut que pour un remboursement demandé par l'acheteur pour son propre motif (demande, politique de l'événement) ; toujours 100 % : annulation de l'événement, changement de date ou de lieu, remboursement ou annulation à l'initiative de l'organisateur.
- RG-REF-10 : en mode « moins les frais », l'acheteur récupère le prix du billet moins les frais de paiement de Mollie (réels, ou estimés d'après la grille de Mollie sur le montant payé, frais de service compris), au prorata en cas de remboursement partiel ; le total retenu sur une commande ne dépasse jamais ces frais. Il n'y a plus de commission à déduire ; les frais de service ne sont jamais rendus (RG-FEE-40, comme en mode intégral). Commande gratuite : rien à retenir. Les frais retenus sont notés sur le remboursement et affichés à l'organisateur.
- RG-REF-11 : transparence : la règle est affichée avant l'achat (page de l'événement, tunnel d'achat), rappelée dans l'e-mail de confirmation, et la demande de remboursement montre le montant exact rendu (et les frais retenus).
- RG-REF-12 : une commande gratuite n'a rien à rembourser : l'acheteur annule sa place, l'organisateur annule des billets ou accepte une annulation, et aucun écran ni e-mail ne parle de remboursement, de montant ou de frais (statuts « Confirmée », « Annulée » ; « Total », jamais « Total payé »). L'annulation d'un événement gratuit prévient les personnes, sans promettre de remboursement.

### 9.15 Commandes et billets offerts

- US-ORD-01 (P0) : en tant qu'organisateur, je recherche une commande par nom, e-mail, référence ou code de billet, et je filtre par statut et par tarif.
- US-ORD-02 (P0) : en tant qu'organisateur, je renvoie les billets d'une commande, je corrige l'e-mail de l'acheteur et les noms des titulaires.
- US-ORD-03 (P1) : en tant qu'organisateur, j'envoie des billets offerts à une liste d'adresses (commande `COMPLIMENTARY`, sans paiement ni frais de service, décomptée de la jauge).
- RG-ORD-01 : détail d'une commande : acheteur, billets, statuts, scans, réponses aux questions, paiement (moyen, montant au prix des billets), remboursements, reventes, historique des e-mails envoyés.
- RG-ORD-02 : correction de l'e-mail : nouveau lien magique envoyé à la nouvelle adresse, l'ancien lien est invalidé.

### 9.16 Finances (P0)

**User stories**

- US-FIN-01 : en tant qu'organisateur, je vois mes ventes, mes remboursements et leur total, par période et par événement.
- US-FIN-02 : en tant qu'organisateur, j'accède à mon tableau de bord Mollie, où se lisent mon solde et mes versements.
- US-FIN-03 : en tant qu'organisateur, je télécharge mes anciens relevés de commissions (ventes d'avant le 13 décembre 2026) depuis leur e-mail.

**Page Finances**

- Filtres : période, événement, devise.
- Totaux : ventes, remboursements, total (ventes moins remboursements), au prix des billets ; ni commission, ni frais bancaires, ni net (RG-FEE-21).
- Tableau par événement : événement, billets, ventes, remboursements, total.
- Solde et versements : ils se lisent chez Mollie ; une phrase le dit sous le tableau, avec un lien vers son tableau de bord quand le compte est relié (nouvelle charte, 23 décembre 2026).
- Anciens relevés de commissions : plus listés dans la page (nouvelle charte, 23 décembre 2026) ; chaque PDF reste à l'adresse de son e-mail (RG-FEE-31).
- Exports CSV (détail par commande et par billet), sans colonne de commission, de frais bancaires ni de net.

**Règles**

- RG-FIN-01 : aucun solde interne, aucun virement déclenché par Evoly (RG-PAY-04).
- RG-FIN-02 : état du compte Mollie affiché en permanence (prêt, informations à donner, vérification ou activation en cours, bloqué, plus relié) avec le lien pour le compléter chez Mollie ou le relier. Un versement échoué vers la banque de l'organisateur lui est signalé une fois.
- RG-FIN-03 : les rétrofacturations (contestations) signalées par Mollie sont copiées comme litiges (`Dispute`), rattachées à leur commande et listées tant qu'elles sont ouvertes, avec un lien vers le tableau de bord de Mollie, où l'organisateur y répond ; chaque nouvelle le prévient ; annulée par Mollie, elle passe « gagnée ».

### 9.17 Entrées et scanner (P0)

**User stories**

- US-SCN-01 : en tant qu'organisateur, je crée des liens temporaires pour mes bénévoles, sans compte Evoly.
- US-SCN-02 : en tant que bénévole, je scanne les QR codes avec mon téléphone et j'ai un retour immédiat.
- US-SCN-03 : en tant que bénévole, je saisis un code court, je cherche un participant par nom ou e-mail, et je coche dans la liste.
- US-SCN-04 : en tant que bénévole, je continue à scanner sans réseau.
- US-SCN-05 : en tant qu'organisateur, je suis les entrées en direct et je révoque un lien à tout moment.
- US-SCN-06 : en tant que membre avec la permission `CHECKIN_SCAN` (tout membre autorisé), je me connecte au scanner avec mon compte.

**Accès**

- Lien bénévole : `scanner.evoly.me/s/[jeton]`, créé avec un libellé (nom ou entrée) et une durée (jour J, 24 h, 48 h, personnalisée), recherche manuelle autorisée ou non.
- Membre : connexion Evoly, choix de l'événement du jour (sélection automatique s'il n'y en a qu'un).

**Interface** (maquette validée de l'application, 23 décembre 2026 ; toujours de nuit) : en-tête (quitter le scanner, événement et entrée, présents sur le total), viseur, résultat sous le viseur, saisie du code court, mode et choix de la caméra ou du lecteur. En bas de l'écran, sous le pouce : « Scanner le suivant » après un scan, sinon « Chercher un nom » et « Vente ». Hors ligne, un avis dit que les scans continuent et combien partiront au retour du réseau.

**Retours**

| Résultat         | Visuel                                                                          | Son              | Vibration |
| ---------------- | ------------------------------------------------------------------------------- | ---------------- | --------- |
| Valide           | Vert, nom du titulaire, tarif, « Billet 1 sur 2 » si la commande en a plusieurs | Bip aigu court   | Courte    |
| Déjà scanné      | Orange, nom et tarif, « Scanné à HH:MM, entrée X », « Voir le billet »          | Double bip grave | Longue    |
| Billet désactivé | Rouge, motif en une phrase (revendu, remboursé, annulé), nom et tarif           | Bip grave        | Longue    |
| Autre événement  | Rouge, nom et date de l'autre événement, « Ne laissez pas entrer. »             | Bip grave        | Longue    |
| Invalide         | Rouge, « Billet inconnu » : le QR code ou le code tapé ne correspond à rien     | Bip grave        | Longue    |

Billet valide : retour automatique au scan après 1,5 seconde. Les autres résultats restent affichés jusqu'à « Scanner le suivant » ou au scan suivant (douchette, code tapé) : ils n'occupent plus tout l'écran et un refus ne doit pas passer inaperçu (23 décembre 2026).

**Règles**

- RG-SCN-01 : validation atomique : le billet passe `CHECKED_IN` par une mise à jour conditionnelle (seulement s'il est encore `VALID`), pour que deux scanners ne valident jamais le même billet.
- RG-SCN-02 : chaque tentative est enregistrée dans le journal `CheckIn`, qui est immuable. Une entrée validée ne peut pas être annulée par un bénévole ; un membre avec `CHECKIN_MANAGE` peut annuler une entrée (P1), avec un motif journalisé.
- RG-SCN-03 : mode hors ligne : à l'ouverture, le scanner télécharge la liste des billets de l'événement (codes hachés, code court, titulaire, tarif, statut). Hors ligne, il valide localement et met les scans en file. Au retour du réseau, il synchronise ; en cas de conflit, le premier scan horodaté l'emporte et les suivants sont marqués « Déjà scanné ».
- RG-SCN-04 : la liste locale est rafraîchie toutes les 30 secondes en ligne (nouvelles ventes, reventes, remboursements) et effacée de l'appareil à l'expiration du lien.
- RG-SCN-05 : un lien expiré ou révoqué affiche une page d'erreur claire et bloque toute synchronisation nouvelle.
- RG-SCN-06 : un bénévole ne voit aucune information financière.
- RG-SCN-07 : la saisie via la liste ou la recherche demande une confirmation.
- RG-SCN-08 : le point d'entrée du scan est limité en débit par lien et par appareil.
- RG-SCN-09 : statistiques du scanner : présents sur total, taux, répartition par tarif et par entrée, 20 derniers scans, mises à jour en direct.

### 9.18 Marketing (Pro, P0)

**User stories**

- US-MKT-01 : en tant qu'organisateur Pro, j'active des rappels automatiques J-7, J-1 et le jour J.
- US-MKT-02 : en tant qu'organisateur Pro, j'envoie un e-mail de remerciement après l'événement, avec la prochaine date.
- US-MKT-03 : en tant qu'organisateur Pro, je crée des campagnes ciblées et je suis leurs statistiques.
- US-MKT-04 : en tant qu'organisateur, je consulte mes contacts et leur consentement.
- US-MKT-05 : en tant que participant, je me désinscris des e-mails d'un événement ou d'un organisateur en un clic.

**Contacts** : alimentés par les commandes (un contact par adresse et par organisation), avec consentement marketing, date et source, désinscription, nombre de commandes et de billets, montant dépensé, dernière commande. Import CSV en P1, avec la source du consentement obligatoire.

**Automatisations par événement**

| Automatisation    | Envoi                                       | Destinataires                          | Nature    | Par défaut |
| ----------------- | ------------------------------------------- | -------------------------------------- | --------- | ---------- |
| Rappel J-7        | 7 jours avant, 10 h (fuseau de l'événement) | Détenteurs d'un billet valide          | Service   | Activée    |
| Rappel J-1        | La veille, 10 h                             | Détenteurs d'un billet valide          | Service   | Activée    |
| Rappel jour J     | Le jour même, 8 h                           | Détenteurs d'un billet valide          | Service   | Activée    |
| Après l'événement | 2 heures après la fin                       | Contacts consentants de l'événement    | Marketing | Désactivée |
| Dernières places  | Quand il reste moins de 10 % de la jauge    | Contacts consentants de l'organisation | Marketing | Désactivée |

**Campagnes**

1. Choix des destinataires : tous les contacts consentants, participants d'un ou plusieurs événements, par tarif, présents ou absents, par langue.
2. Rédaction dans l'éditeur par blocs : texte, image, bouton, séparateur, bloc événement (rempli automatiquement), réseaux sociaux. Modèles fournis : rappel, dernières places, remerciement, annonce d'un nouvel événement, page vierge. Modèles personnels réutilisables.
3. Aperçu ordinateur et téléphone, envoi de test.
4. Envoi immédiat ou programmé, avec le nombre estimé de destinataires.

**Statistiques** : envoyés, délivrés, ouvertures, clics, rebonds, plaintes, désinscriptions.

**Règles**

- RG-MKT-01 : les e-mails transactionnels (confirmation, billets, remboursement, annulation, revente) sont toujours envoyés. Les e-mails de service (rappels) respectent la désinscription de l'événement. Les e-mails marketing exigent le consentement et respectent toutes les désinscriptions.
- RG-MKT-02 : pied de page obligatoire : nom et adresse de l'organisation, ses numéros de licence de spectacle (RG-ORG-09), raison de la réception, lien de désinscription de l'événement et de l'organisation, en un clic, sans connexion.
- RG-MKT-03 : un rebond définitif ou une plainte ajoute l'adresse à la liste de blocage de l'organisation (`EmailSuppression`).
- RG-MKT-04 : aucune campagne sans destinataire ; une campagne envoyée n'est ni modifiable ni renvoyable.
- RG-MKT-05 : une campagne programmée reste modifiable jusqu'à 30 minutes avant l'envoi et annulable jusqu'à 5 minutes avant.
- RG-MKT-06 : automatisations non envoyées si l'événement est annulé ou déjà commencé ; campagnes programmées d'un événement annulé annulées avec notification.
- RG-MKT-07 : envoi par lots ; plafond quotidien par organisation au démarrage ⚠ (5 000 e-mails, `Organization.marketingDailyCap`), levé après un historique sain ; suspension automatique si le taux de plaintes dépasse 0,3 %.
- RG-MKT-08 : les liens de suivi et les pixels d'ouverture sont signalés dans la politique de confidentialité.

### 9.19 Marque, sous-domaines et domaines personnalisés

**User stories**

- US-BRD-01 (P0) : en tant qu'organisateur, je mets mes couleurs et mon logo sur ma page de vente, mes e-mails et mes billets.
- US-BRD-02 (P0) : en tant qu'organisateur, je retire la mention d'Evoly une fois ma marque réglée.
- US-BRD-03 (P0) : en tant qu'organisateur, ma page est sur `mon-asso.evoly.me`.
- US-BRD-04 (P0) : en tant qu'organisateur, je connecte mon propre domaine, avec SSL automatique.
- US-BRD-05 (P1) : en tant qu'organisateur, je donne un sous-domaine dédié à un événement.

**Configurateur de marque**

- Nom affiché, logo (import), couleur principale et couleur d'accent, favicon, nom d'expéditeur des e-mails, adresse de réponse.
- À l'import du logo, deux couleurs sont proposées automatiquement à partir de ses couleurs dominantes ; l'organisateur les ajuste avec un sélecteur.
- Aperçu réaliste de la page de vente, mis à jour en direct.
- RG-BRD-01 : le contraste est contrôlé ; la couleur du texte sur chaque couleur est choisie automatiquement (charbon ou blanc).
- RG-BRD-02 : la marque s'applique aux pages publiques (organisation, événement, achat, confirmation, billets, revente), aux e-mails, aux PDF et aux passes wallet. Le scanner reste aux couleurs d'Evoly.
- RG-BRD-03 : la marque est ouverte à toutes les organisations. Tant qu'aucune marque n'est réglée, thème Evoly et mention « Billetterie propulsée par Evoly » ; une organisation qui règle sa marque peut retirer la mention.
- RG-BRD-04 : la billetterie se personnalise avec un seul jeu de réglages par organisation (sa marque), que chaque événement peut changer réglage par réglage (maquette de l'application, section « La personnalisation ») : disposition du haut de la page (en-tête de couleur, bannière, affiche, plein écran ; sans l'image qu'elle demande, l'en-tête de couleur), images de l'événement (sa photo, son affiche montrée en entier, 12 photos en plus au plus, la photo floutée derrière la page), police des titres et du texte (Stack Sans par défaut, cinq polices prêtes sous licence OFL ou une police importée), couleurs (six styles prêts : Evoly, Nuit, Cobalt, Jaune, Lie-de-vin, Ciel, ou ses propres couleurs pour le fond, les boutons et l'en-tête), formes (carré, léger, moyen, arrondi), ordre et choix des sections sous les billets, texte du bouton d'achat (24 signes au plus). Sans réglage, celui d'Evoly ; « Automne » et « Élégante » n'existent plus. Les images d'un événement font 10 Mo au plus et sont réduites à l'import. Dans l'Apparence d'un événement, chaque groupe de réglages suit la marque (« Comme la marque ») ou est changé pour lui (« Modifié pour cet événement »), et revient à la marque d'un clic ; un aperçu de la page suit chaque changement avant l'enregistrement.
- RG-BRD-05 : où va chaque réglage : la page de vente et la page de l'organisation prennent tout ; les e-mails aux acheteurs, l'image en bandeau (l'affiche en vignette), la couleur du bouton, la police des titres et le logo ; le billet PDF et le pass Apple gardent leur dessin validé, dont seuls changent la teinte (la couleur réglée, sinon celle du style prêt), la police du nom de l'événement et la photo en haut quand la page l'a en bannière ou en plein écran ; Google Wallet, la couleur, l'image en bandeau et le logo. Jamais : un texte qui ne se lit plus, un QR code autre que noir sur blanc, des mentions de paiement ou légales changées.
- RG-BRD-06 : une police importée est un fichier WOFF2, OTF ou TTF, reconnu à son contenu et lu en entier (un fichier abîmé est refusé), de 2 Mo au plus, 10 par organisation. Elle est servie à la même adresse que les pages qui l'utilisent et se choisit pour la marque comme pour chaque événement ; retirée, la marque reprend la police d'Evoly et l'événement celle de la marque.
- RG-BRD-07 : les réglages faits avant la personnalisation gardent leur rendu : les polices d'avant restent valables, chaque couleur d'un événement remplace celle de la marque tant qu'il n'a pas de style prêt (avec un style prêt, son style et ses trois couleurs vont ensemble), un texte de bouton de plus de 24 signes est gardé tant qu'il ne change pas.
- RG-BRD-08 : chaque acheteur apprend qu'il peut vendre ses propres billets avec Evoly, seulement là où la mention d'Evoly est affichée (RG-BRD-03). Dans la demi-heure qui suit le paiement, une carte « Vous organisez aussi ? » termine la page des billets, après tout ce qui concerne la commande ; ensuite, une simple ligne. Elle mène à la création rapide, et la mention à l'accueil, dans la langue de l'acheteur. Jamais de fenêtre, de case cochée d'avance ni de compte à rebours, et pas un mot des frais. Chaque lien porte une étiquette fixe, la même pour tous (`utm_source=billets` et l'endroit : page des billets, e-mail, pass, mention) : elle dit d'où vient une visite, jamais qui a touché le lien. Administration › Acquisition compte les organisations venues des billets, face aux commandes qui pouvaient y mener. Sur un domaine personnalisé, la mention est en `rel="nofollow"`.

**Sous-domaines**

- RG-SDM-01 : format `[a-z0-9-]`, 3 à 50 caractères, sans tiret en début ni en fin, hors liste réservée (RG-DOM-02), disponibilité vérifiée en direct.
- RG-SDM-02 : sous-domaine d'organisation pour toutes les offres ; sous-domaine d'événement en Pro, unique sur toute la plateforme.
- RG-SDM-03 : changement : redirection 301 de l'ancien pendant 6 mois (RG-ORG-08).

**Domaines personnalisés (Pro)**

1. L'organisateur saisit le domaine (par exemple `tickets.monsite.com`) et choisit sa portée : organisation ou événement.
2. Evoly affiche l'enregistrement DNS à créer (CNAME vers la cible Evoly), avec des boutons de copie et des guides par registraire (OVH, Cloudflare, Gandi, Combell, One.com, Namecheap, GoDaddy).
3. Vérification automatique toutes les 10 minutes pendant 48 heures, puis arrêt et notification ; bouton « Vérifier maintenant » à tout moment.
4. Une fois le DNS vérifié : certificat émis automatiquement, statut `ACTIVE`. Rien à déclarer pour le paiement, qui se fait sur la page de Mollie (RG-DOM-04).

- RG-CDM-01 : 10 domaines personnalisés au maximum par organisation.
- RG-CDM-02 : renouvellement automatique des certificats ; un échec prévient l'organisateur.
- RG-CDM-03 : un domaine en erreur ou désactivé affiche la page d'erreur Evoly (RG-DOM-05).
- RG-CDM-04 : rétrogradation en Free : domaines `DISABLED`, conservés, réactivés au retour en Pro sans nouvelle configuration.

### 9.20 Notifications (P0)

- Cloche dans l'en-tête avec compteur, liste paginée, lien vers l'élément concerné, « tout marquer comme lu ».
- Types : nouvelle commande (regroupées par heure au-delà de 10), palier de jauge (50 %, 80 %, complet), demande de remboursement, revente conclue, nouveau membre, action requise sur le compte Mollie (informations demandées, compte plus relié), virement de Mollie échoué, échec de paiement de l'abonnement, fin d'essai proche, domaine actif ou en erreur, événement annulé, campagne envoyée, litige ouvert.
- RG-NTF-01 : une notification est visible par les membres ayant la permission concernée.
- RG-NTF-02 : les notifications importantes (compte Mollie, virement échoué, abonnement, litige, remboursement demandé) sont aussi envoyées par e-mail au propriétaire et aux administrateurs. Préférences par membre en P1.

### 9.21 Page Abonnement (P0)

- Retirée de la navigation le 13 décembre 2026 (formule unique, section 3.5) ; elle reste ouverte à son adresse.
- Elle ne propose plus rien à acheter : ni essai, ni abonnement, ni offre payante, ni comparatif des offres, ni onglet de parrainage.
- Elle sert encore à un abonnement Pro en cours (périodicité, moyen de paiement, résiliation ou reprise, période impayée, RG-SUB-04 à 06), aux anciennes factures émises par Evoly et à l'onglet du lieu partenaire (section 9.32).
- La carte de l'organisation n'affiche plus « Offre Free » ni « Offre Pro » ; seule « Offre Partenaire » reste.

### 9.22 Parrainage (P2)

- En sommeil depuis le 13 décembre 2026 : la récompense (un mois de Pro offert au parrain à la première vente payante de l'organisation parrainée) n'a plus de sens avec la formule unique. L'onglet est retiré de la page Abonnement ; le code est gardé.
- RG-PAR-01 : la récompense n'est attribuée que par le serveur, une seule fois par organisation parrainée, jamais pour une organisation du même propriétaire.

### 9.23 Espace participant (P2)

- Compte facultatif, connexion par lien magique, liste de tous les billets à venir et passés, reventes, préférences d'e-mails. Les commandes passées avec la même adresse sont rattachées automatiquement.

### 9.24 Back-office Evoly (P1)

- Accès réservé aux comptes `platformRole` SUPPORT ou ADMIN, avec double authentification obligatoire.
- En-tête commun, sans barre latérale : tableau de bord, organisations, acquisition ; prospection, frais de service et
  base de données pour les administrateurs (23 décembre 2026).
- Liste des organisations (`/admin/organisations`) : les plus récentes d'abord, sans les supprimées, avec leur statut,
  leur offre, leur compte Mollie, leurs événements et leurs ventes des 30 derniers jours ; triable, filtrable par nom ou
  adresse ; chaque ligne ouvre la fiche.
- Liste des comptes (`/admin/comptes`, RG-ADM-04) : les personnes inscrites, avec ou sans organisation.
- Recherche : organisations, utilisateurs, événements, commandes, billets, annonces de revente.
- Fiche organisation : offre (formule gratuite ou Partenaire), compte Mollie, événements, volumes et frais de service, remboursements, litiges, journal d'audit.
- Actions (ADMIN) : suspendre ou réactiver une organisation, attribuer l'offre Partenaire ou rendre la formule gratuite, renvoyer des e-mails, traiter une revente en échec, activer une fonctionnalité (`FeatureFlag`). Depuis le nouveau modèle, plus d'essai à prolonger ni de page des offres commerciales (23 décembre 2026).
- Consultation en lecture seule de l'app d'un organisateur, journalisée.
- Tableau de bord : volume de ventes, frais de service payés par les acheteurs (TVA comprise), organisations actives et celles dont le compte Mollie est relié, taux de litiges et de remboursements.
- Frais de service (`/admin/frais`, ADMIN) : grille réglable sans redéploiement (taux commun, part fixe et plafond par devise, dans les bornes de `SERVICE_FEE_LIMITS`), appliquée aux offres Free et Pro et journalisée ; l'offre Partenaire reste sans frais et s'attribue depuis la fiche d'une organisation (RG-FEE-04).
- TVA des frais de service par trimestre et par pays d'événement, avec export CSV (`/admin/frais/export?trimestre=2026-T4`, RG-FEE-34).
- Frais à rendre aux organisateurs après un remboursement automatique en entier : par organisation, la date du plus ancien et le reste à rendre (RG-FEE-42).
- Signaux de risque : nouvelle organisation avec un événement à prix élevé, taux de litiges anormal, nombreux remboursements.
- RG-ADM-01 : accès complet à la base (pgAdmin, `app.<domaine>/pgadmin`) réservé aux administrateurs de la plateforme : Caddy vérifie d'abord auprès de l'app la session administrateur et la double authentification, puis vient la connexion pgAdmin ; pgAdmin n'est jamais exposé directement.
- RG-ADM-02 : le back-office n'écrase jamais un abonnement payé par Mollie en cours : attribuer une offre exige d'en demander explicitement la résiliation (Evoly cesse alors de prélever) ; prolonger l'essai d'un abonné Mollie recule d'autant son prochain prélèvement, sans arrêter l'abonnement ; une erreur s'affiche en clair sur la fiche, jamais la page d'erreur.
- RG-ADM-03 : un administrateur de la plateforme peut supprimer une organisation depuis sa fiche (organisations de test, demande d'un organisateur), après saisie de son nom : mêmes garde-fous et même effacement que pour le propriétaire (RG-ORG-06). Sur demande, les comptes de ses membres qui n'appartiennent plus à aucune organisation sont supprimés aussi : identité effacée, sessions fermées, adresse e-mail libérée ; jamais un compte du back-office. Chaque suppression est inscrite au journal.
- RG-ADM-04 : la page « Comptes » du back-office liste les personnes inscrites, les plus récentes d'abord, sans les comptes supprimés : nom, adresse e-mail (vérifiée ou non), moyen d'inscription (Google, Apple, mot de passe, code par e-mail), organisations, dernière visite et date d'inscription. Un filtre montre celles qui se sont arrêtées avant de créer leur organisation, pour les aider. Les comptes de test (RG-RGPD-07) portent l'étiquette « Test », qu'un administrateur met ou enlève depuis la liste (journal compris) et qui se filtre ; réservée à l'équipe Evoly, après la double authentification.
- RG-ADM-05 : les administrateurs de la plateforme apprennent par e-mail, en une minute environ, chaque compte, organisation et événement créé (copie comprise), chaque événement publié ou programmé, et la première vente de chaque organisation, en ligne ou sur place. Un e-mail par nouveauté ; ce qui naît ensemble (création rapide) tient en un seul. Il dit l'événement (date, lieu, prix), l'organisation et son origine (RG-RGPD-08), le nom et l'adresse de la personne, son moyen d'inscription ou l'équipe qui l'a invitée, et ouvre la fiche. Jamais une donnée d'acheteur ; l'objet, gardé au journal des e-mails, ne porte ni le nom ni l'adresse du compte. Les comptes de test et de l'équipe ne sont pas annoncés (RG-RGPD-07). Plus de 10 nouveautés d'un coup : un seul e-mail, avec les nombres. Tout se lit dans la base, à la tâche de chaque minute : une création n'attend jamais cet e-mail et ne peut pas échouer à cause de lui. En français, comme le back-office.
- RG-ADM-06 : la base de production se lit aussi depuis un poste d'Evoly, en lecture seule, avec une clé SSH qui ne sert qu'à cela et que l'administrateur du serveur ajoute lui-même (`ops/lecture.sh`). Le compte de la base n'a aucun droit d'écriture. Il lit les organisations, les événements, les prix, les ventes et les comptes, mais ni les secrets (mots de passe, jetons, codes, liens privés) ni ce qui désigne un acheteur ou un participant (nom, adresse, téléphone, réponses) : ces données sont celles des organisateurs. Toute colonne de texte ajoutée au schéma est classée avant d'entrer dans main (`lecture.test.ts`). Chaque question est gardée au journal du serveur.

### 9.25 Site vitrine et documents légaux

**Site vitrine** (`apps/web`, déjà refait)

- Liens d'inscription et de connexion vers `app.evoly.me/register`, `app.evoly.me/register?plan=pro` et `app.evoly.me/login`.
- Nouveau modèle (13 décembre 2026) : titre « Billetterie en ligne 100 % gratuite », FAQ, page des prix, simulateur, conditions de vente et d'utilisation (RG-FEE-24) ; fait dans le même envoi que l'application.
- Constantes de prix et données du simulateur alignées sur la base (section 3.9), avec la date de relevé des tarifs concurrents.
- Version anglaise au lancement ⚠.
- Réponses de la FAQ à valider (section 17).

**Documents légaux à rédiger (P0)**

- Conditions d'utilisation des organisateurs : gratuité du service, frais de service payés par l'acheteur, frais bancaires, revente, remboursements, contenus interdits, suspension, responsabilités.
- Conditions de vente des participants : l'organisateur est le vendeur des billets, Evoly est l'intermédiaire technique et le vendeur des frais de service, non remboursables (RG-FEE-41) ; revente ; remboursements ; données.
- Accord de sous-traitance des données (annexé aux conditions des organisateurs).
- Politique de confidentialité, liste des sous-traitants.
- Politique cookies.
- Mentions légales (Evoly Solutions).

Pages publiques : `evoly.me/cgu`, `evoly.me/privacy`, `evoly.me/legal`, `evoly.me/cookies`. Contact : `hello@evoly.me`.

---

### 9.26 Billetterie intégrable (P1)

**User stories**

- US-EMB-01 : en tant qu'organisateur, je copie un code et ma billetterie apparaît sur mon propre site, sans renvoyer mes acheteurs ailleurs.
- US-EMB-02 : en tant qu'acheteur, j'achète mes places sans quitter le site de l'organisateur, et je paie comme sur Evoly (carte, Apple Pay, Google Pay, Bancontact).
- US-EMB-03 : en tant qu'organisateur, je choisis la forme : un bouton qui ouvre la billetterie par-dessus mon site, ou un module affiché dans la page.

**Fonctionnement**

1. Dans les réglages de l'événement (ou de l'organisation, pour tout l'agenda), rubrique « Intégrer à mon site » : choix du format (bouton ou module), couleur du bouton, aperçu, code à copier (une ligne de script et un élément).
2. Le script affiche la billetterie dans un cadre (iframe) servi depuis Evoly ou depuis le domaine personnalisé de l'organisateur.
3. Le cadre s'ajuste à la hauteur de son contenu et prévient la page qui l'accueille des étapes de l'achat (ouverture, commande terminée), pour les statistiques de l'organisateur.

**Règles de gestion**

- RG-EMB-01 : l'intégration n'est autorisée que sur les domaines déclarés par l'organisateur (liste « Sites autorisés ») ; ailleurs, l'affichage dans un cadre est refusé (en-tête `Content-Security-Policy: frame-ancestors`), contre le détournement de clic.
- RG-EMB-02 : le cadre affiche l'événement et ses tarifs ; l'achat s'ouvre dans une fenêtre de paiement posée sur le site de l'organisateur (page de vente habituelle, au premier plan). Aucun cookie tiers n'est nécessaire. _Décidé le 12 octobre 2026 : les banques (Bancontact, iDEAL/Wero) refusent presque toutes d'être affichées dans un cadre ; un paiement dans le cadre aurait échoué._
- RG-EMB-03 : tous les moyens de paiement fonctionnent dans la fenêtre de paiement (cartes, Bancontact, Wero, Apple Pay, Google Pay). Si le navigateur bloque la fenêtre, la page de vente s'ouvre à la place.
- RG-EMB-04 : la langue suit celle de la page qui accueille le cadre, ou le réglage du code, parmi les 7 langues.
- RG-EMB-05 : ouvert à toutes les organisations depuis le 13 décembre 2026 ; le cadre est aux couleurs de l'organisateur, sans mention d'Evoly.
- RG-EMB-06 : les règles d'achat sont celles de la page de vente : réservation, protection anti-robots, prévente, codes promo, revente, liste d'attente.
- RG-EMB-07 : la page qui accueille le cadre ne reçoit que des événements sans donnée personnelle (ouverture ; commande terminée avec le nombre de billets et le montant), jamais l'e-mail de l'acheteur. La commande terminée est annoncée une seule fois : tout de suite si elle est gratuite, au retour du paiement si elle est payante.

**Critères d'acceptation**

- Achat complet par carte et par Apple Pay dans un cadre, sur un domaine autorisé, sous Safari iOS, Chrome Android, et Chrome et Firefox sur ordinateur.
- Affichage refusé sur un domaine non déclaré.
- Achat possible avec les cookies tiers bloqués.

### 9.27 Vente sur place (P1)

**User stories**

- US-POS-01 : en tant que membre de l'équipe à l'entrée, je vends une place depuis mon téléphone en quelques secondes, et le client entre aussitôt.
- US-POS-02 : en tant que client, je paie sans contact sur le téléphone de l'équipe (carte, téléphone ou montre), ou sur mon propre téléphone en scannant un QR code.
- US-POS-03 : en tant qu'organisateur, je suis les ventes sur place par vendeur et par mode de paiement, dans les mêmes statistiques que la vente en ligne.

**Modes de paiement**

1. **QR code** (premier livrable) : le téléphone de l'équipe affiche le QR code de paiement de la commande ; le client paie sur son téléphone ; l'écran de l'équipe confirme et valide l'entrée.
2. **Sans contact sur le téléphone de l'équipe** (second livrable) : paiement « Tap to Pay » ; le client approche sa carte, son téléphone ou sa montre. ⚠ Offre de Mollie à vérifier (Tap to Pay pour une plateforme Connect, pays couverts). Exige l'application mobile native d'Evoly (iOS et Android) : Tap to Pay ne fonctionne pas dans une application web. Apple doit accorder l'autorisation « Tap to Pay on iPhone » ; modèles et versions minimales de téléphone selon le prestataire ; pays couverts à vérifier pour la Belgique, la France, la Suisse et le Royaume-Uni.
3. **Espèces** : vente enregistrée sans paiement en ligne, pour le rapport de caisse.

**Règles de gestion**

- RG-POS-01 : la vente sur place puise dans le même stock que la vente en ligne, dans la même transaction : aucune survente (section 8.5).
- RG-POS-02 : réservée aux membres qui ont la permission « Vendre sur place » (annexe B). La caisse s'ouvre par un lien bénévole où la vente sur place est autorisée ; tant qu'aucune vente n'est faite, la page « Caisse et vente sur place » mène à ce lien, ou à sa création, déjà remplie.
- RG-POS-03 : frais de service identiques à la vente en ligne pour un paiement en ligne fait sur place (QR code, sans contact), payés par le client ; frais bancaires de Mollie à l'organisateur, selon le mode de paiement ; aucun frais de service sur les ventes en espèces.
- RG-POS-04 : un billet vendu sur place est marqué entré au moment de la vente, sauf si l'équipe choisit de l'envoyer au client pour plus tard.
- RG-POS-05 : l'e-mail du client est facultatif ; s'il est donné, le billet et le reçu lui sont envoyés.
- RG-POS-06 : un encaissement par carte ou par QR code exige le réseau ; le scan des billets reste possible hors ligne.
- RG-POS-07 : rapport de caisse par appareil, par vendeur et par mode de paiement (nombre de ventes, montants, espèces à remettre), exportable.
- RG-POS-08 : une vente sur place se rembourse depuis le tableau de bord, comme une commande en ligne (section 9.14) ; une vente en espèces se rembourse en espèces, hors d'Evoly.
- RG-POS-09 (23 décembre 2026) : la caisse vend pendant l'événement. La fermeture de la vente en ligne (par défaut, le début de l'événement) ne l'arrête pas : elle vend tant que son lien est valable (RG-SCN-05) et que l'événement est en vente ; des ventes en pause ou pas encore ouvertes l'arrêtent aussi, et l'écran le dit. Un tarif garde ses propres dates de vente : hors de ces dates, il n'est pas proposé à la caisse. Les maximums par commande ne valent que pour les acheteurs en ligne. Un refus donne sa raison au vendeur (plus de place, minimum du tarif).

**Critères d'acceptation**

- Vente par QR code d'un billet à un client sans compte, en moins de 30 secondes.
- Aucune survente avec des ventes en ligne et sur place simultanées (test de charge).
- Rapport de caisse exact après 50 ventes mixtes.

### 9.28 Ambassadeurs (P1)

**User stories**

- US-AMB-01 : en tant qu'organisateur, je crée en quelques secondes un lien de vente pour chaque membre de mon équipe ou chaque promoteur.
- US-AMB-02 : en tant qu'ambassadeur, je partage mon lien, et je suis mes ventes et mon rang sans créer de compte.
- US-AMB-03 : en tant qu'organisateur, je vois le classement des ventes par ambassadeur et j'en exporte les résultats.

**Règles de gestion**

- RG-AMB-01 : chaque ambassadeur a un code unique et un lien de vente ; le code peut aussi servir de code promo si l'organisateur l'associe à une réduction. La réduction suit l'état de l'ambassadeur ; retirée, elle est supprimée si elle n'a jamais servi, gardée désactivée sinon. _Décidé le 16 octobre 2026 : quand l'acheteur saisit le code promo d'un ambassadeur après avoir suivi le lien d'un autre, le code saisi l'emporte._
- RG-AMB-02 : la commande est attribuée au lien d'ambassadeur ouvert pour la visite (code lu dans l'adresse), puis inscrite sur la commande ; rien n'est enregistré sur l'appareil de l'acheteur. _Décidé le 12 octobre 2026 : garder le lien 30 jours sur l'appareil demanderait le consentement de l'acheteur (directive « vie privée et communications électroniques »). Le souvenir de 30 jours pourra être activé avec un bandeau de consentement._
- RG-AMB-03 : une commande compte pour un seul ambassadeur ; remboursements et annulations sont retirés du classement.
- RG-AMB-04 : l'ambassadeur suit ses ventes par un lien privé, sans compte ; il ne voit jamais les données des acheteurs.
- RG-AMB-05 : classement par nombre de billets et par montant, par événement ou sur toute l'organisation ; objectif et récompense affichés si l'organisateur les renseigne, la récompense restant remise par l'organisateur.
- RG-AMB-06 (supprimée le 13 décembre 2026) : les ambassadeurs sont ouverts à toutes les organisations, sans limite de nombre.
- RG-AMB-07 : données de l'ambassadeur limitées à son nom et, s'il le souhaite, à son e-mail ; supprimées selon les durées de conservation (section 13).

**Critères d'acceptation**

- Une commande passée après un clic sur un lien d'ambassadeur lui est attribuée, même si l'achat a lieu le lendemain.
- Le classement se met à jour en moins d'une minute, et retire une commande remboursée.

### 9.29 Options et consommations prépayées (P1)

**User stories**

- US-OPT-01 : en tant qu'organisateur, je propose avec le billet des options : jetons boisson, vestiaire, t-shirt, parking, repas, bouteilles.
- US-OPT-02 : en tant que participant, j'ajoute des options en achetant ma place, ou plus tard depuis mes billets, jusqu'au début de l'événement.
- US-OPT-03 : en tant que barman ou bénévole, je scanne le QR code du participant avec mon téléphone et je retire ce qu'il consomme.
- US-OPT-04 : en tant qu'organisateur, je suis en direct les ventes et les retraits de chaque option.

**Règles de gestion**

- RG-OPT-01 : une option a un nom, un prix, un stock facultatif et un maximum par commande ; elle peut être réservée à certains tarifs.
- RG-OPT-02 : une option est un article (« 3 jetons boisson »), jamais un solde d'argent : aucun porte-monnaie, donc aucune monnaie électronique au sens réglementaire.
- RG-OPT-03 : les options achetées sont rattachées au billet et à son QR code ; un QR code de retrait est émis pour des options achetées sans billet (vestiaire seul, par exemple). _Décidé le 18 octobre 2026 : une case « vendable sans billet » sur chaque option, décochée par défaut ; ces options se vendent aussi sur place, depuis l'onglet Vente du scanner ; en ligne, jusqu'au début de l'événement, comme les autres options._
- RG-OPT-04 : retrait par le scanner, en mode « Bar et options » : le scan affiche les options restantes, l'équipe retire la quantité servie ; chaque retrait est journalisé (appareil, membre, heure).
- RG-OPT-05 : retrait possible hors ligne ; à la reconnexion, un retrait en double est signalé à l'organisateur, comme pour le scan des billets. Le téléphone garde les options de chaque commande dans sa liste ; les retraits faits sans réseau sont rejoués dans l'ordre où ils ont eu lieu, chacun dans la limite de ce qui reste (ni retiré, ni remboursé) ; le surplus est refusé, signalé au barman et listé dans les entrées (« Retraits en double »).
- RG-OPT-06 : frais de service sur les options : le taux des billets (3 %), sans part fixe, avec le même plafond (1,49 € par option), payés par l'acheteur ; un produit de la boutique pris en option n'a aucun frais de service. Plus aucune commission (les 2 % validés le 16 octobre 2026 sont remplacés ; valeur par défaut du 13 décembre 2026, à confirmer par le porteur).
- RG-OPT-07 : les options non retirées sont remboursables jusqu'au début de l'événement ; après, elles ne le sont plus, sauf réglage contraire de l'organisateur. _Décidé le 16 octobre 2026 : annulation de l'événement, remboursement intégral, options comprises ; quand tous les billets d'une commande sont remboursés (par l'organisateur, sur demande de l'acheteur ou par annulation), les options non retirées le sont avec eux ; l'organisateur peut rembourser des options seules, à la quantité près, jusqu'au début de l'événement, ou après si le réglage « options remboursables après le début » (désactivé par défaut) le permet ; une option servie au bar n'est jamais remboursée et une option remboursée ne peut plus être retirée ; les frais de service ne sont pas rendus, comme pour les billets._
- RG-OPT-08 : options et retraits apparaissent dans les statistiques, les exports et les relevés.
- RG-OPT-09 (supprimée le 13 décembre 2026) : les options sont ouvertes à toutes les organisations.

**Critères d'acceptation**

- Achat d'un billet avec 3 jetons, retrait de 2 au bar : le troisième reste visible au scan suivant.
- Aucun retrait au-delà de la quantité achetée, y compris avec deux téléphones à la fois (en ligne).

### 9.30 Liste d'attente (P1)

**User stories**

- US-ATT-01 : en tant que participant, quand un tarif est complet, je m'inscris sur la liste d'attente avec mon e-mail.
- US-ATT-02 : en tant qu'inscrit, je suis prévenu dès qu'une place se libère, et je dispose d'un délai réservé pour l'acheter.
- US-ATT-03 : en tant qu'organisateur, je vois la liste et je décide d'ouvrir des places supplémentaires.

**Règles de gestion**

- RG-ATT-01 : inscription sur un tarif complet, avec l'e-mail, le nombre de places souhaitées (1 à 4, dans la limite du maximum par commande) et le consentement ; une inscription par e-mail et par tarif ; protection anti-robots (RG-BUY-10).
- RG-ATT-02 : une place se libère quand une commande est remboursée ou expire, quand l'organisateur augmente le stock, ou quand une place est mise en revente. Elle n'est proposée que si l'inscrit peut encore l'acheter : une fois la vente en ligne fermée (événement ou tarif) ou en pause, aucune offre ne part, et les places qui restent se vendent à la caisse (RG-POS-09).
- RG-ATT-03 : les inscrits sont prévenus dans l'ordre d'inscription ; chacun reçoit un lien personnel qui lui réserve les places pendant 30 minutes (durée réglable, à valider en section 17) ; sans achat, l'offre passe au suivant.
- RG-ATT-04 : une place mise en revente est d'abord proposée aux inscrits pendant le délai réservé, au prix fixé par le vendeur, par le parcours habituel de la revente (section 9.13) ; le vendeur est remboursé dès la vente.
- RG-ATT-05 : un inscrit se désinscrit en un clic ; la liste est supprimée après l'événement.
- RG-ATT-06 : l'organisateur voit le nombre d'inscrits par tarif ; l'export ne contient que les inscrits qui ont consenti à être recontactés.

**Critères d'acceptation**

- Remboursement d'un billet sur un tarif complet : le premier inscrit reçoit son lien dans la minute, le deuxième si le délai expire sans achat.
- Une place mise en revente est achetée par un inscrit, et son vendeur est remboursé.

### 9.31 Tables et forfaits (P1)

**User stories**

- US-TAB-01 : en tant qu'organisateur de club ou de gala, je vends des tables sur mon plan de salle, avec un forfait : nombre de personnes, bouteilles, accès.
- US-TAB-02 : en tant que client, je choisis ma table sur le plan, je paie le forfait et j'envoie leur billet à mes invités.
- US-TAB-03 : en tant que membre de l'équipe, je vois à l'entrée la table de chaque invité, et au bar les consommations comprises.

**Règles de gestion**

- RG-TAB-01 : une table est un tarif qui donne plusieurs billets par achat (une table de N personnes), au prix du forfait ; le stock compte les tables ; chaque table vendue reçoit un nom (liste de l'organisateur, sinon « Table 1 », « Table 2 »…), inscrit sur chacun de ses billets et affiché au scan. La valeur faciale est calculée par personne ; les frais de service comptent la table comme un seul billet (1,49 € au plus par table ; valeur par défaut du 13 décembre 2026, à confirmer par le porteur). _Premier livrable (12 octobre 2026) ; le choix d'une table dessinée sur le plan de salle viendra ensuite._
- RG-TAB-02 : le forfait donne un nombre de billets (les places de la table) et, s'il y a lieu, des options comprises (section 9.29), retirées au bar.
- RG-TAB-03 : le client reçoit tous les billets ; il peut les nommer ou les transférer à ses invités ; chaque billet indique la table.
- RG-TAB-04 : la table est réservée pendant le paiement, comme un billet (section 8.5) : aucune double vente.
- RG-TAB-05 : réservation sur demande (validée par l'organisateur) et acompte : hors du premier livrable, à valider en section 17.
- RG-TAB-06 (supprimée le 13 décembre 2026) : les tables et forfaits sont ouverts à toutes les organisations.

**Critères d'acceptation**

- Vente d'une table de 6 avec 2 bouteilles : 6 billets émis, 2 options à retirer, table indisponible sur le plan.

### 9.32 Lieux partenaires (P2, à développer)

Beaucoup de lieux (salles de fêtes, salles de concert, clubs) accueillent des organisateurs extérieurs qui louent la salle et vendent leurs propres billets. En recommandant Evoly à ces organisateurs, le lieu devient prescripteur, et reçoit en échange une part des frais de service d'Evoly sur leurs ventes (de sa commission avant le 13 décembre 2026). Annoncé dans la prospection du 13 octobre 2026 comme une proposition de partenariat à discuter, sans promesse de fonction ; développement prévu plus tard.

**User stories**

- US-LIEU-01 : en tant que gérant d'un lieu, j'obtiens un lien et un code partenaire à donner aux organisateurs qui louent ma salle.
- US-LIEU-02 : en tant que gérant d'un lieu, je vois ce que me rapportent les ventes des organisateurs rattachés à mon lieu, et je reçois ma part chaque mois.
- US-LIEU-03 : en tant qu'organisateur, je sais que je suis rattaché à un lieu partenaire, et ce que ce lieu voit de mes ventes.

**Règles de gestion**

- RG-LIEU-01 : un lieu partenaire est une organisation Evoly qui a activé le programme ; elle reçoit un lien et un code partenaire uniques.
- RG-LIEU-02 : un organisateur est rattaché à un lieu en s'inscrivant par son lien (parrainage, section 9.22), ou en choisissant le lieu à la création d'un événement, selon la base retenue (section 17) ; les ventes antérieures au rattachement ne rapportent rien au lieu.
- RG-LIEU-03 : le lieu reçoit 20 % des frais de service d'Evoly, hors TVA, sur les ventes des événements organisés dans sa salle (20 % de la commission pour une commande d'avant le 13 décembre 2026), sans limite de durée ; jamais un surcoût pour l'organisateur ni pour l'acheteur (décision n° 21, section 17).
- RG-LIEU-04 : remboursements et annulations sont déduits de la part du lieu, comme de la commission d'Evoly.
- RG-LIEU-05 : le lieu ne voit que des totaux (nombre de billets, part due), jamais les acheteurs ni le détail des ventes d'un organisateur ; l'organisateur est informé de son rattachement et de ce que le lieu voit.
- RG-LIEU-06 : la part est versée chaque mois au lieu, avec un relevé ; le lieu règle son seuil de versement (activable, montant au choix, 20 € par défaut) : en dessous, la part est reportée au mois suivant ; un bouton « Verser maintenant » verse le solde dès 1 €, une fois par jour au plus. ⚠ Reversements en pause (décision du 18 novembre 2026), en attendant la réponse de Mollie sur les transferts entre comptes Connect (à faire activer par Mollie, avec l'accord de chaque lieu, 1 000 € par mois au plus ; autre voie : un virement bancaire par Evoly) : rien n'est versé, ni chaque mois ni à la demande (bouton « Verser maintenant » retiré d'ici là) ; la part reste due au lieu et s'affiche comme reversement à venir. L'e-mail du relevé, qui parlait de la commission, est supprimé depuis le 22 décembre 2026 avec ceux de l'ancien modèle : à refaire avant la reprise des reversements (la facture d'autofacturation reste téléchargeable).
- RG-LIEU-07 : décidé au mieux le 20 octobre 2026, sans expert-comptable (à faire confirmer, par exemple auprès du SPF Finances) : autofacturation ; le lieu donne son accord une fois ; Evoly établit à chaque versement la facture en son nom et pour son compte, numérotée pour ce lieu (AF-code-0001), réputée acceptée sauf contestation dans les 15 jours ; la part versée est TVA comprise (21 % de TVA belge à l'intérieur si le lieu est assujetti, sinon aucune), de sorte qu'Evoly, sous la franchise, ne paie jamais plus que la part ; programme réservé aux lieux situés en Belgique (ailleurs, Evoly devrait autoliquider la TVA belge) ; aucun versement sans l'accord et les informations de facturation du lieu.
- RG-LIEU-08 : base retenue : les ventes des événements organisés dans la salle ; le rattachement se fait donc par événement, et un organisateur peut travailler avec plusieurs lieux.

### 9.33 Kit d'installation de salle : étiquettes de place et guide de pose (P2, Pro)

Beaucoup d'organisateurs posent des chaises non numérotées. Evoly vend pourtant des places numérotées d'après le plan de salle : le kit relie ce plan à la salle réelle. À partir du plan de l'événement, sans rien ressaisir, l'organisateur imprime sur une imprimante de bureau des étiquettes à coller sur les chaises, dans l'ordre de pose, et un guide de pose pour son équipe.

**User stories**

- US-ETIQ-01 : en tant qu'organisateur, j'imprime des étiquettes à mes couleurs pour numéroter mes chaises d'après mon plan de salle, dans l'ordre où mon équipe les colle.
- US-ETIQ-02 : en tant qu'organisateur, j'imprime un guide de pose pour mon équipe : plan de pose, nombre de chaises par rang, feuille de route qui dit quelle feuille d'étiquettes va sur quel rang.
- US-ETIQ-03 : en tant qu'organisateur, j'imprime des panneaux de rang et de zone.
- US-ETIQ-04 (plus tard) : en tant qu'organisateur sans imprimante, je commande l'impression et la livraison de mes étiquettes à Evoly.

**Règles de gestion**

- RG-ETIQ-01 : ouvert à toutes les organisations depuis le 13 décembre 2026 ; généré à partir du plan de l'événement, sans ressaisie : rangs et places de rangées, places des tables (« Table 12 · Place 3 »), zones debout en panneaux de zone seulement.
- RG-ETIQ-02 : formats : planches d'autocollants de 24 (3 × 8, 70 × 37 mm), 21 (3 × 7, 63,5 × 38,1 mm) et 8 (2 × 4, 105 × 74 mm) étiquettes, grille personnalisée (lignes, colonnes, marges, espacement), papier normal avec traits de coupe ; page test d'alignement ; impression à 100 %, sans ajustement à la page, rappelée à l'écran et dans le guide ; l'encre reste à 5 mm au moins du bord de la feuille, que les imprimantes de bureau n'impriment pas.
- RG-ETIQ-03 : contenu : rang et place en très grand, lisibles dans une salle sombre ; nom du bloc ; logo et couleurs de l'organisation (marque blanche) ; icône des places pour personne à mobilité réduite ; places bloquées marquées « Réservé ». Le nom de l'événement est une option désactivée par défaut, pour que les étiquettes servent d'un événement à l'autre ; cochée, elle avertit que les étiquettes ne seront pas réutilisables.
- RG-ETIQ-04 : modèles au choix, avec un aperçu avant le téléchargement : Classique, Contraste (noir sur blanc), Couleur de zone (bandeau à la couleur de la catégorie), Économe (sans aplat, lisible en noir et blanc).
- RG-ETIQ-05 : ordre de pose : bloc par bloc, rang par rang, places dans leur ordre réel sur le rang (positions du plan), de gauche à droite face à la scène ; les places d'une table dans l'ordre de leurs numéros, à partir de la place 1 ; on peut n'imprimer qu'un bloc ou un rang, par exemple pour remplacer une étiquette abîmée.
- RG-ETIQ-06 : deux fichiers pour ne jamais changer de papier en cours d'impression : « Étiquettes » (planches) et « Guide de pose » (papier normal : mode d'emploi, plan de pose, nombre de chaises par rang et au total, feuille de route feuille par feuille avec un mini-plan qui surligne le rang, panneaux de rang deux par feuille A4, panneaux de zone en A4 ronds ou rectangulaires). Sur les planches qui ont une marge, un repère « Feuille 3/12 · Parterre, rang C » évite de mélanger les feuilles.
- RG-ETIQ-07 : sol : le panneau de zone se colle aux murs et aux portes ; pour le sol, le guide conseille un support adapté (vinyle antidérapant, plastification) : jamais un autocollant de papier au sol.
- RG-ETIQ-08 : mots fixes (Rang, Place, Zone, Table, Réservé…) dans la langue de l'événement, parmi les 7 langues.
- RG-ETIQ-09 (plus tard, impression à la demande) : « Commander l'impression » : Evoly imprime et expédie dans une enveloppe A4. Prix par étiquette (proposition : 0,10 €), frais d'envoi selon le pays et minimum de commande ; date limite avant l'événement (proposition : 7 jours en Belgique, 10 vers la France) ; paiement par Mollie ; suivi dans le back-office (imprimée, envoyée, numéro de suivi) et e-mails à l'organisateur. Prérequis : conditions générales (livraison, produit personnalisé exclu du droit de rétractation, réimpressions) et avis de l'expert-comptable sur la TVA. Ensuite : un imprimeur en ligne qui expédie directement, avec des supports durables (vinyle de sol).

### 9.34 Personnes bloquées (P1)

Décidé le 16 novembre 2026. Un organisateur empêche une personne malveillante ou nuisante de commander chez lui. La liste est propre à chaque organisation, jamais partagée entre organisations.

**User stories**

- US-BLK-01 : en tant qu'organisateur (droit de gérer les commandes), je bloque une personne depuis l'onglet « Personnes bloquées » des commandes (adresse, prénom, nom, motif) ou depuis la fiche d'une de ses commandes (« Bloquer cet acheteur », qui reprend son adresse, son nom et les cartes de ses commandes chez moi), et je la débloque à tout moment.

**Règles de gestion**

- RG-BLK-01 : blocage par adresse e-mail, comparée normalisée (`buyerEmailKey` : casse, points Gmail, suffixes « + » des grands fournisseurs) : refus dès la saisie des coordonnées, la réservation est libérée.
- RG-BLK-02 : blocage par carte, d'après son empreinte donnée par Mollie (jamais un numéro de carte). La page de paiement de Mollie ne la fait connaître qu'après le paiement : elle est vérifiée avant de valider la commande ; carte bloquée, le paiement est remboursé en entier chez Mollie, les places sont libérées et aucun billet n'est émis.
- RG-BLK-03 : prénom et nom identiques (casse, accents et espaces ignorés) : simple alerte, jamais un blocage (homonymes). La commande passe, porte la pastille « Signalé » (tableau des commandes et fiche) et l'organisation reçoit la notification « Commande signalée ».
- RG-BLK-04 : la personne bloquée lit un message neutre, sans motif : « Cette commande ne peut pas aboutir. Contactez l'organisateur. »
- RG-BLK-05 : le blocage vaut aussi pour l'achat d'une place en revente et pour l'inscription à la liste d'attente. RGPD : motif, auteur et date visibles par l'organisation seule ; déblocage à tout moment ; blocages et déblocages au journal d'audit, sans adresse ni motif.

### 9.35 Boutique (P1, Pro)

Décidé le 16 novembre 2026. Evoly devient billetterie et boutique en ligne : un établissement vend ses produits (merchandising, objets) seuls, depuis la page de son organisation, et en option avec chaque billet. Aucun frais de service ni commission d'Evoly sur les produits : seuls les frais de paiement de Mollie s'appliquent. Livrée en quatre sous-lots : catalogue et écrans d'administration (3a), boutique publique avec retrait en main propre (3b), produits en option des événements (3c), livraison avec suivi (3d).

Modèle : produits de l'organisation (`Product`), photos (`ProductImage`), options libres (`ProductOptionGroup`, `ProductOptionValue`) et variantes (`ProductVariant`, une par combinaison de valeurs, avec son stock et son supplément) ; lieux de retrait (`PickupPoint`) et modes de livraison (`ShippingMethod`). Les commandes de la boutique sont séparées des commandes de billets, qui exigent toutes un événement.

**User stories**

- US-SHOP-01 : en tant qu'organisateur Pro (droit « Gérer la boutique »), je crée un produit (nom, description, photos, prix toutes taxes comprises, taux de TVA propre, mise en avant), je le mets en vente, je le retire de la vente ou je l'archive.
- US-SHOP-02 : en tant qu'organisateur, je définis les options libres d'un produit (taille, couleur…) et leurs valeurs ; je règle le stock (vide : illimité) et le supplément de prix de chaque combinaison, et je retire une combinaison de la vente.
- US-SHOP-03 : en tant qu'organisateur, je configure mes lieux de retrait en main propre (nom, adresse, instructions) et mes modes de livraison à prix fixe ; chaque produit choisit les modes de remise qu'il accepte.
- US-SHOP-04 : en tant qu'acheteur, je découvre la boutique depuis la page de l'organisation (section « Boutique »), j'ouvre la page d'un produit (galerie, description, choix des options, prix de la variante, disponibilité) et je remplis un panier de plusieurs produits.
- US-SHOP-05 : en tant qu'acheteur, je commande sans billet : mes coordonnées, le lieu de retrait, le paiement ; je reçois un e-mail avec mon reçu et le lien de ma commande, qui montre son état et le code QR à présenter au retrait.
- US-SHOP-06 : en tant qu'organisateur (droits des commandes), je suis les commandes de la boutique (à préparer, prêtes, remises), je préviens l'acheteur que sa commande est prête, je la remets en scannant son code QR (ou en saisissant son code) et je la rembourse, ligne par ligne.
- US-SHOP-07 : en tant qu'organisateur, je propose un produit de la boutique en option d'un événement ; l'acheteur choisit la variante (taille, couleur) pendant l'achat de ses billets et retire le produit à l'événement, comme les autres options.
- US-SHOP-08 : en tant qu'acheteur, je me fais livrer : je choisis un mode de livraison et je saisis mon adresse, les frais s'ajoutent au total ; l'organisateur marque ma commande expédiée avec le transporteur, le numéro et le lien de suivi, et je reçois un e-mail pour suivre mon colis.

**Règles de gestion**

- RG-SHOP-01 : ouverte à toutes les organisations depuis le 13 décembre 2026 (fonctionnalité `SHOP`, donnée à toutes les offres). Avant cette date, elle était réservée aux offres Pro et Partenaire ; en offre gratuite, l'entrée « Boutique » de la barre latérale porte la pastille Pro et la page montre l'encart Pro. Droit « Gérer la boutique » (`SHOP_MANAGE`) : propriétaire, administrateur, gestion des événements (annexe B).
- RG-SHOP-02 : prix toutes taxes comprises, 1,00 au moins dans la devise de l'organisation ; taux de TVA propre au produit, de 0 à 30 % (deux décimales au plus), proposé d'après le pays de l'organisation, détaillé sur les reçus.
- RG-SHOP-03 : 3 options au plus par produit, 20 valeurs par option, 100 combinaisons au plus ; noms uniques, casse ignorée. Chaque combinaison est une variante ; une combinaison qui existait garde son stock et son supplément ; une combinaison disparue est supprimée, ou mise de côté si elle a déjà été vendue ou réservée (ses commandes la gardent). Sans option : une variante unique.
- RG-SHOP-04 : le stock d'une variante compte les unités disponibles (vide : illimité) ; il diminue à chaque vente, ne descend jamais sous zéro ni sous les paniers en cours de paiement (réservation atomique, contraintes de la base). Le supplément de prix est positif ou nul.
- RG-SHOP-05 : un produit se met en vente avec au moins une variante active et un mode de remise réellement proposé : le retrait avec au moins un lieu actif, ou la livraison avec au moins un mode actif. Un produit en vente garde au moins une variante active et un mode de remise.
- RG-SHOP-06 : seul un produit jamais vendu se supprime, photos comprises ; sinon il s'archive : il n'est plus en vente et ses commandes restent. Photos : 10 au plus par produit, PNG, JPEG ou WebP, réduites à 1 600 px ; la première est la photo principale.
- RG-SHOP-07 : le panier vit dans le navigateur et ne fixe rien ; « Commander » relit les prix et la disponibilité, puis retient chaque variante de façon atomique (jamais au-delà du stock), pour 15 minutes. Prix, noms, options et taux de TVA sont figés sur la commande. Au passage sur la page de paiement de Mollie, la réservation tient au moins la durée d'un paiement par carte (15 minutes). Expirée, elle est libérée ; un paiement arrivé ensuite est servi si le stock le permet, sinon remboursé en entier. Le paiement est validé une seule fois (webhook ou retour de l'acheteur) : le stock diminue, les ventes augmentent. Un paiement reçu sans commande à servir (réservation annulée pendant le paiement, ou paiement remplacé par un autre après un changement du mode de remise) est remboursé en entier, une seule fois.
- RG-SHOP-08 : paiement créé sur le compte Mollie de l'organisation, sans frais d'application : aucune commission Evoly, seuls les frais de paiement de Mollie, pris sur son solde Mollie (ils se lisent chez Mollie ; la fiche de la commande ne les estime plus depuis la nouvelle charte, 23 décembre 2026). L'acheteur paie sur la page de Mollie et revient sur la page de sa commande. Le blocage des personnes (section 9.34) s'applique : adresse refusée à la saisie ; carte bloquée, connue au paiement seulement, remboursée en entier.
- RG-SHOP-09 : remise en main propre : l'acheteur choisit un lieu de retrait actif ; sa commande porte un code de retrait (QR et 10 caractères) ; l'organisation la marque prête (e-mail à l'acheteur), puis remise, une seule fois, depuis la fiche de la commande ou en scannant le code.
- RG-SHOP-10 : reçu (page de la commande et e-mail) : chaque ligne avec son taux de TVA, le total toutes taxes comprises et la TVA comprise de chaque taux, calculée sur la somme du taux et arrondie au centime ; le vendeur est l'organisation.
- RG-SHOP-11 : droit de rétractation de 14 jours (vente à distance), pour le retrait en main propre comme pour la livraison : ouvert tant que les produits ne sont pas reçus et jusqu'à 14 jours après leur réception ; « Je me rétracte » sur la page de la commande, une seule demande, l'organisation est prévenue (notification et e-mail) et rembourse au retour des produits. Rappelé avant le paiement et dans l'e-mail de confirmation, détaillé dans les conditions de vente.
- RG-SHOP-12 : remboursement par l'organisation (droit de rembourser), ligne par ligne, sur le paiement Mollie de l'acheteur, pris sur le solde Mollie de l'organisation (état final suivi par le webhook du paiement) ; les articles rendus reviennent au stock si l'organisation le choisit ; l'acheteur reçoit un e-mail ; une commande entièrement remboursée ne peut plus être remise.
- RG-SHOP-13 : un seul stock pour les deux canaux. Une option d'événement peut reprendre un produit non archivé (offres Pro et Partenaire) : nom, prix et description viennent du produit, l'option n'a pas de stock propre. Sur la page de l'événement, elle est proposée variante par variante, au prix de la boutique (supplément compris) et avec sa disponibilité ; la variante choisie est retenue sur le stock de la boutique pendant la réservation (jamais au-delà), libérée à l'expiration ou à l'annulation, vendue au paiement. Aucune commission Evoly sur le produit. Le retrait se fait à l'événement, par le flux des options (scanner, bar). Un produit proposé en option ne se supprime pas.
- RG-SHOP-14 : mode de remise d'une commande : le retrait ou la livraison, parmi ceux que tous ses produits acceptent (un mode commun est exigé dès le panier). Livraison : un mode actif de l'organisation (prix fixe, éventuellement offert) et une adresse complète (destinataire, adresse, code postal, ville, pays de l'Union européenne, Suisse, Royaume-Uni ou Norvège). Les frais s'ajoutent au total et au reçu, avec la TVA du taux le plus élevé des produits de la commande (règle simple, à valider avec l'expert-comptable). Changer de mode avant le paiement recalcule le total ; un nouveau paiement Mollie est créé au nouveau montant (Mollie ne modifie pas le montant d'un paiement).
- RG-SHOP-15 : expédition : l'organisation (droits des commandes) marque une commande livrée « expédiée », une seule fois, avec le transporteur, le numéro de suivi et le lien de suivi (https) ; l'acheteur reçoit un e-mail avec le lien, que la page de sa commande affiche aussi. La réception est estimée à l'expédition plus 7 jours : le bouton « Je me rétracte » reste ouvert 14 jours après (au-delà, l'acheteur écrit à l'organisateur). Les frais de livraison se remboursent une seule fois, proposés d'office pour une rétractation.

## 10. Catalogue des e-mails

Tous les e-mails sont traduits, journalisés (`EmailMessage`) et envoyés par la file de tâches. Catégories : **T** transactionnel (toujours envoyé), **S** service (respecte la désinscription de l'événement), **M** marketing (consentement requis).

| Clé                                      | Destinataire                    | Déclencheur                                            | Cat. |
| ---------------------------------------- | ------------------------------- | ------------------------------------------------------ | ---- |
| `account.verify_email`                   | Utilisateur                     | Inscription par e-mail                                 | T    |
| `account.reset_password`                 | Utilisateur                     | Demande de réinitialisation                            | T    |
| `account.sign_in_code`                   | Utilisateur                     | Connexion sans mot de passe (parcours /start)          | T    |
| `account.passkey_added`                  | Utilisateur                     | Clé d'accès ajoutée au compte                          | T    |
| `account.passkey_removed`                | Utilisateur                     | Clé d'accès retirée (Compte > Sécurité)                | T    |
| `org.invitation`                         | Invité                          | Invitation d'un membre                                 | T    |
| `org.ownership_transferred`              | Ancien et nouveau propriétaires | Transfert de propriété                                 | T    |
| `mollie.action_required`                 | Propriétaire, administrateurs   | Informations demandées par Mollie, compte plus relié   | T    |
| `statement.issued`                       | Propriétaire                    | Relevé des commissions (dernier : 1er janvier 2027)    | T    |
| `domain.active` / `domain.error`         | Propriétaire                    | Changement d'état d'un domaine                         | T    |
| `order.confirmation`                     | Acheteur                        | Commande payée ou gratuite (PDF et ICS joints)         | T    |
| `order.tickets_resent`                   | Acheteur                        | Renvoi par l'organisateur                              | T    |
| `order.find_my_tickets`                  | Acheteur                        | « Retrouver mes billets »                              | T    |
| `order.late_payment_refunded`            | Acheteur                        | Paiement arrivé après expiration, places indisponibles | T    |
| `order.email_changed`                    | Acheteur (nouvelle adresse)     | Correction de l'e-mail                                 | T    |
| `event.changed`                          | Détenteurs de billets           | Date, heure ou lieu modifiés                           | T    |
| `event.cancelled`                        | Acheteurs                       | Annulation de l'événement                              | T    |
| `refund.requested`                       | Organisateur                    | Demande d'un acheteur                                  | T    |
| `refund.succeeded`                       | Acheteur                        | Remboursement effectué                                 | T    |
| `shop.order_confirmed`                   | Acheteur                        | Commande de la boutique payée (reçu, retrait, adresse) | T    |
| `shop.order_ready`                       | Acheteur                        | Commande de la boutique prête à retirer                | T    |
| `shop.order_shipped`                     | Acheteur                        | Commande de la boutique expédiée (lien de suivi)       | T    |
| `shop.withdrawal`                        | Acheteur                        | Rétractation enregistrée                               | T    |
| `shop.order_refunded`                    | Acheteur                        | Remboursement d'une commande de la boutique            | T    |
| `refund.rejected`                        | Acheteur                        | Demande refusée                                        | T    |
| `resale.listed`                          | Vendeur                         | Annonce créée (avec le lien)                           | T    |
| `resale.sold`                            | Vendeur                         | Place vendue, montant remboursé                        | T    |
| `resale.purchase`                        | Acheteur                        | Achat en revente (billets joints)                      | T    |
| `resale.expired`                         | Vendeur                         | Fin de la revente sans vente                           | T    |
| `resale.removed`                         | Vendeur                         | Annonce retirée par l'organisateur                     | T    |
| `automation.reminder_j7` / `_j1` / `_j0` | Détenteurs de billets           | Automatisations                                        | S    |
| `automation.post_event`                  | Contacts consentants            | 2 heures après la fin                                  | M    |
| `automation.last_tickets`                | Contacts consentants            | Moins de 10 % de la jauge                              | M    |
| `campaign`                               | Segment choisi                  | Campagne                                               | M    |

Depuis le 13 décembre 2026, l'e-mail de retour en Free et le préavis de fin d'un Pro offert ne sont plus envoyés ; les e-mails d'abonnement ne concernent plus qu'un abonnement Pro déjà en cours, et `statement.issued` les seuls relevés des commandes d'avant. L'e-mail de confirmation détaille les frais de service (RG-FEE-23).

Les factures de l'abonnement Pro sont émises par Evoly à chaque paiement reçu : numéro de la série sans trou des relevés de commissions, TVA comme pour la commission (RG-FEE-30), PDF dans la langue de l'organisation, joint à l'e-mail et téléchargeable depuis la page Abonnement.

---

## 11. Tâches planifiées

| Tâche                             | Fréquence             | Rôle                                                                         |
| --------------------------------- | --------------------- | ---------------------------------------------------------------------------- |
| Libérer les réservations expirées | Chaque minute         | Commandes `PENDING` expirées → `EXPIRED`, quantités et sièges libérés        |
| Libérer les annonces réservées    | Chaque minute         | Annonces `RESERVED` expirées → `ACTIVE`                                      |
| Clore la revente                  | Toutes les 5 minutes  | Annonces ouvertes après la fin de la revente → `EXPIRED`, vendeurs prévenus  |
| Terminer les événements           | Toutes les 15 minutes | Événements passés → `ENDED`                                                  |
| Automatisations d'e-mails         | Toutes les 5 minutes  | Rappels, après l'événement, dernières places                                 |
| Campagnes programmées             | Chaque minute         | Envoi par lots                                                               |
| Vérifier les domaines             | Toutes les 10 minutes | DNS des domaines en attente (48 heures maximum)                              |
| Surveiller les certificats        | Quotidienne           | Échéances et échecs de renouvellement                                        |
| Rétrograder les impayés           | Quotidienne           | Abonnements impayés depuis plus de 7 jours → Free                            |
| Relevés de commissions            | Le 1er du mois        | Génération, PDF, envoi                                                       |
| Agrégats quotidiens               | Toutes les heures     | Recalcul de `EventDailyStat`                                                 |
| Relire les comptes Mollie         | Toutes les heures     | Comptes pas prêts relus (les autres chaque jour), versement échoué signalé   |
| Prélever l'offre Pro              | Toutes les heures     | Renouvellements la veille de l'échéance, relances, fins d'abonnement         |
| Préavis et factures Pro           | Toutes les heures     | Préavis, vérifications à rembourser, factures manquantes, fin d'essai proche |
| Expirer invitations et jetons     | Toutes les heures     | Invitations, liens de réinitialisation, jetons                               |
| Nettoyer les redirections         | Quotidienne           | `HostRedirect` expirées                                                      |
| Conservation des données          | Mensuelle             | Anonymisation au-delà des durées légales                                     |

Depuis le 13 décembre 2026 : la tâche des relevés n'émet plus que ceux des commandes d'avant le changement, puis n'a plus rien à émettre ; le retour en Free ne déclenche plus d'e-mail et le préavis de fin d'un Pro offert est arrêté ; le prélèvement de l'offre Pro tourne encore pour un abonnement en cours.

---

## 12. Webhooks Mollie

Mollie n'envoie que l'identifiant du paiement : Evoly relit toujours le paiement chez Mollie avant tout changement. L'adresse du webhook est donnée par Evoly à chaque paiement, rien n'est à configurer chez Mollie ; en local, sans adresse publique, il n'y en a pas, et seul le retour sur Evoly (page des billets, page de la commande de la boutique, page Abonnement) relit le paiement.

**Paiements des billets** (`/api/webhooks/mollie`, comptes des organisateurs ; paiement relu avec le jeton de l'organisateur)

| État relu chez Mollie                      | Traitement                                                                                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payé                                       | Validation d'une commande (RG-BUY-07) ou d'une revente (section 9.13) ; carte bloquée (RG-BLK-02) ou paiement tardif sans place (RG-BUY-02) : remboursement intégral |
| Annulé, expiré, refusé                     | Rien n'est validé ; la page des billets propose de réessayer tant que la réservation tient (RG-BUY-06)                                                               |
| Remboursement changé (commande déjà payée) | Synchronisation de `Refund` (RG-REF-03, RG-REF-06)                                                                                                                   |
| Rétrofacturation reçue                     | Copie dans `Dispute`, notification, affichage dans Finances ; annulée par Mollie : gagnée (RG-FIN-03)                                                                |

**Paiements de la boutique** (`/api/webhooks/mollie/boutique?commande=…`, comptes des organisateurs ; la commande dans l'adresse, le paiement relu avec le jeton de l'organisateur et rattaché à cette commande par ses métadonnées)

| État relu chez Mollie                      | Traitement                                                                                                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payé                                       | Validation de la commande (RG-SHOP-07) ; carte bloquée (RG-SHOP-08) ou stock repris : remboursement intégral ; réservation annulée pendant le paiement ou paiement remplacé par un autre : remboursement intégral, une fois |
| Annulé, expiré, refusé                     | Rien n'est validé ; la page de la commande propose de réessayer tant que les produits sont réservés                                                                                                                         |
| Remboursement changé (commande déjà payée) | Synchronisation de `ShopRefund` (RG-SHOP-12)                                                                                                                                                                                |

**Paiements de l'offre Pro** (`/api/webhooks/mollie/pro`, compte d'Evoly)

| État relu chez Mollie  | Traitement                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Payé                   | Premier paiement : période payée et mandat enregistré ; vérification : moyen de paiement enregistré, premier prélèvement programmé, vérification remboursée ; renouvellement ou période impayée réglée : abonnement à jour ; facture émise |
| Annulé, expiré, refusé | Renouvellement : impayé, notification, nouvelle tentative (RG-SUB-06) ; premier paiement ou changement de carte : rien ne change                                                                                                           |
| Rétrofacturation reçue | Période couverte de nouveau due (RG-SUB-06)                                                                                                                                                                                                |

**Sans webhook** : l'état du compte Mollie d'un organisateur (Mollie n'envoie pas d'événement pour l'inscription) et ses versements sont relus par la tâche horaire, qui signale un versement échoué (section 11).

**Règles** : identifiant seul, état toujours relu chez Mollie (rien à signer ni à vérifier dans la requête) ; traitement idempotent (RG-ARC-05) ; identifiant inconnu : réponse 200 sans rien faire ; identifiant manquant : 400 ; erreur pendant le traitement : 500, et Mollie relance (10 fois en 26 heures).

---

## 13. Sécurité

### 13.1 Exigences

- **Authentification** : Argon2id, vérification d'e-mail, limitation des tentatives (RG-AUTH-05), sessions révocables, double authentification pour les propriétaires et administrateurs (P1) et obligatoire pour le back-office.
- **Autorisation** : fonction unique `can()` et contrôle d'appartenance de chaque ressource à l'organisation (RG-ARC-03, RG-ARC-07). Une matrice de tests couvre chaque action serveur, pour chaque rôle, y compris les accès à une autre organisation.
- **Actions serveur** : toute action exportée est considérée comme publique. Aucune action sensible sans contrôle, même si elle n'est appelée que depuis l'interface.
- **Argent** : montants recalculés côté serveur, webhooks idempotents dont l'état est toujours relu chez Mollie, jamais de confiance dans un identifiant de code promo, de prix ou de palier transmis par le navigateur.
- **Jetons** : aléatoires d'au moins 128 bits, stockés hachés quand ils donnent accès à des données (liens magiques, invitations, réinitialisations), avec expiration.
- **QR codes et scanner** : codes aléatoires, point d'entrée limité en débit, lien bénévole limité à un événement et à une durée.
- **Fichiers** : type et taille contrôlés, images réencodées, SVG nettoyés, noms non devinables.
- **Web** : politique de sécurité du contenu, en-têtes de sécurité, cookies `HttpOnly`, `Secure`, `SameSite`, protection contre les requêtes intersites, contrôle de l'origine des actions serveur.
- **Débit** : limitation par IP, par compte et par ressource sur la connexion, la réservation, « retrouver mes billets », le scan et les exports.
- **Secrets** : jamais dans le dépôt, rotation documentée ; jetons OAuth des comptes Mollie des organisateurs chiffrés en base (AES-256-GCM, clé dérivée de `BETTER_AUTH_SECRET`).
- **Journal d'audit** : publication, annulation, remboursement, revente, changement de rôle, export, modification de marque ou de domaine, actions du back-office.
- **Dépendances** : mises à jour mensuelles, analyse automatique des vulnérabilités dans la CI.
- **Avant le lancement** : test d'intrusion externe sur l'app, la billetterie et le scanner.

### 13.2 Défauts de la v1 à ne pas reproduire

- Commande gratuite obtenue en envoyant n'importe quel identifiant de code promo.
- Code promo d'un autre événement accepté, limites non vérifiées.
- Action publique accordant un mois de Pro via le parrainage.
- Modification des sièges d'un événement par n'importe quel utilisateur connecté.
- Stock vérifié hors transaction : survente possible.
- Webhooks non idempotents : billets créés en double.
- Double validation possible d'un même billet par deux scanners.
- Événements de deux organisations confondus quand ils ont le même identifiant d'URL.
- Solde interne et virements maison : organisateurs payés deux fois.
- Argent de la revente versé à l'organisateur sans remboursement du vendeur.

---

- **Conservation des données (tâche planifiée `retention`)** : commandes anonymisées après 7 ans (pièces comptables), journaux d'e-mails anonymisés et journal d'audit supprimé après 12 mois, liste d'attente supprimée le lendemain de l'événement (RG-ATT-05), ambassadeurs anonymisés 12 mois après l'événement : nom générique, sans e-mail, lien privé invalidé, ventes attribuées conservées (RG-AMB-07).

## 14. Qualité et tests

### 14.1 Tests obligatoires

- **Logique** (`packages/core`, Vitest) : commission et plafonds, prix effectif avec paliers, codes promo, disponibilités, montants de revente, remboursements partiels, arrondis, devises. Couverture visée de 95 % sur ce paquet. Les cas de l'annexe C sont des tests à part entière.
- **Intégration** (base réelle, réponses de l'API de Mollie simulées) : réservation et paiement, commande gratuite, expiration, paiement tardif, webhooks rejoués, revente de bout en bout, remboursements, annulation d'événement, abonnement Pro et rétrogradation.
- **Concurrence** : 200 réservations simultanées sur les 100 dernières places, sans survente ; deux scans simultanés du même billet, une seule validation ; deux achats simultanés de la même annonce de revente, un seul aboutit.
- **Autorisations** : matrice rôles × actions, et tentatives d'accès entre organisations.
- **Parcours complets** (Playwright) : inscription, création et publication d'un événement, achat (carte, commande gratuite, code promo), billets, revente, remboursement, scan en ligne et hors ligne.
- **Accessibilité** : contrôle automatique (axe) sur toutes les pages et test manuel du parcours d'achat au lecteur d'écran.
- **Charge** : scénario de la section 7.5 avant le lancement, puis avant chaque grosse mise en vente accompagnée.

### 14.2 Critères d'acceptation globaux

- Aucune fonctionnalité ne passe en production sans ses tests et sans ses textes dans les deux langues du lancement.
- La CI bloque la fusion si le typage, le lint, les tests ou la construction échouent.
- Tout calcul d'argent affiché dans l'interface est identique à celui enregistré en base et à celui transmis à Mollie.

---

## 15. Reprise de la v1

### 15.1 Ce qui est gardé

- La pile technique et l'organisation du monorepo.
- Le scanner (`apps/scanner`) : lecture des QR codes, file hors ligne, installation sur l'écran d'accueil. À corriger (validation atomique, liste locale, synchronisation) et à passer au design system.
- Le routage des sous-domaines et domaines personnalisés, les automatisations d'e-mails, la génération des PDF, la CI, Sentry : relus et portés.
- Environ 70 % du modèle de données, restructuré dans le schéma v2.

### 15.2 Ce qui est réécrit

- Toute l'interface de l'app et de la billetterie publique, avec le design system.
- Les parcours d'argent : paiement, revente, remboursements, finances, abonnement.
- Les calculs, déplacés dans `packages/core` et testés.
- Les contrôles d'accès, centralisés.

### 15.3 Migration des données

La v1 ne contient que des données de test : **scénario A retenu**.

**Scénario A, sans données à conserver** : nouvelle base créée depuis le schéma v2, données de départ (`seed.ts`), base v1 archivée en lecture seule.

**Scénario B, avec des données à conserver** (non retenu, gardé pour mémoire) : script de migration testé sur une copie, puis exécuté pendant une fenêtre de maintenance.

| v1                                                                      | v2                                                                                                                                                                               |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`, `Account`, `Session`                                            | Repris (`avatarUrl` → `image`)                                                                                                                                                   |
| `Organization`                                                          | `Organization` + `Subscription` (champs d'abonnement) ; compte de l'ancien prestataire de paiement non repris ; `ticketsSoldThisMonth`, `quotaResetAt`, soldes supprimés         |
| `Plan`                                                                  | `Plan` + `PlanCurrencyTerms` avec les nouvelles valeurs                                                                                                                          |
| `Role`, `OrganizationMember`, `Invitation`                              | Repris, permissions converties vers la nouvelle liste, invitations en attente réémises                                                                                           |
| `OrganizationBrand`                                                     | Repris (`brandName` → `displayName`, `fromName` → `emailFromName`)                                                                                                               |
| `Event`                                                                 | Repris : `publicCode` généré, adresse découpée, `streamUrl` → `onlineUrl`, `seatingType` → `seatingMode`, politique de remboursement convertie                                   |
| `TicketType`                                                            | Repris ; `customFields` convertis en `CheckoutQuestion`                                                                                                                          |
| `PromoCode`                                                             | Repris ; `value` converti en `percentOffBps` ou `amountOffMinor`                                                                                                                 |
| `Order`                                                                 | Repris : `COMPLETED` → `PAID`, `feesCents` → `applicationFeeMinor`, `magicToken` haché dans `accessTokenHash` (les anciens liens continuent de fonctionner), `reference` générée |
| `OrderItem`                                                             | Repris                                                                                                                                                                           |
| `Ticket`                                                                | Repris : `qrCode` → `code`, `shortCode` généré, statuts convertis, `faceValueMinor` calculé                                                                                      |
| `ResaleLink`                                                            | Annonces ouvertes retirées (prix possiblement au-dessus de la valeur faciale), vendeurs prévenus ; historique archivé                                                            |
| `RefundRequest`                                                         | `Refund` + `RefundItem`                                                                                                                                                          |
| `Reserve`, `Payout`                                                     | Supprimés, après réconciliation (ci-dessous)                                                                                                                                     |
| `CustomDomain`, `ScannerLink`, `Notification`, `Referral`               | Repris                                                                                                                                                                           |
| `EmailTemplate`, `EmailAutomation`, `EmailCampaign`, `EmailUnsubscribe` | Repris si le format de l'éditeur est compatible, sinon archivés ; désinscriptions converties en `EmailSuppression`                                                               |

**Points complémentaires**

- **Réconciliation financière de la v1** : sans objet, aucune vente réelle n'ayant eu lieu. Vérifier seulement que le compte de test de la v1 chez l'ancien prestataire de paiement est vidé et désactivé.
- **Comptes de paiement** : les comptes de test de la v1, chez l'ancien prestataire de paiement, ne sont pas repris. Chaque organisateur relie son compte Mollie, selon RG-PAY-01.

---

## 16. Plan de réalisation

1. **Cadrage** : validation des décisions de la section 17, maquettes des écrans clés (assistant, page de vente, achat, tableau de bord, scanner), choix techniques ⚠.
2. **Socle** : monorepo, design system, traductions, comptes, organisations, rôles, contrôle des offres, journal d'audit, file de tâches, e-mails, CI.
3. **Événements** : assistant, gestion, tarifs, paliers, questions, codes promo.
4. **Vente** : compte Mollie de l'organisateur, page de vente, sous-domaines, réservation, paiement, webhooks, confirmation, billets, PDF, lien magique.
5. **Opérations** : scanner, statistiques en direct, commandes, remboursements, annulation, finances, relevés.
6. **Revente** : annonces, lien, section de la page de vente, remboursement du vendeur.
7. **Pro** : abonnement et essai, marque, domaines personnalisés, rappels, campagnes, membres et rôles, plusieurs organisations.
8. **Lancement** : documents légaux, sécurité (test d'intrusion), charge, accessibilité, migration, bêta privée avec quelques organisateurs, ouverture.

9. **Conquête** (avant la prospection de masse) : options et consommations prépayées (socle des tables et forfaits), liste d'attente, ambassadeurs, billetterie intégrable, vente sur place par QR code et en espèces, tables et forfaits ; puis application mobile native et paiement sans contact sur le téléphone de l'équipe.

10. **Installation de salle** : kit d'impression (étiquettes de place à la marque de l'organisation dans l'ordre de pose, guide de pose, panneaux de rang et de zone, section 9.33). Plus tard, **impression à la demande** : « Commander l'impression » (Evoly imprime et expédie), puis un imprimeur en ligne (RG-ETIQ-09).

Chaque étape se termine par une démonstration et le passage des tests de la section 14.

---

## 17. Décisions à valider

Tant qu'une décision n'est pas prise, la valeur par défaut indiquée est celle à implémenter. ✅ = décision validée.

| #   | Sujet                                                                                       | Valeur par défaut                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Qui supporte les frais d'une revente                                                        | ✅ Le vendeur (déduits de son remboursement)                                                                                                                                                                                                                                                                                |
| 2   | Commission sur les billets remboursés et lors d'une annulation                              | ✅ Toujours conservée par Evoly                                                                                                                                                                                                                                                                                             |
| 3   | TVA : prix Pro TTC ou HT, traitement de la TVA sur la commission, mentions des relevés      | Prix TTC ; traitement à définir avec l'expert-comptable                                                                                                                                                                                                                                                                     |
| 4   | Free limité à une organisation par compte, membres réservés au Pro                          | Oui                                                                                                                                                                                                                                                                                                                         |
| 5   | Rétrogradation : membres suspendus, organisations supplémentaires en lecture seule          | Oui                                                                                                                                                                                                                                                                                                                         |
| 6   | Rétrogradation : paliers maintenus jusqu'à la fin des événements publiés                    | Oui                                                                                                                                                                                                                                                                                                                         |
| 7   | Langues et devises au lancement                                                             | Français et anglais, euro                                                                                                                                                                                                                                                                                                   |
| 8   | Prix minimum d'un billet payant                                                             | 1,00 €                                                                                                                                                                                                                                                                                                                      |
| 9   | Remboursement possible après un changement de date ou de lieu                               | Pendant 14 jours                                                                                                                                                                                                                                                                                                            |
| 10  | Téléphone de l'acheteur                                                                     | Facultatif, rendu obligatoire par l'organisateur s'il le souhaite                                                                                                                                                                                                                                                           |
| 11  | Plan de salle : offre et priorité                                                           | Pro, P2                                                                                                                                                                                                                                                                                                                     |
| 12  | Wallet : offre et priorité                                                                  | Toutes les offres, P1                                                                                                                                                                                                                                                                                                       |
| 13  | Parrainage : récompense et condition                                                        | Un mois de Pro au parrain à la première vente payante du filleul                                                                                                                                                                                                                                                            |
| 14  | Plafond d'envoi d'e-mails marketing au démarrage                                            | 5 000 par jour et par organisation                                                                                                                                                                                                                                                                                          |
| 15  | Hébergement et file de tâches                                                               | VPS dans l'Union européenne avec Coolify, file sur PostgreSQL                                                                                                                                                                                                                                                               |
| 16  | Authentification                                                                            | ✅ Better Auth : Auth.js v5 est toujours en bêta en septembre 2026, Better Auth est stable et reprend le projet Auth.js                                                                                                                                                                                                     |
| 17  | Moyens de paiement mis en avant au lancement                                                | Ceux de RG-BUY-11                                                                                                                                                                                                                                                                                                           |
| 18  | Données de production v1                                                                    | ✅ Aucune donnée réelle : scénario A                                                                                                                                                                                                                                                                                        |
| 19  | Comptes de paiement v1 (ancien prestataire)                                                 | ✅ Sans objet (comptes de test non repris)                                                                                                                                                                                                                                                                                  |
| 20  | Réponses de la FAQ du site (versements, essai, résiliation, domaine, annulation, HelloAsso) | À relire avec les règles de ce document                                                                                                                                                                                                                                                                                     |
| 21  | Lieux partenaires (section 9.32) : nom, part du lieu, base, durée, seuil de versement       | Validé le 19 octobre 2026 : nom « Lieu partenaire » ; 20 % de la commission d'Evoly ; seulement les ventes des événements organisés dans la salle ; sans limite de durée ; seuil de versement réglé par le lieu (activable, montant au choix, 20 € par défaut) et bouton « Verser maintenant » (dès 1 €, une fois par jour) |

---

- **Nouveau modèle économique** (13 décembre 2026, section 3) : les lignes 2 à 6, 11 et 13 du tableau sont remplacées : frais de service payés par l'acheteur et jamais remboursés, formule unique sans limite d'organisations ni de membres, parrainage en sommeil ; la part des lieux partenaires (ligne 21) porte sur les frais de service hors TVA. Les points encore à confirmer par le porteur sont dans `docs/FRAIS_DE_SERVICE.md`.
- **Frais de service sur les options et consommations** (RG-OPT-06) : 3 % du prix sans part fixe, avec le plafond des billets ; la part fixe des billets pèserait trop sur un jeton à 2 €.
- **Répartition Free et Pro des nouvelles fonctions** (section 4, sans objet depuis la formule unique) : décidé le 11 octobre 2026 : billetterie intégrable, ambassadeurs, options et consommations, tables et forfaits et paiement sans contact réservés à Pro ; liste d'attente et vente sur place par QR code ou en espèces dans les deux offres.
- **Délai réservé de la liste d'attente** (RG-ATT-03) : proposition 30 minutes, réglable par l'organisateur.
- **Application mobile native** (section 9.27) : nécessaire au paiement sans contact ; demande de l'autorisation « Tap to Pay on iPhone » à Apple à déposer tôt ⚠.
- **Tables sur demande et acompte** (RG-TAB-05) : à prévoir après le premier livrable si les clubs le demandent.

## Annexe A - Glossaire

- **Organisateur** : client d'Evoly qui vend des billets.
- **Participant, acheteur** : personne qui achète ou détient un billet.
- **Titulaire** : personne dont le nom figure sur un billet nominatif.
- **Tarif** : type de billet d'un événement (`TicketType`).
- **Palier** : prix programmé d'un tarif sur une période ou un quota (`PriceTier`).
- **Jauge** : nombre maximum de billets d'un événement, tous tarifs confondus.
- **Réservation** : blocage temporaire des places pendant le paiement.
- **Valeur faciale** : prix réellement payé pour un billet ; plafond de sa revente.
- **Frais de service** : part d'Evoly, payée par l'acheteur en plus du prix du billet, perçue en frais d'application Mollie (`applicationFee`).
- **Commission** : part d'Evoly dans l'ancien modèle, prise à l'organisateur ; nulle pour toute commande depuis le 13 décembre 2026.
- **Frais bancaires** : frais de Mollie, prélevés sur le compte de l'organisateur.
- **Compte Mollie de l'organisateur** : son compte de paiement chez Mollie, relié à Evoly par OAuth (Mollie Connect pour plateformes) ; les paiements de ses billets y sont créés et encaissés.
- **Mandat** : autorisation de prélèvement enregistrée chez Mollie par le premier paiement de l'offre Pro, ou par la vérification de 0,02 € (carte, ou prélèvement SEPA après Bancontact) ; Evoly y prélève les renouvellements.
- **Lien magique** : lien personnel qui donne accès aux billets d'une commande sans compte.
- **Lien bénévole** : lien temporaire qui donne accès au scanner d'un événement sans compte.
- **Code court** : code de 8 caractères d'un billet, pour la saisie manuelle.

---

## Annexe B - Rôles système et permissions

| Permission          | Propriétaire | Administrateur | Gestion des événements | Billetterie | Contrôle des entrées | Lecture seule |
| ------------------- | ------------ | -------------- | ---------------------- | ----------- | -------------------- | ------------- |
| `ORG_SETTINGS_EDIT` | oui          | oui            |                        |             |                      |               |
| `BRAND_EDIT`        | oui          | oui            |                        |             |                      |               |
| `DOMAINS_MANAGE`    | oui          | oui            |                        |             |                      |               |
| `BILLING_MANAGE`    | oui          | oui            |                        |             |                      |               |
| `PAYMENTS_MANAGE`   | oui          | oui            |                        |             |                      |               |
| `FINANCE_VIEW`      | oui          | oui            |                        |             |                      |               |
| `MEMBERS_MANAGE`    | oui          | oui            |                        |             |                      |               |
| `ROLES_MANAGE`      | oui          | oui            |                        |             |                      |               |
| `EVENTS_CREATE`     | oui          | oui            | oui                    |             |                      |               |
| `EVENTS_EDIT`       | oui          | oui            | oui                    |             |                      |               |
| `EVENTS_PUBLISH`    | oui          | oui            | oui                    |             |                      |               |
| `EVENTS_CANCEL`     | oui          | oui            | oui                    |             |                      |               |
| `EVENTS_DELETE`     | oui          | oui            |                        |             |                      |               |
| `TICKETS_MANAGE`    | oui          | oui            | oui                    |             |                      |               |
| `PROMO_MANAGE`      | oui          | oui            | oui                    |             |                      |               |
| `ORDERS_VIEW`       | oui          | oui            | oui                    | oui         |                      | oui           |
| `ORDERS_MANAGE`     | oui          | oui            | oui                    | oui         |                      |               |
| `REFUNDS_MANAGE`    | oui          | oui            | oui                    | oui         |                      |               |
| `RESALE_MANAGE`     | oui          | oui            | oui                    | oui         |                      |               |
| `CHECKIN_SCAN`      | oui          | oui            | oui                    | oui         | oui                  |               |
| `CHECKIN_MANAGE`    | oui          | oui            | oui                    |             |                      |               |
| `STATS_VIEW`        | oui          | oui            | oui                    | oui         |                      | oui           |
| `MARKETING_MANAGE`  | oui          | oui            | oui                    |             |                      |               |
| `CONTACTS_EXPORT`   | oui          | oui            |                        |             |                      |               |
| `SHOP_MANAGE`       | oui          | oui            | oui                    |             |                      |               |

Actions réservées au propriétaire, en plus de ses permissions : transférer la propriété, supprimer l'organisation.

---

## Annexe C - Calculs de référence

Toutes les fonctions vivent dans `packages/core`. Montants en unités mineures (entiers).

```ts
// Arrondi au plus proche, 0,5 vers le haut
const round = (x: number) => Math.floor(x + 0.5);

// RG-FEE-01 à 03 : frais de service d'un billet, payés par l'acheteur en plus du prix
function serviceFee(
  priceMinor: number,
  terms: { fixed: number; rateBps: number; cap: number },
): number {
  if (priceMinor <= 0) return 0;
  return Math.min(
    terms.cap,
    round(terms.fixed + (priceMinor * terms.rateBps) / 10_000),
  );
}

// RG-OPT-06 : frais de service d'une option, sans part fixe
function optionServiceFee(
  priceMinor: number,
  terms: { rateBps: number; cap: number },
): number {
  if (priceMinor <= 0) return 0;
  return Math.min(terms.cap, round((priceMinor * terms.rateBps) / 10_000));
}

// RG-TKT-07 : prix effectif d'un tarif à un instant donné
function effectivePrice(
  ticketType,
  tiers,
  now,
): { priceMinor: number; tierId: string | null } {
  for (const t of [...tiers].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const started = !t.startsAt || t.startsAt <= now;
    const notEnded = !t.endsAt || now < t.endsAt;
    const hasStock =
      t.quantityLimit == null ||
      t.quantitySold + t.quantityHeld < t.quantityLimit;
    if (started && notEnded && hasStock)
      return { priceMinor: t.priceMinor, tierId: t.id };
  }
  return { priceMinor: ticketType.priceMinor, tierId: null };
}

// RG-PRM-02 : remise par billet
function discounted(priceMinor: number, promo): number {
  if (promo.discountType === "FREE") return 0;
  if (promo.discountType === "PERCENT")
    return Math.max(
      0,
      priceMinor - round((priceMinor * promo.percentOffBps) / 10_000),
    );
  return Math.max(0, priceMinor - promo.amountOffMinor);
}

// RG-FEE-51 : montant rendu au vendeur. Evoly ne lui prend rien ; les frais bancaires de la revente sont ceux du
// paiement de l'acheteur (réels, ou estimés d'après la grille de Mollie sur le prix et les frais de service), plus ceux
// du remboursement chez Mollie quand le vendeur avait payé en ligne.
function sellerRefund(
  resalePriceMinor: number,
  resaleBankFeeMinor: number,
): number {
  return Math.max(0, resalePriceMinor - resaleBankFeeMinor);
}
```

**Cas de test attendus** (euros, conditions EUR)

| Cas                                                                        | Entrée                        | Résultat attendu              |
| -------------------------------------------------------------------------- | ----------------------------- | ----------------------------- |
| Frais de service                                                           | 1 000                         | 79                            |
| Frais de service                                                           | 3 000                         | 139                           |
| Frais de service, arrondi                                                  | 50                            | 51 (49 + 1,5)                 |
| Frais de service, plafond atteint                                          | 3 334                         | 149                           |
| Frais de service, plafond                                                  | 10 000                        | 149                           |
| Frais de service, offre Partenaire                                         | 1 000                         | 0                             |
| Billet gratuit                                                             | 0                             | 0                             |
| Remise 50 % sur 3 000                                                      | 1 500                         | frais de service 94 (49 + 45) |
| Remise fixe 500 sur 400                                                    | 400                           | prix 0, frais de service 0    |
| Option à 200                                                               | 200                           | frais de service 6            |
| Option, plafond                                                            | 10 000                        | 149                           |
| TVA comprise dans 79 de frais, événement en Belgique (21 %)                | 79                            | TVA 14, hors TVA 65           |
| Paliers : prévente (quota 100, 100 vendus), normal (jusqu'au 1er novembre) | le 20 octobre                 | prix du palier normal         |
| Paliers : aucun palier applicable                                          | après le dernier palier       | prix de base                  |
| Frais estimés, carte européenne standard (1,8 % + 25)                      | 3 000                         | 79                            |
| Frais estimés, Bancontact                                                  | 3 000                         | 39                            |
| Revente 2 000 par carte, vendeur ayant payé en ligne                       | acheteur 2 109, frais 63 + 25 | vendeur 1 912                 |

---

## Annexe D - Liens et textes de référence

| Élément                    | Valeur                                   |
| -------------------------- | ---------------------------------------- |
| Slogan                     | Ton prochain souvenir t'attend.          |
| Éditeur                    | Evoly Solutions                          |
| Inscription                | `https://app.evoly.me/register`          |
| Inscription avec essai Pro | `https://app.evoly.me/register?plan=pro` |
| Connexion                  | `https://app.evoly.me/login`             |
| Conditions d'utilisation   | `https://evoly.me/cgu`                   |
| Confidentialité            | `https://evoly.me/privacy`               |
| Mentions légales           | `https://evoly.me/legal`                 |
| Cookies                    | `https://evoly.me/cookies`               |
| Contact                    | `hello@evoly.me`                         |
| Grille Mollie de référence | `https://www.mollie.com/be/pricing`      |
| Tableau de bord Mollie     | `https://my.mollie.com/dashboard`        |

---

## Annexe E - Sort des fonctionnalités de la v1

| Fonctionnalité v1                                         | v2                                             |
| --------------------------------------------------------- | ---------------------------------------------- |
| Quota mensuel de billets offerts, remise à zéro mensuelle | Supprimé                                       |
| Commission à 5 % ou 2,5 %                                 | Supprimée (frais de service, section 3.2)      |
| Réserve de 20 % pendant 30 jours                          | Supprimée (réserve éventuelle chez Mollie)     |
| Solde interne et virements manuels                        | Supprimés (versements de Mollie)               |
| Commission affichée à l'acheteur                          | Remplacée par les frais de service (3.2)       |
| Revente plafonnée à 2 fois le prix                        | Remplacée par le plafond à la valeur faciale   |
| Revente payée à l'organisateur                            | Remplacée par le remboursement du vendeur      |
| Onboarding en 3 étapes                                    | Conservé, modifié (section 9.2)                |
| Rôles système et personnalisés                            | Conservés, ouverts à tous, permissions revues  |
| Assistant de création en 3 étapes, sauvegarde automatique | Conservé                                       |
| Placement libre et plan de salle                          | Placement libre conservé ; plan de salle en P2 |
| Codes promo                                               | Conservés, corrigés                            |
| Champs personnalisés des tarifs                           | Remplacés par les questions à l'achat          |
| Page publique, compte à rebours, FAQ, carte, partage      | Conservés                                      |
| Création de compte acheteur facultative                   | Déplacée en P2 (espace participant)            |
| Lien magique, PDF                                         | Conservés                                      |
| Apple Wallet et Google Wallet                             | Conservés, P1                                  |
| Remboursements et politiques                              | Conservés, étendus                             |
| Scanner, liens bénévoles, hors ligne                      | Conservés, corrigés                            |
| E-mail marketing, automatisations, campagnes              | Conservés, consentement et catégories ajoutés  |
| Sous-domaines, domaines personnalisés, tutoriels          | Conservés                                      |
| Notifications                                             | Conservées, étendues                           |
| Parrainage                                                | Conservé en P2, sécurisé                       |
| Landing page                                              | Remplacée par le nouveau site (`apps/web`)     |

---

_Fin du document. Toute modification doit être validée puis reportée ici et dans le schéma._
