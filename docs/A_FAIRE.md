# À faire

Points en attente, par ordre d'urgence. Les tests restants à écrire sont listés à part dans `test.md`.

## Production

- **Exemples datés du site** : le Bal des Lumières est au samedi 9 octobre 2027 depuis le 24 décembre 2026. Prochaines
  échéances, à déplacer un peu avant : la page « Bal de rhéto » (24 avril 2027), la page « Gala étudiant » (5 juin 2027), puis
  toutes les autres (9 octobre 2027). Méthode et règle des noms : `apps/web/i18n/exemples.md`.
- **Ne plus compter Evoly dans ses statistiques** (RG-RGPD-07), par le porteur, possible depuis la mise en ligne du
  26 décembre 2026 : ouvrir `https://evoly.me/?interne=oui` dans chaque navigateur de chaque appareil (téléphone, ordinateur),
  puis mettre l'étiquette « Test » aux comptes d'essai déjà créés (Administration › Comptes). Détail :
  `docs/TRACKING.md`, « Ne pas compter Evoly ».
- **Aperçu des liens de création**, par le porteur, depuis la mise en ligne du 26 décembre 2026 : un lien vers `evoly.me/start/`
  déjà partagé peut garder son ancien aperçu, sans image. Le faire relire une fois, avec son adresse exacte, par Facebook
  (developers.facebook.com/tools/debug) et par LinkedIn (linkedin.com/post-inspector).
- **Node 22 avant le 30 avril 2027** : il n'est plus maintenu après cette date (calendrier officiel de Node). Passer à Node 24
  ou 26 (maintenus jusqu'en avril 2028 et avril 2029), en mars 2027 au plus tard : l'image de l'app (`Dockerfile`), la CI
  (`node-version`) et `@types/node`, en une fois. npm vient avec l'image : le message « New major version of npm » du
  déploiement ne demande rien.
- **Google Ads** : aucune campagne payante lancée (le porteur, 24 décembre 2026). À la première : retirer d'abord le titre
  « 3 mois de Pro offerts » s'il est encore dans l'annonce (par exemple « Billetterie 100 % gratuite » ou « Ni abonnement ni
  commission », dans la limite de 30 caractères) ; l'origine et les conversions des comptes créés sur `evoly.me/start/`
  sont en ligne depuis le 28 décembre 2026 (RG-RGPD-08) ; sous 48 heures, les conversions « Organisation créée »
  (principale) et « Inscription » (secondaire) passent de « Inactive » à l'enregistrement ; après deux ou trois semaines,
  rapport « Performances des éléments », pour remplacer les titres classés « Faible ».
- **Enregistrements de visites** (PostHog) : le masquage est en ligne depuis le 28 décembre 2026 (RG-RGPD-04) ; reste à
  ouvrir un vrai enregistrement de `evoly.me/start/` et vérifier que l'événement, le jour, le lieu, le prix et l'adresse
  e-mail n'y sont plus lisibles ; et, connecté avec un mot de passe, que « Sécurité » dans le compte n'est jamais
  enregistrée.
- **E-mail de chaque nouveauté à l'équipe** (RG-ADM-05), en ligne depuis le 30 décembre 2026 : vérifier avec le porteur qu'il
  arrive au premier vrai compte créé, puis arrêter l'alerte PostHog « Du nouveau sur Evoly », qui redit la même chose une heure
  après (`docs/TRACKING.md`).
- **Lecture de la base de production depuis un poste** (RG-ADM-06), codée le 30 décembre 2026 : fermée tant que le porteur ne l'a
  pas ouverte lui-même sur le serveur (`docs/DEPLOIEMENT.md`, « Lire la base depuis un poste »).
- **Coupures du 29 décembre 2026, de 3 h 32 à 3 h 37** : neuf, de 3 à 32 secondes, l'app et le site ensemble, hors mise à jour,
  vues d'un seul poste pendant que Cloudflare répondait. Cause inconnue : lire le journal du serveur à cette heure-là. Rien ne
  surveille le site de l'extérieur, Healthchecks.io ne reçoit que les signaux des tâches du serveur : un service qui l'ouvre
  chaque minute depuis plusieurs pays dirait si une coupure est réelle, et depuis quand.
- **Vitesse du site pendant la sauvegarde d'OVH** : jamais mesurée seule, lancer `ops/mesure.sh` à son heure. Pendant une mise à
  jour, c'est fait : aucun ralentissement mesuré (`docs/DEPLOIEMENT.md`, « Mesurer le site pendant une mise à jour »).
  L'image construite par GitHub, étudiée le 29 décembre 2026, n'est donc pas faite ; y revenir seulement si les pages
  ralentissent.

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
   - « Vous organisez aussi ? » sur la confirmation de commande (`UIUX/creation-rapide-tour-2-2.html`) : fait le
     28 décembre 2026 (RG-BRD-08), avec des liens étiquetés aussi dans l'e-mail des billets, les pass et la mention ; rien
     quand l'organisateur a retiré la mention d'Evoly (RG-BRD-03). En ligne depuis le même soir ; à regarder fin janvier 2027 :
     Administration › Acquisition › « Venues des billets » ; sans une organisation pour mille commandes, revoir la place
     ou les mots de la carte.
   - Plus tard : proposer d'abord les heures les plus choisies, quand il y aura des données.

   Le nouveau `/start/` lit ce que la barre envoie (`evenement`, `date`, `prix`, `couleur`). Les marches suivies et
   les premiers tests A/B (point 2) restent à brancher sur cette page. À demander à Mollie : l'accès aux
   liens clients (Client Links), qui préremplissent l'inscription chez Mollie ; leur documentation les réserve aux
   partenaires enregistrés et demande un jeton d'accès avancé.

5. **L'application** : passée à la nouvelle charte les 22 et 23 décembre 2026 (maquette `UIUX/appli-charte`,
   validée ; décisions et écarts dans `docs/DECISIONS.md`), nouveau logo compris, à sortir avec le reste de la charte.
   Le panneau de la connexion, provisoire, est remplacé par l'éventail de billets le 23 décembre (`UIUX/connexion`).
   Restent : un essai sur un vrai téléphone, les fenêtres à 480 px de la maquette (540 et 680 aujourd'hui).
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

## Après la sortie de la nouvelle charte

En ligne le 23 décembre 2026 à 9 h 07 : le nouveau site (`apps/web`, 7 langues) et la création rapide
`evoly.me/start/`, toute l'application, les billets PDF, les pass, le kit de salle et les e-mails. Vérifié de
l'extérieur juste après : les 130 pages, les anciennes adresses, la création rapide reliée à l'application, la mesure,
les webhooks. Le pas à pas suivi est dans l'historique de ce fichier (commit 3957667) ; ce qui dure est dans
`docs/DEPLOIEMENT.md`.

**Par le porteur**

1. **Search Console** : sitemap envoyé et indexation demandée le 23 décembre 2026 pour `https://evoly.me/`,
   `https://evoly.me/tarifs/` et `https://evoly.me/creer-une-billetterie-gratuite/`. Les jours suivants, « Pages » :
   « Introuvable (404) » ne monte pas. Bing est prévenu à chaque sortie par IndexNow ; son compte
   (Bing Webmaster Tools, « Importer » depuis la Search Console) et celui d'Ahrefs servent aux statistiques.
2. **Google** : fait le 23 décembre 2026. L'origine `https://evoly.me` est acceptée par Google (vérifié en ligne) : l'invite
   One Tap de `/start/` peut paraître.
3. **Apple** : fait le 23 décembre 2026. « Continuer avec Apple » est en ligne et la page d'Apple s'ouvre au nom d'Evoly ;
   une vraie connexion jusqu'au bout reste à essayer.
4. **Sur un vrai iPhone** : créer un événement gratuit depuis evoly.me jusqu'à la publication et la clé d'accès, l'e-mail
   du code et celui de la commande (aussi en thème sombre), le billet et le pass, le scanner ; puis supprimer
   l'organisation d'essai depuis sa fiche du back-office.
5. **Une semaine plus tard**, si tout va bien, sur le serveur : `docker image rm evoly-app:precedente`,
   `rm -r ~/site-precedent` et `rm ~/version-precedente`.

**Demandé par le porteur**

- **La France d'abord, tous les organisateurs** (28 décembre 2026) : fait dans l'application, sur la page de création rapide et dans
  la documentation (`docs/DECISIONS.md`). Reste, à décider avec lui :
  1. **Le monde d'exemple** du site (Bal des Lumières, Cercle de droit, Dinant, asbl) : un événement et des lieux français, des
     organisateurs variés, dans les 7 langues (`apps/web/i18n/exemples.md`). Le porteur a choisi le concert, sur trois maquettes, le
     30 décembre 2026 : à poser sur toutes les pages, puis à lui montrer avant la mise en ligne. Aucun nom d'un vrai organisateur :
     « Les Nuits du Parc » est presque celui d'un événement de l'Ain. Faits : l'écran de connexion et les images de partage le 28
     décembre 2026 (`loginTickets`), le guide et la page Associations le 29 (`docs/DECISIONS.md`). Restent l'accueil, dont l'éventail
     (section Wallet) n'est plus le même que celui de la connexion, les fonctionnalités, les tarifs, les pages de fonction et les
     comparatifs ; l'aide et À propos nomment encore la Belgique avant la France dans la liste des pays.
  2. **Une page par type d'organisateur** : trois pages en français sont écrites depuis le 29 décembre 2026, « Concerts et spectacles »
     et les guides « Organiser un concert » et « Organiser un tournoi » (`docs/DECISIONS.md`), acceptées par le porteur le 30. Restent
     les bars et les clubs, et l'événement sportif, si leurs mots sont cherchés (`docs/SEO.md`, « Pages par type
     d'événement »).
  3. **Ce que demandent les salles et les spectacles en France** : le numéro de licence et la raison sociale sont en ligne
     depuis le 28 décembre 2026 (RG-ORG-09, RG-EVT-17) ; les pass Wallet restent à voir sur un vrai téléphone. Restent l'export
     pour SIBIL (`docs/COMPATIBILITE_RESEAUX.md`), le dossier technique que l'organisateur joint à sa déclaration aux impôts
     (BOFiP, BOI-TVA-DECLA-20-30-20-30, § 270) et la déclaration demandée aux éditeurs de billetterie (§ 340 ; à trancher : un
     billet PDF compte-t-il comme un billet papier ?). Le guide « Organiser un concert » dit à l'organisateur de signaler sa
     billetterie aux impôts : une fois en ligne, il fera demander ce dossier.
  4. **Les frais de Mollie estimés** pour un remboursement « moins les frais » (RG-REF-10) suivent la grille belge, 1,8 % + 0,25 € ;
     en France, une carte CB de particulier coûte 1,2 % + 0,25 € (mollie.com/fr/pricing, lu le 28 décembre 2026). Prendre la grille
     du pays du compte (`packages/core/src/bankFees.ts`).
  5. **La création rapide écrit les prix en euros**, même pour un organisateur suisse ou britannique, dont l'événement naît en francs
     suisses ou en livres : montrer sa devise, avant de démarcher ces deux pays.
- **Relancer les événements jamais publiés** (26 décembre 2026) : un e-mail à qui a créé un événement et l'a laissé en brouillon,
  quelques heures après, puis quelques jours après. Aujourd'hui, rien ne part : le seul rappel existant concerne Mollie, après la
  publication et à la demande de la personne (RG-ONB-07).
  - À proposer : un premier e-mail 3 à 4 heures après la dernière modification, en journée ; un second 2 à 3 jours après ; puis
    plus rien. Tout s'arrête dès que l'événement est publié, supprimé ou passé, ou que la personne se désinscrit.
  - Le message : le nom de l'événement, ce qui manque encore (les mêmes conditions que « Avant de publier », RG-EVT-02), un seul
    bouton qui ouvre l'événement, et l'invitation à répondre si quelque chose bloque. Un seul e-mail par personne, même avec
    plusieurs brouillons. Modèle C des e-mails, 7 langues, lien de désinscription.
  - Jamais aux comptes d'essai. À mesurer : combien reviennent, combien publient.
- **« Remettre en brouillon »** (proposé le 26 décembre 2026, à décider) : tant que rien n'est vendu ni réservé, pour qui a
  publié trop tôt. Aujourd'hui, un événement publié se met en pause ou s'annule, mais ne redevient pas un brouillon.

**Jamais vérifié** : les vrais téléphones (seul le pass Apple Wallet l'a été, le 22 décembre 2026 ; à rouvrir, car il est signé
sans bibliothèque depuis le 29, `apps/app/src/server/wallet/signature.ts`), la carte Google Wallet sur un vrai Android, les vraies
messageries (Gmail sur iPhone en thème sombre, Outlook pour Windows, Apple Mail), les six autres
langues par des personnes qui les parlent, le kit de salle sur une vraie planche d'autocollants, la connexion sur un
vrai iPhone clavier ouvert (Safari peut remonter la page et cacher le bandeau des billets pendant la frappe), la carte
des cookies avec un lecteur d'écran, sur un vrai iPad, sur Firefox et dans les navigateurs d'Instagram et de LinkedIn.

Les finitions relevées le 23 décembre 2026 sont faites (`docs/DECISIONS.md`, « Les finitions de la nouvelle charte »).

Les blocages avant « Publier », relevés le 26 décembre 2026 en rejouant le parcours au téléphone, sont corrigés (RG-ONB-08,
RG-EVT-13 à 15 ; `docs/DECISIONS.md`, « Publier un événement, puis le personnaliser »).

Les quatre défauts de la création au téléphone, relevés dans la nuit du 28 au 29 décembre 2026, sont corrigés et en ligne depuis
le 29 (RG-EVT-01, RG-EVT-03, RG-EVT-18 ; `docs/DECISIONS.md`, « créer un événement au téléphone, quatre corrections »). En les
essayant sur un iPhone simulé, deux autres points sont apparus, à décider avec le porteur :

- **L'iPhone agrandit la page dès qu'on touche un champ** de l'espace organisateur : Safari le fait sous 16 px, et ces champs
  sont en 15 px (`--field-text`, `packages/ui/src/styles/tokens.css`). Les passer à 16 px au téléphone ; les pages des
  acheteurs y sont déjà.
- **Une date de fin enregistrée ne s'enlève pas sur iPhone** : « Réinitialiser » y remet la date d'avant. Ajouter de quoi
  vider une date facultative.

Relevés la même nuit en dessinant une maquette, retrouvés dans le code, pas encore corrigés :

- **L'image de partage d'un événement ou d'une organisation** est restée à l'ancienne charte (`apps/app/src/app/api/og/`). C'est
  elle que voit chaque personne à qui un organisateur envoie son lien. À dessiner d'abord, il n'y a pas de maquette.
- **Le téléphone dessiné en haut de l'accueil**, dans Safari : l'heure est rognée et la batterie disparaît (`.status`,
  `apps/web/sources/styles/base.css` : des colonnes en `rem` dans un bloc réduit par `zoom`). De même dans « Voir ma page » et
  dans tous les écrans dessinés du site, les nouvelles pages comprises : les lignes s'y écartent et passent à deux lignes. Mesuré
  le 29 décembre 2026 : Safari ne réduit ni `gap`, ni les colonnes et rangées de grille, ni `transform` et `translate` quand ils
  sont en `rem` ; en `px`, ou par une propriété déclarée `@property` de type `<length>`, il les réduit. Essayé sur une copie de
  l'accueil : une propriété `--rem` déclarée ainsi (1 rem), les espacements `--s-1` à `--s-10` aussi, et `calc(3 * var(--rem))` à la
  place de `3rem` dans ces règles ; tout est juste sur l'iPhone simulé, et Chrome ne change pas d'un pixel. À faire avec le nouvel
  exemple français, qui redessine les mêmes écrans (« La France d'abord »).
- **« Comment ça marche »**, sur l'accueil : en pause depuis le 29 décembre 2026. Le porteur préfère garder la section actuelle,
  simple et efficace ; trois pistes dessinées restent de côté, avec une page de vente d'exemple. Rien ne se code sans sa demande.

Relevés le 29 décembre 2026 en vérifiant les guides « Organiser », retrouvés dans le code, pas encore corrigés :

- **Un changement de date, d'heure ou de lieu n'envoie aucun e-mail aux acheteurs** (RG-EVT-05) : seule une ligne du journal est
  écrite (`apps/app/src/server/events.ts`, `event.major_change`). L'aide du site promet pourtant cet e-mail dans les 7 langues, et
  `docs/TRACABILITE.md` dit la règle faite. Le remboursement demandé pendant 14 jours, lui, marche. D'ici là, les nouvelles pages
  disent à l'organisateur d'écrire lui-même à ses acheteurs.
- **Un événement dupliqué ne reprend ni les questions, ni les options, ni le plan de salle** (RG-EVT-07 et l'aide disent les questions
  copiées), et ses paliers de prix gardent leurs anciennes dates.
- **Un billet offert sur un tarif à places numérotées n'a pas de place** (`apps/app/src/server/complimentary.ts`), et rien ne retire
  un siège de la vente.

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
- Lot 5, finances : fait. Lien vers le solde et les versements, chez Mollie, rétrofacturations copiées comme litiges, versement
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
- Renouvellements Apple : le secret de la connexion avec Apple (`AUTH_APPLE_SECRET`) expire **le 21 juin 2027** (180 jours
  après sa génération ; date à noter ici à chaque fois) : le refaire début juin (`docs/DEPLOIEMENT.md`, « Connexion avec
  Apple ») ; le certificat Apple Wallet (`APPLE_PASS_CERT_PEM`) expire au bout d'un an
  (`openssl x509 -enddate -noout -in pass.pem`). Les renouveler un mois avant, puis `ops/deploy.sh`.
- **Un seul certificat pour toutes les adresses d'organisateur** : prêt le 24 décembre 2026, pas encore en place. Aujourd'hui
  chaque nouvelle adresse (`club.evoly.me`, `gala.evoly.me`) demande le sien, et
  [Let's Encrypt](https://letsencrypt.org/docs/rate-limits/) en délivre 50 au plus par semaine pour tout `evoly.me` ;
  au-delà, ZeroSSL prend le relais, ce qui n'a jamais servi. Essayé en entier ce jour-là sur une copie du serveur, avec un faux
  OVH et une fausse autorité : mise en place, pannes, retour en arrière. Par le porteur, avant une grosse semaine de
  prospection : créer le jeton OVH, puis `ops/certificat.sh` (`docs/DEPLOIEMENT.md`, « Un seul certificat pour toutes les
  adresses »).
- picomatch : dès qu'une version corrige l'avis GHSA-fc5q-39xc-vjpf et a 14 jours, l'installer (dépendance indirecte,
  `pnpm-lock.yaml`) et retirer son exclusion de `pnpm audit` (`package.json`, `docs/SECURITE.md`).
- Libérer de la place sur le disque du serveur (79 % le 26 octobre 2026) : `docker image prune -f` et `docker builder prune -f --filter until=72h`.

## Prospection

- Traiter les zips des réponses des prospects (positives, négatives, non livrées) et produire le CSV pour l'import des réponses de l'administration.
- **Billetteries prêtes à accepter** (demandées par le porteur le 26 décembre 2026) : Evoly prépare la billetterie d'un
  événement déjà annoncé ailleurs et l'envoie à son organisateur, qui n'a plus qu'à cliquer sur « Accepter » pour l'avoir.
  - Avant cet accord, rien n'est en ligne : la page ne s'ouvre que par le lien reçu, ne vend rien, n'apparaît pas dans
    Google et dit qu'Evoly l'a préparée. Sinon, Evoly vendrait au nom de quelqu'un qui n'a rien demandé.
  - Préparée avec ce que l'organisateur a déjà rendu public (nom, date, lieu, prix), sans son affiche ni son logo.
  - « Accepter » vérifie l'adresse par le code de connexion, fait accepter les conditions, puis crée l'organisation et
    l'événement en brouillon : il reste à relire, à relier les paiements et à publier (RG-EVT-02). « Ce n'est pas mon
    événement » efface tout ; sans réponse, le lien expire et tout s'efface aussi.
  - Déjà là : la création rapide fait un brouillon à partir d'un nom, d'une date, d'un lieu et d'un prix, et l'outil de
    prospection envoie les e-mails. Manquent la fiche préparée, la page reçue et son bouton.
  - Pour essayer avec trois organisateurs sans rien coder : préparer leur événement en brouillon par la création rapide,
    dans une organisation à part pour chacun (« Une autre organisation », jamais au nom du club : elle a aussitôt une page
    publique, et une invitation ouvre toute l'organisation), leur envoyer son lien d'aperçu (RG-EVT-03), puis les inviter
    dans l'équipe (US-ORG-02, invitation à accepter dans les 48 heures) et leur transférer la propriété (US-ORG-05).
  - Maquette d'abord (l'e-mail et la page reçue), règles à écrire dans le CDC. À mesurer : combien acceptent, combien
    publient.

## Comptes et marque

- **Réseaux sociaux** : images faites et choisies le 24 décembre 2026 (`social-networks/README.md`) ; les deux profils sont à
  jour, relus en ligne le même jour (photo, textes, lien d'Instagram), et les six publications de l'éventail sont sur
  Instagram, dans l'ordre prévu ; bannière LinkedIn posée (le porteur, 25 décembre). À faire par le porteur, sur Instagram, la
  page LinkedIn et son profil : une astuce par semaine (« 52 week-ends en 2027. Il en reste 23. », refaite pour la France le
  28 décembre, est prête, à publier avant le 8 janvier, `social-networks/publications/2026-12-dates-2027`) ; et sur LinkedIn, la
  première phrase de « À propos » à recopier (`social-networks/profils/textes.md`), puis, entre deux astuces,
  les publications de lancement (`social-networks/publications/2026-12-lancement`). Les
  formats de Facebook restent à relever si une page est ouverte.
- **Ancien logo sur la page de connexion de Google** : la marque est validée (la page de Google nomme « Evoly » et montre un
  logo, vu en ligne le 24 décembre 2026), mais c'est encore le logo d'avant la nouvelle charte. À changer par le porteur
  dans la console Google Cloud, page [Branding](https://console.developers.google.com/auth/branding), « App logo », avec
  `UIUX/logos/final/icones/evoly-icone-1024.png` ; puis « Verify Branding » (souvent quelques minutes, deux ou trois jours
  ouvrés si Google regarde à la main) et « Publish branding » dans les 7 jours
  ([aide de Google](https://support.google.com/cloud/answer/15549049)). Regarder au passage là où l'ancien logo a pu
  rester hors du site : application Connect chez Mollie, Google Ads, réseaux sociaux.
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
- **Notifications par Wallet** (demandées par le porteur le 25 décembre 2026) : prévenir les participants sur l'écran de leur
  téléphone, sans application, par le billet qu'ils ont mis dans Apple Wallet ou Google Wallet. Aujourd'hui, le pass se met à
  jour seul quand l'heure ou la salle change (RG-POST-04), mais sans rien annoncer.
  - Deux usages : l'annonce automatique d'un changement (date, heure, lieu, ouverture des portes, annulation), et un message
    court écrit par l'organisateur (« Les portes ouvrent à 20 h 30 »), avec un aperçu avant l'envoi.
  - Côté Apple, un `changeMessage` sur les champs concernés, et un champ « Message de l'organisateur » ; côté Google, un message
    `TEXT_AND_NOTIFY`, [trois au plus par billet et par jour](https://developers.google.com/wallet/tickets/events/use-cases/trigger-push-notifications).
  - Des informations sur l'événement seulement, jamais de publicité. À relire avant de coder : les règles d'Apple pour les pass.
  - Seuls ceux qui ont ajouté leur billet au Wallet le reçoivent : l'e-mail reste envoyé à tous, et l'écran dit combien de
    personnes seront touchées.
  - Maquette d'abord ; règles à écrire dans le CDC ; à la sortie, changer « Evoly n'envoie pas de notification sur le téléphone »
    dans `social-networks/README.md` et le dire sur le site.
- **Le petit billet dans la charte graphique** (demandé par le porteur le 25 décembre 2026, « j'adore de fou ») : le personnage rose
  des premières vidéos. À dessiner avec lui : ses proportions, ses expressions, où il parle et où il n'apparaît jamais (il n'est pas
  le logo).
- **Bracelets tissés, à commander depuis l'espace de l'organisateur** (demandés par le porteur le 23 décembre 2026) :
  l'organisateur personnalise ses bracelets d'entrée et les commande sans quitter Evoly. Le design est celui de la
  piste 1 de la connexion, qu'il « adore » : à reprendre tel quel (`UIUX/connexion/bracelet.html`, tissage dans
  `panneaux.js`). Nom, date et couleur de l'événement déjà remplis, couleurs au choix, aperçu tissé en direct, nombre
  proposé d'après les billets vendus.
  - Fournisseur cité par le porteur, à comparer à d'autres :
    [PDC, bracelets tissés](https://fr.pdc-big.be/bracelets-personnalises-tisses-woosl-00-pdg-i-be). Lu sur ses pages le
    23 décembre 2026 : 15 × 350 mm, fermeture coulissante en plastique ; 8 couleurs sans dégradé, fichier JPG ou PNG
    à 300 ou 600 ppp (2 Mo), qu'Evoly peut donc produire ; 300 pièces au moins ; environ 0,48 € HT pièce à 300 et
    0,29 € à 1 000 (prix compris comme ceux d'une boîte de 100, à confirmer), plus 40 € de frais techniques ; plus de
    10 jours ; compte revendeur gratuit, livraison directe au client sans la marque du fournisseur ; commande en ligne
    livrée en Belgique seulement ; aucune API annoncée ; pas de reprise.
  - À décider avant de coder : la marge, la facture et la TVA (Evoly vendrait un objet), les petites quantités (300,
    c'est trop pour beaucoup de petites soirées), les 13 pays, la façon dont la commande part chez le fournisseur.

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
