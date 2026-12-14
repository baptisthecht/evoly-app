# À faire

Points en attente, par ordre d'urgence. Les tests restants à écrire sont listés à part dans `test.md`.

## Production

- Google Ads : sous 48 heures, les conversions « Organisation créée » (principale) et « Inscription » (secondaire)
  doivent passer de « Inactive » à l'enregistrement ; dans deux ou trois semaines, rapport « Performances des éléments »
  de l'annonce (remplacer les titres classés « Faible ») ; le 31 mars 2027, fin de l'offre de lancement : retirer le
  titre « 3 mois de Pro offerts ».

## Evoly gratuit, frais de service payés par l'acheteur

Décidé le 13 décembre 2026 : plus d'abonnement ni de commission, une seule formule gratuite, des frais de service de
0,49 € + 3 % (plafond 1,49 €) payés par l'acheteur. Les lots 1 à 5 sont codés le 13 décembre 2026 (calcul, achat,
organisateur, site vitrine et textes légaux, administration), pas encore envoyés ni déployés. Règles : `docs/CDC.md`
(section 3) ; décisions, valeurs par défaut et limites connues : `docs/FRAIS_DE_SERVICE.md`.

1. **Envoyer et déployer.** Envoi sur main (garde d'envoi), puis, par le porteur, sur le serveur, dans `/opt/evoly` :
   - `ops/backup.sh` (sauvegarde avant la migration `20261213100000_frais_de_service`, qui n'ajoute que des colonnes) ;
   - `ops/deploy.sh` (la migration `20261213110000_offres_commerciales_desactivees` désactive toutes les offres
     commerciales, dont l'offre payante à 1 € ; l'association qui l'a payée garde ses 3 mois, sans renouvellement) ;
   - ouvrir `/admin/frais` et vérifier la grille (3 %, 0,49 € et 1,49 € en euros) ;
   - supprimer les organisations de test depuis leur fiche du back-office (« Supprimer l'organisation », case des
     comptes cochée pour supprimer aussi les comptes de test) ; une organisation de test abonnée par Mollie se résilie
     d'abord (RG-ADM-03) ;
   - faire un achat réel de bout en bout : ligne « Frais de service » et total avant le paiement, montant chez Mollie,
     frais reçus sur le solde d'Evoly, e-mail de confirmation et page de la commande avec le détail des frais.
2. **`.env` du serveur** : renseigner `EVOLY_LEGAL_NAME`, `EVOLY_LEGAL_ADDRESS` et `EVOLY_VAT_NUMBER`. Ils nomment
   Evoly comme vendeur des frais de service dans l'e-mail de confirmation et sur la page de la commande (RG-FEE-23) ;
   sans numéro de TVA, le détail remis à l'acheteur n'en porte pas. Vérification sans rien dévoiler : la commande
   `awk` de `CLAUDE.md`.
3. **TVA** : faire vérifier par un professionnel la position retenue (TVA du pays de l'événement, guichet unique OSS)
   avant la première déclaration ; s'inscrire au guichet unique auprès du SPF Finances avant le premier événement
   payant hors de Belgique ; question écrite au SPF Finances. La déclaration se prépare avec l'export de
   `/admin/frais` (RG-FEE-34).
4. **À confirmer par le porteur** (détail dans `docs/FRAIS_DE_SERVICE.md`, « Limites connues et points à confirmer ») :
   - les six valeurs codées par défaut : options à 3 % sans part fixe, frais par table, vente sur place (rien en
     espèces), boutique sans frais, parrainage en sommeil, grille gardée pour les très petits billets ;
   - la mention Evoly, qu'une organisation peut retirer une fois sa marque réglée ;
   - valider à l'écran les pages refaites d'après `UIUX/frais-de-service.html`.
5. **À corriger ou à étudier ensuite** :
   - le remboursement intégral automatique (paiement arrivé après l'expiration de la réservation) rend aussi les frais
     de service, pris par Mollie sur le solde de l'organisateur ;
   - pays hors Union européenne (Suisse, Royaume-Uni) : aucune TVA calculée et vente non bloquée ;
   - événement en ligne : TVA du pays de l'organisation, à confirmer avec la position sur la TVA ;
   - réglage « prix frais compris dès la liste des tarifs » (RG-FEE-22), pas encore codé.

## Passage à Mollie

Depuis le 18 novembre 2026, Evoly encaisse avec Mollie Connect pour plateformes. Règles, historique et points à
valider : `docs/MOLLIE.md`. Branche `mollie`, un commit par lot.

- Lot 1, fondations : fait (client Mollie, chiffrement des jetons, compte Mollie de l'organisateur en base). Au
  déploiement : migration `20261118120000_mollie_comptes`.
- Lot 2, organisateurs : fait. Relier son compte Mollie dans Paramètres, Encaissement et à l'inscription (téléphone au
  format international, création du compte chez Mollie ou connexion), profil de site avec cartes, Bancontact et Apple
  Pay créé pour Evoly, état relu à l'ouverture de la page et chaque heure, notification « action requise chez Mollie »,
  déconnexion. Au déploiement : migration `20261118130000_mollie_organisateurs`. Les billets payants par Mollie
  arrivent au lot 3.
- Lot 3, paiement des billets : fait. Page de paiement de Mollie, commission en frais d'application, validation au
  retour et par le webhook, réservation prolongée à 15 minutes, carte bloquée et paiement tardif remboursés chez Mollie,
  ventes payantes ouvertes avec un compte Mollie prêt (publication, tarifs, revente). Règles : `docs/MOLLIE.md`. Au
  déploiement : migration `20261118140000_mollie_paiements`.
- Lot 4, remboursements et revente : fait. Remboursements sur le paiement Mollie (état suivi par le webhook), vendeur
  d'une revente remboursé sur son paiement d'origine moins la commission et les frais (paiement de l'acheteur,
  remboursement chez Mollie), frais estimés d'après la grille de Mollie. Au déploiement : migration
  `20261118150000_mollie_remboursements`.
- Lot 5, finances : fait. Solde et versements lus chez Mollie, rétrofacturations copiées comme litiges, versement
  échoué signalé, frais estimés d'après la grille Mollie. Au déploiement : migration `20261118160000_mollie_finances`.
  Restent : frais réels de chaque paiement (transactions du solde Mollie) ; reversements aux lieux partenaires, en
  pause (point ouvert ci-dessous).
- Lot 6, offre Pro : fait. Essai de 14 jours sans carte, abonnement payé sur la page de Mollie (carte, Bancontact…)
  qui crée le mandat, renouvellements prélevés par Evoly la veille de l'échéance (carte, ou prélèvement SEPA après
  Bancontact), passage au mensuel ou à l'annuel au renouvellement sans prorata, résiliation et reprise, changement de
  carte, règlement d'une période impayée, nouvelles tentatives à 3 et 6 jours puis fin à 7 jours, facture numérotée
  (série des relevés) envoyée à chaque paiement, préavis 7 jours avant un renouvellement annuel. Corrigé au passage :
  l'e-mail « repassée en Free » partait chaque minute pendant une heure. Au déploiement : migration
  `20261118170000_mollie_offre_pro`, clé `MOLLIE_API_KEY` du compte d'Evoly. Restent : avoirs pour un paiement Pro
  remboursé ou contesté (à faire dans Mollie et à la main en attendant).
- Lot 6, suite (décidé le 18 novembre 2026, après l'essai en mode test) : abonnement pris pendant une période en cours
  (essai, Pro offert, offre de lancement) sans paiement immédiat. Le moyen de paiement est enregistré par un paiement
  de vérification de 0,02 € remboursé aussitôt ; le premier prélèvement a lieu à la fin de la période, avec un e-mail
  de confirmation et un rappel 7 jours avant. Au déploiement : migration
  `20261119090000_mollie_pro_sans_paiement_immediat`.
- Lot 7, bascule : fait (code, base, textes, site, tests). Mollie est le seul prestataire ; l'ancien est retiré sans
  rétrocompatibilité (aucun organisateur ne l'avait relié) ; reversements aux lieux partenaires en pause. Au
  déploiement : migration `20261119100000_mollie_retrait_stripe`, puis, une seule fois, la liste « Après le
  déploiement du lot 7 » de `docs/DEPLOIEMENT.md` (noms exacts) : retirer du `.env` du serveur les variables de
  l'ancien prestataire ; réinstaller la crontab (`crontab ops/crontab`, la tâche `webhooks` n'existe plus) ; supprimer
  la sonde « webhooks » dans Healthchecks.io ; supprimer les destinations de webhooks chez l'ancien prestataire si le
  compte existe encore ; supprimer ses trois secrets GitHub des parcours complets.
- Lot 8, boutique sur Mollie : fait (21 novembre 2026). Commandes de la boutique payées sur le compte Mollie de
  l'organisateur, sans commission Evoly, page de paiement de Mollie avec retour sur la page de la commande, webhook
  `/api/webhooks/mollie/boutique`, remboursements sur le paiement Mollie ; un paiement reçu sans commande à servir
  (réservation annulée, paiement remplacé après un changement du mode de remise) est remboursé en entier. Frais de la
  fiche d'une commande estimés d'après la grille de Mollie. Au déploiement : migrations `20261121120000_boutique` et
  `20261121120100_boutique_offres` (les cinq migrations de la branche `boutique` sont regroupées dans ces deux-là).
- Reversements aux lieux partenaires (décision ouverte) : en pause depuis le 18 novembre 2026 ; la part de chaque lieu
  reste due. À trancher quand Mollie aura répondu sur les transferts entre soldes Connect (activation par Mollie,
  accord de chaque lieu, 1 000 € par mois au plus), sinon virement bancaire par Evoly.
- Fait par le porteur le 18 novembre 2026 : applications Connect de production et de développement, clés dans le
  `.env` local, prélèvement SEPA activé, deuxième organisation Mollie de test reliée, achat de billet et offre Pro
  essayés en mode test. Connect pour plateformes en cours d'activation à la demande du support de Mollie. Reste avant
  la mise en ligne, fait le 23 novembre 2026 : variables Mollie de production dans le `.env` du serveur (clé live du
  profil Evoly Solutions, application Connect de production), adresse et numéro de TVA d'Evoly renseignés ; paiement
  live ouvert depuis la page Abonnement puis abandonné, retour correct.
- Lot 9, offre payante (RG-SUB-09, décidée le 23 novembre 2026) : fait. Une offre peut avoir un prix, payé une fois sur
  la page de Mollie, sans mandat ; elle remplace l'essai tant qu'elle court, ouvre le Pro jusqu'à sa fin, avec une
  facture, puis rien n'est prélevé ; remboursée si elle n'est plus disponible au paiement ; jamais pour l'offre
  Partenaire (docs/OFFRES.md). Au déploiement : migration `20261124090000_offre_payante`, puis dans Administration ›
  Offres : réserver l'offre de lancement (et l'offre fondateurs, si elle existe) au type « Association », en adaptant
  son bandeau ; créer l'offre des autres organisations : 3 mois, prix 1, toute nouvelle organisation, types
  Entreprise, Organisme public et Particulier.
- Compte Mollie d'Evoly en revue depuis le 18 novembre 2026 : l'examen attend le premier paiement d'un client qui reste
  sur le compte (docs/MOLLIE.md, « Vérification du compte d'Evoly ») ; virements des commissions en pause d'ici là.
- Questions à Mollie : responsabilité des remboursements (art. 7 des conditions Connect), modèle de la mention
  obligatoire (art. 8), réserve sur les comptes des organisateurs, frais de remboursement, de litige et de Connect.
  Réponses du 23 novembre 2026 (docs/MOLLIE.md) : associations de fait belges acceptées au cas par cas, sur documents ;
  les organisateurs reliés encaissent pendant l'examen du compte d'Evoly.

## Lots de novembre (décidés le 16 novembre 2026)

- Lot 1, bloquer une personne : fait. Onglet « Personnes bloquées » des commandes, « Bloquer cet acheteur » sur la
  fiche d'une commande, adresse et carte refusées avant le débit (revente et liste d'attente comprises), nom identique
  signalé (pastille « Signalé », notification). Au prochain déploiement : migration `20261116120000_personnes_bloquees`.
- Lot 2, remboursement à coût neutre : fait. Réglage par événement (« Remboursement intégral » ou « moins les
  frais »), valeur par défaut dans Paramètres, Paiements, figé sur la commande ; règle affichée sur la page de
  l'événement, dans le tunnel d'achat et l'e-mail de confirmation ; montant exact dans la demande. Au prochain
  déploiement : migration `20261116130000_remboursement_cout_neutre`.
- Lot 3, la boutique (sous-lots 3a à 3d), décidée le 17 novembre 2026, modèle de données validé par le fondateur le
  17 novembre 2026, validée par le porteur le 20 novembre 2026 et portée sur Mollie (lot 8 du passage à Mollie) ; au
  déploiement, migrations `20261121120000_boutique` et `20261121120100_boutique_offres` pour toute la boutique :
  - 3a, catalogue et écrans d'administration : fait. Entrée « Boutique » (Pro) avec les onglets Produits et Retrait et
    livraison ; fiche d'un produit (statut, informations, photos, options, stock et supplément de chaque variante) ;
    droit « Gérer la boutique ».
  - 3b, boutique publique avec retrait en main propre, paiement, e-mails, code QR de retrait : fait. Section
    « Boutique » sur la page de l'organisation, page produit, panier, paiement sans commission Evoly, page de la commande
    (code QR, reçu avec la TVA, rétractation de 14 jours, ouverte aussi au retrait sur place), onglet Commandes, fiche
    d'une commande (prête, remise, remboursement), scan des retraits ; conditions de vente complétées. Plus tard : les
    commandes de la boutique dans Finances (recette, exports), qui ne comptent aujourd'hui que les billets.
  - 3c, produits en option des événements, stock partagé : fait. Billetterie, Options : « Produit de la boutique » ;
    l'acheteur choisit la variante avec ses billets, retenue sur le stock de la boutique, retirée à l'événement.
  - 3d, livraison avec numéro de suivi : fait. Au paiement, retrait ou livraison (mode, adresse, frais ajoutés au total
    avec leur TVA) ; fiche d'une commande livrée : adresse, « Marquer expédiée » avec le transporteur, le numéro et le
    lien de suivi (e-mail à l'acheteur), livraison remboursable une fois ; rétractation ouverte jusqu'à 14 jours après
    la livraison estimée (expédition plus 7 jours).
- Lot 4, connexion avec Apple : fait côté code (origine de confiance `https://appleid.apple.com`, script du secret,
  procédure dans `docs/DEPLOIEMENT.md`) ; reste la configuration chez Apple et sur le serveur (ci-dessous).

## Refonte du tableau de bord

Arborescence, règles d'interface et ordre de mise en œuvre décidés le 28 octobre 2026 : voir `docs/ARBORESCENCE.md`.

- Fait : le socle (tableau, fenêtre, onglets en boutons, pastille), l'arborescence de l'événement puis de
  l'organisation, les tableaux page par page et l'accueil vivant, avec la refonte A3 de toutes les pages et du
  téléphone (6 et 7 novembre 2026, maquettes `UIUX/`, consignes dans `docs/INTERFACE.md`).
- L'archivage d'un événement n'existe pas encore : à créer pour Réglages, Avancé.

## Limites d'achat, lot 4 : compte acheteur obligatoire

Décidé le 27 octobre 2026 (les lots 1 à 3 sont en ligne : limites par acheteur, par tarif et en prévente, code promo de groupe, adresse normalisée, empreinte de la carte).

- Option par événement, réservée aux événements très demandés : « Compte obligatoire pour acheter ».
- Il n'existe pas encore de compte acheteur : à créer (connexion par lien magique envoyé par e-mail, sans mot de passe), distinct des comptes des organisateurs.
- Les limites par acheteur se comptent alors aussi par compte, en plus de l'adresse normalisée et de l'empreinte de la carte.
- Le compte rattache les commandes passées avec la même adresse normalisée.
- À trancher : place du compte dans le parcours d'achat (avant le choix des billets ou au paiement), et ce que le compte affiche (billets, revente, factures).

## Sécurité et exploitation

- Renouvellements Apple : le secret de la connexion avec Apple (`AUTH_APPLE_SECRET`) expire 180 jours après sa
  génération (date affichée par `ops/apple-client-secret.mjs`, à noter ici à chaque génération) ; le certificat Apple
  Wallet (`APPLE_PASS_CERT_PEM`) expire au bout d'un an (`openssl x509 -enddate -noout -in pass.pem`). Les renouveler
  un mois avant, puis `ops/deploy.sh`.
- picomatch : dès qu'une version corrige l'avis GHSA-fc5q-39xc-vjpf et a 14 jours, l'installer (dépendance indirecte,
  `pnpm-lock.yaml`) et retirer son exclusion de `pnpm audit` (`package.json`, `docs/SECURITE.md`).
- Arrêter les tâches planifiées de l'ancienne installation (adresse 51.75.16.245), qui appellent toutes les 5 minutes des adresses qui n'existent plus et exposent un secret dans les journaux de Caddy.
- Vérifier que ce secret n'est plus celui d'Evoly (`grep -c 'o5pwJ' .env` doit afficher 0), sinon le changer.
- Libérer de la place sur le disque du serveur (79 % le 26 octobre 2026) : `docker image prune -f` et `docker builder prune -f --filter until=72h`.

## Prospection

- Traiter les zips des réponses des prospects (positives, négatives, non livrées) et produire le CSV pour l'import des réponses de l'administration.

## Comptes et marque

- Vérification de la marque Google : « J'ai corrigé les problèmes », puis « Demander une nouvelle validation ».
- Connexion avec Apple : à configurer (`docs/DEPLOIEMENT.md`, « Connexion avec Apple ») : App ID, Services ID, clé
  .p8, secret généré par `ops/apple-client-secret.mjs`, domaine `evoly.me` et adresse `no-reply@evoly.me` déclarés
  pour les adresses masquées.
- Supprimer l'import d'essai du Loto dans « Réseaux de vente », « Historique des imports ».

## Parcours complets encore absents (voir `test.md`)

- Paiements par Mollie de bout en bout en mode test : panier payant, page de paiement et retour, refus de la carte,
  paiement sur place par carte, remboursement réel, webhooks, abonnement Pro, liaison complète d'un compte Mollie.
- Ambassadeurs (vente par le lien d'un ambassadeur, classement) et prévente (code, code épuisé, lien `?prevente=CODE`).

## Déjà fait (novembre 2026)

Déploiement du 7 novembre : refonte A3 du tableau de bord et du téléphone ; vitrine de l'organisateur, limites d'achat
et empreinte de la carte (migrations) ; node-forge 1.4.2, plus aucune faille connue dans les dépendances ; boutons et
formulaires sûrs avant le chargement du JavaScript (« Ouvrir le scanner », connexion du compte de paiement, connexion
avec Google ou Apple, « Retrouver mes billets », « Prévenez-moi »). Vérifié en ligne : santé, pages de l'app, du
scanner et du site vitrine, règle de sécurité des formulaires, tâches planifiées fermées sans leur secret.

## Déjà fait (octobre 2026)

Déploiement du 21 octobre (migrations, site vitrine, Geoapify, Google Ads et annonces vers `/start`) ; thème pro et
revue visuelle des écrans ; en-têtes et onglets uniformes ; offres commerciales en base et leur parcours complet ;
création rapide `/start`, son parcours complet et le rappel de l'événement sur la page de vérification ; page d'une
commande en onglets ; réglages d'un événement en deux colonnes.

## Décisions prises

- Avertissement de fin d'un Pro offert : 3 jours avant (comme la fin d'un essai).
- Pas d'offre pour les organisations créées avant sa mise en ligne (il n'y en a pas).

## Mesure

- Couverture des parcours : le paiement sur place (`PayAtVenue.tsx`) et l'import de prospects (`UploadForm.tsx`) sont
  testés mais absents de la mesure (scripts sans carte de correspondance, à vérifier) ; le parcours de la caméra du
  scanner lance son propre navigateur et n'est pas mesuré.
