# Evoly gratuit pour l'organisateur, frais de service payés par l'acheteur

Décidé par le porteur le 13 décembre 2026. Ce document remplace le modèle économique de la section 3 de
[`CDC.md`](CDC.md) (abonnement Pro et commission prise sur les ventes de l'organisateur). **Les lots 1 à 5 sont codés
(13 décembre 2026), pas encore envoyés ni en production.** Les règles sont reportées dans le cahier des charges et dans
[`TRACABILITE.md`](TRACABILITE.md) ; ce document garde les décisions, les valeurs codées par défaut à confirmer et les
limites connues. Maquettes : [`UIUX/frais-de-service.html`](../UIUX/frais-de-service.html).

## Pourquoi

- Après plusieurs campagnes de prospection, aucun organisateur n'a signé. L'abonnement à 29 € par mois et la
  commission prise sur leurs ventes sont le frein le plus souvent cité.
- C'est l'organisateur qui choisit la billetterie, pas l'acheteur. Une billetterie qui ne lui coûte rien enlève la
  barrière à l'essai : beaucoup d'inscriptions, des essais, des données sur ceux qui partent, des relances possibles.
- Le revenu par billet augmente : 0,79 € sur un billet à 10 €, contre 0,49 € de commission aujourd'hui.
- Promesse : « Evoly est 100 % gratuit pour l'organisateur. » Une offre payante pourra revenir plus tard, avec des
  fonctions avancées (intelligence artificielle, par exemple) ; elle n'est pas dans ce chantier.

## Le modèle en bref

|                              | Aujourd'hui                                     | Nouveau modèle                                                      |
| ---------------------------- | ----------------------------------------------- | ------------------------------------------------------------------- |
| Abonnement                   | Free à 0 €, Pro à 29 € par mois                 | Une seule formule, gratuite, avec toutes les fonctions              |
| Billet payant                | Commission 0,29 € + 2 %, prise à l'organisateur | Frais de service 0,49 € + 3 %, plafond 1,49 €, payés par l'acheteur |
| Billet gratuit               | Gratuit                                         | Gratuit, sans frais de service                                      |
| Frais bancaires              | Mollie, à la charge de l'organisateur           | Inchangé (expliqué dans la FAQ du site)                             |
| Ce que touche l'organisateur | Prix moins commission moins frais Mollie        | Prix du billet moins frais Mollie                                   |
| Factures à l'organisateur    | Relevés mensuels de commissions, factures Pro   | Aucune                                                              |
| Offre Partenaire             | Pro sans commission, attribuée par Evoly        | Gardée : aucun frais de service pour ses acheteurs                  |

## Décisions du porteur

1. **Grille** : 0,49 € + 3 % du prix payé, plafonnée à 1,49 € par billet (proposition de Claude, acceptée). Réglable
   par devise sans redéploiement, comme la grille actuelle.
2. **« 100 % gratuit »** : c'est le service d'Evoly qui est gratuit. Les frais bancaires de Mollie restent à
   l'organisateur ; ils ne sont pas annoncés à côté du titre mais plus bas, dans la FAQ du site (comme une boutique en
   ligne n'annonce pas les frais de son prestataire de paiement).
3. **Affichage à l'acheteur** : le prix du billet reste affiché tel que l'organisateur l'a fixé (10 €). Dès qu'un
   billet payant est choisi, une ligne « Frais de service » s'ajoute, puis le total. Les frais ne sont jamais inclus
   dans le prix affiché du billet : les prix restent ronds.
4. **Côté organisateur** : un billet à 10 € est une vente de 10 €, point. Ses pages ne parlent ni de frais de
   service, ni de commission, ni de frais bancaires, ni de montant « perçu » : tarifs, commandes, recettes, exports et
   statistiques sont au prix du billet, et il n'y a plus de relevés. Les frais de Mollie se lisent chez Mollie, où il
   voit aussi le paiement de 10,79 € et les 0,79 € reversés à Evoly : c'est accepté.
5. **Transparence** : pas de phrase à l'inscription ni dans l'application. Les frais de service sont expliqués dans
   une question de la FAQ du site (« Comment se rémunère Evoly ? ») et dans les conditions d'utilisation. Titre du
   site : « Billetterie en ligne 100 % gratuite », suivi de « Evoly ne facture ni abonnement ni commission, quel que
   soit le nombre de billets vendus. », sans liste de fonctions ni mention des acheteurs ou de Mollie. Sur le nouveau
   site, plus discret encore (règle du porteur du 21 décembre 2026) : aucune question, section, étape, tableau ni
   calculateur consacrés aux frais de l'acheteur ou à Mollie ; une note en petit près de « gratuit » et la fin de la
   réponse à « Evoly est-il vraiment gratuit ? » (`docs/DECISIONS.md`).
6. **Remboursements** : on rembourse le billet, jamais les frais de service (le service a été rendu). Si une
   annulation d'événement fâche des acheteurs, le porteur remboursera les frais lui-même, aux frais d'Evoly, et la
   règle sera revue.
7. **Revente** : mêmes frais de service que pour un achat, payés par le nouvel acheteur. Aucun frais d'Evoly pour le
   vendeur. Pas de grille plus chère pour la revente.
8. **Offre Partenaire** : gardée. Elle devient « sans frais de service pour les acheteurs », attribuée depuis
   l'administration. Rien ne change pour le client qui l'a aujourd'hui.
9. **Compte Mollie d'Evoly** : validé par Mollie (une association a payé l'offre à 1 €). Les frais de service
   arrivent sur ce compte comme les commissions aujourd'hui.

## Règles

Les identifiants sont ceux des règles dans le cahier des charges, où elles sont maintenant écrites. « Remplace » : la
règle de l'ancien modèle a été réécrite ; « supprimée » : elle ne s'applique plus (son identifiant reste cité).

### Frais de service

- **RG-FEE-01** (remplace) : pour chaque billet payant, frais de service = arrondi(part fixe + prix payé × taux),
  plafonnés. Arrondi au centime le plus proche, 0,5 arrondi vers le haut.
- **RG-FEE-02** (inchangée) : le prix payé est le prix effectif du billet, après palier et après code promo.
- **RG-FEE-03** (inchangée) : un billet gratuit (prix payé égal à 0, code de gratuité compris) n'a aucun frais de
  service.
- **RG-FEE-04** (remplace) : la grille prise en compte est celle de l'organisation au moment où la commande est
  réservée (formule gratuite ou offre Partenaire). Elle est figée dans la commande (`Order.serviceFeeSnapshot`).
- **RG-FEE-05** (remplace) : part fixe, taux et plafond sont définis par devise (`PlanCurrencyTerms`). En euros
  (grille de décembre 2026) : part fixe 0,49 €, taux 3 %, plafond 1,49 €. Offre Partenaire : 0.
- **RG-FEE-06** (remplace) : les frais de service de la commande sont la somme des frais de ses billets. L'acheteur
  paie le prix des billets plus ces frais, en un seul paiement créé sur le compte Mollie de l'organisateur ; les frais
  sont transmis à Mollie en frais d'application (`applicationFee`), versés sur le solde d'Evoly. Le plafond de Mollie
  sur les frais d'application reste appliqué.
- **RG-FEE-13** (inchangée) : les frais de service sont les mêmes quel que soit le moyen de paiement.

| Prix du billet | Frais de service | Total payé par l'acheteur |
| -------------- | ---------------- | ------------------------- |
| 1,00           | 0,52             | 1,52                      |
| 5,00           | 0,64             | 5,64                      |
| 10,00          | 0,79             | 10,79                     |
| 20,00          | 1,09             | 21,09                     |
| 30,00          | 1,39             | 31,39                     |
| 33,17 et plus  | 1,49 (plafond)   | prix + 1,49               |

### Qui paie, et ce que chacun voit

- **RG-FEE-20** (remplace) : les frais de service sont payés par l'acheteur, en plus du prix du billet. Les frais
  bancaires de Mollie restent à l'organisateur, prélevés par Mollie sur son compte (RG-FEE-10, 11 et 13 inchangées ; ils
  portent sur le montant payé, frais de service compris, soit de 0 à 3 centimes de plus par billet payé par carte
  européenne de particulier, et de 1 à 5 avec les autres cartes).
- **RG-FEE-21** (remplace) : les pages de l'organisateur sont au prix du billet : tarifs, commandes, recettes,
  exports et statistiques. Elles n'affichent ni frais de service, ni frais bancaires, ni montant net ; le champ « Vous
  percevez », les prix ronds et l'estimation par tarif sont retirés, comme la rubrique « Vos frais » des réglages des
  paiements. RG-FEE-12 et RG-STAT-03 (frais réels et net estimé) sont supprimées ; RG-TKT-02 est réécrite (l'écran
  d'un tarif ne demande que le prix).
- **RG-FEE-22** (remplace) : côté acheteur, le prix affiché d'un tarif est le prix du billet. Dès qu'un billet payant
  est choisi, le récapitulatif montre une ligne « Frais de service » et le total à payer, toujours avant le bouton de
  paiement, avec la mention « non remboursables ». Un réglage de la plateforme permettra d'afficher le prix frais
  compris dès la liste des tarifs, le jour où il le faudra (pas encore codé).
- **RG-FEE-23** (nouvelle) : l'e-mail de confirmation et la page de la commande de l'acheteur détaillent le prix des
  billets, les frais de service et le total. Les frais y sont présentés comme vendus par Evoly, avec son nom, son
  adresse, son numéro de TVA et la TVA comprise.
- **RG-FEE-24** (nouvelle) : les frais de service sont expliqués dans la FAQ du site et dans les conditions
  d'utilisation des organisateurs (décision n° 5).

### Formule unique

- **RG-SUB-01 à 09** (supprimées de l'interface) : plus d'abonnement Pro, d'essai, d'offre payante ni de page
  Abonnement payante. Toutes les fonctions aujourd'hui réservées au Pro sont ouvertes à toutes les organisations :
  membres et rôles, plusieurs organisations, paliers de prix, marque et domaines personnalisés, e-mails marketing et
  automatisations, plan de salle, billetterie intégrable, ambassadeurs, options, tables, boutique.
- Les plafonds existants restent (5 000 e-mails marketing par jour et par organisation, RG-MKT-07).
- Le code de l'abonnement reste en place sans être proposé, pour une offre payante future. L'association qui a payé
  l'offre à 1 € garde tout, comme tout le monde.
- **Offre Partenaire** : attribuée par un administrateur ; ses acheteurs ne paient aucun frais de service.

### Remboursements

- **RG-FEE-40** (remplace) : un remboursement rend le prix du billet, jamais les frais de service, y compris quand
  l'événement est annulé. Les frais bancaires de la vente d'origine ne sont pas rendus à l'organisateur.
- **RG-FEE-41** (remplace) : c'est écrit dans les conditions de vente, rappelé à l'acheteur avant le paiement
  (RG-FEE-22) et à l'organisateur au moment de rembourser.
- **RG-FEE-42** (24 décembre 2026) : un paiement qui n'a donné aucun billet (arrivé trop tard sans place, carte bloquée,
  réservation annulée pendant le paiement) est rendu en entier à l'acheteur, et ne coûte pas les frais de service à
  l'organisateur : Evoly les lui rend sur ses ventes suivantes, en frais d'application plus bas (`Order.feeOwedMinor` sur la
  commande remboursée, `Order.feeReturnedMinor` sur celles qui rendent). L'acheteur suivant paie le même prix, et la TVA se
  calcule toujours sur les frais qu'il a payés.
- **RG-REF-10** (remplace) : en mode « moins les frais », l'acheteur récupère le prix du billet moins les frais de
  paiement de Mollie ; il n'y a plus de commission à déduire.

### Revente

- **RG-FEE-50** (remplace) : chaque revente est un nouveau paiement sur le compte de l'organisateur. Le nouvel
  acheteur paie le prix de revente plus les frais de service, calculés comme pour un achat (RG-FEE-01).
- **RG-FEE-51** (remplace) : le vendeur ne paie aucun frais à Evoly. Les frais bancaires de la revente restent
  déduits du montant qui lui est rendu : l'organisateur reste neutre.
- **RG-FEE-52** (remplace) : les frais de service de l'achat d'origine ne sont pas rendus au vendeur.

### Facturation et TVA

- **RG-FEE-30 et 31** (supprimées) : plus de relevés de commissions. Les relevés déjà émis restent téléchargeables.
- **RG-FEE-32** (nouvelle) : les frais de service sont vendus par Evoly à l'acheteur, TVA comprise. Evoly agit comme
  intermédiaire qui vend le billet au nom de l'organisateur : la TVA des frais est celle du pays où l'événement a
  lieu, à son taux normal (article 46 de la directive 2006/112/CE, l'entrée à un événement étant taxée là où il se
  déroule, article 54).
- **RG-FEE-33** (nouvelle) : événement en Belgique : TVA belge de 21 %, dans la déclaration belge. Événement dans un
  autre pays de l'Union : taux normal de ce pays, déclaré par le guichet unique (OSS), dès le premier euro. Le taux et
  le pays sont figés dans la commande.
- **RG-FEE-34** (nouvelle) : l'administration exporte, par trimestre, les frais de service par pays d'événement :
  montant TTC, TVA, hors TVA, frais restés acquis sur des billets remboursés.

Exemple : billet à 10 € pour un événement en Belgique. L'acheteur paie 10,79 € ; l'organisateur reçoit 10 € moins les
frais de Mollie ; Evoly reçoit 0,79 €, dont 0,14 € de TVA, soit 0,65 € hors TVA.

## Ce qui change ailleurs dans le cahier des charges

| Section                            | Changement                                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| 2.2, 2.6 Promesse, concurrence     | « 100 % gratuit pour l'organisateur »                                                     |
| 4 Offres et fonctionnalités        | Une seule colonne ; plus de mention « Pro »                                               |
| 9.6 Tarifs (RG-TKT-02)             | L'écran d'un tarif : un nom et un prix, sans estimation ni « Vous percevez »              |
| 9.8 Codes promo (RG-PRM-05)        | Code de gratuité : aucun paiement, aucun frais de service                                 |
| 9.10, 9.11 Page de vente, achat    | Ligne « Frais de service » et total (RG-FEE-22) ; montant minimal comparé au montant payé |
| 9.12 Après l'achat                 | Détail des frais dans l'e-mail et la page de la commande (RG-FEE-23)                      |
| 9.13, 9.14 Revente, remboursements | Règles ci-dessus                                                                          |
| 9.16 Finances                      | Ventes au prix du billet ; ni commission, ni net estimé, ni relevés                       |
| 9.21 Page Abonnement               | Retirée de la navigation                                                                  |
| 9.24 Back-office                   | Grille réglable, offre Partenaire, export de TVA (RG-FEE-34)                              |
| 9.25 Site vitrine, textes légaux   | Titre, page des prix, simulateur, conditions de vente et d'utilisation                    |
| 9.27 Vente sur place (RG-POS-03)   | Codé par défaut, à confirmer (ci-dessous)                                                 |
| 9.29 Options (RG-OPT-06)           | Codé par défaut, à confirmer (ci-dessous)                                                 |
| 9.32 Lieux partenaires             | 20 % des frais de service hors TVA au lieu de 20 % de la commission (toujours en pause)   |
| 10, 11 E-mails, tâches             | Plus d'e-mails d'abonnement ni de relevés ; tâches correspondantes arrêtées               |

## Points à trancher par le porteur

Sans réponse du porteur, la proposition par défaut de chaque point a été codée le 13 décembre 2026. Les six restent à
confirmer.

1. **Options et consommations** (jetons, vestiaire) : avant, 2 % sans part fixe. **Codé par défaut, à confirmer** : 3 %
   sans part fixe, dans le plafond de 1,49 € par option, payés par l'acheteur (RG-OPT-06).
2. **Tables et forfaits** (une table de 8 personnes à 200 €) : des frais par table ou par billet ? **Codé par défaut, à
   confirmer** : par table (1,49 € pour la table), plus simple à expliquer.
3. **Vente sur place** : avant, la commission s'appliquait aux paiements par carte, pas aux espèces. **Codé par défaut,
   à confirmer** : frais de service ajoutés aux paiements en ligne faits sur place (QR code), rien sur les espèces
   (RG-POS-03).
4. **Boutique** : avant, sans commission. **Codé par défaut, à confirmer** : sans frais de service, y compris pour un
   produit pris en option avec un billet.
5. **Parrainage** : il offrait des mois de Pro, qui n'ont plus de sens. **Codé par défaut, à confirmer** : mis en
   sommeil (onglet retiré de la page Abonnement, code gardé).
6. **Très petits billets** : sur un billet à 1 €, les frais font 0,52 €. **Codé par défaut, à confirmer** : la grille
   est gardée, à revoir si des organisateurs s'en plaignent.

## Limites connues et points à confirmer

Ce que le code fait aujourd'hui et qui s'écarte d'une règle, ou qui demande une décision ou un geste du porteur.

- **(a) Remboursement intégral automatique** : réglé le 24 décembre 2026 (RG-FEE-42), Evoly rend ses frais à l'organisateur
  sur ses ventes suivantes. Deux restes connus : une organisation qui ne vend plus rien n'est pas remboursée d'elle-même (la
  liste de `/admin/frais` la montre, à régler par virement) ; les frais de Mollie sur la vente et sur son remboursement
  restent à l'organisateur, Evoly ne les connaît pas exactement.
- **(b) Hors Union européenne** (Suisse, Royaume-Uni) : aucune TVA n'est calculée sur les frais de service, et la vente
  n'est pas bloquée. À étudier avant le premier événement payant dans ces pays.
- **(c) Événement en ligne** (sans pays) : la TVA des frais est celle du pays de l'organisation (RG-FEE-32).
- **(d) Offres commerciales** ([`OFFRES.md`](OFFRES.md)) : désactivées par la migration
  `20261213110000_offres_commerciales_desactivees`, dont l'offre payante à 1 € (RG-SUB-09), qui n'a pas de
  renouvellement.
- **(e) Abonnement Pro payé en cours** : aucun d'après le porteur (13 décembre 2026), hors organisations de test, que
  le back-office peut maintenant supprimer (RG-ADM-03).
- **(f) Mention Evoly** : elle reste sur les pages d'une organisation sans marque réglée ; une organisation qui règle
  sa marque peut la retirer (RG-BRD-03). À confirmer par le porteur.
- **(g) Montant minimal d'une commande** (minimum de Mollie, RG-BUY-05) : il se compare au montant payé, frais de
  service compris.
- **(h) Parrainage entre organisateurs** : en sommeil (onglet retiré, code gardé).

## TVA : position retenue et limites

- **Position** : les frais de service suivent le pays de l'événement (RG-FEE-32). Elle a un avantage pratique :
  Evoly connaît toujours le pays de l'événement, jamais avec certitude le pays de résidence de l'acheteur.
- **Autre lecture possible** : une plateforme purement passive relèverait des services électroniques, taxés au pays
  de l'acheteur. Evoly émet le billet et encaisse pour l'organisateur : la lecture « intermédiaire » est la plus
  solide.
- **Sources** : documents de la Commission européenne et du comité de la TVA, guides de cabinets ; pas de décision
  du fisc belge. À confirmer par une question écrite au SPF Finances (gratuite).
- **À faire par le porteur avant le premier événement payant hors de Belgique** : s'inscrire au guichet unique (OSS)
  auprès du SPF Finances.
- **Pays hors Union européenne** : non étudiés. Le code n'y calcule aucune TVA et ne bloque pas la vente (limite (b)
  ci-dessus) : ne pas y ouvrir d'événement payant avant de l'avoir fait.

Sources : [COM(2012) 763, lieu des prestations](https://taxation-customs.ec.europa.eu/document/download/d6017ba2-c89d-4381-a911-d2c5eea8a81a_en?filename=com_2012_763_en.pdf),
[document de travail 906 du comité de la TVA](https://www.vatupdate.com/wp-content/uploads/2022/05/WP-906-Interaction-between-electronically-supplied-services-and-intermediation-services.pdf),
[guide du guichet unique](https://vat-one-stop-shop.ec.europa.eu/system/files/2021-07/OSS_guidelines_en.pdf).

## Risques acceptés

- **Affichage des frais** : ils apparaissent à la sélection des billets, pas dans le prix affiché du tarif. Ils sont
  toujours visibles avant de payer. Le réglage « prix frais compris » (RG-FEE-22) permet de changer sans chantier.
- **Annulation d'un événement** : les acheteurs perdent leurs frais de service (décision n° 6).
- **Tableau de bord Mollie de l'organisateur** : les frais y sont visibles (décision n° 4).

## Lots

Les cinq lots sont codés le 13 décembre 2026, dans un même envoi ; rien n'est encore en production. Cahier des charges,
traçabilité, 7 langues et tests des règles sont à jour.

1. **Calcul** (codé) : grille (0,49 € + 3 %, plafond 1,49 €), frais par billet, par option et par commande, TVA par
   pays d'événement, déclaration de TVA, dans `packages/core/src/serviceFees.ts`.
2. **Achat** (codé) : grille des offres en base et frais figés dans la commande (migration
   `20261213100000_frais_de_service`, seulement des ajouts), ligne « Frais de service » et total, paiement Mollie du
   total avec les frais en frais d'application, e-mail et page de la commande, remboursement du billet seul, revente.
   La commission vaut 0 pour toute nouvelle commande ; les anciennes gardent leurs montants.
3. **Organisateur** (codé) : toutes les fonctions pour tous, plus de limite d'organisations, page Abonnement retirée du
   menu, anciens relevés seulement, recettes au prix du billet, écran d'un tarif sans estimation, rubrique « Vos
   frais » retirée, e-mails de retour en Free et de fin de Pro offert arrêtés, part des lieux partenaires sur les
   frais de service hors TVA.
4. **Site vitrine et textes légaux** : fait dans le même envoi.
5. **Administration** (codé) : page `/admin/frais`, réservée aux administrateurs : grille réglable (taux, part fixe et
   plafond par devise, dans les bornes de `SERVICE_FEE_LIMITS`, appliquée aux offres Free et Pro, journalisée), TVA des
   frais par trimestre et par pays d'événement avec export CSV (RG-FEE-34). L'offre Partenaire s'attribue toujours
   depuis la fiche d'une organisation.

Au déploiement (étapes dans [`A_FAIRE.md`](A_FAIRE.md)) : désactiver les offres commerciales en cours (Administration ›
Offres), relire les conditions de vente, et s'inscrire au guichet unique si un événement payant est prévu hors de
Belgique.
