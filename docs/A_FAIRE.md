# À faire

Points en attente, par ordre d'urgence. Les tests restants à écrire sont listés à part dans `test.md`.

## Production

- Google Ads : sous 48 heures, les conversions « Organisation créée » (principale) et « Inscription » (secondaire)
  doivent passer de « Inactive » à l'enregistrement ; dans deux ou trois semaines, rapport « Performances des éléments »
  de l'annonce (remplacer les titres classés « Faible »). Le titre « 3 mois de Pro offerts », s'il est encore dans
  l'annonce, est à retirer dès maintenant : le nouveau modèle est en ligne et le Pro n'est plus proposé (par
  exemple « Billetterie 100 % gratuite » ou « Ni abonnement ni commission », dans la limite de 30 caractères).
- Vente sur place : sans date de fermeture des ventes, la caisse refuse de vendre dès le début de l'événement
  (`checkCart` de `packages/core/src/cart.ts` ferme la vente à `startsAt`, et `apps/app/src/server/boxOffice.ts` passe
  par la même réservation). Un cercle qui vend à l'entrée pendant son TD en serait bloqué. À vérifier sur un
  événement de test, puis corriger (la caisse vend pendant l'événement) ou le dire dans l'écran de la caisse ; en
  attendant, les maquettes des pages par type d'événement conseillent de régler la fermeture après le début (relevé
  le 21 décembre 2026).

## Evoly gratuit, frais de service payés par l'acheteur

Décidé le 13 décembre 2026 : plus d'abonnement ni de commission, une seule formule gratuite, des frais de service de
0,49 € + 3 % (plafond 1,49 €) payés par l'acheteur. Les lots 1 à 5 sont codés le 13 décembre 2026 (calcul, achat,
organisateur, site vitrine et textes légaux, administration) et envoyés sur main le 14 décembre ; le site en ligne
affiche le nouveau modèle (vu de l'extérieur le 20 décembre 2026). Règles : `docs/CDC.md` (section 3) ; décisions,
valeurs par défaut et limites connues : `docs/FRAIS_DE_SERVICE.md`.

1. **Après le déploiement**, à faire par le porteur si ce n'est pas déjà fait (la migration
   `20261213110000_offres_commerciales_desactivees` a désactivé toutes les offres commerciales, dont l'offre payante
   à 1 € ; l'association qui l'a payée garde ses 3 mois, sans renouvellement) :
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

## Nouveau site vitrine et nouvelle charte : avant la mise en ligne

Demandé par le porteur le 19 décembre 2026, pendant les maquettes de la page d'accueil (`UIUX/page-accueil.html`) et
de la page Fonctionnalités (`UIUX/fonctionnalites.html`), validées le jour même. À faire avant de publier le nouveau
site :

1. **Référencement (SEO), au maximum** : la priorité du porteur. Veille complète le 20 décembre 2026, d'où le plan du
   site, les mots clés des 7 langues, la liste de contrôle pour le code et les outils de test : `docs/SEO.md`. Le
   même jour, le contrôle SEO (`apps/web/tools/seo.py`) a trouvé le lien hreflang « fr » faux sur les 54 versions
   traduites des pages intérieures, corrigé dans `apps/web/i18n.py` mais pas envoyé : le porteur ne touche plus au
   site actuel, qui va disparaître, et met tout l'effort sur le nouveau (20 décembre 2026) ; la correction est gardée
   pour le nouveau site. À faire par le porteur, guidé une étape à la fois (« Démarches du porteur » dans
   `docs/SEO.md`) : Search Console (propriété de domaine, sitemap, indexation redemandée pour les pages qui citent le
   prix, l'index gardant l'ancien tarif), Bing Webmaster Tools, Ahrefs Webmaster Tools, clés des API de Google dans le
   `.env`, volumes du Keyword Planner. Les deux points laissés à décider (le lien de l'accueil vers la page guide,
   quand une nouvelle organisation devient indexable) suivent les recommandations de `docs/SEO.md` : le porteur s'en
   remet à Claude, le 20 décembre 2026. Code du nouveau site, 22 décembre 2026 : la liste de contrôle est faite, sauf
   ce qui demande Lighthouse, html-validate et le validateur d'Adobe (état dans `docs/SEO.md`). À brancher dans
   `ops/deploy.sh` avec la publication du nouveau site : copier `apps/web/dist/sitemap.xml` avant la construction,
   puis, après la bascule, `python3 -I apps/web/tools/indexnow.py <copie> apps/web/dist/sitemap.xml || true`.
2. **Suivi complet des visiteurs**, une fois les pages finies : clics et parcours, pour comprendre les visiteurs et
   améliorer la conversion jusqu'à l'organisation créée (en plus des conversions Google Ads déjà en place). Outil et
   consentement à choisir dans le respect du RGPD. Pour la création rapide : chaque marche, de la barre touchée au
   premier billet vendu (chaque question, chaque « Plus tard », compte, création, publication), et des tests A/B avec
   un groupe témoin. Pour le porteur (20 décembre 2026), c'est un gros sujet, pas une idée parmi d'autres : le
   réfléchir à part avant de coder (marches suivies, outil et hébergement, consentement, tests). Premiers tests, contre
   leur absence : « Voir ma page » avant le compte et les trois lignes après le compte, gardés par le porteur après
   essai le 20 décembre 2026 ; neutres, ils partent. Veille faite le 21 décembre 2026 : rapport « Suivi des visiteurs
   et tests AB » et notes dans `marketing/` (hors du dépôt), avec les règles des deux premiers tests A/B, fixées
   d'avance. Choix du porteur le jour même :
   **PostHog** (région UE), une mesure sans cookie pour tous et la mesure complète après accord. Branché le jour même
   dans l'application (`docs/TRACKING.md`, RG-RGPD-04, RG-RGPD-05) : relais par Caddy sur `app.evoly.me/relais`,
   mode sans cookie sans accord, compte reconnu et sessions rejouées après accord (saisies et textes de l'espace
   organisateur masqués), huit étapes du parcours envoyées par le serveur, choix du bandeau redemandé (version 2).
   Google Analytics 4 et Google Ads restent tels quels (mode de consentement avancé). Reste : le compte PostHog du
   porteur et sa clé (« Comptes à créer » dans `docs/TRACKING.md`), la vérification en production, puis PostHog sur le
   nouveau site et dans le nouveau parcours de création (chaque marche, tests A/B évalués par le serveur). Nouveau
   site, 22 décembre 2026, sur sa branche : le bandeau, les textes et les réglages de l'app (`apps/web/tracking.js`),
   « Gérer les cookies » dans le pied, PostHog relayé sur `evoly.me/relais` ; à sa publication, ajouter
   `https://evoly.me` aux adresses autorisées du projet PostHog (cartes de clics du site).
3. **Les autres pages du site** : plan du site du 20 décembre 2026 (« Plan du site » dans `docs/SEO.md`), accepté
   par le porteur le jour même. Son choix pour les maquettes : un gabarit par type de page (le même cadre partout, un
   contenu propre à chaque type), en commençant par le guide et les tarifs (l'accueil et Fonctionnalités existent
   déjà). Maquettes du 21 décembre 2026 dans `UIUX/gabarits.html` : le guide en trois variantes, les tarifs en deux,
   puis une page de fonction, une par public, un comparatif et une page de texte. Son choix le jour même : le guide pas
   à pas et les tarifs « le 0 € » ; sa règle : les frais de l'acheteur et Mollie restent discrets (`docs/DECISIONS.md`).
   Les autres pages de chaque famille le jour même : vingt maquettes (`UIUX/page-*.html`, regroupées par famille dans
   `UIUX/gabarits.html`) ; avec le haut « en guide », les 27 pages sont validées par le porteur le soir même. Plus
   tard : les pages par type d'événement des autres langues, les
   nouveaux comparatifs (PassPass, Yurplan, Shotgun) et les outils gratuits. Code commencé le 22 décembre 2026
   (`apps/web`, sur sa branche, pas encore publié) : les 28 pages en français, conformes au pixel près
   (`docs/DECISIONS.md`), et les 17 pages des 6 autres langues, traduites par Claude le 22 décembre 2026 : chaque
   langue est à faire relire par une personne qui la parle avant la mise en ligne (`docs/SEO.md`), en partant des
   doutes des traducteurs (`apps/web/i18n/relecture.md`). Suivent le référencement, le suivi et `/start`. Seconde
   relecture par Claude le 23 décembre 2026 : 88 fautes corrigées, les six langues jugées publiables, 93 propositions
   de style à trancher (`apps/web/i18n/propositions.md`).
4. **La suite de la barre de création rapide** (« Créer mon événement ») : un parcours très efficace, avec le moins de
   clics possible jusqu'à l'événement créé, pour convertir au maximum. Quatre parcours proposés le 19 décembre 2026
   (`UIUX/creation-rapide.html`) ; le porteur garde le 2 (« Une question à la fois »). Deuxième tour le jour même
   (`UIUX/creation-rapide-tour-2.html`) : moins d'actions, « Plus tard », Google One Tap, relié à la page d'accueil
   par une animation, 26 propositions pour convertir plus. Son verdict le 20 décembre : toutes retenues, oui aux six
   décisions, intégré le jour même (détail dans `docs/DECISIONS.md`) ; après essai, il garde « Voir ma page » avant le
   compte et les trois lignes après le compte. Pour la production, dans cet ordre :
   - `/start` sous evoly.me (transition native entre les pages, prérendu par Chrome) : une page du site vitrine, qui
     appelle l'app (evoly.me et app.evoly.me sont le même site). Le cookie de session reste celui d'app.evoly.me,
     jamais posé sur tout evoly.me, où il partirait aussi vers `files.evoly.me` et les pages des organisateurs
     (RG-AUTH-10). La page d'accueil lit le brouillon (localStorage de la même origine). Fait le 22 décembre 2026
     sur la branche du nouveau site (lot 11) : `/start/` dans les 7 langues, construite par `apps/web/build.py` à
     partir de la maquette du parcours 2 et reliée à l'app (`apps/web/README.md`, « La création rapide »). La page
     d'accueil et `/start/` ont la même origine : l'en-tête `Supports-Loading-Mode`, prévu quand `/start` était dans
     l'app, n'est plus utile. `/start/` est préchargé depuis la barre et chaque « Créer mon événement » (lot 12 ; dans
     Chrome, la page elle-même, grâce à l'en-tête `No-Vary-Search` d'`ops/Caddyfile`). L'ancien `/start` de l'app
     mène à celui du site (lot 13), sauf pour un visiteur venu par le lien d'une offre commerciale en cours, qui garde
     l'ancien formulaire (`QuickStartForm`, `quickStartAction`) ; si les offres ne reviennent pas, le retirer avec ses
     textes et `e2e/promotions-admin.spec.ts` ; si elles reviennent, les porter dans le nouveau parcours.
     `e2e/quick-start.spec.ts` parcourt le nouveau `/start/`, servi par Playwright.
   - Google One Tap à l'étape du compte ; Google et Apple dans l'ordre de l'appareil ; sinon un code par e-mail, sans
     mot de passe (US-AUTH-07, RG-AUTH-09). Connexion faite dans l'app le 22 décembre 2026 sur la branche du nouveau
     site. À la publication, par le porteur : ajouter `https://evoly.me` aux origines JavaScript autorisées du client
     OAuth Google (console Google Cloud, « Identifiants »), sans quoi One Tap ne s'affiche pas.
   - « Voir ma page » avant le compte (la page de vente en brouillon) ; après le compte, les trois lignes qui se
     cochent, chacune quand l'étape est vraiment faite.
   - Le brouillon gardé sept jours sur l'appareil, « Reprendre » sur la page d'accueil, une croix qui le supprime ; il
     est aussi repris au rechargement et quand on retape le même événement, et effacé, avec la saisie gardée de la
     barre, à la création du compte.
   - Publier ne demande plus Mollie ; en ligne, la vente d'un événement payant s'ouvre quand Mollie accepte les
     paiements, billets « bientôt en vente » d'ici là (RG-EVT-02, RG-ONB-03). Les détails laissés à plus tard empêchent
     la publication (RG-ONB-06) ; création, détails et publication s'appellent depuis le site (`/api/start/*`). Fait
     le 22 décembre 2026 sur la branche du nouveau site, côté serveur puis dans la page (lot 11).
   - Le partage à la publication (story Instagram, deux légendes, code QR) et la notification de la première vente :
     faits le 22 décembre 2026 sur la branche du nouveau site (lot 12). Le rappel par e-mail sur demande (un seul,
     le lendemain à 18 h, annulable, désabonnement en un clic) : fait le même jour (lot 14, RG-ONB-07), sans étape
     sur le serveur (il part avec la tâche de la publication) ; son e-mail (modèle `start.mollie_reminder`) est à la
     nouvelle charte. La clé d'accès (WebAuthn) proposée après la publication aux comptes
     créés par un code : faite le même jour (lot 15, RG-AUTH-11). La page de connexion
     de l'app (`app.evoly.me/login`) propose aussi le code par e-mail et la clé d'accès, dans la page actuelle :
     fait le même jour (lot 16, RG-AUTH-12) ; sa refonte (session de l'appli) n'en change que l'habillage.
   - « Créez votre billetterie » sur la confirmation de commande (`UIUX/creation-rapide-tour-2-2.html`), et dans
     l'e-mail de commande si c'est permis dans ce type de message ; rien quand l'organisateur a retiré la mention
     d'Evoly (RG-BRD-03).
   - Plus tard : proposer d'abord les heures les plus choisies, quand il y aura des données.

   Le nouveau `/start/` lit ce que la barre envoie (`evenement`, `date`, `prix`, `couleur`). Les marches suivies et
   les premiers tests A/B (point 2) restent à brancher sur cette page. À demander à Mollie : l'accès aux
   liens clients (Client Links), qui préremplissent l'inscription chez Mollie ; leur documentation les réserve aux
   partenaires enregistrés et demande un jeton d'accès avancé.

5. **L'application** : passée à la nouvelle charte les 22 et 23 décembre 2026 (maquette `UIUX/appli-charte`,
   validée ; décisions et écarts dans `docs/DECISIONS.md`), nouveau logo compris, à sortir avec le reste de la charte.
   Restent : la connexion à retravailler (panneau A provisoire, sans toucher au reste), un essai sur un vrai
   téléphone, les fenêtres à 480 px de la maquette (540 et 680 aujourd'hui).
6. **Billets PDF et pass Wallet** : refaits dans la nouvelle charte le 22 décembre 2026 (maquette
   `UIUX/billets-wallet.html`, décisions et écarts dans `docs/DECISIONS.md`), à sortir avec le reste de la charte.
   Pass essayé sur un vrai iPhone le 22 décembre 2026. Reste : la carte Google Wallet vue sur un vrai Android (et
   l'état d'un billet désactivé sur sa face), leurs couleurs (`apps/app/src/server/ticketDesign/colors.ts`) reprises des jetons quand la
   charte sera dans le design system, et l'étiquetage des PDF pour les lecteurs d'écran (leur langue est déclarée ;
   obligation à vérifier).
7. **Kit d'installation de salle** (étiquettes de places, page test, guide de pose) : refait dans la nouvelle charte le
   22 décembre 2026 (maquette `UIUX/kit-de-salle.html`, décisions et écarts dans `docs/DECISIONS.md`), à sortir avec
   le reste de la charte ; l'aperçu de la page `etiquettes` est la première feuille du PDF, dessinée par le même code.
   Reste : un essai sur une vraie planche d'autocollants, en laser et en jet d'encre. La facture Pro n'est pas refaite :
   plus émise dans le modèle gratuit.
8. **Les e-mails dans la nouvelle charte** (validés le 22 décembre 2026, codés le jour même, `docs/DECISIONS.md`) :
   avant la sortie, un envoi réel dans Gmail sur iPhone en thème sombre, Outlook pour Windows et Apple Mail ; le jaune
   et les couleurs pâles d'un organisateur à confirmer sur un envoi réel ; les traductions à faire relire par des
   locuteurs natifs (dont « ZDU », l'abréviation allemande de la BCE). Restes connus :
   - le relevé de commissions part une dernière fois le 1er janvier 2027 dans l'ancien rendu (`mailStatement`, intouché
     d'ici là), puis la session de l'application retire ce chemin ;
   - les e-mails de l'ancien modèle sont supprimés (décision du porteur, 22 décembre 2026) : une future offre payante
     aura ses e-mails à refaire (dont le préavis de prélèvement), le parrainage en sommeil offre encore un mois de Pro
     sans effet et sans e-mail, et les reversements aux lieux, en pause, n'ont plus d'e-mail : le refaire (relevé et
     facture d'autofacturation, RG-LIEU-06 et 07) avant de les reprendre ;
   - clés d'accès : les deux e-mails partent avec la liste des clés de Compte > Sécurité (lot 18 du nouveau site) ; si
     « Se déconnecter des autres appareils » arrive (à décider, « Sécurité et exploitation »), le citer dans leur conseil.

## Le jour J : mise en ligne du nouveau site et de la nouvelle charte

Préparé les 22 et 23 décembre 2026 : le pas à pas du porteur, que Claude guide une étape à la fois. Tout sort ensemble,
depuis main, quand Claude y a placé la branche commune `nouvelle-charte` et le dit. Ce qui dure est dans
`docs/DEPLOIEMENT.md` (sections 7, 9 et 13, « Connexion avec Google ») ; ici, ce qui ne sert qu'une fois.

### Ce qui sort

- Le nouveau site vitrine (`apps/web`, 7 langues, référencement et mesure) et la création rapide `evoly.me/start/`.
- Toute l'application dans la nouvelle charte et avec le nouveau logo, dont la personnalisation de la billetterie par
  l'organisateur.
- Les billets PDF, les pass Apple Wallet et Google Wallet, le kit de salle.
- Les e-mails, dans le modèle C.
- Quatre migrations, seulement des ajouts : `20261222130000_creation_rapide_details`,
  `20261222180000_rappel_creation_rapide`, `20261222200000_cles_d_acces` et
  `20261223010000_personnalisation_billetterie` ; répétées le 23 décembre 2026 sur une copie remplie de la base, sans
  perte.
- Rien de nouveau sur le serveur : ni variable, ni tâche planifiée, ni service ; seul le Caddyfile du dépôt change (les
  adresses du site), et `ops/deploy.sh` le vérifie avant de recréer Caddy.

### Avant

#### Ce qui empêche de déployer

1. **Claude dit que main est prêt** : la branche commune y est placée et la garde complète est verte.
2. **Serveur**, en tant qu'evoly dans `/opt/evoly`, deux vérifications sans rien changer :
   1. la commande qui affiche les adresses sans secret (`docs/DEPLOIEMENT.md`, section 7 ; Claude la donne) ; la
      première ligne dit `NEXT_PUBLIC_SITE_URL : https://evoly.me` (déjà le cas le 23 décembre 2026). Seulement si elle
      dit `absent`, `vide` ou une autre adresse : `nano .env`, y mettre la ligne
      `NEXT_PUBLIC_SITE_URL="https://evoly.me"` (à la place de l'ancienne s'il y en a une), puis Ctrl+O, Entrée,
      Ctrl+X ;
   2. `df -h /` : au moins 5 Go libres dans la colonne « Avail » (l'image précédente est gardée ce jour-là).
3. **Le moment** : une heure creuse, sans événement d'un organisateur ni ouverture de ventes ce jour-là, et pas pendant
   une mise à jour principale de Google (`https://status.search.google.com`, lu le jour même). Prévoir une heure en
   tout.
4. **Votre feu vert**, en connaissant ce qui n'a pas pu être vérifié (dernière partie de cette section), en particulier
   les six autres langues, relues par Claude seulement.

#### Ce qui peut se faire après, sans rien casser

1. **Google**, l'origine `https://evoly.me` : elle ne sert qu'à l'invite One Tap de `/start/` ; sans elle, « Continuer
   avec Google » marche, l'invite ne paraît pas. Google compte de 5 minutes à quelques heures :
   1. ouvrir `https://console.cloud.google.com/apis/credentials` avec le compte Google qui gère la connexion d'Evoly ;
   2. en haut, choisir le projet d'Evoly ;
   3. sous « ID clients OAuth 2.0 », cliquer sur le client d'Evoly (son URI de redirection est
      `https://app.evoly.me/api/auth/callback/google`) ;
   4. sous « Origines JavaScript autorisées », cliquer « Ajouter un URI » et taper `https://evoly.me` ;
   5. cliquer « Enregistrer ».
2. **Moteurs de recherche** (`docs/SEO.md`, « Démarches du porteur », 1 à 3) : Search Console, Bing Webmaster Tools et
   Ahrefs Webmaster Tools. Dans la Search Console, la mesure de référence : « Performances », période « 3 derniers
   mois », « Exporter », « Télécharger au format CSV » ; garder le fichier.
3. **PostHog** : votre accord pour que Claude ajoute `https://evoly.me` aux adresses autorisées du projet (cartes de
   clics du site).

### Pendant, sur le serveur

En tant qu'evoly dans `/opt/evoly`, quand Claude dit que main est prêt, une seule commande à copier ; elle s'arrête
d'elle-même à la première étape qui échoue :

```
cd /opt/evoly && ops/backup.sh && git rev-parse --short HEAD | tee ~/version-precedente && docker tag evoly-app:latest evoly-app:precedente && cp -aT apps/web/dist ~/site-precedent && ops/deploy.sh && python3 -I apps/web/tools/indexnow.py ~/site-precedent/sitemap.xml apps/web/dist/sitemap.xml
```

Dans l'ordre :

1. la sauvegarde de la base (`ops/backup.sh`, quelques minutes) ;
2. de quoi revenir en arrière (`docs/DEPLOIEMENT.md`, section 9) : la version en ligne, notée dans
   `~/version-precedente` et affichée, l'image en ligne gardée sous le nom `evoly-app:precedente`, le site en ligne
   copié dans `~/site-precedent` ;
3. le déploiement (`ops/deploy.sh`), la durée d'un déploiement habituel plus une minute : il récupère main, construit le
   site (en ligne aussitôt), construit l'image de l'app (le plus long : pendant ce temps, la création rapide ne peut pas
   créer d'événement, l'ancienne app ne la connaît pas ; le porteur l'accepte, 23 décembre 2026), applique les quatre
   migrations, bascule sans coupure, puis vérifie et recrée Caddy (une ou deux secondes de coupure) ;
4. le signalement des pages changées aux moteurs (IndexNow).

Fin attendue : « Déployé sans coupure : Evoly répond. », puis « IndexNow : … pages signalées ». Toute autre fin
(« Caddyfile refusé », « La nouvelle version ne démarre pas », une erreur) : copier les dernières lignes à Claude, sans
rien relancer. Si le site a déjà changé, Claude dit s'il faut revenir en arrière.

### Après

1. **Dire à Claude « déployé »**. Il vérifie de l'extérieur : santé, toutes les pages du site et les anciennes adresses
   (`apps/web/tools/redirections.py`), en-têtes (cache, sécurité, CSP de l'app), relais de mesure, création rapide
   reliée à l'app, `app.evoly.me/start`, les pages de connexion et un billet de démonstration dans la nouvelle charte,
   une tâche planifiée à 401 sans secret, les webhooks Mollie (`GET` 405, `POST` sans identifiant 400) ; puis, avec
   votre accord, il règle PostHog.
2. **Sur votre iPhone**, ce que les tests ne peuvent pas faire (un quart d'heure), avec une adresse qui n'a pas encore
   de compte Evoly (par exemple un alias « +essai » de la vôtre) :
   1. evoly.me, « Créer mon événement » : créer un événement d'essai gratuit avec le code reçu par e-mail, le publier,
      accepter la clé d'accès ;
   2. l'e-mail du code et celui de la publication dans votre messagerie, aussi en thème sombre : lisibles, logo
      compris ;
   3. prendre une place pour cet événement : l'e-mail de commande, le billet PDF, puis « Ajouter à Apple Wallet » ;
   4. app.evoly.me : vous déconnecter, vous reconnecter par la clé (proposée en touchant le champ de l'adresse),
      parcourir l'événement et la barre du bas, puis ouvrir le scanner et scanner le billet d'essai ;
   5. supprimer le compte et l'organisation d'essai depuis leur fiche du back-office.
3. **Sur un ordinateur**, une fois l'origine Google ajoutée : dans Chrome, connecté à Google mais pas à Evoly, evoly.me,
   « Créer mon événement » ; à l'étape du compte, l'invite Google doit paraître (la fermer).
4. **Search Console** (`https://search.google.com/search-console`, propriété `evoly.me`) :
   1. « Sitemaps », taper `sitemap.xml` sous « Ajouter un sitemap », « Envoyer » ;
   2. « Inspection de l'URL » (barre du haut), coller `https://evoly.me/`, Entrée, « Demander une indexation » ;
   3. pareil pour `https://evoly.me/tarifs/` et `https://evoly.me/creer-une-billetterie-gratuite/`.
5. Les jours suivants, Search Console, « Pages » : « Introuvable (404) » ne monte pas (les anciennes adresses passent
   dans « Page avec redirection » : c'est normal).
6. Une semaine plus tard, si tout va bien : `docker image rm evoly-app:precedente`, `rm -r ~/site-precedent` et
   `rm ~/version-precedente`.

### Retour en arrière

Si quelque chose ne va pas et que Claude ne le corrige pas vite : `docs/DEPLOIEMENT.md`, section 9, « Revenir à la
version précédente », avec la version notée dans `~/version-precedente` (`cat ~/version-precedente`). La base reste
telle quelle (seulement des ajouts) ; les comptes, événements, clés et réglages de personnalisation créés entre-temps y
restent, et l'ancienne version les ignore.

### Ce qui n'a pas pu être vérifié avant la sortie

Vérifié avant la sortie : la garde complète, qui doit être verte (tests, couverture, parcours complets à l'ordinateur et
au téléphone), les écrans en captures à 1440 et 390 px, de jour et de nuit, et une relecture neuve de l'ensemble par
trois relecteurs. Pas vérifié :

- **Les vrais téléphones** : l'application et le site n'ont été vus que dans un navigateur à la taille d'un téléphone ;
  seul le pass Apple Wallet a été essayé sur un vrai iPhone (22 décembre 2026).
- **La carte Google Wallet**, jamais vue sur un vrai Android.
- **Les vraies messageries** : les e-mails sont vus dans leur aperçu et vérifiés par les tests, jamais reçus dans Gmail
  sur iPhone en thème sombre, Outlook pour Windows ni Apple Mail ; le jaune et les couleurs pâles d'un organisateur
  restent à voir sur un envoi réel.
- **Les six autres langues**, relues deux fois par Claude, jamais par des personnes qui les parlent.
- **La connexion** : le panneau A est provisoire, à retravailler sans toucher au reste (la nuit, le panneau a le fond de
  la page et le nuage de « + » s'arrête net sur son bord ; au téléphone, la connexion a le bandeau du panneau,
  l'inscription ne l'a pas).
- **Le kit de salle** sur une vraie planche d'autocollants, en laser et en jet d'encre.

## Finitions de la nouvelle charte

Relevées le 23 décembre 2026 par les trois relecteurs neufs et par le dernier contrôle à l'écran ; aucune n'empêche de
publier. Les bloquants et les constats importants de cette relecture sont corrigés.

- **Espace organisateur** : au téléphone, l'onglet actif d'un événement n'est pas amené à l'écran (Apparence, Vente,
  Jour J, Réglages) et les sous-onglets sont coupés net au bord ; « Retirer » décalé de 11 px dans l'Équipe ; à
  l'accueil, l'avis « reliez votre compte Mollie » et la première rangée d'« À faire » disent la même chose ; deux
  « Copier le lien » sur le Jour J ; feuille « Plus » du téléphone différente de la maquette.
- **Commande** : au téléphone, « · déjà entré » passe sur deux lignes dans le remboursement ; « Choisissez les billets »
  reste actif quand aucun billet n'est coché ; « Facultatif » sous le champ « Réponse à l'acheteur ».
- **Finances** : la page interroge encore Mollie à chaque visite, alors qu'elle n'en montre plus rien (lenteur inutile).
- **Billetterie publique** : aucune image de repli quand une photo ne se charge pas ; apostrophe droite dans les titres
  en Young Serif et en Big Shoulders ; le nom du lieu répété quand il est aussi l'adresse ; « Total payé : Gratuit »
  dans l'e-mail ; « Demander un remboursement » sur une commande gratuite, où il annule la place : ses mots sont à
  revoir dans les sept langues ; liens de 20 px de haut au téléphone.
- **Scanner et back-office** : viseur en noir pur ; « 1 présents » ; journal d'audit en codes anglais ; trois formats de
  date ; « ajoute ta première boîte d'envoi » tutoie.
- **Pas encore vus à l'écran** : une revente avec des annonces, une liste d'attente avec des inscrits, la fenêtre
  d'invitation de l'Équipe, une campagne envoyée, une commande de la boutique, un paiement refusé.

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

- Clés d'accès dans Compte > Sécurité : faites (lot 18 du nouveau site, RG-AUTH-13 : liste, retrait, un e-mail à
  chaque ajout et à chaque retrait, à la nouvelle charte).
- Compte > Sécurité, « Se déconnecter des autres appareils » (`revokeOtherSessions` de Better Auth) : retirer une clé
  d'accès ne ferme pas la session d'un intrus (30 jours, prolongée à chaque usage). Proposé par la relecture des
  e-mails des clés le 22 décembre 2026 ; s'il arrive, la session des e-mails l'ajoute au conseil de ces e-mails. À
  décider.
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

## Plus tard

- **Lettre d'information aux organisations** (demandée par le porteur le 21 décembre 2026) : un outil pour envoyer des
  nouvelles à tous les clients d'Evoly, les organisations, après un changement du produit ou simplement pour
  communiquer. Depuis le back-office : choix des destinataires (membres des organisations, par rôle), modèle tiré du
  nouveau gabarit des e-mails, aperçu et envoi d'essai, envoi par lots, désinscription en un clic, ouvertures et clics.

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
