# Réseaux sociaux

Les images et les textes d'Evoly pour Instagram, LinkedIn et Facebook. Le porteur publie lui-même ; Claude
prépare les images, les légendes et leur ordre. Quatre pistes dessinées le 24 décembre 2026 servent d'exemples pour la
suite : **l'éventail** est retenu pour le profil, les trois autres sont gardées pour les prochaines publications.

| Dossier         | Contenu                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------- |
| `pistes/`       | Les quatre pistes : six publications et une bannière LinkedIn chacune (`scenes.js`, `images/`)     |
| `profils/`      | Photo de profil, bannière LinkedIn et textes des deux comptes, prêts à mettre en ligne             |
| `publications/` | Ce qui est publié ou prêt à l'être : un dossier par publication, ses légendes et son ordre         |
| `reserve/`      | Des publications finies, mises de côté pour une semaine sans idée                                  |
| `outils/`       | De quoi refaire ou créer une image avec les vrais objets du produit (billets, téléphones, cartes…) |

Comptes : [@evoly.me](https://www.instagram.com/evoly.me/) sur Instagram et
[evoly-tickets](https://www.linkedin.com/company/evoly-tickets/) sur LinkedIn.

## Les quatre pistes

| Piste                  | Une image                                                       | À prendre pour                                                           |
| ---------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1. L'éventail          | Titre au milieu, billets aux couleurs d'événement coupés en bas | Le profil, une fonction, une nouveauté : on voit tout de suite un billet |
| 2. Le compte à rebours | « J-30 » en géant sur un aplat de couleur, un objet du produit  | Un conseil daté, une série d'une image par semaine                       |
| 3. Le gros plan        | Un morceau du produit agrandi, une phrase dessous               | Montrer un écran précis, une amélioration                                |
| 4. L'anneau            | Le logo en géant, les billets passent dans sa fente             | Une annonce, un moment où Evoly doit être reconnu d'un coup d'œil        |

Une même série garde une seule piste. Sur LinkedIn, où chaque publication est vue seule, elles peuvent alterner.

## Faire une publication

1. Choisir le sujet et le fait à montrer. Il doit être vrai aujourd'hui : le site en ligne ou `docs/CDC.md` le prouve.
2. Créer `publications/AAAA-MM-sujet/scenes.js` avec un des modèles (`outils/modeles.js`) et des objets
   (`outils/objets.js`). Par exemple :

   ```js
   window.SCENES = {
     "liste-d-attente": eventail(
       "La liste d’attente<br>se gère seule.",
       pose(billet(EV.bal, 2.6), 540, 560, -4),
     ),
   };
   ```

3. Dessiner : `node social-networks/outils/rendre.cjs social-networks/publications/AAAA-MM-sujet`. L'outil construit le
   site, prend ses vrais composants et signale un titre trop long, un texte coupé ou trop près du bord. Une ligne de titre
   tient environ 18 signes dans l'éventail et l'anneau, 25 dans le compte à rebours, 28 dans le gros plan.
4. Regarder l'image en grand, puis à la taille de la grille d'un profil (130 px de large) : le titre doit s'y lire.
5. Faire relire par un relecteur neuf (skill desaign) avant de montrer : c'est lui qui a trouvé, le 24 décembre, qu'un
   billet d'exemple portait le nom d'un vrai cercle (`pistes/relecture.md`).
6. Écrire `legendes.md` : la légende, le texte de remplacement de l'image, les comptes et l'ordre.
7. Envoyer les images au porteur, qui choisit et publie. Noter ensuite la date de publication dans `legendes.md`.

## L'astuce de la semaine

Demandée par le porteur le 25 décembre 2026 : chaque semaine, un conseil utile et vrai pour mieux organiser un événement, sans mettre
la billetterie en avant, avec un clin d'œil à Evoly à la fin. Un carrousel sur Instagram, le même en PDF sur la page LinkedIn et sur
son profil. Une semaine à la fois, pour suivre l'actualité. Une publication finie mais mise de côté attend dans `reserve/` : elle sort
quand il n'y a pas de meilleure idée, source relue avant.

1. **Chercher l'actualité.** Ce qui change ou approche pour un organisateur en France d'abord (décision du porteur,
   28 décembre 2026), puis dans les autres pays d'Evoly : sites officiels (service-public.gouv.fr, ministères de la Culture et des
   Sports, Sacem, fédérations, préfectures et communes), puis la presse nationale, régionale et du spectacle. Relever la date de
   chaque page. S'adresser à tous les organisateurs, d'un club de sport à une salle, jamais aux seuls cercles étudiants.
2. **Choisir un seul sujet**, celui qui sert le plus aux organisateurs dans les six à huit semaines qui viennent. Préférer un sujet
   concret et vivant (une date, une file, une ambiance, des ventes) à une règle administrative : la musique d'une salle louée, juste
   et utile, a été mise de côté par le porteur le 25 décembre 2026. S'il faut une liste générale pour le raconter, c'est un autre sujet.
3. **Lire la source en entier**, questions fréquentes et exceptions comprises. Écrire d'abord le tableau « Ce que dit la source » de
   `legendes.md` : une ligne par affirmation. Une phrase sans ligne ne s'écrit pas. Un calcul se fait par un script, puis par un second
   relecteur à qui le résultat n'est pas donné.
4. **Écrire les images** : le problème sur la première, une idée par image, la date limite ou le geste à faire avant la fin, Evoly sur
   la dernière seulement, avec une phrase liée au sujet. Cinq ou six images, source en petit, invitation à vérifier son cas.
5. **Dessiner** avec `outils/carrousel.js` : `conseil`, `fiche`, `rangees`, `cases`, `jours`, `annee`, `comptes`,
   `semaine`, `dates`, `mois`, `clinDOeil`. Un objet tiré du sujet, et un code
   couleur qui tient d'une image à l'autre, toujours doublé par des mots. Puis :

   ```bash
   node social-networks/outils/rendre.cjs social-networks/publications/AAAA-MM-sujet sujet --pdf sujet --titre "Titre du document"
   ```

   L'outil signale un texte de moins de 44 px (16 px au téléphone). Regarder la première image à 130 px de large.

6. **Écrire les trois textes** dans `legendes.md`, courts : 90 mots au plus pour Instagram et la page LinkedIn, 120 pour le profil. Le
   porteur ne lit pas un long texte, et les détails restent dans les images. Y mettre l'accroche, trois gestes, la source, une vraie
   question, puis le clin d'œil. Instagram : « lien dans notre profil », aucun mot-dièse. Page LinkedIn : le lien de création avec sa
   source. Profil du porteur : à la première personne, sans lien, sans anecdote inventée ni autre entreprise ; il lit la source avant
   de publier.
7. **Faire relire deux fois**, par des relecteurs neufs : le dessin (skill desaign et charte, taille réelle et téléphone), puis chaque
   phrase contre la source. Corriger les bloquants, puis rendre à nouveau.
8. **Mettre à jour sa page privée** « Social network : l'astuce de la semaine », la même chaque semaine :
   `node social-networks/outils/page.cjs social-networks/publications/AAAA-MM-sujet <dossier de sortie>`, puis publier ce dossier à la place du
   précédent. La vérifier à 390 px de large, en clair et en sombre. La section « Pour la suite » de `legendes.md` y montre deux sujets à
   venir, en première image seulement : le porteur choisit le prochain.
9. **Il publie lui-même.** Noter dans `legendes.md` la date de chacune des trois versions.
10. **Sept jours après**, relever la portée, les enregistrements, les partages et les commentaires (il les lit dans chaque réseau) et
    les visites venues de `utm_campaign` (PostHog). Les noter dans `legendes.md` : ils aident à choisir le sujet suivant.

## Un profil personnel

Demandé par le porteur le 28 décembre 2026, en commençant par Facebook ; la même méthode sert pour ses autres comptes. C'est une personne
qui parle à sa famille et à ses amis, pas une marque. Ses textes ne sont jamais dans ce dépôt public : ils restent dans
`marketing/posts-perso/`, et seules les images sont ici.

1. **Un seul post, simple, direct et vivant**, c'est sa demande : ce qu'il a créé, « 100 % gratuit pour les organisateurs », une demande,
   merci. À la première personne, avec ses mots. Ici, les émojis sont bienvenus, contrairement aux comptes d'Evoly. Trois pistes plus
   travaillées (un remerciement, une histoire vraie, un jeu) ont été écartées le soir même. Rien d'inventé.
2. **La demande de partage reste légère** : « Les partages sont les bienvenus ! » en première ligne, à la place de « Partagez svp, ça
   m'aiderait beaucoup ! » (son choix). Facebook dit aussi
   [montrer moins les posts qui demandent un partage](https://transparency.meta.com/fr-fr/features/approach-to-ranking/content-distribution-guidelines/engagement-bait/).
3. **Aucune phrase sur l'image**, c'est sa demande : des objets d'Evoly qui parlent seuls, avec `seul()`. Lui en montrer plusieurs, bien
   différentes et chacune en grand, la meilleure d'abord ; les cinq premières sont dans `publications/2026-12-profil-facebook/`. Des billets
   de tous les genres (concert, tournoi, spectacle, fête), des dates encore à venir et des organisateurs génériques (« Le club de tennis ») :
   « Les Nuits du Parc », d'`objets.js`, est presque le nom d'un vrai événement, dans l'Ain.
4. **Le lien est dans le texte**, pour partir avec chaque partage : `/start/`, avec sa source et `utm_campaign=AAAA-MM-perso`. Sans elle, une
   visite dont l'application de Facebook tait la provenance est comptée « directe ». La note sur les frais ferme le texte.
5. **Pour publier** : l'image d'abord, puis le texte. Sans image, Facebook montre le lien en grand, avec l'image de partage du site (1200 x 630 ;
   [Meta en demande au moins 600 x 315](https://developers.facebook.com/docs/sharing/webmasters/images)) : le post marche aussi, mais cette image
   porte une phrase et le logo. C'est l'un ou l'autre, jamais les deux. L'audience est « Public », réglée sous le nom :
   un post réservé aux amis [ne se partage pas au-delà](https://fr-fr.facebook.com/help/163779957017799). Facebook peut garder
   ce réglage pour le post suivant : le lui dire.
6. **La page privée** : écrire `marketing/posts-perso/<réseau>-AAAA-MM.md` (format en tête de l'outil), puis

   ```bash
   node social-networks/outils/page-perso.cjs <post.md> <dossier des images> <dossier de sortie>
   ```

   Vérifier la page à 390 px de large, en clair et en sombre, la faire relire, puis la publier en artefact privé. Il choisit et publie.

## Formats

| Usage                        | Taille      | À savoir                                                                                              |
| ---------------------------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| Publication                  | 1080 × 1350 | Le profil Instagram la recadre en 3:4 : 34 px coupés de chaque côté, donc 88 px de marge à gauche     |
| Publication Facebook         | 1080 × 1350 | La même image, en 4:5. Une seule par post : plusieurs photos deviennent une grille fixe               |
| Story                        | 1080 × 1920 | 250 px libres en haut et en bas (interface d'Instagram)                                               |
| Photo de profil              | 1024 × 1024 | Ronde sur Instagram, carrée sur LinkedIn                                                              |
| Bannière de la page LinkedIn | 1512 × 256  | Le logo cache le bas à gauche jusqu'à 470 px au téléphone : le texte commence à 500 px. Moins de 3 Mo |

Relevés le 24 décembre 2026 : [LinkedIn](https://www.linkedin.com/help/linkedin/answer/a563309),
[Buffer](https://buffer.com/resources/instagram-image-size/),
[Oktopost](https://www.oktopost.com/blog/instagram-grid-size-guide/). Facebook, relevé le 28 décembre 2026 : Meta ne donne plus de taille
pour un post ordinaire ; son [guide des publicités](https://www.facebook.com/business/ads-guide/update/image/facebook-feed) demande du 4:5 dans le
fil (1440 × 1800), et la [grille fixe](https://about.fb.com/news/2025/12/making-it-easier-to-create-discover-and-share-content-on-facebook/) date de
décembre 2025.

## Règles

**Mots**

- Une phrase courte, vraie, sur deux lignes, de préférence déjà validée sur le site. Ton professionnel, vouvoiement, pas
  d'émoji ni de tiret long, espaces insécables avant « : » et « ? ».
- « Votre équipe », jamais « vos bénévoles ».
- Le prix, en une ligne : « 100 % gratuite : sans abonnement ni commission », la formule du porteur (24 décembre 2026).
  Dans un texte plus long, « gratuit pour l'organisateur ». Jamais « sans frais ».
- Une présentation courte finit par une phrase qui fait agir et dit que c'est rapide : « Lancez la vôtre en 2 minutes. »,
  « Vendez vos billets dès ce soir. ». Pas « Conçue en Belgique » : « pas utile » (le porteur, 24 décembre 2026).
- Une image qui dit « gratuit » ou « ne vous coûte rien » a la note en dernière ligne de sa légende : « Sur les billets
  payants, des frais de service sont payés par l'acheteur. » Jamais une publication sur les frais ni sur Mollie.
- Pas de promesse que le produit ne tient pas : Evoly n'envoie pas de notification sur le téléphone ; « toujours à jour »
  ne vaut que pour les billets Wallet ; le remerciement après l'événement s'active et ne va qu'aux contacts d'accord.

**Liens**

- Un lien vers le site dit d'où l'on vient : `utm_source` est le nom du réseau (`linkedin`, `instagram`, `facebook`),
  `utm_medium=social`, et `utm_campaign` vaut `profil` pour un profil, ou le nom du dossier de la publication. On retrouve
  ensuite la source dans PostHog (les visites) et dans le back-office, « Acquisition » (les organisations créées).
- Un bouton d'action et le lien d'un profil mènent à la création (`https://evoly.me/start/`), jamais à l'accueil. Quand le
  réseau demande un titre pour le lien : « Créer ma billetterie ».
- Une légende finit par une phrase qui fait agir, jamais par une adresse seule. Sur Instagram, un lien ne s'ouvre pas dans une
  légende : « Créez votre billetterie en 2 minutes : lien dans notre profil ». Sur LinkedIn, le lien de création avec sa source
  prend la place de ces mots. La note sur les frais, quand il en faut une, reste la dernière ligne.

**Exemples**

- Aucun nom d'organisation réelle : le chercher sur le web avant de l'écrire. Aucun client, avis ou chiffre inventé
  présenté comme vrai ; un montant d'exemple porte la mention « Exemple ».
- Une date lointaine et juste (le bon jour de la semaine) : une image publiée sur Instagram ne se remplace pas.
- Les mêmes personnes et les mêmes numéros d'une image à l'autre : le billet revendu de Léa est EV-1048-2, celui de Hugo
  EV-2291-1.

**Dessin**

- La charte et rien d'autre : rose vif, encre, blanc, gris, Stack Sans, couleurs d'événement sur les objets. Un seul
  chiffre rose par image.
- Le logo ne penche jamais, même sur un billet, et fait au moins 222 px de large (80 px au téléphone). Sur le rose ou une
  couleur, il est d'une seule couleur.
- Pas de photo de foule, pas de fond crème, pas d'illustration générée : le produit se montre lui-même.

## Idées pour la suite

Des sujets que le produit prouve déjà, avec la piste qui leur va :

- la série J-30, J-14, J-7, J-1, jour J, J+1, une par semaine sur LinkedIn (piste 2, images prêtes) ;
- « Vos ventes, en direct. » (piste 3, image prête) ; « Bancontact, carte ou Apple Pay. » pour la Belgique seulement (piste 4) ;
- la liste d'attente : une place se libère, le premier inscrit est prévenu ;
- les options retirées au scanner : jetons boisson, vestiaire, t-shirt ;
- les ambassadeurs : un lien de vente par membre, et le classement ;
- le plan de salle et le choix des places ;
- préparer un concert, un tournoi, une soirée d'humour, un gala : une étape par image.
