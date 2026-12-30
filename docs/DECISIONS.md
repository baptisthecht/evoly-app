# Décisions de design

Les décisions d'interface prises par le porteur du projet. Elles priment sur les habitudes et sur les règles générales
du design system. Les maquettes de référence sont dans `UIUX/`.

## 30 décembre 2026 : le site affiché et parcouru plus vite

Le porteur trouve l'accueil trop lent et vise 100 ms. Une première ouverture ne peut pas y arriver (la connexion en prend déjà
presque autant) ; une page ouverte depuis Evoly, souvent. Une fois affichées, les pages sont les mêmes, au pixel près, et l'entrée
animée aussi, image par image.

Mesuré le même jour, avant puis après, sur une ligne simulée. Premier affichage de l'accueil dans Safari (iPhone simulé) : 0,23 puis
0,12 s. Du clic au premier affichage de la page suivante : 85 puis 48 ms dans Chrome sur un ordinateur, 230 puis 126 ms sur un
téléphone en 4G, 127 puis 113 ms dans Safari.

- **Le haut de page d'abord** : les scripts et les sections sous l'écran attendent qu'il soit affiché (`apps/web/README.md`). Envoyer
  d'abord les seuls styles du haut de page a été essayé et mesuré : rien de gagné sur une ligne normale, une page plus lourde ; écarté.
- **Un lien dont on s'approche demande sa page** (`pret.js`), dans Chrome, Edge et Firefox : souris posée 65 ms, ou doigt qui touche
  l'écran, avant même qu'il se lève. Traverser une liste ne demande rien. Safari ne sait pas s'en servir (`apps/web/README.md`) :
  rien n'y est demandé. Chrome sait aussi dessiner la page d'avance : essayé dans un vrai Chrome, sans gain mesuré, et l'entrée du
  haut de page n'y serait plus jouée ; écarté.
- **L'entrée animée du haut de page reste** (choix du porteur, 30 décembre 2026) : le titre, la phrase et la barre arrivent comme avant,
  et n'ont pas été rendus lisibles plus tôt en l'enlevant.
- **Préparer n'est pas visiter** : la mesure ne part qu'une fois la page ouverte.

## 30 décembre 2026 : un filtre ou un onglet, une seule demande

Dans l'espace de l'organisateur, cliquer un filtre ou un onglet demandait la page deux fois : la première réponse était refusée, et
toute la page repartait, textes compris. Next.js devine la page suivante d'après son adresse (`optimisticRouting`, actif d'office), mais
ne sait pas remplir l'en-tête, la barre latérale et la barre du bas, qui sont des emplacements en `[...rest]`.

- **Cette option est coupée** (`apps/app/next.config.ts`). Du clic à la page, en local (7 passages, médianes) : 940 puis 230 ms au
  téléphone en 4G lente, 270 puis 115 en 4G, 105 puis 57 sur ordinateur ; 75 puis 4 Ko reçus. Rien ne change à l'écran.
- **À réessayer à une prochaine version de Next.js** : le parcours `clics.spec.ts` échoue tant que le défaut y est.

## 30 décembre 2026 : dans l'application, la page suivante prête avant le clic

- **Un lien dont on s'approche prépare sa page**, comme sur le site (`PreparePages`) : souris posée 65 ms, ou doigt qui touche
  l'écran, avant même qu'il se lève. Traverser une liste ne prépare rien. Safari en profite aussi, à la différence du site, car
  l'application garde la page elle-même : du clic à la page, 127 puis 59 ms pour un onglet, 144 puis 60 ms pour un événement (iPhone
  simulé, 10 passages par cas).
- **Jamais un prix ni un nombre de places périmé** : une page préparée depuis plus de deux secondes s'affiche, puis se relit aussitôt ;
  après 30 secondes elle est oubliée. L'achat vérifie toujours les places et le prix au moment de réserver.
- **Préparer ne change rien** : les pages qui écrivent en s'affichant attendent le clic, comme les fichiers, les exports, les liens à
  usage unique et l'espace d'une autre organisation (`apps/app/src/lib/preparePages.ts`). Un test passe toutes les adresses en revue.
- **Préparer n'est pas visiter** : une page de vente ne compte une visite qu'une fois ouverte.

## 30 décembre 2026 : les photos des organisateurs à la taille de l'écran

- **Sept largeurs, de 320 à 2 400 px** : le navigateur choisit celle qu'il lui faut, le serveur la prépare à la première demande et la
  garde (`apps/app/src/server/photoSizes.ts`). L'original n'est jamais modifié, et sert encore si la réduction échoue.
- **Bannière et Plein écran** : la photo du haut, un fond posé par le style, est maintenant une vraie image. Demandée la première, elle
  prenait la ligne aux styles et retardait le texte ; elle part donc une fois la page mise en forme. Rien ne change à l'écran.
- **Pas touché** : la transition de « Créer mon événement » vers la création rapide, validée par le porteur, garde ses 240 à 280 ms.

## 30 décembre 2026 : une date, une heure ou un lieu changés, les acheteurs l'apprennent

L'aide du site promettait cet e-mail, il ne partait pas (RG-EVT-05). Le porteur a dit oui à un envoi automatique, dix minutes après.

- **Dix minutes après la dernière modification.** Les réglages s'enregistrent seuls une seconde après la dernière touche : sans cette
  attente, une date puis une heure feraient deux e-mails, et une faute de frappe partirait chez tout le monde. L'ancienne valeur remise
  d'ici là, rien ne part.
- **Chacun apprend ce qui change pour lui.** L'annonce garde ce que la page de vente a affiché, et depuis quand. Qui a commandé pendant
  qu'une mauvaise date s'affichait est prévenu même si l'ancienne est revenue, et peut être remboursé comme les autres ; qui a réservé
  avant et paie après aussi.
- **Un seul e-mail pour tout ce qui a changé**, avec la nouvelle valeur et l'ancienne, « au lieu du ». Il commence par ce qui rassure :
  les billets restent valables, même déjà imprimés. Le remboursement vient après, avec son dernier jour. Quand seule la fin change,
  l'objet et le titre parlent de la fin : sinon l'acheteur lirait que l'heure du début a bougé.
- **Ne compte que ce qui ferait rater l'événement.** Une faute corrigée dans l'adresse, une fin ajoutée ou un lien en plus de la salle ne
  préviennent personne. La même adresse sous un autre nom reste le même endroit ; sans adresse, un autre nom est un autre endroit.
- **L'organisateur le voit avant que cela parte** : combien d'acheteurs, à quelle heure, et tout ce qu'il faut remettre pour ne rien
  envoyer, puisque l'enregistrement a déjà remplacé l'ancienne valeur. La phrase est dans les deux onglets, Général et Lieu, car c'est un
  seul e-mail ; la page la montre quand elle arrive, au-dessus de la barre du téléphone. Ni fenêtre ni case à cocher : la phrase de la
  charte (`Banner`), qui devient verte une fois l'e-mail parti et s'efface quand les billets ne se rendent plus.
- **Une date déjà passée au moment de l'écrire ne part jamais** (une année mal tapée) : la phrase le dit, et attend la correction.
- **Limites** : un nouveau lien pour un événement en ligne n'est pas annoncé (il est sur la page des billets, à jour) ; un événement déjà
  terminé puis reporté non plus, l'organisateur écrit alors lui-même. Les 14 jours pour rendre ses billets ne tiennent pas compte du jour
  de l'événement : changé la veille, il se rembourse encore après.
- **Écarts avec les maquettes** : l'e-mail est ajouté à `UIUX/emails.html`, dans le modèle C ; la phrase des réglages n'a pas de maquette.

## 30 décembre 2026 : rappeler un événement jamais publié

Rien ne rappelait à la personne un événement laissé en brouillon. Le porteur a demandé une relance par e-mail (26 décembre), puis validé
le 30 les e-mails et les règles d'envoi, sur maquette (`UIUX/emails.html`, « Événement pas encore publié »). Règle : RG-EVT-19.

- **Deux e-mails au plus** : trois heures après le dernier changement, en journée, puis trois jours après. Le premier dit que la page est
  prête, ou nomme ce qui manque ; le dernier demande ce qui bloque et invite à répondre.
- **Un seul bouton**, qui ne publie rien : l'aperçu avec « Publier » à l'écran, ou l'événement et sa liste « Avant de publier ».
- **Rien à vendre** dans ces e-mails : ni « gratuit », ni fonction, ni offre. Ils aident à finir ce que la personne a commencé ; la CNIL
  range ce message parmi ceux qui se passent en principe d'un accord préalable
  (cnil.fr/fr/communication-electronique-quelles-regles, lu le 30 décembre 2026). La politique de confidentialité l'annonce, et l'arrêt
  vaut pour toujours.
- **Personne n'est surpris** : les brouillons créés avant la mise en ligne ne reçoivent rien (la migration retient leurs auteurs), les
  organisateurs qui ont déjà publié non plus.
- **Écart avec la maquette validée** : un sixième cas, « il ne manque que le nom de l'organisation », dessiné avec les mêmes blocs. Sa
  phrase parle de « votre page », car « sa page » aurait désigné celle de l'organisation. « Indiquez » remplace « Donnez », qui n'allait
  pas avec « un tarif ». La page « Ne plus recevoir de rappels » reprend celle du rappel de Mollie (RG-ONB-07).

## 30 décembre 2026 : le Concert acoustique, nouvel exemple du site

Suite de « la France d'abord, tous les organisateurs » (28 décembre). Le porteur a choisi le concert, parmi trois exemples dessinés sur
l'accueil : un concert, un match, une soirée d'humour. Il remplace, dans les 7 langues, le Bal des Lumières d'un cercle de droit à
Dinant. Seul l'exemple change, ni la mise en page ni les textes autour. Noms de chaque langue : `apps/web/i18n/exemples.md`.

- **Le même exemple partout** : le « Concert acoustique » du « club de jazz », dans la « Grande salle », le samedi 9 octobre 2027 à 20 h.
  Les portes ouvrent à 19 h, et le scanner montre 19 h 37. Avec lui, un concert de Noël et un dîner-concert. Le bleu reste.
- **L'éventail de billets de l'accueil** montre les cinq de la connexion et de l'image de partage, plus un gala de boxe et une pièce de
  théâtre. Aucun nom de ville, ni d'un organisateur ou d'un événement réel. À la connexion, « La cave » devient « Grande salle ».
- **Les moyens de paiement de l'accueil** : la carte bancaire d'abord ; Bancontact rejoint ceux des autres pays. Dans l'aide et sur À
  propos, la liste des 13 pays commence par la France.
- **Gardés** : l'exemple de la page Associations, et celui des pages en français sur les cercles, les galas, les bals de rhéto et les
  soupers, belges par leur sujet.
- **Les écrans dessinés sont justes dans Safari** : l'heure et la batterie du téléphone y étaient coupées, les rangées trop écartées.
  Safari ne réduit pas avec le reste un écart, une grille ou un déplacement écrits en `rem` dans un bloc réduit par `zoom` ; la
  construction du site les écrit autrement (`longueurs_reduites`, `apps/web/build.py`). Chrome ne change pas d'un pixel.
- **Petits réglages dus aux nouveaux mots**, trouvés en relisant les 7 langues : un peu plus d'air entre les deux lignes d'un titre
  d'affiche, où le q d'« acoustique » touchait la ligne suivante ; l'adresse un peu plus petite dans la fenêtre d'achat du téléphone
  et le titre du site dessiné sur deux lignes au plus (« Billetterie sur votre site ») ; les titres des billets de gauche de
  l'éventail sur deux lignes, leur fin passait sous le billet voisin ; le lieu à côté de la date sur le billet PDF, et les deux
  billets de la page Scanner entiers au téléphone et sur une tablette couchée.
- **Écart avec les maquettes** : celles de `UIUX/` gardent l'ancien exemple.

## 29 décembre 2026 : Evoly prévient son équipe de chaque nouveauté

Le porteur voulait être prévenu de « chaque événement compte et organisation par mail ». PostHog le fait depuis le soir même, une
fois par heure et sans nom. Avec son accord (« oui evoly peut écrire tout de suite »), Evoly l'écrit aussi lui-même (RG-ADM-05).

- **Un e-mail par nouveauté, pas un résumé.** Ce qu'une personne crée d'un trait (à la création rapide : le compte, l'organisation et
  l'événement) tient en un seul, au titre du plus avancé. La publication et la première vente en ont un aussi.
- **20 secondes, puis la tâche de chaque minute** : sans cette attente, une même inscription ferait deux e-mails. Tout se lit dans la
  base : rien n'est ajouté au moment où quelqu'un crée son compte ou son événement.
- **Le modèle C au thème d'Evoly**, avec la fiche des autres e-mails (`UIUX/emails.html`, « Interne ») : validé par le porteur le
  lendemain, sur deux images. En français seulement, comme le back-office, à l'adresse de chaque compte administrateur.
- **Ni le nom ni l'adresse du compte dans l'objet** : il reste au journal des e-mails après la suppression du compte. Le nom est
  dans la première phrase, que la messagerie montre sous l'objet.
- **Plus de 10 d'un coup : un seul e-mail**, avec les nombres, pour qu'une vague de robots ne remplisse pas sa boîte.

## 29 décembre 2026 : une page « Concerts et spectacles » et deux guides, en français

Suite de l'analyse du référencement, avec l'accord du porteur : « Concerts et spectacles » (`/billetterie-concert-spectacle/`),
« Organiser un concert » (`/organiser-un-concert/`) et « Organiser un tournoi » (`/organiser-un-tournoi/`). Aucune n'a de maquette :
elles reprennent le haut « en guide », les sections, les panneaux et les rangées des pages validées.

- **Une couleur par page**, celle de son événement : orange pour les spectacles, jaune pour le concert, vert pour le tournoi. L'iPhone du
  haut montre une vraie page de vente, jamais la même scène que la démonstration juste en dessous. Aucun nom de ville, ni d'un
  organisateur, ni d'un événement réel.
- **Concerts et spectacles** : les places, les dates, le remplissage, les invités et l'entrée, dans l'ordre où une salle ou un producteur se
  pose la question. Une seule page pour l'humour, le théâtre et la musique.
- **Les guides laissent faire quelque chose.** « Date de votre concert » ou « de votre tournoi » ouvre le calendrier de la barre : chaque
  délai devient une vraie date, sur une tuile à la couleur de la page, et un délai passé se dit en toutes lettres. Le concert donne le
  nombre de billets à vendre pour couvrir ses dépenses ; le tournoi, la durée des matchs selon le rythme choisi. Sans script, un exemple
  complet reste lisible.
- **Des situations, pas un tableau** : « Un bar, un café », « Une rue ou une place » en rangées à filets, avec les mêmes deux ou trois
  réponses, lisibles d'un trait au téléphone.
- **Chaque règle a sa source et sa date**, sous sa section. Ce qui dépend du département ou de la fédération est écrit ainsi, et ce
  qu'Evoly ne fait pas aussi (« Evoly ne tire pas les poules »).
- **Écart avec la maquette du pied de page** : trois liens de plus sous « Associations », en français seulement.

## 29 décembre 2026 : les mots des clients dans Google, des titres immédiats et une page d'erreur

Suite de l'analyse du référencement demandée par le porteur, avec son accord point par point. Aucune maquette nouvelle : les pages
reprennent les blocs validés.

- **Les mots des clients** dans ce que Google affiche : la description de l'accueil dit ce qu'on organise (« Concert, spectacle, match ou
  festival »), avant la promesse, qui ne change pas ; « logiciel de billetterie » entre dans le titre de l'onglet, la description et le
  chapeau de Fonctionnalités, « billetterie en ligne » dans le titre de l'onglet d'Associations, où « ASBL » reste dans la page. Le titre
  en haut de chaque page est gardé. Dans les autres langues, chaque texte garde le mot clé qu'il portait déjà.
- **Le haut des pages intérieures n'attend plus les scripts** : le titre mot à mot dans le flou, le chapeau et la scène gardent leur
  apparition, jouée en CSS seul comme sur l'accueil, un peu plus serrée. Sur un téléphone lent, la page s'ouvrait une seconde sans son
  titre.
- **Une adresse qui n'existe pas** sur evoly.me répond avec une page (RG-UI-03), au lieu d'une page vide : les mots de l'application (« Cette
  page n'existe pas »), l'accueil, puis quatre liens en rangées à filets, « Retrouver mes billets » d'abord, pour l'acheteur qui s'est
  trompé d'adresse. Dans la langue de l'adresse, sans question sur les cookies.

## 29 décembre 2026 : des exemples français sur deux pages du site, et une phrase corrigée

Suite de « la France d'abord, tous les organisateurs » (28 décembre), avec l'accord du porteur (« Oui, prépare-les »), dans les 7
langues. Aucune maquette nouvelle : la mise en page ne change pas, seulement les noms.

- **Le guide « Créer une billetterie gratuite »** montre le concert du club de jazz, l'exemple déjà choisi pour la connexion et l'image
  de partage, à la place du bal d'un cercle de droit à Dinant. À l'étape des paiements : la carte, Apple Pay et Google Pay. Bancontact
  reste dans la réponse sur les moyens de paiement de chaque pays, qui commence par la France en français. La liste des 13 pays de
  cette page commence par la France dans les 7 langues.
- **La page Associations** garde le Bal des Lumières, organisé par un comité des fêtes : un repas dansant, un concert de printemps, une
  soirée années 80 et un repas de Noël remplacent les soupers et les TD.
- **Pas de ville**, comme sur les billets de la connexion : « La cave », « Grande salle », « Théâtre ». « Salle des fêtes », essayé
  d'abord, était coupé sur le billet.
- **Le solde et les virements se lisent chez Mollie** : sept pages du site disaient encore que les Finances les montraient, ce qui
  n'est plus vrai depuis le 23 décembre 2026 (US-FIN-02).
- **Le bas des g, des p et des q** n'est plus coupé sur le titre d'un billet du site, comme déjà à la connexion et sur l'image de
  partage : « acoustique » en a un.
- **Sur les petits téléphones**, plus rien ne sort des cartes du guide : « Zahlungsmethoden » et « Betaalmethoden » se coupent, une rangée
  trop longue passe à la ligne et l'adresse d'exemple est un peu plus petite sous 360 px.
- **Gardés** : les pages en français seulement sur les cercles, les galas, les bals de rhéto et les soupers, belges par leur sujet, et
  tout le reste du monde d'exemple, qui attend des maquettes (`docs/A_FAIRE.md`).

## 29 décembre 2026 : créer un événement au téléphone, quatre corrections

Quatre défauts du parcours, corrigés avec l'accord du porteur (« Oui, corrigez »). Le clavier et le calendrier ont d'abord été
mesurés dans Safari, sur un iPhone simulé (RG-EVT-01, RG-EVT-03, RG-EVT-18).

- **La liste des lieux reste sous les yeux** : le clavier en cachait la fin, et le fermer la faisait disparaître. Elle reste ouverte
  jusqu'au choix ou au toucher à côté, et retoucher le champ la rouvre. Si elle dépasse, la page défile une seule fois et met le champ
  en haut ; ensuite, la personne la fait défiler où elle veut. La liste ne défile en elle-même que sur un écran trop court pour elle :
  deux défilements l'un dans l'autre se gênent sous le doigt. Même chose à la création rapide et dans les réglages, où elle passe
  aussi devant la rangée « Aperçu » et « Publier » et devant les onglets.
- **« Modifier » dans l'aperçu**, au style d'« Itinéraire » : au bout des lignes de la date et du lieu au téléphone, sous la date et à
  côté d'« Itinéraire » sur ordinateur, au bout du titre « Billets » partout. Le lieu souligné, qui faisait défiler l'aperçu, mène à
  son réglage. Un écart avec la maquette de la page de vente, dans l'aperçu de l'espace organisateur seulement : ni la page en ligne ni
  le lien d'aperçu donné à d'autres ne le montrent.
- **« En ligne » puis « Sur place »** : le lieu et l'adresse tapés reviennent, et de même le lien. Rien de plus n'est enregistré :
  l'adresse d'un événement en ligne reste vide.
- **La date de fin sur iPhone** : ouvrir son calendrier écrit l'heure qu'il est dans le champ vide. Elle s'enregistrait aussitôt, et le
  refus « La fin doit être après le début. » s'affichait avant tout choix. Elle ne compte plus, et s'efface si rien n'est choisi.
- **Attendre la fermeture du calendrier, sur iPhone seulement** : chaque toucher y change la date, sans la valider. Sur Android, le
  calendrier est déjà fermé quand la date arrive et le champ garde le focus : attendre retarderait l'enregistrement sans raison.
- **Essayé avant la mise en ligne** dans Safari, sur un iPhone simulé, avec le clavier et le calendrier d'iOS : la liste à la création
  rapide et dans les réglages, « Modifier », « En ligne » puis « Sur place », la date de fin. **Pas vérifié** : un vrai iPhone et un vrai
  Android. Dans les tests, la hauteur du clavier et le calendrier de l'iPhone sont imités d'après les mesures.

## 28 décembre 2026 : l'image de partage et la connexion, un billet par sorte d'organisateur

Pour son post Facebook, le porteur a demandé si un lien s'affichait en grand. Oui, avec l'image de partage du site, qui montrait encore
un « Cercle de droit ». La refaire sans lui ? « Oui, refais-la. » C'est la suite de « la France d'abord, tous les organisateurs »
(plus bas), sans attendre le monde d'exemple du site.

- **Cinq métiers** : un club de jazz devant, un café-théâtre, une discothèque, un festival et un club de rugby, à la place d'un cercle,
  de deux comités, d'une asbl et du souper d'un club de tennis. Le logo, la phrase, les couleurs, les dates et la mise en page du 23
  décembre restent ; comparées au pixel, l'ancienne image et la nouvelle ne diffèrent que sur les billets.
- **Des noms communs, avec leur article** : « Le club de jazz », « Concert acoustique ». Aucun ne peut passer pour un vrai client, alors
  que « Les Nuits du Parc » est presque le nom d'un événement de l'Ain et que « The Comedy Club », essayé en anglais, existe à Cork. Pas de
  ville non plus : « La cave », « Bord du lac ».
- **L'écran de connexion change avec elle** : depuis le 23 décembre, les deux éventails montrent les mêmes billets (`loginTickets`).
  L'accueil garde les siens tant que le monde d'exemple du site n'est pas refait (`docs/A_FAIRE.md`).
- **Ce qui dépasse derrière le billet de devant compte aussi** : « Match de gala » ne laissait lire que « gala », « Festival de verano »
  qu'un « o ». Ces titres ont changé.
- **Sur un petit téléphone** (iPhone SE et mini), les billets de la connexion sautaient vers la droite, comme sur la maquette, et le bord
  de l'écran coupait le titre. Ils restent maintenant à côté de la phrase : le titre se lit en entier dès 320 px dans les sept
  langues, et la date dès 375 px. Un écart avec `UIUX/connexion/panneaux.css`, qui garde l'ancien saut à 376 px.
- **Deux défauts corrigés au passage** : le bas des g, des p et des q était coupé sur le titre d'un billet ; un mot trop long se coupait
  n'importe où, et `apps/web/tools/og.mjs` s'arrête maintenant quand cela arrive.
- **Relecture** par un relecteur neuf avant de le montrer. Deux pièges de langue, corrigés : « Noche de humor », coupé par le billet de
  devant, se lisait « Noche de humo » (nuit de fumée), et « Der Club » est le surnom du 1. FC Nürnberg. Corrigés aussi : « Soirée
  d'humour » coupé en « d'humou », une nuit électro à 19 h dans quatre langues, trois noms flamands en néerlandais, et « Regular » en
  anglais, que l'application appelle « Standard ». Rien à redire sur le billet de devant. Pas vérifié : un vrai iPhone, un locuteur
  natif, l'aperçu réel de Facebook.

## 28 décembre 2026 : numéro de licence de spectacle

En France, la billetterie et la publicité d'un spectacle vivant portent le numéro de licence de qui le produit ou le diffuse. Le
porteur a répondu « Oui aux trois » à la page qui montrait le billet, les deux champs et le bas de page (RG-ORG-09, RG-EVT-17).

- **Sur le billet et les pass** : une ligne « N° de licence » sous « Organisé par ». Sans numéro, le billet ne change pas d'un pixel.
  Avec un numéro, sa ligne se prend d'abord dans les espaces de la page, un cran que la maquette `UIUX/billets-wallet.html` n'a pas :
  le QR code garde sa taille.
- **En bas des pages publiques et des e-mails de campagne** : une ligne sous le nom de l'organisateur ou son adresse. Rien dans le
  module intégrable, qui ouvre la page de vente, ni dans les e-mails de commande, qui portent le billet.
- **Un producteur invité** : son numéro s'écrit dans l'événement et s'ajoute à ceux de l'organisation ; il ne les remplace pas.
- **La raison sociale entre parenthèses** après le nom, sur le billet et les pass, seulement avec un numéro de licence.
- **Jamais exigé, ni montré ailleurs qu'en France** : le champ est à sa place dans les réglages, sans rappel ni étape de plus.

## 28 décembre 2026 : chaque acheteur peut vendre ses propres billets

Demande du porteur, sur la proposition du 27 décembre : « Chaque acheteur de billets peut vendre les siens. Code ce qui
manque. » L'e-mail des billets et la mention au pied des pages y menaient déjà, sans que rien ne dise combien d'organisateurs en
venaient ; la page qui suit l'achat, elle, n'en parlait pas (RG-BRD-08).

- **Une carte juste après l'achat, une ligne ensuite**, comme le recommandait la maquette du 20 décembre 2026
  (`UIUX/creation-rapide-tour-2-2.html`) : l'encart « B » dans la demi-heure du paiement, quand l'achat est encore frais ; la
  ligne « A » quand la page est rouverte, souvent à l'entrée, billet en main : là, rien ne doit gêner le QR code.
- **Tout en bas, après la commande** : la maquette la montrait sous le récapitulatif ; la vraie page a, en plus, l'annulation et
  « Tous mes billets Evoly ». Ce qui concerne la commande passe d'abord.
- **Les mots de la maquette, sans un mot des frais** (le point resté à trancher) : « Evoly est gratuit pour l'organisateur : ni
  abonnement ni commission, toutes les fonctions incluses. » L'acheteur vient de voir ses frais de service ; la carte n'y revient
  pas, comme partout ailleurs (règle du 21 décembre 2026).
- **Rien d'autre** : ni fenêtre, ni case cochée d'avance, ni compte à rebours. Rien du tout quand l'organisateur a retiré la mention
  d'Evoly (RG-BRD-03).
- **Compter sans suivre personne** : une étiquette fixe par endroit, la même pour tous. Administration › Acquisition gagne un
  quatrième chiffre, « Venues des billets », avec le nombre de commandes en ligne en regard.

## 28 décembre 2026 : la France d'abord, tous les organisateurs

Demande du porteur, déjà faite et perdue de vue en route : Evoly est européen et, quand il faut choisir, se base sur la France, pas
sur la Belgique ; ses clients sont tous ceux qui vendent des entrées (événements sportifs, clubs de sport, groupes, chanteurs,
salles, bars, humoristes, sociétés de production…), entreprises comprises. Les cercles étudiants et les associations n'en sont
qu'une petite part : ni la cible, ni l'exemple par défaut.

- **Un organisateur français ne naît plus belge** : sans lieu donné, une nouvelle organisation prenait la Belgique. Elle prend
  maintenant le pays du lieu, sinon celui de l'appareil, sinon la France, en tête des listes de pays et de fuseaux (RG-ONB-09).
- **Les lieux de son pays d'abord** : le service qui les cherche regardait autour de l'adresse IP qui l'appelle, celle de notre
  serveur, même avec un pays imposé (vu sur sa page d'essai : « salle des fêtes » donnait des communes voisines de l'appelant). Un
  point de départ, la plus grande ville du pays, corrige les deux : « zenith » donne Paris, « 14 rue de la République » des adresses
  françaises (RG-EVT-16). Le reste de l'Europe se trouve toujours, avec le nom de la ville.
- **L'adresse à la française** : « 211 avenue Jean Jaurès », plus « Avenue Jean Jaurès 211 ». La Belgique, l'Allemagne ou l'Italie
  gardent leur ordre.
- **Les exemples des champs** : comedy club, salle, club de sport ; un site et un numéro de TVA français dans l'interface française ;
  Bancontact après les cartes et Apple Pay. Les parcours de test jouent un organisateur français.
- **Reste** le monde d'exemple du site et les pages par type d'organisateur, tous étudiants, associatifs et belges : des maquettes
  validées, dans 7 langues, à refaire avec le porteur (`docs/A_FAIRE.md`). L'écran de connexion et les images de partage sont faits
  (plus haut).

## 26 décembre 2026 : publier un événement, puis le personnaliser

Le parcours d'un nouvel organisateur, rejoué au téléphone, s'arrêtait avant « Publier » : l'accueil disait « Aucun événement
pour l'instant » à qui avait un brouillon, « Publier » n'était que sur la vue d'ensemble, la page « Publication » disait public
un brouillon, un refus s'affichait hors de l'écran, et la création rapide faisait parfois deux événements au retour de Google ou
d'Apple. Demandes du porteur : « sur mobile, pouvoir toujours voir publier et prévisualiser », et « pousser à la
customisation » après la publication. Aucune maquette pour ces états : ils reprennent les composants de leurs voisins.

- **Au téléphone, « Aperçu » et « Publier » dans une rangée collée au-dessus des onglets**, sur toutes les pages d'un brouillon ;
  sur ordinateur, dans l'en-tête. Un seul bouton principal par écran : la rangée s'efface devant « Enregistrer » tant qu'une
  apparence modifiée attend, et la page « Publication » y met son propre bouton (« Publier » ou « Programmer »).
- **« Publier » n'est jamais éteint sans raison** : il enregistre d'abord ce qui vient d'être tapé ; s'il manque des détails, il les
  dit tous d'un coup juste au-dessus de lui, chacun avec le lien qui mène à son champ. Au téléphone, 12 px le séparent des onglets.
- **Publier en un geste, sans confirmation** : une exception, car un événement publié ne redevient pas un brouillon. Confirmer
  retiendrait ceux qui hésitent ; rien ne part à personne, ni e-mail ni paiement, et tout reste modifiable. « Remettre en
  brouillon » tant que rien n'est vendu est noté dans `docs/A_FAIRE.md`.
- **« En ligne », pas « En vente »**, tant que les billets payants attendent Mollie : la pastille contredisait l'étape « Ouvrir la
  vente des billets payants », juste en dessous.
- **Le nom provisoire de l'organisation ne passe pas pour donné** : dans les paramètres, son champ est vide et dit pourquoi. Au
  téléphone, « Enregistrer » reste au-dessus des onglets dès qu'une modification attend, puis le temps de le confirmer.
- **L'accueil s'ouvre sur le brouillon** quand rien n'est en ligne, dans l'encart du prochain événement : son nom, sa date, son
  lieu, « Personne ne peut encore voir sa page. », et les deux mêmes boutons. « Créer un événement » passe en secondaire.
- **Après la publication, « Prochaines étapes »** prend la place d'« Avant de publier », dans la même liste à cocher : la page en
  ligne, la personnaliser (l'action principale tant que la page a l'apparence d'Evoly), relier Mollie si la vente l'attend, puis
  partager le lien, qui devient l'action principale une fois la page personnalisée. Elle s'arrête à la première commande.
- **La création rapide** propose « Personnaliser » avant de partager, et sa ligne « Page de l'événement » n'est plus cochée
  d'office : « À faire : image, couleurs ». Ses deux boutons sont dans la même rangée en bas de l'écran. Pour un événement payant,
  « Relier Mollie » passe devant : un seul bouton principal, et « Plus tard » le rend à « Personnaliser ».
- **Avec le bandeau des cookies** (25 décembre), tant qu'il attend : il se pose au-dessus de la rangée, « Aperçu » et « Publier »
  restent à l'écran, à la création rapide aussi ; la barre propre à une page (« Enregistrer », ou « Publier » de la page
  « Publication ») passe au-dessus de lui.
- **Une heure encore à choisir ne s'écrit jamais « 00:00 »** : la date seule, et « Heure à choisir » sous le champ des réglages.
- **Un formulaire refusé se voit toujours** : son message, ou le champ en erreur, revient à l'écran.
- **Gardé après la relecture** : à la création rapide, « Voir la page » pour un brouillon (« Aperçu » dans l'application), choisi le
  20 décembre ; et les deux formes de refus, l'encart rose dans l'application, le texte rouge sous la réponse à la création rapide.
- **Pas vérifié** : tout cela sur un vrai téléphone (vu à 320 et à 390 px dans un navigateur, en clair et en sombre ; les
  débordements mesurés dans les sept langues).

## 25 décembre 2026 : la bannière des cookies, une carte claire qui flotte en bas

Refaite à la demande du porteur, la même sur le site et dans l'application, dans les sept langues. L'ancienne prenait la
moitié de l'écran du téléphone et cachait la date et le prix sur `/start/`. Plusieurs versions montrées : une barre à l'encre,
une feuille avec un voile qui attend la réponse, puis celle-ci.

- **Une carte claire, sans voile, à toutes les largeurs** : la fenêtre qui bloque « gâche les animations », donc « flottant non
  bloquant sur mobile aussi », « mais toujours apparente avant validation ou refus ». Elle ne prend pas le focus, la page reste
  vivante, et la carte reste là jusqu'à la réponse.
- **« Accepter » est le bouton principal, « Refuser » le bouton secondaire, même taille et même rang, choix du porteur** : l'un
  à l'encre (clair la nuit), l'autre sur un gris bien visible. Au téléphone, deux boutons de 48 px côte à côte et
  « Personnaliser » en texte dessous : « les boutons étaient plus visibles ». Dès que la phrase et les boutons tiennent sur une
  rangée, une barre aux bords du contenu, boutons de 42 px.
- **« Personnaliser »** s'ouvre dans la même carte, qui grandit vers le haut : une rangée par finalité, rien de coché d'avance,
  « Enregistrer mes choix » en bouton principal, « Tout refuser » et « Tout accepter » identiques, en gris.
- **La page lui fait sa place** : la fin de la page et le champ actif ne sont jamais dessous ; les barres « Enregistrer » et la
  barre de création se posent au-dessus d'elle ; l'accueil et l'aperçu de `/start/` lui rendent sa hauteur dès le premier
  affichage (sur une tablette debout, l'illustration rétrécit : la barre de création reste entière) ; elle s'écarte quand le
  clavier du téléphone est ouvert et passe sous la barre du site, les menus et les fenêtres. Téléphone couché, elle ne passe
  jamais sous la découpe de l'écran. S'il ne restait presque rien de la page (texte très agrandi, petit téléphone couché, ou
  tout téléphone couché dans l'application), elle se pose en haut au lieu de la couvrir.
- **Rien ne dépasse d'elle** : sous « Personnaliser », où elle est plus haute, elle passe devant la barre de création de
  l'accueil tout entière ; à la connexion, l'éventail redescend, et « Votre public vous attend. » s'efface sur un écran bas au
  lieu d'être coupé. Sous elle, le bas de l'écran garde la couleur de la section qui y passe.
- **Un appui par accident ne compte pas** : dans la demi-seconde où elle arrive ou change, un appui ne fait rien, et le second
  clic d'un double clic n'atteint pas la page.
- **Elle monte du bord une fois** : d'une page d'Evoly à la suivante, elle est déjà là.
- **En italien, une croix en plus**, qui dit « Fermer et refuser » et se voit autant que les boutons.
- **« Gérer les cookies »** la rouvre sur le choix par finalité, avec une croix qui ne change rien : le pied du site, le bas de
  `/start/`, la connexion, et dans l'application la feuille « Plus », le menu de l'organisation et celui du compte. Le
  pictogramme est dessiné pour l'occasion.
- **Elle ne vient pas d'elle-même sur les pages légales du site** : la politique cookies se lit avant de répondre.
- **Écarts avec la maquette retenue**, chacun avec sa raison :
  - Au téléphone, l'ombre est plus courte : elle finit avant la barre de Safari, qui la coupait net. La nuit, cette barre garde
    la couleur de la page au lieu de prendre celle de la carte.
  - Dans l'application, les boutons ont les coins de l'application, pas ceux du site.
  - À la connexion sur un ordinateur, la carte se pose sur l'éventail, jamais sur le formulaire, et son texte s'aligne sur
    « Votre public vous attend. ». L'éventail monte de 10 px au lieu de 20, qui coupaient une étiquette.
  - Sous « Personnaliser », les trois boutons vont sur une rangée quand ils y tiennent dans les sept langues ; sinon deux, puis
    « Enregistrer mes choix » en pleine largeur.
  - Sur la tablette, le texte de « Personnaliser » finit au bord du contenu, comme la question y commence.

## 25 décembre 2026 : ne pas compter Evoly, la phrase qui le confirme

Sans maquette, réservée à l'équipe (RG-RGPD-07), quand une page du site s'ouvre avec `?interne=oui` ou `?interne=non`.

- **Le message sombre du design system**, centré sous la barre du site, huit secondes, sans bouton ; en français dans toutes
  les langues, comme le back-office.
- **« Ce navigateur »**, pas « cet appareil » : le cookie ne vaut que pour lui, et Chrome reste compté quand Safari ne l'est
  plus.
- Dans le back-office, l'étiquette « Test » des comptes : voir « Comptes, l'étiquette « Test » » plus bas.

## 25 décembre 2026 : les titres des comparatifs disent « frais » et « commission »

Demandé par le porteur : les gens cherchent le prix du concurrent (« weezevent commission », « eventbrite gebühren »), et ces
pages ne le disaient ni dans leur titre ni dans leur extrait. Seuls le `title` et la description changent, dans les sept
langues (`TITRES` et `DESCRIPTIONS`, `apps/web/build.py`) ; le H1, le contenu et la mise en page restent ceux des maquettes.

- **Titre** : le concurrent, ses frais dans les mots de la langue, puis l'alternative (« Weezevent : frais, commission,
  alternative gratuite »). HelloAsso, gratuit lui aussi pour une association, n'a pas « alternative gratuite ».
- **Description** : le tarif du concurrent, tel que sourcé dans la page, puis « gratuit pour l'organisateur : ni abonnement ni
  commission ». Celui d'Eventbrite dit toujours qu'il vaut pour la France.
- **La règle du 21 décembre tient** : ni les frais de l'acheteur chez Evoly ni Mollie ne sont dans ces textes.

## 24 décembre 2026 : deux petits défauts d'alignement du site

Relevés en mesurant les alignements, corrigés dans les maquettes puis sur le site, dans les sept langues.

- **Accueil et « Votre marque »** : la pastille « evoly.me » commence au même endroit que son libellé « Adresse ». La piste grise
  du choix ne se voit pas sur ce fond gris : sa marge de gauche (3 px) passe à droite, donc rien d'autre ne bouge. Partout
  ailleurs, le choix garde ses 3 px autour.
- **Fonctionnalités, au téléphone** : « Bientôt dans votre espace organisateur » passe sur deux lignes au lieu de finir par « … »,
  et le champ grandit de 15 px. Sur une ligne, il garde sa hauteur.
- **Les deux réglages sont écrits dans la page** (attribut `style`), pas dans les feuilles de style communes : celles-ci sont
  recopiées dans toutes les maquettes, et `apps/web/tools/importer.py` s'arrête si elles diffèrent.

## 24 décembre 2026 : les exemples du site, un vrai nom et une date bientôt passée

Trouvés par la relecture des images des réseaux, corrigés le jour même à la demande du porteur, dans les sept langues.

- **Le Bal des Lumières passe du samedi 9 janvier au samedi 9 octobre 2027** : 39 semaines, donc les mêmes jours de la semaine.
  Tout ce qui en dépend suit : prévente jusqu'au 31 août, ouverture des ventes le lundi 2 août, « Complet vers le 2 octobre »,
  toujours 24 jours avant les portes, les autres billets de l'éventail, le souper du cercle et celui de l'école en novembre.
- **Le calendrier s'ouvre sur le mois en cours** quand aucune date n'est choisie, comme sur `/start/`. Il s'ouvrait sur la date
  d'exemple, ce qui obligerait maintenant à remonter de dix mois.
- **« Cercle polytechnique » devient « Comité du gala »** : c'est le nom d'un vrai cercle de l'ULB, sur le billet du Gala des
  Ingénieurs, situé en plus dans la ville d'une vraie faculté. Même défaut dans les six autres langues : un comité sans nom
  propre partout, et des villes sans école d'ingénieurs (Spa, Kinsale, Knokke, Goslar, Sitges, Stresa, Sintra).
- **Écart avec les maquettes** : les valeurs des billets sont resserrées d'un centième de cadratin, sur le site et à la
  connexion, pour que la date tienne en entier en allemand (« Sa., 9. Okt., 20 Uhr » dépassait de 2 px).
- Les images de partage (site et application) sont refaites avec ces billets.

## 24 décembre 2026 : les images des réseaux sociaux

Les comptes Instagram et LinkedIn d'Evoly montraient encore l'ancien logo et l'ancien modèle (« commission plafonnée »,
Stripe). Quatre pistes montrées, six publications et une bannière chacune, faites avec les vrais objets du site
(`social-networks/`) : l'éventail, le compte à rebours, le gros plan, l'anneau. **Il a retenu l'éventail** pour le profil et
garde les trois autres pour de prochaines publications, sur LinkedIn surtout, sans doute aussi Instagram et Facebook : « tes
créations là sont des bons exemples ». Les publications seront fréquentes : le guide, les règles et l'outil sont dans
`social-networks/README.md`.

- **L'éventail** : les billets de la section Wallet et de l'image de partage, titre au milieu sur le gris clair. On voit une
  billetterie avant d'avoir lu. Les titres sont ceux du site, sauf « Un coup d'œil suffit à l'entrée. » et « Vos couleurs,
  sur chaque billet. », tournés pour tenir sur deux lignes.
- **Exception gardée** : les fonds du compte à rebours prennent les couleurs d'événement, qui vont d'ordinaire aux objets
  (18 décembre). C'est le parti de cette piste, seulement là.
- **Relecture** par un relecteur neuf avant de montrer : un bloquant et dix constats importants, corrigés. « Cercle
  polytechnique », sur un billet d'exemple, est un vrai cercle de l'ULB : « Comité du gala ». Le logo ne penche pas, même
  posé sur un billet ; un montant d'exemple porte « Exemple » ; un seul chiffre rose par image ; la date d'exemple passe au
  samedi 9 octobre 2027, car une image publiée sur Instagram ne se remplace pas.
- **Les textes des profils** : « 100 % gratuite : sans abonnement ni commission », sa formule, dans l'accroche de LinkedIn et la
  bio d'Instagram, comme en haut de l'accueil. Ils finissent par une phrase qui fait agir (« Lancez la vôtre en 2 minutes. »,
  « Vendez vos billets dès ce soir. ») à la place de « Conçue en Belgique », « pas utile ». L'« À propos » de LinkedIn dit
  « gratuit pour l'organisateur », suivi une fois de la note sur les frais de service. Le bouton d'action de LinkedIn et le lien
  d'Instagram (titre « Créer ma billetterie ») mènent à la création (`/start/`), jamais à l'accueil.
- **Les légendes** suivent la même règle : elles finissent par une phrase qui fait agir (« Créez votre billetterie en
  2 minutes : lien dans notre profil »), jamais par « evoly.me » seul. Sur LinkedIn, où un lien s'ouvre, il prend la place
  de ces mots.
- **La bannière LinkedIn au téléphone** : sur la capture du porteur (iPhone de 402 points de large, 24 décembre 2026), le logo
  et son bord blanc la couvrent jusqu'à 420 px, et non 341 : le « e » de « en 2 minutes » était caché. Le texte des quatre
  bannières commence maintenant à 500 px, assez aussi pour un téléphone de 360 points (470 px), et l'outil prévient quand un
  texte commence avant.
- **Vu en ligne** le 24 décembre 2026, sans compte : la photo et les textes des deux profils, et le lien d'Instagram, sont les
  bons. Le porteur a ouvert ce lien dans l'application Instagram, sur son iPhone : « Continuer avec Google » y marche, alors
  que Google dit refuser les navigateurs intégrés aux applications. **Pas vérifié** : la même chose sur Android et dans
  l'application Facebook ; la nouvelle bannière dans LinkedIn, qui montre encore la première ; le bouton d'action de
  LinkedIn, absent de la page vue sans compte.

## 23 décembre 2026 : les finitions de la nouvelle charte

La liste relevée par les trois relecteurs neufs et par le dernier contrôle à l'écran, corrigée le soir même. Rien ne
change dans les écrans validés ; ce qui suit n'a pas de maquette, ou s'en écarte pour une raison.

- **Feuille « Plus » du téléphone** : celle de la maquette (titre « Plus », « Changer d'organisation », les pages, puis
  « Compte »). Trois rangées s'ajoutent à « Compte » : Notifications, la langue et l'installation de l'application, qui
  n'ont pas d'autre place au téléphone. Le bouton « Fermer » du bas part : la poignée, le fond et la touche retour
  ferment la feuille.
- **Adresse inconnue** (RG-UI-03) : l'application répondait par la page anglaise de Next.js. Trois pages la remplacent,
  avec les formes de leurs voisines : sur le site d'un organisateur, sa page, « Voir les événements » et « Retrouver mes
  billets » ; dans l'espace, la navigation reste ; ailleurs, le cadre des petites pages d'Evoly, que reprend aussi
  « Cette adresse n'est pas active », restée à l'ancienne charte. Une exception, voulue : un sous-domaine que personne
  n'utilise (`nom-inconnu.evoly.me`) n'a pas de certificat (RG-DOM-03), donc le navigateur affiche sa propre erreur.
  Sans cette règle, n'importe qui pourrait faire demander des certificats sans fin.
- **Photo qui ne se charge pas** (RG-UI-03) : la teinte de la page prend sa place en haut de page et sur les vignettes,
  les initiales celle du logo ; l'affiche disparaît avec son cadre ; un fond gris pour une photo de la galerie.
- **Commande gratuite** (RG-REF-12) : on annule une place, on ne rembourse rien. « Annuler ma place » et « Garder ma
  place » pour l'acheteur ; « Annuler des billets » et « Fermer » pour l'organisateur, parce qu'« Annuler » à côté
  d'« Annuler 1 billet » voudrait dire deux choses.
- **Annulation d'un événement** (RG-OPT-07) : une option payée avec un billet gratuit, ou achetée seule, n'était pas
  remboursée, alors que la règle le dit depuis le 16 octobre. Trouvé par la relecture de ces finitions, corrigé avec un
  test ; la fiche d'une commande annonce aussi le montant des options qui partent avec les derniers billets.
- **Lieu** (RG-EVT-12) : une rue donnée comme nom du lieu n'est plus écrite deux fois.
- **Lien de confirmation déjà ouvert** (RG-AUTH-15) : l'antivirus d'une messagerie peut l'ouvrir avant la personne. La
  connexion dit alors « Votre adresse est confirmée. Connectez-vous pour continuer. », au lieu de se montrer sans un mot.
  Le double passage vu une fois dans les parcours n'a pas pu être reproduit (4 400 essais) ; il mène au même message.
- **Textes et boutons** : un bouton d'envoi attend tant que rien n'est choisi, et dit quoi faire (« Choisissez les
  billets », « Choisissez quoi rembourser ») ; plus de pluriel entre parenthèses (« 1 remboursable », « 2 remboursables ») ;
  24 px à toucher pour un lien seul sur sa ligne, sans déplacer ce qui l'entoure.
- **Back-office** : le journal d'audit en clair (le code reste au survol), les statuts en français, et un seul format de
  date par usage : « 23 déc. 2026 », « 23 déc. 2026, 21:30 ».
- **Noms d'exemple du site** : l'exemple principal quitte Namur, où existe un vrai Cercle Droit, pour Dinant, comme les
  billets de la connexion ; Westport, Lier, Ronda, Orvieto et Tomar dans les autres langues. Les maquettes et les
  tests gardent Namur : aucun visiteur ne les voit.
- **Écrans jamais vus jusque-là**, regardés avec des données d'essai, au téléphone et à l'ordinateur : revente avec des
  annonces, liste d'attente, fenêtre d'invitation, campagne envoyée, commandes de la boutique, paiement refusé. Corrigé
  au passage : code du billet collé au vendeur, prix d'achat répété, champs de quantité trop larges.

## 23 décembre 2026 : l'éventail de billets, à la connexion et en image de partage

Le panneau A de la connexion (l'encre et le nuage de « + ») était provisoire : « j'aime pas donc on retravaillera ça
uniquement sans toucher au reste ». Quatre pistes montrées (maquette `UIUX/connexion`) : bracelets tissés, piste de danse,
file à l'entrée, éventail de billets. **Il a retenu le 4, « avec les billets »**, et l'a voulu aussi en image de partage.

- **Le panneau** : les billets de la section Wallet de l'accueil, avec leurs textes dans les sept langues ; cinq sur un
  ordinateur, trois au téléphone. Le formulaire n'a pas changé d'une ligne : le panneau écoute la page.
- **La phrase** : « Toutes vos soirées sont ici. », celle de la maquette, n'était « pas hyper beau ». « Votre public vous
  attend. » la remplace, validée le jour même : la forme du slogan (« Ton prochain souvenir t'attend. »), adressée à l'organisateur.
- **Le billet de devant** porte « Organisé par » et le prénom de la personne, lu pendant la frappe dans son nom ou dans son
  adresse, seulement si elle le sépare du reste (« camille.dupont@ ») : « camilledupont@ » ou « cdupont@ » donneraient un
  faux prénom. Une boîte partagée (« contact.bal@ ») garde l'exemple. Le prénom ne quitte pas la page : l'éventail entier
  est tenu hors des sessions enregistrées par PostHog.
- **Au téléphone et sur tablette**, le bandeau se cale sur la colonne du formulaire. Texte du navigateur agrandi : la
  phrase prend toute la place, sans les billets.
- **Mouvement** : l'éventail s'ouvre une fois, puis respire quand un champ reçoit le focus. Rien ne tourne en boucle :
  le bouton pause part avec le nuage.
- **Écarts avec la maquette** : l'épaisseur et le grain des billets, invisibles à cette taille, ne sont pas repris ; noms,
  prix et dates raccourcis là où un billet finissait par des points de suspension.
- **L'image de partage** (site et connexion, sept langues) : le logo, « Votre billetterie, en 2 minutes. » au milieu, sur
  deux lignes, et sept billets en éventail coupés par le bas. Retenue après trois tours : sa propre mise en page (phrase
  en bas à gauche, trois billets à droite) laissait « beaucoup d'espaces blancs », et il est revenu à celle-ci, phrase plus
  grande et billets plus bas pour l'écarter du logo et des billets (49 et 56 px en français, davantage quand le titre
  est plus long). Le titre tient en entier dans les aperçus carrés. Avant, une photo du haut de l'accueil, trop petite pour
  être lue dans un fil. `apps/web/tools/og.mjs` la refait dans chaque langue, avec les billets de la connexion, et s'arrête
  si le nom d'un organisateur y est coupé. Écartés aussi : la phrase en très grand, l'image entière en billet (bleu, rose).
- **Sur l'accueil** néerlandais et allemand, « Ingenieursgala » et « Ingenieursball » se coupaient au milieu du mot sur
  leur billet : « Galabal » et « Galaball ».
- **Les villes du billet de devant** changent dans ces deux dessins (Dinant, Ulm, Lier…) : « Cercle de droit » à Namur et
  « Fachschaft Jura » à Fribourg existent vraiment, et l'image aurait laissé croire qu'ils vendent avec Evoly.
- **Relecture** par un relecteur neuf avant de montrer le résultat codé : trois bloquants et trois constats importants,
  tous corrigés (sessions enregistrées, animations réduites, texte agrandi, faux prénoms, alignement, noms réels).
- **Les bracelets** de la piste 1, qu'il « adore », sont gardés pour un service à venir (`docs/A_FAIRE.md`, « Plus tard »).
- **Pas vérifié** : un vrai iPhone clavier ouvert (Safari peut remonter la page et cacher le bandeau pendant la frappe).

## 23 décembre 2026 : la vente à l'entrée, pendant l'événement

La caisse refusait toute vente dès le début de l'événement, sauf fermeture des ventes réglée plus tard. Règle retenue
(RG-POS-09) : seuls la validité de son lien et la pause des ventes l'arrêtent. Écrans sans maquette :

- **Rien en vente** (ventes en pause ou pas encore ouvertes, tarifs tous fermés) : une phrase grise centrée, comme
  « Aucun résultat » de la recherche, à la place des tarifs et des boutons.
- **Refus** : sa raison sous les boutons (« Il ne reste que 3 places pour ce tarif. », « Ce tarif se vend par 2 au
  minimum. »), avec les textes déjà écrits pour l'achat en ligne ; plus de « vérifiez les places » pour tout.
- **Confirmation** d'une vente : effacée dès que la suivante commence, pour ne pas passer pour la sienne.
- **Page de la caisse, encore vide** : elle ne disait que « Aucune vente sur place ». Elle explique maintenant le lien
  de caisse et mène à sa création, formulaire ouvert, « Caisse » et la vente déjà cochée ; si un lien peut déjà vendre,
  elle y mène. Rien de tout cela une fois l'événement passé. Dans la liste, un tel lien porte « vente sur place ».
- **Textes** : « Fermeture » ne concerne plus que la vente en ligne, et la rangée « Ventes » des réglages le dit ; le
  lien bénévole annonce « espèces ou QR code ». Sur le site, l'aide et les pages gala, souper, cercles et bal de rhéto
  ne demandent plus de régler la fermeture après le début ; leurs maquettes portent le même texte.

## 23 décembre 2026 : personnalisation de la billetterie, côté serveur

Maquette de l'application validée par le porteur (section « La personnalisation »). Choix faits la nuit du 23, sans
question au porteur, au plus près de la maquette (RG-BRD-04 à RG-BRD-07) :

- Les cinq polices prêtes sont servies aux pages et aux e-mails en WOFF (`public/fonts/brand`), deux fois plus légères
  que les TTF de la maquette : les mêmes tables, compressées sans rien y changer (mêmes dessins, mêmes mesures dans
  Chromium). Les TTF dessinent le nom de l'événement sur le billet PDF.
- Une police importée (WOFF2, OTF ou TTF, que la maquette ne limite pas) : 2 Mo au plus et 10 par organisation, pour
  que la page se charge vite ; elle est servie par `/api/public/fonts/<id>`, à l'adresse de la page qui l'utilise, la
  politique de sécurité des pages n'autorisant que leurs propres polices. Son nom est celui de la police.
- Les couleurs d'un événement vont ensemble dès qu'il a son propre style prêt (style, fond, boutons, en-tête, une
  couleur vide restant « Automatique ») : la section « Couleurs » de la maquette se règle d'un bloc. Un événement réglé
  avant, sans style prêt, garde son mélange couleur par couleur.
- Texte du bouton : 24 signes, comme la maquette (40 avant) ; un texte plus long déjà enregistré est gardé tant qu'il
  ne change pas.
- Images d'un événement : 10 Mo au plus, comme la maquette, puis réduites à l'import (photo à 2 400 px, affiche dans
  1 600 × 2 400 px, photos en plus à 2 000 px), dans leur format. La bannière et le plein écran sans photo, l'affiche
  sans affiche donnent l'en-tête de couleur (la note « Sans affiche : l'en-tête de couleur » de la marque).
- La copie d'un événement garde toute son apparence (avant, seulement ses deux couleurs).
- Billets et pass (RG-BRD-05) : un style prêt sans couleur réglée donne au billet la teinte de la maquette (Cobalt et
  Ciel, Nuit, Jaune profond, Lie-de-vin). La photo n'est sur le billet PDF, le pass Apple et la carte Google que si la
  page l'a en bannière ou en plein écran, comme dans la maquette ; sur la carte Google, en bandeau, sans voile (Google
  n'y pose aucun texte). Sur la photo voilée, libellés, mot du bandeau et date gardent leur couleur s'ils restent à
  4,5:1 sur une photo toute blanche, sinon ils passent au blanc : on ne connaît pas la photo que l'organisateur
  choisira.
- Limite connue : Google garde l'image en bandeau d'une carte déjà ajoutée quand l'organisateur retire la photo (la
  mise à jour ne fait que remplacer ce qu'elle envoie) ; une nouvelle photo la remplace bien.

## 23 décembre 2026 : la boutique, la revente, le paiement sur place et la billetterie intégrée

- Ces pages n'ont pas de maquette : elles reprennent les formes de la billetterie. Titres d'écran (28 px en 400),
  images aux arrondis de la marque, rangées à filets (panier, tarifs de la billetterie intégrée), compteurs de
  quantité de la page de vente, badges d'état de la charte (« Épuisé », état d'une commande), notes d'erreur en encart
  gris avec leur pastille, boutons de la charte (le principal à la couleur de la marque).
- Une valeur d'option (taille, couleur), « Retrait » ou « Livraison », un lieu de retrait ou un mode de livraison se
  choisissent dans la carte de choix de la charte (filet gris, l'encre doublée quand elle est choisie), au lieu des
  pilules noires d'avant.
- La billetterie intégrée garde son fond blanc et prend le bouton principal de la charte : plus de charbon ni de
  crème.

## 23 décembre 2026 : l'onglet « E-mails » de la Marque

- Les onglets de la Marque suivent la maquette : Apparence, Page de l'organisation, E-mails, Adresse et domaines.
  L'onglet « E-mails » n'a pas de maquette : il reçoit le nom d'expéditeur et l'adresse de réponse, qui quittent
  « Page de l'organisation » (icône, réseaux, mention Evoly). L'apparence des e-mails suit celle de la marque
  (RG-BRD-05) et se règle dans l'Apparence.
- Chaque onglet n'enregistre que ses réglages : enregistrer les e-mails ne remet pas la mention Evoly, absente de
  leur formulaire.

## 23 décembre 2026 : les aperçus E-mail, Billet et Wallet de l'Apparence

Comme la maquette (« Aperçu » : Page, E-mail, Billet, Wallet), dans l'Apparence de la marque et de chaque événement :
au-dessus de l'aperçu sur ordinateur ; au téléphone, dessous, en parts égales. Les trois aperçus sont faits par le
serveur avec le code de l'envoi (le gabarit de l'e-mail de commande, le plan du billet PDF, le contenu et les images
du pass Apple) et les réglages pas encore enregistrés, un peu après chaque changement ; rien n'est enregistré ni
envoyé. Écarts :

- L'e-mail est le vrai e-mail de commande (son en-tête, ses lignes, le bloc libre de l'événement), pas le corps
  simplifié de la maquette ; la messagerie autour (objet, expéditeur, pièces jointes) suit la maquette. Le total n'a
  pas les frais de service, jamais montrés à l'organisateur.
- La photo de l'en-tête et le logo y sont mis dans l'aperçu même : l'e-mail est isolé de la page (sans scripts ni
  origine) et n'a rien à charger.
- Le billet est la première page du PDF, dessinée en image (SVG) avec le même plan ; ses textes sont des tracés.
- Le pass reprend la face de l'iPhone de la maquette ; son fond flouté est une approximation de celui de l'iPhone.
  La carte Google n'a pas d'aperçu (la maquette n'en montre pas).
- Sans événement, l'exemple de l'aperçu de la page (« Bal folk des Rois ») ; dans la marque, l'événement suit la
  marque entière, comme l'aperçu de la page. Une image ne vient que des fichiers importés dans Evoly.

## 23 décembre 2026 : la billetterie, dernière passe de la nuit

- **Plan de salle** (l'éditeur, le plan d'occupation et le choix des places) : la scène suit le thème, en encre de
  jour, en clair de nuit et aux couleurs de la marque sur la billetterie (de nuit, elle se fondait dans le fond du
  plan). Plus de capitales espacées : les libellés par défaut, enregistrés en capitales (« SCÈNE », « ÉCRAN »,
  « ZONE DEBOUT »…), s'affichent en minuscules et sans espacement ; un libellé saisi par l'organisateur s'affiche tel
  quel. Les noms des rangs et les textes posés sur le fond du plan suivent aussi le thème ; la pastille « Vos places »
  de la légende prend le contour rose de la place.
- **Logo sur l'en-tête de la page de vente** (téléphone) : posé comme sur le billet, sur une pastille blanche à
  l'arrondi de la marque ; un logo blanc à même la couleur, un logo opaque en sa propre pastille, un logo illisible
  partout laisse le nom seul. Raison : un logo foncé, le cas le plus courant, disparaissait sur l'en-tête foncé.
- Marques réglées avant cette nuit, essayées sur la page de l'organisation et la page de vente (couleurs, Bebas Neue
  et Poppins, coins carrés, logo ; fond indigo, Playfair Display et Lora, très arrondi) : couleurs, polices, formes
  et logo gardés. Le parcours d'achat de nuit et à 390 px, dans les sept langues : aucun débordement relevé.

## 23 décembre 2026 : la billetterie, constats de la relecture d'ensemble

- **Sans réglage** (ni couleur ni style prêt), l'en-tête et les vignettes prennent la lueur bleue de la maquette de
  l'application (« celle d'un événement créé sans choisir » : #3B6DFF sur #1A2A66 vers #0B1230) et la tuile des
  initiales le bleu #1E6BFF, au lieu de la teinte grise du billet par défaut. Le billet en PDF et le pass gardent leur
  défaut validé (maquette des billets du 22 décembre).
- La mention « Billetterie propulsée par Evoly » reste au premier enregistrement de la marque (l'éditeur et
  l'enregistrement la supposaient masquée sans réglage, la page la montrait), comme dans les images d'aperçu des liens.
- Paiements pas encore activés : un événement dont rien ne s'achète encore n'a sur la page de l'organisation ni
  « dès » ni « Réserver », mais « Voir l'événement » (la page dit « Bientôt en vente ») ; un tarif gratuit s'achète.
- Page des billets : sans titulaire, le nom de l'acheteur sous le QR code (maquette « Billet »), avec « Modifier le
  titulaire ». Gardé : « Demander un remboursement » sur une commande gratuite, qui annule la place (US-REF-01,
  parcours des remboursements) ; ses mots pour 0 € restent à revoir dans les sept langues.
- Sur ordinateur, le titre « Vos coordonnées » garde le haut de « Billets », aligné sur « Date » et « Lieu » ; la
  barre du haut et le pied de la page de l'organisation et de la page des billets prennent les bords de leur colonne.
  « Mes billets » écrit la date comme le billet. L'aperçu du téléphone de l'Apparence garde les titres du téléphone
  (52 px, 56 px en Big Shoulders), quelle que soit la largeur de la fenêtre.
- Écran Étiquettes (sans maquette, formes de la charte) : un seul bouton principal, « Télécharger les étiquettes » ; le
  guide et la page test en secondaires, sur une ligne à l'ordinateur et pleine largeur au téléphone. Sans place, les
  étiquettes et le guide sont inactifs et le résumé « 0 étiquettes » disparaît (la page test reste). Libellés des
  champs et titre de l'aperçu comme ailleurs dans l'application ; les champs d'une rangée alignés par le bas.

## 23 décembre 2026 : la billetterie, retours des parcours complets

- Au téléphone, la page de vente n'a pas de barre du haut (maquette) : le logo de l'organisateur, s'il en a un, se
  place devant son nom, sous le titre. Un organisateur qui a un logo le voit sur sa page ; sans logo, rien ne change.
- Sur la billetterie, un bouton principal inactif garde la couleur et la forme réglées par l'organisateur, atténué à
  40 % (au lieu du gris des boutons inactifs de l'application) : « les réglages déjà faits gardent leur rendu », et
  rien ne passe du gris à sa couleur quand il devient actif.
- Les parcours complets tournent en http (`http://localhost:3001`) : la règle de sécurité des pages n'y laissait
  passer que les images en https, et le logo importé, servi par l'application, ne s'affichait pas sur la page de
  l'organisation (une autre adresse). Quand l'application tourne en http, son adresse s'ajoute aux sources d'images ;
  en production (https), rien ne change.
- Les parcours suivent la maquette : un prix de tarif avec ses centimes (« 18,00 € »), et le titre de la page des
  billets (« C’est réservé », en espagnol « Reservado »).

## 23 décembre 2026 : la page des billets et « Retrouver mes billets », écarts avec la maquette

Comparées à la maquette (cadres « Billet » et « Retrouver mes billets ») à 390 px : « C’est réservé » et sa pastille,
l'adresse où les billets sont partis, un billet à la fois (l'événement, sa date et son lieu en haut, une découpe à
encoches, le QR code, le titulaire et le code), les flèches et « Billet 1 sur 2 », puis « Ajouter à Apple Wallet »
pour le billet affiché et « Télécharger le PDF ». Écarts :

- L'en-tête et le pied de l'organisation restent, comme sur ses autres pages.
- Gardés sur le billet : « Ajouter un titulaire » (ou « Modifier le titulaire ») et « Revendre ce billet » ; sous
  les boutons, « Ajouter au calendrier » (et « Rejoindre en ligne » pour un événement en ligne).
- Gardés en bas, en petit : « Un QR code par personne », le remboursement, la référence de la commande et le total
  payé, puis « Tous mes billets Evoly ».
- Les badges officiels d'Apple et de Google remplacent les boutons Wallet s'ils sont déposés dans `public/wallet`.
- Une commande non payée (paiement refusé, en cours de confirmation, réservation expirée) garde le même titre d'écran
  avec la pastille de son état, puis « Réessayer le paiement » ou « Retour à l'événement ».
- Sur ordinateur (sans maquette), la même colonne, centrée.

## 23 décembre 2026 : l'étape de paiement, écarts avec la maquette

Comparée à la maquette (cadres « Paiement en cours » et « Paiement refusé ») à 390 px : au téléphone, une étape à
part, plein écran, avec son retour (« Modifier ma sélection ») et son titre « Vos coordonnées », qui reçoit le focus ;
le récapitulatif dans un bloc gris, le total sous un filet, les montants avec leurs centimes comme la page de vente ;
le cadenas sur « Payer », un cercle qui tourne et « Paiement en cours » pendant l'envoi ; une erreur en tête, au
dessin du refus. Écarts :

- Le temps de réservation reste écrit, en petit sous le titre (« Vos places sont réservées pendant 9:59 »).
- Ni « (i) » près des frais de service ni « Ajouter un code promo » dans le récapitulatif : le code se saisit avec le
  choix des billets (le prix est fixé à la réservation) et les frais restent une note en petit.
- Sous le bouton, en petit, toutes les mentions d'avant : règle de remboursement, frais non remboursables,
  conditions de vente, confidentialité, pas de droit de rétractation et la page de Mollie qui suit.
- Les textes d'avant gardés : « Vos billets seront envoyés à cette adresse. » et « Recevoir les actualités de » suivi
  du nom de l'organisation.
- Sur ordinateur (sans maquette), l'étape prend la place des billets dans la colonne de droite et son titre remplace
  « Billets ». Le refus de la banque s'affiche au retour de Mollie, sur la page de la commande.

## 23 décembre 2026 : l'Apparence, de la marque et d'un événement, écarts avec la maquette

Comparée à la maquette (cadres « Apparence de l'événement » et « Apparence de la marque ») à 1 280, 1 440 et 390 px :
un même éditeur pour la marque et pour un événement, chaque groupe « Comme la marque » ou « Modifié pour cet
événement », avec « Revenir à la marque », l'aperçu en direct et la barre « Modifications non enregistrées ». Écarts :

- Les onglets du haut viennent de la coque de l'application (autre chantier) : la marque garde « Votre marque », sans
  onglet « E-mails » ; l'événement garde la rangée « Style de la billetterie, Images, E-mails », absente de la
  maquette, et « Prévisualiser » à la place de « Voir la page ». « Images » mène maintenant à la section des images
  de l'éditeur.
- L'aperçu ne montre que la page : le choix « Page, E-mail, Billet, Wallet » de la maquette viendra avec les aperçus
  de l'e-mail, du billet et du pass.
- Au téléphone, l'aperçu est en haut, réduit de moitié dans une boîte de 280 px, comme la maquette ; les réglages
  restent le formulaire de l'ordinateur, pas les rangées qui ouvrent une feuille de la maquette.
- Une photo en plus se retire par une petite croix dans son coin, visible sans survol (au doigt, pas de survol) : la
  maquette ne montre pas comment la retirer.
- Gardés, hors de la maquette : les deux couleurs tirées du logo à son import (cahier des charges, marque), sous les
  couleurs ; l'icône de l'onglet, les réseaux, le nom et l'adresse de réponse des e-mails et la mention Evoly, dans
  l'onglet « Page de l'organisation », en rangées A3.
- Pour un événement, « Arrondi » et « Stack Sans (Evoly) » s'écrivent (`evoly`, `stack-sans`) dès que le groupe
  quitte la marque : vides, ils suivraient la marque. Le texte en « Stack Sans (Evoly) » garde, comme pour la marque,
  la police de texte qui accompagne Gloock (Crimson Pro).

## 23 décembre 2026 : la page de l'organisation, écarts avec la maquette

Comparée à la maquette (cadres « La page de l'organisation, sans réglage » et « La même, à ses couleurs ») à 390 px,
de jour et de nuit : mêmes mesures, sauf ces écarts voulus.

- La date du prochain événement s'écrit comme sur la page de vente : « Mardi 5 janvier, 20:00, Wépion » (l'année pour
  une date à plus de dix mois) ; son titre se coupe en lignes équilibrées (la maquette force « Bal folk / des Rois »).
- En bannière, en affiche et en plein écran, la photo de l'événement fait le haut de sa carte, comme la maquette ;
  sans photo, la teinte et le titre. Dans « À l'affiche », la vignette d'un événement est sa photo s'il en a une, sinon
  la teinte et son titre (les autres événements de la maquette n'ont pas de photo).
- Gardé, absent de la maquette : « Plus que N places » et « Complet » (RG-PUB-02), « Voir l'événement » sur un
  événement complet, la boutique (US-SHOP-04) et « Vous y étiez ? » (RG-PUB-07), dans les mêmes rangées, avec le lieu.
- Les réseaux sous le nom disparaissent : ils sont dans le pied de page, comme sur la page de vente. Le point qui
  pulsait près de « Ce soir » et les affiches dessinées (trois compositions) cèdent la place à la teinte.
- Sur ordinateur (sans maquette) : la colonne du téléphone, centrée sur 736 px comme la colonne de la page de vente,
  la carte mise en avant sur 320 px de haut et « À l'affiche » sur deux colonnes.

## 23 décembre 2026 : la page de vente allégée, écarts avec la maquette

Comparée à la maquette (cadres « Page de vente, allégée », « Plus bas » et « Sur ordinateur ») à 386 et 1 280 px, de
jour et de nuit, dans les quatre dispositions : mêmes mesures, sauf ces écarts voulus.

- Ce que les règles demandent reste dans le bloc des billets : la ligne « Frais de service » et le prix des billets dès
  qu'un billet payant est choisi (RG-FEE-22), le lien « J'ai un code promo » (un code de prévente débloque des tarifs,
  et le prix est fixé à la réservation) et « Déjà acheté ? Retrouver mes billets ».
- La règle de remboursement est aussi sur ordinateur, sous les photos (RG-REF-11 : avant l'achat, partout).
- L'heure s'écrit comme partout dans Evoly (« 20:00 »), pas « 20 h », suivie de la fin si l'organisateur l'a donnée
  (« 20:00 - 01:00 » dans les 24 heures) ; ni fuseau horaire ni compte à rebours, comme la maquette. Le titre de
  l'en-tête se coupe en lignes équilibrées (la maquette force « Bal folk / des Rois »).
- Au téléphone, l'en-tête fait 196 px : les 240 px de la maquette comptent la barre d'état de l'iPhone (44 px).
- La section « Organisateur » est cachée par défaut (« 4 sur 5 » dans l'Apparence) : le nom de l'organisation est déjà
  sous le titre. Visible, elle montre le nom et les réseaux de la marque. Les réseaux restent aussi dans le pied de
  page, absents de la maquette : sans eux, les liens réglés par les organisateurs disparaîtraient de leurs pages.
- Sans billet choisi, la barre d'achat dit « 0,00 € » et « Choisissez vos billets », bouton grisé ; le prix d'un tarif
  garde ses centimes (« 18,00 € »), comme la maquette.
- « Complet » devient « Épuisé » sur la pastille d'un tarif, comme la maquette ; le bouton collant « Voir les billets »
  disparaît : au téléphone, la barre d'achat reste en bas de l'écran.
- L'aperçu de l'espace organisateur montre la page avec son apparence, posée sur l'aperçu seul (jamais sur l'espace).

## 22 décembre 2026 : billets PDF et pass Wallet dans la nouvelle charte

Maquette validée par le porteur le 22 décembre (« Je valide », avec les réglages par défaut) :
`UIUX/billets-wallet.html`, avec ses sources, ses écarts et sa relecture dans `UIUX/charte/billets-wallet-sources.zip`.
Pour le billet PDF et les pass, elle remplace l'entrée du 21 novembre 2026 là où elles diffèrent.

- **Couleur profonde**, comme le billet du Wallet de l'accueil : un dégradé tiré de la couleur de l'événement, avec
  une lueur plafonnée pour que le texte blanc reste lisible. La carte Google garde la couleur exacte (Google n'accepte
  qu'un aplat), à peine plus foncée ou plus claire, dans la même teinte, si ses libellés passaient sous 4,5:1.
- **Billet PDF** : un bandeau en couleur en haut de la page (pas le billet entier) ; au-dessus du nom, ce qu'est la
  page (« Billet », « Billet 1 sur 2 », « Retrait des options », « Billet désactivé · Revendu ») ; le jour en grand
  en Stack Sans Notch ; la police du style de l'événement sur son nom seulement, tout le reste en Stack Sans.
- **Pass Apple** : la date en grand à côté du nom ; sur la face, la date en tête, puis l'heure, la ville, la place, le
  tarif, le prix et le titulaire ; tout en entier au dos. **Carte Google** : date, heure, portes, tarif, rang, place
  et titulaire, l'heure écrite comme Android (« 20:00 »), tout en entier dans les détails.
- **Logo** sur une pastille blanche, sur les trois supports. **Sans marque** : le thème d'Evoly, l'anneau du logo dans
  la pastille, les libellés en rose sur l'encre.
- Un champ n'est montré que s'il a une valeur ; un prix, une heure ou une place ne se coupent jamais.
- Un billet qui ne vaut plus porte le nom du scanner (« Billet désactivé · » puis la raison), sans QR code, sans
  consignes d'entrée ni conditions de remboursement.

Écarts du code avec la maquette, et leur raison :

- Une rangée « Table » sur le PDF et au dos du pass quand le billet a une table : la maquette n'en avait pas d'exemple.
- Un contenu plus long que les exemples : le QR code passe de 212 à 196 puis 180 px et le lieu se coupe sur deux
  lignes, pour que tout tienne sur la page.
- Le logo de la marque fait au plus 340 px de large sur le PDF et 146 points dans la pastille du pass Apple.
- Un caractère absent de Stack Sans (µ, ƒ, №) s'écrit en Helvetica plutôt que de disparaître.
- Pass Apple : sans ville, la face donne le nom du lieu ; sans adresse, le dos donne le lieu.
- L'anneau d'Evoly seulement quand aucune marque n'est réglée (ni nom affiché, ni logo, ni couleur, RG-BRD-03) : une
  organisation qui n'a réglé que son nom a son initiale dans la pastille.

Ajoutés après la relecture des fichiers produits (cas limites : couleurs extrêmes, logos, noms très longs) :

- Le nom de l'organisateur, en haut du PDF, s'arrête (« … ») avant la partie claire de la lueur s'il y passait sous
  4,5:1 ; il est en entier dans « Organisé par ». L'exemple « long » de la maquette était à 4,33:1 : son nom s'arrête
  désormais à « …et de g… ».
- Une couleur très pâle garde une lueur de sa teinte (doré pour un jaune presque blanc), plutôt qu'un gris.
- Un logo opaque (un JPEG, sans transparence) devient lui-même la pastille : son fond, blanc, noir ou en dégradé,
  prolongé jusqu'aux coins, sans cadre blanc autour. Un logo fait pour un fond foncé (un logo blanc) est posé à même la
  couleur : sur la pastille blanche, il disparaîtrait.
- Google : le favicon sur le disque blanc de la maquette (sur l'encre s'il ne se lit pas sur le blanc) ; sans favicon,
  le logo dans le rond, comme sur sa pastille (un logo blanc, sur l'aplat de la carte s'il s'y lit ; un logo opaque,
  sur son propre fond), sinon l'initiale.
- Google, billet qui ne vaut plus : inactif (Google le range dans ses passes expirées), gris, sans QR code, son état en
  tête des détails mais pas sur la face : une rangée ajoutée à la face remplacerait celles de Google pour tous les
  billets de l'événement. À essayer sur un vrai Android.
- Pass Apple : la date en grand recule de 2 points vers la gauche, le mois aussi ; dans la maquette, le dernier chiffre
  débordait de l'image, qui l'aurait coupé.
- Au dos du pass Apple, « Organisé par » donne le nom et l'adresse sur une ligne, séparés par « · », comme le PDF.

Essayé sur un vrai iPhone le 22 décembre 2026 (pass de démonstration signé avec le vrai certificat) : conforme à la
maquette, sauf ce que Wallet impose et qu'un pass ne règle pas. Les libellés et la date d'en-tête sont en capitales
espacées. Le nom de l'organisateur prend la couleur des libellés (#BABFD1 sur ce bleu) et se coupe plus tôt
(« Cercle des étudian… »). Les rangées sont plus serrées, « Lieu » se place à gauche de la date en grand (Wallet garde
la deuxième rangée à côté de la vignette), et le QR code est un peu plus petit, posé en bas.

Jaune, choix du porteur le 22 décembre 2026 sur une comparaison côte à côte : un événement jaune garde les teintes
profondes (dégradé de #5A4A12 à #1F1A06, texte blanc), comme les autres couleurs, sur le billet PDF, le pass Apple, la
page de vente et les e-mails. L'aplat jaune vif à texte noir, essayé parce que le jaune foncé peut paraître kaki, est
écarté ; seule la carte Google le garde (Google n'accepte qu'un aplat).

## 22 décembre 2026 : kit d'installation de salle dans la nouvelle charte

Maquette validée par le porteur le 22 décembre (« oui je valide ») : `UIUX/kit-de-salle.html` (étiquettes de places,
page test, guide de pose), avec ses sources, sa relecture et l'essai des noms longs dans
`UIUX/charte/kit-de-salle-sources.zip`. La facture Pro, proposée dans la même maquette, n'est pas refaite : Evoly
devient gratuit pour l'organisateur.

- **Polices** : Stack Sans Notch pour le rang et la place (comme le grand chiffre du billet), Text pour les textes,
  Headline pour les titres du guide et les panneaux. « Rang », « Place » et le nom du bloc ne sont plus en capitales.
- **Bandeau** en retrait, à coins arrondis, et l'encre à 5 mm au moins du bord de la feuille : une imprimante de
  bureau n'imprime pas plus près. **Classique** : la teinte profonde du bandeau du billet, l'encre d'Evoly sans
  marque. **Couleur de zone** : la couleur exacte de la zone, le texte à l'encre ou en blanc, le plus lisible des
  deux ; une zone sans couleur prend l'encre. **Économe** et **Contraste** sans aplat ; Contraste toujours sans logo.
- Un filet sépare le rang de la place (« Table 12 » et « Place 4 » ne se lisent plus « 124 ») ; les chiffres ont le
  même corps dans tout le document.
- **Logo** placé comme sur le billet : sur une pastille blanche ; un logo opaque devient sa propre pastille ; un logo
  blanc se pose à même le bandeau, jamais sur le blanc. Il cède sa place au nom du bloc, jamais coupé (deux lignes au
  besoin).
- « Réservé » et le pictogramme des places pour personne à mobilité réduite dans le bandeau, sur des pastilles
  blanches, cerclés sans aplat ; « Réservé » garde un point orange, à l'encre en Contraste.
- Papier à découper : un seul trait de coupe entre deux étiquettes.
- **Page test** : le titre, le format et la consigne dans les deux premiers cadres, sans toucher un trait, avec une
  phrase sur les traits du bord de la feuille.
- **Guide** : la page test en première étape ; étapes numérotées dans des carrés gris ; plan sur fond gris clair avec
  le numéro de chaque table et sa place 1 ; chaises par rang en tableau à cocher ; « places 1 à 12 » en toutes
  lettres. Les panneaux de zone, affichés au public, ne portent plus le conseil pour le sol, qui reste dans le guide.
- Les places d'une table se posent dans l'ordre de leurs numéros, en faisant le tour à partir de la place 1, plutôt
  que de gauche à droite face à la scène (RG-ETIQ-05).

Écart du code avec la maquette : le pictogramme des places pour personne à mobilité réduite est dessiné à sa taille
exacte, la maquette arrondissait son échelle. Pour le reste, le code concorde avec la maquette à 0,05 mm près
(images à 600 points par pouce des quatre modèles, de la page test et des pages du guide).

Ajoutés pour les cas que la maquette ne montrait pas, relus sur 352 PDF d'essai (11 formats, 4 modèles, 4 sortes de
logo, avec et sans nom d'événement), sur le guide d'une salle de 1 360 places et sur le kit dans les 7 langues :

- Une grille personnalisée aux étiquettes de moins de 30 mm de haut reçoit le dessin d'une étiquette de 30 mm, réduit
  à sa taille, et un peu plus près du bord de la feuille pour garder les 5 mm.
- « Réservé » se réduit à son point plutôt que d'écraser le nom du bloc sous son corps minimal : sur une étiquette
  très étroite, ou à côté d'un nom fait d'un seul long mot, surtout avec un mot plus long dans une autre langue
  (« Gereserveerd »).
- Le nom de l'événement en pied d'étiquette ne descend pas sous 5 points ; trop long, il s'arrête sur « … ».
- Le repère de feuille (« Feuille 1/3 · Parterre, rangs A et B ») tient dans la marge du haut, à 5 mm du bord, et
  s'arrête sur « … » s'il est trop long.
- Page test : ses textes restent à 5 mm du bord de la feuille ; si les deux premiers cadres sont trop petits, ils
  passent au-dessus de la grille et chaque cadre garde son numéro.
- Guide sans plan (aucune place positionnée) : la deuxième page s'appelle « Chaises par rang », et les cartes de la
  feuille de route, plus courtes, vont par huit. Un long tableau des chaises continue sur les pages suivantes avec
  l'en-tête de ses colonnes ; le texte trop long d'une carte s'arrête sur « … ».
- Chaque PDF a un titre (« Étiquettes de place · » ou « Guide de pose · » suivi du nom de l'événement, « Page test
  d'alignement »), sa langue et Evoly comme créateur.
- L'aperçu de la page « Étiquettes » de l'application (23 décembre) est la première feuille du PDF elle-même : le même
  code la dessine en SVG, glyphes de Stack Sans compris, au lieu d'un dessin à part qui finirait par s'en écarter
  (Chromium et le PDF à 150 points par pouce : mêmes formes, seul le lissage des bords diffère).

## 22 décembre 2026 : le code du nouveau site, écarts avec les maquettes

Le nouveau site est codé à partir des maquettes validées (`apps/web`, sur sa branche, pas encore publié). Chaque page
est comparée à sa maquette au pixel près, écran par écran, à 1440, 1366, 768 et 375 px (`apps/web/tools/pixels.mjs`).
Écarts :

- Accueil et Fonctionnalités : le pied de page à quatre colonnes des autres pages (le plan du site) au lieu des trois
  colonnes de leur maquette, pour que l'accueil porte les liens vers le guide, les tarifs et les autres pages, et que
  le cadre soit le même partout. Seul écart visible : aucun pixel ne change au-dessus du pied, aux quatre largeurs.
- Les 26 autres pages : identiques au pixel aux quatre largeurs. Les pages légales prennent le texte du dépôt
  (`apps/web/legal`) : la politique cookies et la politique de confidentialité ont changé depuis les maquettes
  (PostHog, 21 décembre 2026), elles sont donc plus longues ; leur mise en page est celle des maquettes.
- Le guide à 375 px : 865 pixels de lissage dans le téléphone de l'étape 3 au lot 3, à moins d'un pixel (aucun au
  lot 4) ; positions, tailles et styles y sont ceux de la maquette, vérifiés élément par élément : l'écart vient du
  dessin du navigateur.
- Invisibles : le parcours de création n'est plus préchargé tant qu'il reste dans l'app (une autre adresse) ;
  canonical, hreflang et Open Graph ajoutés à l'accueil et à Fonctionnalités ; icônes du nouveau logo en fichiers ;
  Fonctionnalités a sa propre meta description (la maquette reprenait celle de l'accueil, `docs/SEO.md` en veut une
  par page).
- À propos : en ligne, le nom de l'éditeur et ses initiales, tirés des mentions légales (`apps/web/legal/legal.md`),
  remplacent « [Prénom Nom] » et « PN » de la maquette ; un aperçu garde la maquette.
- Les 6 autres langues (17 pages chacune) partent des pages françaises, à la même mise en page. Evoly ou HelloAsso
  n'existant qu'en français, ses liens sont retirés des autres langues (pied de page, page des comparatifs et ses
  sources 6 et 7, « Pour aller plus loin » de Billetweb), et HelloAsso des textes qui le citaient. Les exemples de
  démonstration (le bal, ses organisateurs, les personnes, les villes, les adresses) sont adaptés au pays principal de
  chaque langue (`apps/web/i18n/exemples.md`).
- Les prix, heures et grands nombres prennent le format de chaque langue, celui des navigateurs (« €22.00 » et
  « 8 pm » en anglais, « 22,00 € » et « 20 Uhr » en allemand) ; le français garde celui des maquettes. Quelques
  traductions sont raccourcies pour garder la mise en page des maquettes (un titre ou un bouton qui passerait sur deux
  lignes) ; les mots longs des pieds de page allemand et néerlandais se coupent à 768 px. Restent sur deux lignes,
  comme un texte plus long le veut : « Revendu au prix payé » en néerlandais, en italien et en portugais, « Quand
  choisir … ? » des comparatifs (déjà sur deux lignes en français pour Eventbrite), « Non listée » à 375 px (le mot de
  l'application) et quelques questions de la FAQ. Dans l'éventail de billets du bas de l'accueil, un nom trop long
  finit par des points de suspension, comme « Cercle des étudiants … » en français ; et la pastille « Billet valide »
  de la revente s'allonge quand la légende d'en face passe sur deux lignes, comme dans la maquette française à 768 px.
- Référencement (`docs/SEO.md`) : le title d'un comparatif commence par la requête (« Alternative à Eventbrite : Evoly
  ou Eventbrite ? », changé le 25 décembre 2026) ; la description de chaque page de fonction, des comparatifs et de
  l'aide dit le prix (« Sans abonnement ni commission ») (`TITRES` et `DESCRIPTIONS` dans `apps/web/build.py`).
  L'image d'aperçu des liens est le haut de l'accueil de chaque langue, sans les liens de la barre
  (`apps/web/tools/og.mjs`). `llms.txt` est réécrit pour le nouveau site, en liens Markdown ; l'éditeur y est la
  société, comme dans les données structurées. Au téléphone, la liste des quatre supports de l'accueil et de « Votre
  marque » se prend au clavier quand elle défile, avec un nom (axe) ; rien ne change à l'écran.
- Le bandeau des cookies n'a pas de maquette : c'est la fenêtre du design system (son ombre ; au téléphone, sa marge
  de 24 et ses boutons empilés en taille L), posée en bas de l'écran sans voile, aux marges de la page, avec les textes
  et les trois boutons de même forme de l'app (refuser est aussi simple qu'accepter). Il fait 40 rem de large au plus,
  contre 30 pour une fenêtre, pour que ses trois boutons tiennent sur une ligne dans les 7 langues ; plus étroit, ils
  s'empilent en pleine largeur, jamais un seul à la ligne. Le pied de chaque page gagne « Gérer les cookies » sous
  « Cookies » : une ligne de plus dans « Aide et informations », le pied 38 px plus haut, parce que le choix doit
  pouvoir se changer à tout moment (RG-RGPD-04). Au-dessus du pied, rien ne change. Refait le 25 décembre 2026 (plus
  haut).
- Invisibles, pour html-validate et Lighthouse (`docs/SEO.md`) : les pastilles de couleur de l'accueil et de « Votre
  marque » ne sont plus dans un formulaire, ni la barre de côté de l'illustration dans une navigation ; la phrase de
  Saro est transparente tant qu'elle est hors de l'écran (ses mots pâles s'allument quand elle y entre, comme avant).
  Aucun pixel ne change, aux quatre largeurs.
- La création rapide (`/start/`, lot 11) : le parcours 2 de `UIUX/creation-rapide-tour-2-1.html`, relié à l'app,
  dans les 7 langues. Au pixel, la question de l'heure ne diffère de la maquette que par son bouton « Réglages », à
  1440 et 375 px : le panneau des essais et ses compteurs ne sont pas dans le site, ses choix après essai (« Voir ma
  page » avant le compte, les trois lignes après le compte) y sont le parcours lui-même. Le champ du code n'a plus de
  longueur maximale : le navigateur coupait un code collé avec son espace (« 517 654 ») ; le script garde les
  6 premiers chiffres. Google et Apple ne s'affichent que si l'app les propose (`/api/start/config`), sinon le code par
  e-mail reste seul. Dans les autres langues, l'euro se met devant le montant en anglais et en néerlandais, y compris
  dans les champs du prix, et le « ? » qui suit l'adresse proposée perd l'espace du français. Un lieu dont le nom et la
  ville sont les mêmes (« Mouscron - Moeskroen ») ne s'écrit qu'une fois. Le champ de l'adresse à partager est vide
  dans la page et rempli par le script, comme les autres champs de l'événement.
- Après la publication (`/start/`, lot 12) : les quatre partages de la maquette, le code QR, la story Instagram et la
  notification de la première vente. Le code QR vient de l'app (la bibliothèque et le réglage des billets) et la page
  le dessine en image, foncé sur blanc avec 2 modules de marge : la maquette le dessinait aux couleurs du thème, donc
  clair sur foncé de nuit, ce que tous les lecteurs ne lisent pas ; l'image s'enregistre d'un appui long, pour une
  affiche. Dans l'aperçu de la story et dans son image (1080 × 1920, aux couleurs de l'événement, chaque mot à sa
  place dans l'aperçu), le haut et le bas laissent la place de l'interface d'Instagram (250 px sur 1920) : le logo
  descend de 16 px à 23 % de la largeur, la pastille de l'adresse remonte d'autant. Sur un téléphone, l'image part par
  le partage de l'appareil, ailleurs elle se télécharge. La première vente (ou réservation) est lue toutes les
  20 secondes tant que la page reste ouverte et visible, la vente ouverte. Le parcours est prêt avant le clic sans être
  chargé par chaque visiteur : ses fichiers se chargent au premier survol, toucher ou focus de la barre ou d'un « Créer
  mon événement », pas à l'ouverture de chaque page comme dans la maquette ; Chrome précharge aussi la page (règles de
  spéculation et en-tête `No-Vary-Search`), sans prérendu, car la page lit à son ouverture ce que la barre lui passe.
- L'ancienne adresse (`app.evoly.me/start`, lot 13) mène à la création rapide du site, dans la langue du visiteur,
  avec ce que le lien passe (la barre, les annonces). Seul un visiteur venu par le lien d'une offre commerciale en
  cours (`?offre=`) garde l'ancien formulaire, qui accorde l'offre : le nouveau parcours ne connaît pas les offres,
  plus proposées depuis le 13 décembre 2026 ; si elles reviennent, les y porter. Le parcours complet de `/start`
  remplace celui de l'ancien formulaire : le site y est servi par Playwright (`apps/web/tools/site-des-parcours.py`),
  et le parcours donne lui-même la suggestion du lieu, qui vient sinon d'un service extérieur.
- Le rappel du lendemain (`/start/`, lot 14, RG-ONB-07), sur la carte de Mollie réduite comme dans la maquette :
  18 h est l'heure de l'appareil (le fuseau que donne le navigateur), à défaut celle de l'événement. Il part avec la
  tâche planifiée de la publication, chaque minute, plutôt qu'avec une tâche à lui : rien à ajouter sur le serveur
  (crontab, Healthchecks), et aucun rappel promis ne se perd si une étape de la mise en ligne est oubliée. L'adresse
  de la confirmation est celle du compte, où partira l'e-mail, donnée par l'app (la maquette reprenait l'adresse
  saisie). Le lien « Ne plus recevoir de rappel » de l'e-mail ouvre une page qui demande de confirmer, pour qu'un
  antivirus qui ouvre les liens n'annule rien ; la messagerie l'annule en un clic (en-têtes `List-Unsubscribe`).
  L'e-mail est provisoire, à l'ancienne charte comme les autres : la session des e-mails le refait à la nouvelle
  (modèle `start.mollie_reminder`, sans changer ce qu'il reçoit).
- La clé d'accès (`/start/`, lot 15, RG-AUTH-11), après la publication comme dans la maquette : la fenêtre simulée de
  la maquette laisse la place à celle du navigateur, et son bouton n'annonce plus de fenêtre de la page ; une ligne
  dit pourquoi une clé n'a pas été créée (déjà là sur l'appareil, ou impossible), rien quand la fenêtre est fermée.
  Proposée une fois par appareil, seulement si l'appareil sait garder une clé. Elle appartient au domaine du site
  (evoly.me) : créée sur `/start/`, elle connecte aussi dans l'app ; seules leurs deux origines sont admises. Pour se
  connecter, le navigateur la propose dans le champ de l'adresse de `/start/`, sans bouton de plus (la maquette n'en
  a pas). Le module est celui de Better Auth (`@better-auth/passkey` 1.7.14, du 26 octobre 2026 ; ses dépendances ont
  toutes plus de 14 jours). Dans l'aperçu en artefact, aucune clé n'est créée : la fenêtre se résume à un instant.
  Un compte retiré depuis le back-office (RG-ADM-03) perd aussi ses clés : sa ligne reste, anonymisée, et une clé
  l'aurait reconnecté.
- La connexion de l'app sans mot de passe (`/login`, lot 16, US-AUTH-08, RG-AUTH-12), décidée par la session
  principale le 22 décembre 2026 (le porteur la lui a laissée) : les mots et la place de la maquette de
  l'application (`UIUX/appli-charte`), dans l'allure actuelle de la page, pour que sa refonte n'en change que
  l'habillage. Sous le bouton, « Sans mot de passe ? Recevoir un code par e-mail », centré comme « Pas encore de
  compte ? » ; la clé d'accès proposée dans le champ de l'adresse, sans bouton de plus. La maquette n'a pas
  d'écran du code : il reprend les mots du parcours (`/start/`, « Entrez le code reçu », renvoi après 30
  secondes) et prend la place du formulaire, gardé caché (ce qui y est tapé reste). Un écart avec le parcours :
  « Si un compte existe pour … » au lieu de « Envoyé à … », car la connexion ne dit pas si une adresse a un
  compte (RG-AUTH-06) ; elle n'envoie de code qu'à une adresse qui en a un et n'en crée jamais (le parcours en
  crée un). Après un code ou une clé, `/2fa` comme après le mot de passe ; une session qui n'a pas passé la
  double authentification n'enregistre plus de clé d'accès (vaut aussi pour `/start/`).
- RG-AUTH-06 tenu aussi pour le délai (lot 17, demandé par la session principale le 22 décembre 2026) : la demande
  d'un code sur `/login`, « Mot de passe oublié » et « Renvoyer l'e-mail de confirmation » (même défaut, trouvé en
  passant) répondent tout de suite et font après la réponse (`after()` de Next.js) ce qui dépend du compte. Un code
  est gardé pour toute adresse, sans e-mail vers une adresse sans compte, pour que la vérification passe par les mêmes
  réponses. Pas de `backgroundTasks.handler` global de Better Auth : `after()` n'existe pas hors d'une requête (tests,
  tâches), et la recherche du compte et l'écriture du code resteraient avant la réponse. Les demandes de `/login` sont
  marquées sur le serveur, jamais par un en-tête, qu'un appel direct pourrait poser. `/start/` ne montrait pas
  d'erreur d'envoi : Better Auth avalait déjà l'échec d'un e-mail, et rien ne change pour lui.
- Les clés d'accès dans Compte > Sécurité (lot 18, US-AUTH-09, RG-AUTH-13, demandé par la session principale le 22
  décembre 2026, avant la publication : qui peut ajouter une clé doit pouvoir la retirer). Un composant à part
  (`PasskeyPanel.tsx`), dans l'allure actuelle de la page, pour que la refonte de l'application n'en change que
  l'habillage : une section à filet sous la double authentification, une ligne par clé (l'appareil, « Ajoutée le … »),
  « Retirer » puis la fenêtre de confirmation habituelle (« Annuler », « Retirer la clé ») ; la section reste là sans
  clé (« Aucune clé d'accès pour ce compte. »). Pas d'ajout depuis cette page (une clé se crée sur `/start/`, après la
  publication) ni de renommage : le nom est l'appareil de l'ajout, lu par le serveur. Les deux e-mails de sécurité
  sont provisoires, dans l'ancienne charte ; à la fusion, ceux de la session des e-mails les remplacent (même
  signature, avec la réponse vers Evoly).
- Lot 19 (22 décembre 2026) : tests de composants de la connexion par code, de la clé d'accès sur `/login` et de la
  liste des clés (`LoginCode`, `PasskeySignIn`, `PasskeyPanel` dans `test/components/`), demandés par la session
  principale : sans eux, la couverture des composants passait sous ses seuils. Les e-mails des clés suivent ceux que
  le porteur a validés dans la session des e-mails : l'appareil est celui d'où la clé a été ajoutée ou retirée (lu
  dans la requête : l'indice utile en cas d'intrusion), la date s'écrit comme dans les autres e-mails
  (`formatEventWhen`). Dans Compte > Sécurité, « sans mot de passe ni code par e-mail » : la double authentification
  reste demandée avec une clé (RG-AUTH-11).

## 23 décembre 2026 : l'espace organisateur dans la nouvelle charte

Codé par la session Application d'après la maquette validée « L'application Evoly dans la nouvelle charte »
(`UIUX/appli-charte`), en lots : socle, accueil, ménage de l'ancien modèle, événements, billetterie, jour J et plan de
salle. Un écran sans maquette reprend les formes de ses voisins (titres de bloc en Stack Sans Headline 18 px, chiffres
28 px, textes secondaires 14 px gris, panneaux plats à filet et coins de la charte, tableaux communs). Les autres parts
(connexion, équipe, réglages, marketing, commandes, finances, apparence, scanner, back-office) ont leur propre section.

- **Décisions du porteur** : le panneau de connexion A, provisoire (« on retravaillera ça uniquement sans toucher au
  reste ») ; la barre d'onglets du téléphone gardée ; Evoly par défaut.
- **Socle** : jetons, polices, logo et icônes, composants, coquille, thème de nuit (commit « socle de l'application »).
  - Fenêtres à 540 px (680 pour les grandes) au lieu de 480 : les passer à 480 demande de revoir chacune dans les
    7 langues.
  - État vide commun d'après « .empty » : pictogramme dans une tuile grise de 44 px (choisi par la page), titre 18 px et
    explication 16 px en gris, action 24 px plus bas, sans filets.
  - Tableau commun au téléphone : le nom et son détail à gauche, le montant en haut à droite ; un nom long passe à la
    ligne au lieu d'être recouvert.
  - Tableau commun au téléphone, en fiches (les autres tableaux) : titre 15 px en graisse 500, pastilles sur leur
    ligne, détails en deux colonnes alignées à gauche (l'alignement à droite ne vaut que pour le tableau).
  - Barre latérale : au survol, seule la couleur change ; la page ouverte sur le gris de la barre, en graisse 600.
- **Accueil** : « 20:00 » au lieu de « 20 h » (format commun aux e-mails et aux billets) ; brouillons dans l'ordre des
  dates ; un « À faire » de plus pour un événement sans lieu ; montants à l'euro près (forme courte au téléphone
  au-delà de cinq chiffres) ; cinq dernières commandes ; un jour sans vente garde une barre rose de 2 px ; libellés des
  indicateurs coupés avec un trait d'union au téléphone.
- **Ancien modèle** : Finances garde la phrase existante sur Mollie, sans le nom du compte (Evoly ne le garde pas), les
  litiges et le bandeau « Reliez votre compte Mollie » ; plus de liste des relevés (chacun reste téléchargeable depuis
  son e-mail) ; la page Abonnement ne s'ouvre plus qu'à son adresse (ancien abonné, offre Partenaire) ; la permission
  « Gérer l'abonnement » est masquée, gardée dans le code.
- **Événements et vue d'ensemble** : « 3 jours » en chiffres (pluriel des 7 langues) ; états du rythme que la maquette
  ne dessine pas (lent, pas commencé : la date et le lieu à la place de « Complet vers le … ») ; le graphique s'agrandit
  avec la largeur ; « À venir » compte les brouillons ; « Tous les événements passés » et « Toutes les commandes »
  cachés au téléphone (les onglets y mènent) ; « Prévisualiser » gardé dans le menu d'une rangée ; champs des barres
  d'outils à 42 px.
- **Billetterie** : « ··· » ouvre la fenêtre du tarif, où vivent déjà ses actions ; plus de phrase d'exemple sous les
  champs ; les boutons de création passent en secondaire (« Copier le lien » est le principal) ; au téléphone, les
  tarifs en fiches ; les paliers de prix prennent la forme de « Limiter par personne » ; sans question, l'explication
  n'est plus répétée au-dessus de l'état vide.
- **Plan de salle** (sans maquette) : le choix du modèle en cartes de choix du socle (`choiceCardClass`, comme
  « .option » et « .dv-card » : filet de 1 px, 2 px d'encre une fois choisi) ; panneaux plats ; les paires de champs
  alignées par le bas, pour qu'un libellé sur deux lignes ne décale pas sa case. Les couleurs des catégories restent
  celles de l'organisateur.
- **Jour J** (contrôle des entrées, caisse, retraits hors ligne, réseaux de vente) : formes de la charte ; la
  Publication était déjà conforme. L'import des ventes d'un réseau (sans maquette) devient un panneau plat : chaque
  information en champ avec son libellé (plus de boîte grise par information), l'aperçu du fichier aux mesures du
  tableau de la maquette, le total du bilan comme « tr.is-total » (graisse 500, filet gris foncé de 1 px).
- **Composants communs, détails de la maquette** : plus de seconde rangée sous Apparence (l'éditeur commun la remplace ;
  Images et E-mails restent dans la partie, et au téléphone « Plus » propose Apparence d'un seul lien) ; onglets de la
  marque « Apparence, Page de l'organisation, E-mails, Adresse et domaines » ; la page Marketing s'intitule
  « Marketing ».
- **Recherche sans résultat** (sans maquette) : l'état vide commun avec la loupe, le titre « rien ne correspond » de la
  page (sinon « Aucun résultat pour « … » »), « Vérifiez l'orthographe ou essayez un autre mot. » et « Effacer la
  recherche » (le champ de recherche n'a pas de croix) ; la description et l'action de la page ne valent que sans
  recherche. La liste des événements, qui a sa propre recherche, fait de même ; un onglet vide y prend l'état vide
  commun. Les pictogrammes « + » et « Exporter » des boutons sont ceux de la maquette, sur toutes les pages.
- **Premier jour** (aucun événement), comme le cadre « Le premier jour : rien encore », mesuré à 1280 px : plus de
  chiffres à zéro ni de graphique vide ; l'avis Mollie en une phrase, le « i » à l'encre et le lien à la fin, avec les
  textes de la maquette (aussi sur Finances ; les autres états de Mollie gardent leur couleur) ; l'état vide au
  calendrier, son bouton seulement au téléphone, où la barre du haut ne montre que « + ». La liste des événements vide
  dit la même chose.
- **États vides et chargement** : titres sans point final et texte en 16 px, comme les trois états vides de la
  maquette ; le chargement du tableau commun en barres « .skel », une fiche fantôme entre deux filets au téléphone.
- **Vue d'ensemble** : pas de graphique avant la première vente (les chiffres disent déjà 0) ; un événement passé
  montre toute sa vente par défaut, ses 14 derniers jours n'en ayant plus.
- **Réseaux de vente au téléphone** : le bilan par canal en liste, comme les réseaux plus bas (le tableau coupait les
  noms mot à mot et cachait la recette).
- **Relecture d'ensemble de la nuit** : le nom de l'organisation en entier dans la barre latérale (marque de 32 px, nom
  qui passe à la ligne, comme la maquette) ; le nombre de notifications seulement dans le menu, qui ne coupe plus ni
  le nom ni l'adresse. Textes indicatifs au gris du texte secondaire (maquette, 7,5:1 ; 3,65:1 avant). Champ au
  focus, au clavier comme au clic : bordure de 2 px (encre, rouge en erreur), sans anneau décalé, d'après « jamais de
  contour noir au clic ». Rythme : la même pastille à l'accueil et dans la vue d'ensemble (verte en avance, dans le
  rythme ou complet). Brouillon : pas de « Copier le lien » avant la publication, « Aperçu » à la taille de
  « Publier ». Graphiques : le chiffre du jour 4 px au-dessus de sa barre ; les textes de la vue d'ensemble à 12 px
  quelle que soit la largeur, seules les barres s'étirent. Logo : anneau rose dans la barre latérale, tout à l'encre
  sur la sécurité du compte et le back-office (maquette ; `[--logo-anneau:currentColor]` sur leur `Logo`). Champ en
  lecture seule (« Personnes par table » quand des tables sont vendues, prix verrouillés) : la valeur en encre sur
  blanc, sous le filet clair des cartes, qui ne fonce pas au survol, comme la maquette ; l'aplat gris reste au champ
  désactivé.
- **Pas vérifié** : parcours complets (lancés par la session principale), lecteur d'écran réel, vrai téléphone.

## 23 décembre 2026 : la connexion dans la nouvelle charte

Maquette de l'application validée le 22 décembre (« Connexion », panneau A, provisoire). Écarts et choix de la nuit du
23, sans question au porteur :

- Le panneau est un composant à part (`components/connexion/PanneauConnexion.tsx`) : le remplacer ne touche à aucun
  formulaire. Le panneau A et son nuage de « + » ont été remplacés le jour même par l'éventail de billets (plus haut).
- Sur un ordinateur, le panneau garde ses 37,5 rem dès 1024 px de large, sauf si la colonne du formulaire tombait sous
  30 rem (jusqu'à 1080 px environ) : il cède alors la place.
- Au téléphone, le bandeau ne porte pas la barre d'état de la maquette : 11 rem plus la zone sûre de l'écran.
- Les liens légaux (confidentialité, conditions), absents de la maquette, restent sous le formulaire : Google les veut
  là où l'on se connecte. Au téléphone, le choix de la langue les rejoint (la maquette ne le montre pas).
- « Continuer avec Google » garde le logo « G » et prend le thème neutre des consignes de Google (#F2F2F2, sans
  contour), le plus proche du bouton secondaire gris de la maquette ; la nuit, son thème sombre. « Continuer avec
  Apple » reste noir (blanc la nuit) : les consignes d'Apple n'ont pas de bouton gris.
- L'inscription garde Google et Apple, absents de sa maquette : en haut, puis « ou », comme sur la connexion.
- Les écrans sans maquette (mot de passe oublié, nouveau mot de passe, adresse à confirmer) prennent le même cadre, sans
  lien vers l'autre écran en haut : leur lien « Retour à la connexion » reste sous le formulaire.
- Ces écrans quittent le thème de l'espace organisateur : champs de 50 px et texte de 16 px, comme la maquette.
- Double authentification : le champ accepte aussi les codes de secours (lettres et chiffres), d'où le clavier
  ordinaire plutôt que le pavé numérique de la maquette.
- La création de l'organisation et l'invitation, sans maquette, prennent le cadre de « Sécurité du compte » (le logo au
  milieu en haut, une colonne de 32 rem), voisin de l'inscription ; la langue reste en haut à droite. Les étapes de la
  création deviennent trois traits fins, l'encart de l'encaissement un encart gris de la charte, ses boutons pleine
  largeur (côte à côte dans les paramètres, qui ne changent pas).
- Sécurité du compte : la maquette, avec la clé par groupes de quatre (le texte copié reste d'un seul tenant). Ce qui
  n'y est pas dessiné (codes de secours, nouveaux codes, désactivation, clés d'accès) reprend ses formes : un titre de
  bloc, le champ du code, un bouton pleine largeur, le gris pour les actions secondaires, le rouge de la charte pour la
  désactivation ; les clés d'accès sous un filet.
- Bandeau des cookies, sans maquette dans l'application : celui du nouveau site (la fenêtre du design system posée en
  bas sans voile, aux marges de la page, trois boutons au même rang, empilés en pleine largeur au téléphone). Refait le
  25 décembre 2026 (plus haut).
- Petites pages ouvertes depuis un e-mail (espace des acheteurs, liste d'attente, alerte, rappel, désinscription, page
  d'un ambassadeur) : la barre du téléphone de « Mes billets » (le logo à gauche, une action à droite) et une colonne
  de 25 rem, 40 pour les listes. « Mes billets » suit la maquette, sans l'exemple d'adresse dans le champ (il faudrait
  le traduire dans les 7 langues). Les listes de l'espace en rangées à filets, sans carte ; les messages de fin dans un
  encart, vert pour une réussite, gris sinon.

## 23 décembre 2026 : l'équipe, les réglages et le marketing dans la nouvelle charte

Écrans de l'espace organisateur repris par la session du nouveau site, sur la maquette « L'espace organisateur,
validé ». Le tableau commun, l'en-tête des pages et les composants restent ceux du socle de la session Application.

- **Équipe** (maquette, écran Équipe) : « 3 membres » en gris au-dessus du tableau ; initiales en carré très arrondi ;
  « (vous) » en gris après son nom ; l'adresse et l'arrivée en gris ; « Retirer » en bouton discret, qui nomme le
  membre pour les lecteurs d'écran ; « Transférer la propriété » sous un filet, 48 px plus bas, son texte en gris.
  - La maquette dessine les initiales dans un cercle : la décision du 16 décembre (jamais de cercle) l'emporte, on
    garde le carré du composant commun.
  - Écarts restants : la liste du rôle reste la liste compacte commune (32 px, coins de 8 px) au lieu du champ de 34 px
    de la maquette ; les en-têtes et cellules du tableau (12,5 et 15 px) passeront à 14 px avec le tableau commun
    (lot de la session Application).
  - Sur téléphone : « Retirer » à côté du rôle ; l'adresse garde sa graisse normale dans la carte.
  - Sans maquette : les invitations en attente reprennent les cellules des tableaux de la maquette (14 px, marge 8 px
    16 px, filets) et la place des initiales, en pointillés, a leur forme ; sur téléphone, une rangée par invitation
    (l'adresse, puis le rôle et l'échéance, puis les boutons). La matrice des rôles prend les en-têtes de la maquette
    (14 px, graisse 500, 40 px de haut), les groupes sur le gris de la charte.
  - « Quitter l'organisation » devient le bouton rouge de la charte : le texte rouge sur le bouton gris perdait contre
    l'encre du bouton secondaire. Retirer, renvoyer, révoquer et quitter restent inactifs jusqu'au chargement de
    React, pour que la confirmation s'ouvre toujours.
- **Paramètres** (maquette, écran Paramètres) : une explication sous le titre de chaque rangée ; les champs les uns sous
  les autres ; le type d'organisation en boutons radio ; « Facultatif » sur le site web, la description et le
  téléphone ; la devise fixée en lecture seule (« Euro (EUR) »). La barre d'enregistrement de la maquette reste collée
  au bas de l'écran sur ordinateur. Dès la première saisie, elle affiche « Modifications non enregistrées », et
  Annuler remet les valeurs enregistrées.
  - Gardés hors maquette : la description, la rangée « Adresse et TVA » (pour les documents émis au nom de
    l'organisation), puis « Adresse de la billetterie » (elle se change dans Marque).
  - La rangée « Encaissement » quitte l'onglet Général : l'onglet Paiements, dans l'en-tête comme sur la maquette,
    montre déjà l'état du compte.
  - Au téléphone, la barre reste à la fin du formulaire : la barre des onglets occupe le bas de l'écran.
  - Sous la devise fixée, le texte reste « Non modifiable après la première vente. » : même sens que celui de la
    maquette, déjà traduit dans les 7 langues.
- **Notifications** (sans maquette) : la liste en rangées séparées par un filet, comme les listes de la charte, au lieu
  des cartes. Une notification non lue a le point rose et son titre en graisse 500 ; une fois lue, la place du point
  reste vide pour garder les titres alignés. Le type et la date sont en gris à droite, sous le titre au téléphone.
  - Préférences : les en-têtes et cellules des tableaux de la maquette (8 px de marge au téléphone), le bouton
    inactif jusqu'au chargement de React, et le titre de l'onglet du navigateur, qui manquait (« Préférences de
    notification »).
- **Marketing** (maquette, écran Marketing) : les chiffres, puis 48 px plus bas les outils et le tableau ; « Importer
  des contacts » avec le pictogramme d'envoi ; le contact sans initiales (le nom, l'adresse en gris). « Accepte les
  actualités » est sur la pastille, et « depuis le … » en gris dessous ; sans consentement, un texte gris, sans
  pastille.
  - Écart restant : le titre de la page reste « Contacts et e-mails » au lieu de « Marketing » ; il vient de l'en-tête
    commun (session Application), à qui l'écart est signalé.
  - Sans maquette : l'éditeur de campagne, la fiche d'une campagne et la fenêtre d'import passent aux tailles de la
    charte. Les titres des parties sont en Stack Sans Headline, 18 px, graisse 500, et le titre de la fiche prend le
    style des titres de page.
- **Boutique** (sans maquette) : les formes de la charte. Les textes sont à 14 px, en graisse 500 au plus. Les
  parties de « Retrait et livraison » ont leur titre en Stack Sans Headline (18 px, graisse 500), 24 px avant leur
  tableau et 48 px entre elles. Les déclinaisons du stock prennent la forme des tableaux de la charte : en-têtes de
  40 px, un filet sous chaque rangée. Le texte de remplacement d'une image passe dans le champ du socle, en 34 px.
  Les boutons d'envoi restent inactifs tant que la page n'est pas active.
- **Revente** (sans maquette) : les chiffres, puis 48 px plus bas les dernières annonces, comme l'écran Marketing.
  Le code du billet prend la forme du numéro de commande de la maquette (Stack Sans Text, graisse 500, chiffres
  alignés) au lieu de la police à chasse fixe ; le prix est en graisse normale, comme les colonnes de chiffres. La
  pastille « Transfert gratuit » passe au ton neutre, sans l'ancien nom « lilas ».
- **Réglages d'un événement** (Général, Lieu, Vente, Avancé) **et Publication** (sans maquette) : les formes des
  Paramètres de l'organisation. Il y a 16 px entre deux champs, 24 px entre deux colonnes et les textes sont à 14 px.
  La dernière rangée visible d'un onglet n'a pas de filet dessous : les autres rangées sont masquées, pas retirées,
  pour l'enregistrement automatique. Le tableau des codes de prévente prend les mesures des tableaux de la maquette,
  et le code la forme du numéro de commande.
- **Codes promo d'un événement** (sans maquette) : 24 px entre l'introduction et le tableau. Le code prend la forme du
  numéro de commande, au lieu de la police à chasse fixe. Dans la fenêtre, « Tarifs concernés » a l'intitulé et l'aide
  d'un champ, et les champs suivent les écarts de la charte (16 px, 24 px entre deux colonnes). Les boutons d'envoi
  restent inactifs tant que la page n'est pas active.
- **Options d'un événement** (sans maquette) : elles prennent les formes des Tarifs, leurs voisins dans la Billetterie.
  La rangée n'a plus que le bouton discret « ··· » de 34 px, et la rangée entière ouvre aussi la fenêtre de l'option.
  « Retirer de la vente » et « Remettre en vente » sont dans cette fenêtre, sous un filet, comme les actions d'un tarif.
  L'état vide a sa tuile (le sac). Les champs suivent les écarts de la charte, et les boutons d'envoi restent inactifs
  tant que la page n'est pas active.
- **E-mails d'un événement** (sans maquette) : textes à 14 px ; l'intitulé « Message » des e-mails marketing et ses aides
  prennent la forme de ceux d'un champ. Le bouton d'envoi commun des formulaires (`SubmitButton`) reste inactif tant
  que la page n'est pas active, dans tous les formulaires : un clic plus tôt enverrait le formulaire natif, bloqué par
  la CSP, et se perdrait.
- **Diffusion d'un événement** (sans maquette) : textes à 14 px, codes à coller à 14 px dans un bloc aux coins de la
  charte, « Retirer » un site autorisé inactif tant que la page n'est pas active. Le sous-domaine de l'événement
  (`EventAppearance`) reste au lot de la personnalisation.
- **Ambassadeurs d'un événement** (sans maquette) : une rangée à filets par ambassadeur, 16 px en haut et en bas ; le
  classement de l'organisation avec les cellules des tableaux de la maquette ; l'état vide a sa tuile (les personnes).
  À côté d'un champ de 42 px, le bouton d'envoi fait aussi 42 px (« Associer la réduction », et « Ajouter » un site
  dans la Diffusion).
- **Tables d'un événement** (sans maquette) : une rangée de réglages par tarif, comme avant ; « Consommations
  comprises » prend l'intitulé d'un champ, et l'état vide sa tuile (les personnes).
- **Liste d'attente et revente d'un événement** (sans maquette) : une ligne à 14 px par tarif entre des filets pour la
  liste d'attente ; la revente de l'événement reprend la Revente de l'organisation (48 px entre les chiffres et le
  reste, code du billet comme un numéro de commande, prix en graisse normale, « Transfert » en badge neutre). Les deux
  états vides ont leur tuile (la cloche, la revente).
- **Passe de nuit de ces écrans** (thème de nuit, 390 px, sept langues) : aucun débordement mesuré dans les 20 pages
  (contrôle dans la page : rien ne sort de l'écran ni de son bouton, en fr, en, nl, de, es, it et pt), ni dans les
  fenêtres d'un code promo et d'une option en allemand. Les états vides qui n'avaient pas encore de tuile la prennent
  (« .empty » de la maquette) : codes promo (le billet), contacts (les personnes), campagnes (l'enveloppe), produits et
  commandes de la boutique, revente de l'organisation, notifications (la cloche).

## 23 décembre 2026 : le scanner et le back-office dans la nouvelle charte

Maquette validée : sections « Le scanner, toujours de nuit » et « Le back-office » de `UIUX/appli-charte/index.html`
(branche de l'application), et le point 8 du nouveau modèle.

- **Back-office, nouveau modèle** : « Frais de service (30 j) » (payés par les acheteurs, TVA comprise) à la place des
  commissions, au tableau de bord comme sur la fiche ; « Mollie relié » compte, parmi les organisations actives, celles
  dont le compte Mollie est relié et pas déconnecté ; plus d'abonnés Pro, d'essais ni d'impayés. La fiche propose
  « Partenaire (sans frais de service pour ses acheteurs) » ou « Formule gratuite », sans essai à prolonger ; un
  abonnement encore prélevé par Mollie reste signalé, parce qu'il bloque l'attribution (RG-ADM-02). Plus de colonne
  « Pro » à l'acquisition. Les pages Offres sont retirées ; le code serveur des offres reste (`docs/OFFRES.md`).
- Les signaux de risque gardent leurs trois règles (RG du 9.24) : les deux phrases de la maquette sont des exemples.
- **Scanner, structure de la maquette** : plus de barre d'onglets ; en-tête avec la croix « Quitter le
  scanner » (vers l'accueil du scanner : la liste et la file restent sur le téléphone), l'événement, l'entrée et
  « 213 sur 312 » ; viseur aux coins de la couleur du résultat ; résultat sous le viseur ; action en bas, sous le pouce.
- Les six résultats sont écrits comme la maquette (titre, puis la ligne utile, puis les précisions). « Billet 1 sur 2 »
  se calcule d'après la liste du téléphone (marche hors ligne) ; la date de l'autre événement vient d'un champ ajouté
  au résultat du serveur (`otherEventWhen`) et s'écrit dans la langue de l'appareil.
- Billet valide (et billet contrôlé en vérification) : le scanner repart seul après 1,5 seconde, comme avant. Un
  problème reste affiché jusqu'à « Scanner le suivant » ou au scan suivant de la douchette : le résultat n'occupe plus
  tout l'écran, un refus ne doit pas passer inaperçu.
- Écart : « Scanné à 20:42, Porte A » garde le libellé de l'entrée tel que l'organisateur l'a tapé (la maquette écrit
  « entrée principale » en minuscules) : le mettre en minuscules abîmerait des noms propres.
- Hors maquette, gardé : le mode (Entrée, Vérification, Bar et options) et le choix caméra ou lecteur, réunis sous la
  saisie du code court (choisis une fois par soirée) ; le bandeau de vérification seule en haut ; « Vente » à côté de
  « Chercher un nom » quand le lien vend sur place ; dans la recherche ou la vente, « Scanner » ramène au viseur. De
  retour en ligne avec des scans à envoyer, « 3 scans en attente » jusqu'à leur envoi ; plus de pastille « En ligne »
  (la maquette n'affiche rien quand tout va bien).
- Quand la hauteur manque (zone sous l'en-tête de moins de 43 rem), le viseur cède sa place au résultat après un scan,
  comme dans la maquette, mais sa vidéo ne quitte jamais la page (viseur transparent et inerte) : Safari peut figer une
  vidéo masquée, et le scanner doit repartir aussitôt.
- La page « Accès scanner » (un membre choisit l'événement à scanner) n'a pas de maquette : elle reprend l'accueil du
  scanner, de nuit (pictogramme, titre, phrase), puis la liste des événements à filets ; le bouton est blanc quand un
  seul événement attend, gris quand il y en a plusieurs (une seule action principale par écran).
- **Fiche d'une commande** (maquette « Léa Martin ») : les billets en lignes à filets comme la maquette les affiche
  (tarif et code, titulaire, à parts égales, puis le statut et l'action à leur taille, 12 px entre eux), le code groupé
  par quatre, « Modifier le titulaire » nommant le billet pour les lecteurs d'écran ; au téléphone, le statut à droite
  du tarif et le titulaire dessous. Écarts : l'heure reste « 09:34 », comme partout dans l'application ; l'onglet
  « Paiement » garde le nombre des remboursements quand il y en a (une demande en attente se voit sans ouvrir
  l'onglet), « E-mails » n'a plus de nombre (maquette). Sans maquette : les onglets Acheteur, Paiement, Options et
  E-mails reprennent le titre de partie et les listes à filets ; les remboursements s'ouvrent dans un encart gris,
  l'avertissement des frais avec sa pastille.
- **Finances** (maquette « Finances ») : l'événement, la période (listes de 42 px) et « Exporter les commandes » ouvrent
  la page sous le titre ; le total en grand chiffre rose (Stack Sans Notch, 44 px) avec l'écart sur la période d'avant
  à l'euro près, son nombre en vert foncé quand il monte, comme à l'accueil (plus de pourcentage) ; les remboursements à
  l'encre ; le tableau au dessin commun, le total de chaque ligne en graisse 500 ; la phrase sur Mollie dans l'ordre de
  la maquette, sans le nom du compte (Evoly ne le connaît pas). Écarts : la liste des événements n'apparaît qu'à partir
  de deux événements ; sans compte Mollie prêt, l'avis de l'accueil en haut de la page ; au téléphone, le total prend
  toute la largeur et le tableau défile de côté. Sans maquette, dans le même dessin : les options vendues, les litiges.
- **Liste des commandes** (maquette « Commandes ») : sous le titre, le nombre de commandes tous événements confondus ;
  la recherche de 240 px et des listes qui disent leur valeur (« Tous les statuts ») ; les colonnes de la maquette (la
  commande et sa date, l'acheteur et l'événement, billets, montant, canal en texte, statut en badges A), « Offert » et
  « Gratuit » au montant ; « 1 à 8 sur 362 » et deux boutons de page à pictogramme ; une demande de remboursement en
  avis gris. Au téléphone, le nom et le montant à droite, « référence, date », puis le statut. Écarts : les cases à
  cocher du renvoi groupé restent à la place du menu « ··· » de chaque ligne (ses actions sont dans la fiche) ; la
  colonne triée (la commande, par date) est marquée comme dans tout tableau ; les listes restent au téléphone ; une
  seule page, pas de boutons.
- **Liste vide et personnes bloquées** : sans aucune commande (ni recherche ni filtre), l'état vide de la maquette seul
  (« Aucune commande pour l'instant », « Copier le lien » de la billetterie, ou de l'événement dans son onglet
  Participants), sans nombre sous le titre ; une recherche sans résultat le dit (« Aucune commande ne correspond »).
  L'onglet « Personnes bloquées » (sans maquette) prend les formes de la liste : le nom et l'adresse dans une cellule,
  la carte en badge A orange, « Débloquer » en petit bouton discret qui nomme la personne, comme « Retirer » dans
  l'équipe. Écart : dans l'onglet Participants, « Copier le lien » est aussi dans l'en-tête de l'événement.
- **Plan de salle, catégories** (sans maquette, après le lot 7 de l'application) : les catégories d'un nouveau plan
  prennent le rose vif, comme une catégorie créée sans couleur, puis le lilas et le bleu de dessin du plan (le rose pâle
  de l'ancienne charte disparaît ; un plan déjà dessiné garde ses couleurs) ; « Nouvelle catégorie » propose la première
  de ces couleurs encore libre. Une rangée par catégorie, séparée par un filet, au lieu d'un cadre à légende ; la
  pastille de couleur a la hauteur et l'arrondi d'un champ ; le choix d'une photo prend le dessin d'un petit bouton
  secondaire. La carte de chaleur des ventes va de l'encre (vendues en premier) au rose vif (en dernier), au lieu du
  charbon, du rose pâle et de la crème ; le plan d'occupation du jour J prend le panneau plat de l'éditeur, le titre des
  sections et un petit bouton secondaire « Imprimer » (plus de pilule). Pas changé : la scène et les places, dessinées
  avec la page de l'acheteur (session des billets).
- La vente sur place (sans maquette) reprend les pièces du scanner : lignes à filet comme la recherche, moins et plus
  en petits boutons carrés, le champ et les deux boutons du scanner ; le QR code du paiement reste seul sur blanc.
- **Back-office, structure de la maquette** : un seul en-tête sur toutes ses pages (logo, rubriques, initiales et
  rôle), sans barre latérale ; les liens « Back-office » des pages disparaissent. Chaque page pose l'en-tête avec sa
  propre session : posé par la disposition commune, il ne paraîtrait qu'au rechargement après la double
  authentification. Prospection, Frais de service et Base de données ne s'affichent qu'aux administrateurs, qui seuls
  y ont accès ; au téléphone, les rubriques tiennent sur une ligne qui défile.
- La rubrique « Organisations » de la maquette n'avait pas de page : la liste des organisations est faite avec le
  tableau de l'application (tri, recherche, carte au téléphone), les plus récentes d'abord, sans les supprimées.
- Écarts venus des données : les initiales gardent leurs accents (« ÉM » pour Élise Morel, la maquette écrit « EM ») et
  suivent la règle des initiales de l'application (« PN » pour Kot à projet Namur, la maquette montre « KP ») ; sur la
  couleur d'une organisation, ses initiales sont à l'encre ou en blanc selon ce qui se lit le mieux (la maquette les
  met toujours en blanc, sur des couleurs foncées).
- **Back-office, habillage** (après le socle) : les pages sans maquette (fiche d'une organisation, acquisition, frais de
  service) reprennent les pièces du tableau de bord et du socle : titre de 28 px, blocs à filets, indicateurs du tableau
  de bord, rangées de réglages de l'espace organisateur pour les actions de la fiche, tableaux aux formes de ceux de
  l'application, choix d'une période comme les rubriques de l'en-tête. Au téléphone, les indicateurs vont par deux,
  comme ceux de l'espace organisateur.
- Sur la fiche, l'état de l'organisation est un badge en français (« Active », « Suspendue », comme dans la liste) au
  lieu du code anglais, et une seule action principale : « Consulter l'app en lecture seule » ; les autres boutons sont
  gris, la suspension et la suppression en rouge.
- Montants : le tableau de bord arrondit ses totaux à l'euro, comme la maquette (« 48 912 € ») ; la fiche d'une
  organisation garde les centimes quand il y en a (des frais de 0,49 € ne doivent pas s'afficher « 0 € »).
- Prospection (sans maquette) : les mêmes pièces ; quatre ou huit indicateurs vont par quatre sur un grand écran (par
  trois, il en resterait un ou deux seuls sur la dernière ligne) ; l'état d'un e-mail est un badge, les lots se
  choisissent comme une période, et le bouton du sélecteur de fichier prend le dessin du petit bouton gris.
- Après la relecture neuve du 23 décembre : deux largeurs seulement, toute la page pour le tableau de bord, la liste
  et l'acquisition, la colonne de 1 024 px pour la fiche, les frais et la prospection ; dans les actions de la fiche,
  chaque champ a son libellé visible, en pleine largeur, et son bouton dessous à gauche ; les indicateurs d'une même
  rangée gardent leurs valeurs sur une ligne quand un libellé passe sur deux ; les taux s'écrivent « 0,3 % » ; le logo
  de l'en-tête est tout à l'encre, comme le cadre « Back-office » de la maquette.
- **Comptes, l'étiquette « Test »** (RG-RGPD-07, 25 décembre 2026, sans maquette) : une colonne « Étiquette » après
  « Adresse », avant les dates, pour rester à l'écran sur une tablette ; alignée à gauche comme les statuts des autres
  listes ; un badge et une croix discrète pour l'enlever, sinon « Ajouter », en petit bouton discret. Pas de
  confirmation : l'autre bouton prend sa place et défait le geste ; la ligne reste donc là, même sous un filtre qui ne la
  montre plus, jusqu'au filtre suivant. Un compte de l'équipe la porte toujours, sans croix. Au téléphone, c'est un détail
  du compte, sous son libellé.
- **Scanner, réglages de la soirée** : « Entrée | Vérification » et « Caméra | Lecteur » sont masqués pendant un
  résultat (au téléphone, la barre collante du bas les recouvrait) et reviennent avec « Scanner le suivant ».
- **E-mails aux acheteurs, personnalisation** (RG-BRD-05, dans la limite de la maquette validée des e-mails) : le
  bouton prend la couleur de l'organisateur, sinon la teinte du style prêt, celle du billet (Cobalt et Ciel en bleu,
  Jaune, Lie-de-vin, Nuit), et non le bouton de la page du style : en Jaune et en Ciel, ce bouton est à l'encre et
  l'e-mail perdrait la couleur du style ; une couleur trop pâle donne déjà un bouton à l'encre au texte de la couleur,
  comme la page en Jaune. Comme sur le billet, la photo n'est en haut de l'e-mail que si la page l'a en bannière ou en
  plein écran ; l'affiche va en vignette (64 × 80) à gauche du nom et de la date de l'événement, dans l'en-tête, où le
  modèle C met l'événement (l'aperçu de la maquette de l'application la met à côté de l'événement, en bas). La police
  des titres : une police prête avec son fichier (Apple Mail) et sa police proche ailleurs, une police importée avec
  la police du système ailleurs. Les campagnes gardent la marque de l'organisation.

## 22 décembre 2026 : les e-mails dans la nouvelle charte

- **Modèle C** (« la lueur de la page de vente »), choisi parmi six modèles d'un même e-mail (`UIUX/emails-modeles.html`
  : A la charte telle quelle, B à F tirés au sort) : un seul gabarit fait de blocs, au thème d'Evoly, ou à la marque de
  l'organisateur pour ses acheteurs (RG-BRD-02, RG-BRD-03). Les 26 e-mails et leurs 51 variantes sont dans
  `UIUX/emails.html`, qui fait foi : un test de l'application exécute son moteur et compare le HTML de chaque e-mail
  au caractère près.
- **En-tête** validé le soir même, sur le modèle d'un e-mail « bilan de l'année » d'une autre marque qu'il adore (essai
  `UIUX/emails-entete.html`, comparaison `UIUX/emails-entete-comparaison.html`) : fond d'encre et deux lueurs roses
  (« rose seul », pas de violet), titre-phrase très grand en Stack Sans Headline 500 en casse normale (« typo du
  modèle C », pas le condensé penché de l'exemple), l'événement dessous (nom, date, lieu), logo blanc d'Evoly en bas
  à droite, symbole blanc d'Evoly à 10 % d'opacité coupé par le coin haut droit (on en voit les 5/8). Écart voulu au
  guide du logo : le symbole coupé, à sa demande. Taille du titre selon sa longueur et la langue, trois lignes au plus.
- **Titres** changés avec l'en-tête : « Vos billets sont là ! », « Bienvenue sur Evoly ! », « Plus qu'une semaine »,
  « C'est demain », « C'est aujourd'hui » (le nom de l'événement passe dessous), « Merci pour votre présence »,
  « Dernières places ».
- **Positions prises sans dessin** (à confirmer par le porteur) : pour la marque d'un organisateur, les lueurs à sa
  couleur (celle qui garde le blanc lisible), le fond de sa teinte sombre, son logo (36 px de haut) ou ses initiales en
  bas à droite, pas de symbole d'Evoly, le titre sur toute la largeur ; sans logo ni couleur, le thème d'Evoly entier
  (« Aucune marque » de la maquette), sauf s'il a retiré la mention d'Evoly : alors ses initiales, jamais le logo
  d'Evoly.
- **Image de l'événement** (réglage « Avec » de la maquette, position prise) : quand l'événement en a une, elle
  remplace les lueurs dans l'en-tête de ses e-mails, floutée et assombrie par le serveur (`/api/email/cover`), sous un
  voile de la couleur sombre de l'en-tête ; une image très claire est assombrie jusqu'à un plafond mesuré (le blanc
  garde 7:1, le gris des lignes de l'événement 4,8:1).
- **Écarts avec la maquette**, venus des données : la date au format de l'application (« 20:00 », la maquette écrit
  « 20 h ») ; les initiales calculées par l'application (« CÉ » pour le Cercle des étudiants en droit, la maquette
  montre « CD »).
- « Créez votre billetterie » dans le pied de l'e-mail des billets seulement, jamais sans la mention d'Evoly.
- **Relecture neuve de l'en-tête** (le soir même, avant le code) : interligne du titre à 1 (1,05 sous 31 px), plus
  aucune ligne de titre qui touche la suivante ; jamais un petit mot seul sur une ligne (« à », « la », « les » liés au
  mot suivant, « mot de passe » et les références d'une pièce, comme « B-204 », jamais coupés) ; un titre qui ne tient
  pas à côté du symbole au plus petit téléphone passe sur toute la largeur, sans symbole ; logo ou initiales d'un
  organisateur dans la même colonne que le logo d'Evoly ; un filet à peine visible sous l'en-tête la nuit ; initiales
  cerclées d'un filet de leur couleur éclaircie ; adresse de la page en ligne coupée après une barre oblique. Un test
  vérifie les titres des 7 langues (aucun mot plus large que sa colonne, trois lignes au plus, aucun petit mot seul).
- **Version texte** : « Libellé : valeur » avec l'espace insécable en français, « Label: value » ailleurs.
- **Ancien modèle supprimé** (le soir même) : « ya plus d'abonnement pro ni de prélèvement ni de commissions »,
  puis « supprime les inutiles ». Les e-mails de l'abonnement Pro (six), du relevé de commissions, du versement aux
  lieux partenaires et de la récompense du parrainage (un mois de Pro) sont retirés de la maquette et du code (textes
  des 7 langues compris). Le code de l'abonnement, gardé pour une offre payante future, n'envoie plus rien ; le dernier
  relevé part encore le 1er janvier 2027 par l'ancien chemin, que la session de l'application retire ensuite.
- **Clés d'accès** (le soir même, à la demande de la session principale) : deux e-mails de sécurité, clé ajoutée et
  clé retirée, faits avec les blocs du modèle C (fiche de l'appareil et de la date, encadré « Ce n'est pas vous ? »,
  bouton vers Compte > Sécurité). Ils ne conseillent pas de changer de mot de passe, car un compte peut ne pas en
  avoir (parcours /start) : ils demandent de répondre à l'e-mail. Validés par le porteur le soir même (« Oui »).
- **Reçu de la boutique** (ajout à la maquette validée, le soir même) : le taux de TVA de chaque produit, en petit sous
  son nom, comme sur la page de la commande (RG-SHOP-10, obligatoire sur un reçu). La livraison n'en porte pas : ce
  n'est pas une ligne de la commande, sa TVA est comprise dans celle de chaque taux, comme sur la page. Pas encore vu
  par le porteur.
- **« e-mail »** ne se coupe jamais au trait d'union, dans aucun bloc (encadrés, fiches, listes, citations compris).
- **Écart** : « 1er » reste sans exposant, Stack Sans n'ayant pas les lettres « ᵉ » et « ʳ » (et `<sup>` se rend mal
  dans les messageries).

## 21 décembre 2026 : le haut « en guide » sur toutes les pages

Après un tour des 27 maquettes, le porteur les trouve sages (« ça manque un peu de couleurs et de vie ») et la carte
« en bref » en haut à droite de chaque page bizarre. Sur une maquette de la page Cercles et TD
(`UIUX/archives/essai-couleurs-et-vie.html`), il choisit « téléphone incliné sans section de nuit », puis demande que la
page fasse « un peu + guide » (elle ressemblait trop à l'accueil), et valide la version suivante : « là c'est cool
ok ». Ce haut est posé le soir même sur toutes les pages :

- Plus de carte en haut à droite (« en bref », « Avec Evoly », « Notre méthode », la fiche du document, la carte des
  thèmes de l'aide). À sa place, l'iPhone incliné seul, sans notification ni billet devant, avec un écran du produit
  aux couleurs d'un événement : la page de l'organisation et ses dates (Associations, Cercles et TD), le formulaire du
  souper, le pass Wallet du bal de rhéto, le décompte avant l'ouverture des ventes, la confirmation de commande (Votre
  marque), le choix des places (Plan de salle), la page de vente (gala, Prix dynamiques avec le souper du cercle,
  Billetterie sur votre site, comparatifs, guide), le scanner. Ce n'est jamais, à l'identique, l'écran de la
  démonstration juste dessous, et chaque page d'une famille a sa couleur.
- Pas de section de nuit.
- La barre de création visible dès l'arrivée, à 1440 × 900 comme à 1366 × 768 ; le nom et la date tapés remplissent
  l'écran du téléphone et sa description, le prix aussi quand l'écran montre un seul prix de tarif. Ses exemples sont
  ceux de l'événement du téléphone. Les comparatifs gardent leurs boutons.
- Sous la barre, « Dans ce guide » (« Dans ce comparatif », « Sur cette page », « Les thèmes » pour l'aide) : les
  parties de la page, numérotées, chacune un lien vers sa section ; au téléphone, une liste après le téléphone. Le
  numéro de chaque partie, le carré gris du guide pas à pas, est posé au-dessus de son titre, à 16 px.
- Un seul petit signe de vie, une fois, jamais quand le mouvement est réduit, et seulement là où il est naturel :
  « Plus que 18 places » qui passe à 15 (Cercles et TD), 12 à 10 (gala), le compteur du scanner qui avance d'une
  entrée.
- À propos et les pages légales restent sobres, sans téléphone : leurs informations sont dans le texte, ou en petit
  sous le chapeau (version, éditeur, contact) ; l'aide a ses six thèmes en sommaire ; le guide pas à pas garde ses
  étapes, sans sommaire ; les tarifs gardent le grand 0 €.
- La règle sur les frais et Mollie vaut pour les sommaires : aucune partie n'en parle, et la description du téléphone
  pour les lecteurs d'écran ne reprend pas la ligne des frais du récapitulatif.
- Relecture neuve par trois relecteurs qui n'avaient pas vu la conversation (`relecture-familles-1.md` à `-3.md`, dans
  `UIUX/charte/gabarits-sources.zip`) : 4 bloquants, 13 importants et 24 finitions, tous corrigés sauf ce qui vient de
  l'accueil validé (cibles de moins de 44 px dans le pied et le menu, carrousel des supports de Votre marque), le texte
  seul agrandi à 200 %, que la barre et le téléphone du haut supportent mal, comme sur l'essai validé, et une finition :
  sur Plan de salle et Billetterie sur votre site, le téléphone du haut montre le même type d'écran que la
  démonstration, avec d'autres données et une autre couleur. Parmi les corrections : la protection anti-robots dite
  « activable » (elle est éteinte par défaut), la page « Diffusion » et sa rubrique « Sur votre site » à la place d'un
  onglet « Intégrer » qui n'existe pas, des comparatifs qui n'opposent plus aux concurrents que ce que leurs tableaux
  prouvent, la colonne des pages légales lisible à 320 px. Non vérifié : Safari, Firefox, vrais téléphones et lecteurs
  d'écran.

Validé par le porteur le soir même, après les avoir vues : « ok pr les 27 pages ». Prochaine étape : le code du
nouveau site à partir de ces maquettes.

## 21 décembre 2026 : les autres pages de chaque famille

Le porteur dit « go » pour les autres pages de chaque famille. Vingt maquettes le jour même, chacune sur le gabarit de
sa famille et avec un contenu propre à sa question, regroupées par famille dans `UIUX/gabarits.html` (fichiers
`UIUX/page-*.html` ; sources et consignes dans `UIUX/charte/gabarits-sources.zip`).

- Fonctions, sur le modèle du Scanner : Ouverture des ventes, Prix dynamiques, Plan de salle, Votre marque,
  Billetterie sur votre site. Chacune a une démonstration à essayer (états de la page de vente, paliers, choix des
  places, réglages de la marque, bouton ou module avec le vrai code d'intégration) et pas de note des frais.
- Types d'événement, sur le modèle d'Associations, en français seulement : Cercles et TD, Souper et soirée d'ASBL, Bal
  de rhéto, Gala étudiant et BDE. Chacune a un aperçu relié à la barre de création, des exemples de tarifs (le prix des
  billets seulement), la prévente et la vente à l'entrée, une liste de contrôle des étapes dans Evoly et la passation
  au comité suivant ; la note des frais nomme le compte du public (« du cercle », « de l'ASBL », « du BDE »).
- Comparatifs, sur le modèle d'Eventbrite : Evoly ou Weezevent, Evoly ou Billetweb, Evoly ou HelloAsso, et la page
  d'ensemble. Chaque fait sur un concurrent vient de ses pages publiques, avec l'adresse et la date de lecture (relevés
  du 18 octobre et du 20 décembre 2026) ; ce qui n'a pas pu être lu n'est pas comparé, et la page le dit. Le site de
  HelloAsso n'a pas pu être lu : son modèle est cité d'après son article et une fiche tierce, ses fonctions ne sont
  pas comparées. La page d'ensemble n'a aucun tableau de frais.
- Textes, sur le modèle d'À propos : l'aide (42 questions en six thèmes, chaque réponse prouvée par le CDC) et les six
  pages légales, dont le texte du droit ne change pas (comparé mot à mot aux fichiers de `apps/web/legal/`) ; le nom,
  l'adresse et le téléphone du porteur y sont remplacés par des repères (« [Prénom Nom] », « [adresse] »,
  « [téléphone] »).
- La règle sur les frais et Mollie s'applique partout. Précisée à la relecture : Mollie n'est pas nommé dans les
  réponses sur les moyens de paiement (« selon ceux qui sont activés sur le compte qui reçoit vos ventes ») ; aucune
  réponse ne met en avant l'étape du compte Mollie (« Puis-je passer de X à Evoly ? » dit seulement que les prochains
  événements se créent sur Evoly) ni son examen « au cas par cas ».
- Rien n'est annoncé sans preuve « fait » dans `docs/TRACABILITE.md` : ni le paiement sans contact sur le téléphone de
  l'équipe, ni la publication programmée avec compte à rebours, ni les codes de prévente, ni les modèles de salles.
  Les mentions « Pro » du CDC sont d'anciennes limites : toutes les fonctions sont dites incluses.
- Les écrans montrés dans les maquettes sont reconstruits d'après les textes du code : rien n'a été vérifié sur le vrai
  produit ni sur un téléphone.

## 21 décembre 2026 : guide pas à pas, tarifs « le 0 € », frais et Mollie toujours discrets

Le porteur garde le guide pas à pas (`UIUX/gabarit-guide-1.html`) et les tarifs « le 0 € »
(`UIUX/gabarit-tarifs-2.html`) ; les autres variantes sont dans `UIUX/archives/`, avec leurs sources
(`gabarits-variantes-sources.zip`). Il pose en même temps une règle pour tout le site : « ne parle jamais des frais
client en gros, ne fais jamais de section dédié à ça, pareil pour mollie, on veut uniquement en parler discrètement, je
ne veux pas mettre en avant des freins ».

- Jamais : les frais de service de l'acheteur et Mollie ne sont dans aucun titre, chapeau, description de page, lien,
  bouton, étape, carte, tableau de frais, graphique, calculateur, exemple chiffré ni texte de question. Aucun autre
  frein n'est mis en avant : frais non remboursés, vérification du compte Mollie, délais de versement.
- Seulement : une note en petit près de la promesse « gratuit », une seule par page, suivie de la date de vérification
  des chiffres (`bloc_frais()` du cadre) ; la fin d'une réponse posée en positif (« Evoly est-il vraiment gratuit ? »,
  « Comment recevoir l'argent de mes ventes ? ») ; Mollie nommé là où arrive l'argent. Sur un comparatif, les frais sont
  une rangée sobre en bas du tableau des différences : le visiteur y vient comparer les prix.
- Toujours vrai : « gratuit » se dit de l'organisateur ; la note reste sur chaque page dont le titre ou le chapeau
  promet « gratuit » ; jamais « sans frais » ni « 100 % du prix » pour un billet payant. Une page de fonction (Scanner,
  comme Fonctionnalités) n'a pas de note : son sujet n'est pas le prix, et ses liens mènent aux tarifs.
- La règle prolonge la décision 5 du 13 décembre (`docs/FRAIS_DE_SERVICE.md`), que les maquettes du 20 et du 21 décembre
  avaient oubliée ; RG-FEE-24 reste tenue par les réponses des questions et par les CGU.
- Appliqué aux maquettes :
  - tarifs : plus de reçu « Qui paie quoi », de courbe des frais, de section Mollie ni de calculateur ; le 0 €, les
    fonctions incluses, puis les questions ;
  - guide : plus d'exemple à 10 € ni de frais dans la description, l'« En bref » ou les étapes ; l'étape 3 dit seulement
    où arrive l'argent ;
  - comparatif : plus de calculateur ni de section des frais ; la réponse porte sur les vraies différences (la place de
    marché d'Eventbrite, la vente à son propre public) ;
  - Associations : plus de tableau des coûts, de reçu ni de carte « Des frais clairs » (remplacée par la revente
    encadrée) ; le grand 0 € de l'accueil, puis la note ;
  - À propos : plus de partie sur la rémunération d'Evoly ni de rangée des frais dans la fiche ; le modèle tient dans le
    chapeau, suivi de la note ;
  - Scanner : sa réponse sur le prix dit seulement qu'il est inclus ;
  - accueil : les trois questions sur les frais, la banque et Mollie fondues dans « Evoly est-il vraiment gratuit ? »,
    plus « Comment recevoir l'argent de mes ventes ? » ;
  - parcours de création : la carte de la confirmation de commande ne cite plus les frais ;
  - plan du site (`docs/SEO.md`) : plus de calculateur ni de page sur les frais.
- Gardé : les écrans réels du produit tels quels (le récapitulatif d'achat « frais de service compris »), « Paiements
  par Mollie » dans le pied de page, « Relier Mollie » dans le parcours de création, où l'organisateur agit, et les
  conditions d'utilisation et de vente.

## 21 décembre 2026 : les autres pages du site, un gabarit par type de page

Le 20 décembre, le porteur fige le site actuel : il va disparaître, on n'y touche plus et tout l'effort va au nouveau.
Il accepte le plan du site de `docs/SEO.md` et choisit, pour les maquettes des nouvelles pages, un gabarit par type de
page : le même cadre partout, un contenu propre à chaque type, pensé pour la question du visiteur ; d'abord le guide et
les tarifs, avec des variantes là où Claude hésite. Maquettes livrées le 21 décembre, regroupées dans
`UIUX/gabarits.html` ; sources, consignes et relectures dans `UIUX/charte/gabarits-sources.zip`.

- Le cadre : la barre du site de la page Fonctionnalités, un fil d'Ariane, l'appel final de l'accueil et un pied de
  page à quatre colonnes de liens (Découvrir, Fonctions, Comparer, Aide et informations) qui porte les pages du plan.
  Sur chaque page, les composants de l'accueil : la barre de création (même calendrier, même contrôle du prix ;
  dans la maquette, elle mène au parcours de création avec ce qui est tapé), les questions, les tableaux A3. Seules
  les pages de texte, faites pour la lecture (À propos, pages légales), n'ont ni barre de création ni questions.
- Le guide « Comment créer une billetterie en ligne gratuite ? » en trois variantes : pas à pas (`-1`), outil, avec
  l'aperçu sur un téléphone et le calcul en direct (`-2`), article, avec un sommaire et la barre posée en bas (`-3`).
- Les tarifs en deux variantes : le calculateur d'abord (`-1`), le 0 € avec la commande décomposée et la courbe des
  frais (`-2`).
- Une page par autre gabarit, modèle de sa famille : fonction (Scanner de billets), public (Associations), comparatif
  (Evoly ou Eventbrite, chiffres sourcés et datés) et texte (À propos, modèle des pages légales).
- Les pages n'annoncent que ce que le CDC prouve : la page payante en ligne avant Mollie et le code QR à partager,
  décidés, n'y sont pas encore. Faits précisés en chemin : les frais valent 1,49 € dès 33,17 € (arrondi au centime,
  CDC corrigé) ; les 0,14 € de TVA d'un billet à 10 € valent pour un événement en Belgique.
- Relecture neuve : aucun bloquant ; ses constats sont corrigés (dont le scanner hors ligne, le champ du prix du
  comparatif, la barre de création absente des tarifs, du scanner et du comparatif, le focus du clavier sur un bloc pas
  encore apparu). Elle choisirait le guide pas à pas et les tarifs avec calculateur ; le porteur a retenu le guide pas à
  pas et les tarifs « le 0 € » (section du dessus).
- Corrigé dans le cadre des gabarits, à reprendre sur l'accueil et Fonctionnalités au codage : le focus du clavier
  allume aussitôt un bloc pas encore apparu et garde de l'air en bas de l'écran ; la barre refuse un prix payant sous
  1 € (RG-TKT-01), et le champ ne cite son message d'erreur que quand il s'affiche.

## 20 décembre 2026 : suite de la barre, son verdict sur le tour 2

Son verdict sur les 26 propositions du tour 2, le 20 décembre : toutes retenues, avec des réserves sur quelques-unes,
et oui aux six décisions. Intégré le jour même dans `UIUX/creation-rapide-tour-2.html` (la page d'ensemble, avec le
statut de chaque proposition), `-tour-2-1.html` (le parcours), `-tour-2-2.html` (la confirmation de commande) et
`UIUX/page-accueil.html` ; ce dont il n'est pas sûr s'essaie dans les « Réglages » du parcours. Sources et relectures
dans `UIUX/charte/creation-rapide-tour-2-sources.zip`. Ses choix après essai, le jour même, sont ci-dessous.

- Ses six décisions, toutes « oui » : `/start` sous evoly.me ; Google One Tap en production ; la page d'un événement
  payant en ligne avant Mollie (règle de gestion à changer : publier ne demande plus Mollie, la vente d'un événement
  payant l'attend, billets « bientôt en vente » d'ici là) ; un seul rappel par e-mail, sur demande, le lendemain à
  18 h ; « Créez votre billetterie » sur la confirmation de commande des acheteurs ; une clé d'accès proposée après le
  premier code.
- Intégré : « Publier » avant Mollie ; le partage à la publication (lien, WhatsApp, e-mail, story Instagram aux
  couleurs de l'événement, code QR, deux légendes prêtes à coller) ; le rappel, annulable ; la clé d'accès, proposée
  une fois après la publication, seulement pour un compte créé par e-mail ; le premier billet vendu, fêté par une
  notification ; les boutons Google et Apple dans l'ordre de l'appareil (Apple d'abord sur iPhone, iPad et dans Safari
  sur Mac).
- Le brouillon, avec sa condition : gardé sept jours sur l'appareil, proposé par la page d'accueil avec « Reprendre »
  et une croix qui le supprime en un clic, pour de bon (un simple essai ne revient pas sans cesse) ; recharger la page
  ou retaper le même événement le reprend aussi. Posée par-dessus la page en haut à l'ordinateur, où elle s'efface dès
  qu'on commence un autre événement ; tant que le haut de page tient en une colonne (téléphone, tablette), dans la
  page, juste au-dessus de la barre (par-dessus, elle couvrait le haut de la barre, puis le titre sur une tablette).
- Ses choix après essai, le jour même, désormais par défaut : « Voir ma page » avant le compte (un lien qui ouvre
  la page de vente en brouillon ; deux actions de plus pour qui l'ouvre, aucune pour les autres), « Enregistrez Bal
  des Lumières » comme question du compte, les trois lignes qui se cochent après le compte (en production, chacune
  quand l'étape est vraiment faite) et la fête marquée à la publication. L'autre option reste dans « Réglages ».
  Dès que le suivi existe, « Voir ma page » et les trois lignes se mesurent en premier, contre leur absence ; sa
  règle : si c'est neutre, on ne le met pas. Au téléphone, le lien est sur la ligne de « Retour », à droite.
- La confirmation de commande : une ligne (A) ou une carte plate (B), après les billets et le récapitulatif, jamais
  avant eux. Recommandation : B juste après le paiement, A quand la page est rouverte. À trancher : citer les frais de
  service sur la carte B ; rien quand l'organisateur a retiré la mention d'Evoly (RG-BRD-03) ; deux billets côte à
  côte sur ordinateur.
- Plus tard : l'heure la plus courante en premier (il faut des données). À part : la mesure de chaque marche n'est
  plus une proposition parmi d'autres, c'est un chantier à réfléchir en soi (`docs/A_FAIRE.md`).

## 19 décembre 2026 : suite de la barre, tour 2 (le parcours 2, relié à l'accueil)

Son choix sur le premier tour, le jour même : le parcours 2 (« Une question à la fois »), avec moins de clics et
« Plus tard » sur chaque question. Sa règle pour toute la suite : de la page d'accueil à l'événement publié, le
parcours s'optimise pour le taux de conversion (« 1 % c'est 1 % ») ; les biais psychologiques et cognitifs servent,
jamais une pratique trompeuse (fausse rareté, fausse urgence, fausse preuve sociale, refus culpabilisant, case
précochée, question écartée reposée sans cesse), interdite en Europe et contraire au ton d'Evoly.

Maquettes : `UIUX/creation-rapide-tour-2.html` (la page d'ensemble : actions, passage animé, 26 propositions pour
convertir plus, étude et veille, ce qu'on s'interdit, décisions, sources) et `UIUX/creation-rapide-tour-2-1.html`
(le parcours) ; `UIUX/page-accueil.html` et `UIUX/fonctionnalites.html` y mènent. Sources, étude, veille et relecture
dans `UIUX/charte/creation-rapide-tour-2-sources.zip`. Son verdict le lendemain : section du 20 décembre.

- Actions depuis la barre remplie jusqu'à l'événement créé : 5 avec Google ou Apple, 4 avec Google One Tap, 6 par
  e-mail (7, 7 et 8 au premier tour) ; une de moins avec le lieu remis à plus tard.
- « Plus tard » sur l'heure et sur le lieu ; ce qui est remis revient une seule fois, dans « Avant de publier ». Le nom
  et la date restent demandés (l'événement n'existe pas sans eux). L'organisation passe après le compte : le nom donné
  par Google ou Apple est proposé en une touche.
- Le passage depuis l'accueil : au clic sur « Créer mon événement », tout s'efface sauf le logo, l'iPhone et le
  billet ; le parcours les reprend au même endroit et les glisse à leur place (0,64 s). Fondu sur téléphone, rien sous
  « mouvement réduit », la page d'accueil intacte au retour. Chaque bouton « Créer mon événement » de l'accueil emporte
  la saisie de la barre ; ceux de la page Fonctionnalités mènent à l'arrivée vide.
- Le haut de page validé ne change pas d'apparence : seul son comportement au clic est nouveau.
- À sa décision : `/start` sous evoly.me (transition native et prérendu), One Tap en production, la page d'un
  événement payant en ligne avant Mollie (règle de gestion à changer), un rappel par e-mail pour un événement pas
  encore publié, « Créez votre billetterie » sur la confirmation de commande, une clé d'accès après le premier code.
- Recommandation : construire ce parcours avec One Tap et `/start` sous evoly.me, puis le brouillon gardé avec
  « Reprendre » et la publication comme un moment de partage ; le suivi de chaque marche avant tout le reste.

## 19 décembre 2026 : suite de la barre de création (propositions)

Maquettes : `UIUX/creation-rapide.html` (la page d'ensemble : chiffres, ce qui est commun, ce qui demande sa décision,
la recherche) et `UIUX/creation-rapide-1.html` à `-4.html`, les quatre parcours jusqu'à l'espace organisateur ;
sources, recherche et relecture dans `UIUX/charte/creation-rapide-sources.zip`. Son choix le jour même : le
parcours 2 (section du tour 2, ci-dessus).

- Le point de départ : la barre mène à `/start`, qui ne reprend rien ; environ 14 actions jusqu'à l'événement créé
  (12 sur la page, puis le lien de la boîte mail), sans Google ni Apple.
- Les quatre parcours, en actions depuis la barre remplie (avec Google, puis par e-mail) : 1, tout sur un écran
  (6 et 7) ; 2, une question à la fois (7 et 8) ; 3, le compte d'abord (2 et 3, puis 5 pour compléter dans
  l'espace organisateur) ; 4, sur la page de vente en brouillon (7 et 8).
- Communs aux quatre : les champs de la barre repris (la barre doit encore envoyer la couleur, choisie hors de son
  formulaire) ; pas de mot de passe (Google, Apple, ou un code à 6 chiffres par e-mail, qui vérifie l'adresse) ;
  l'heure en puces et un seul champ de lieu ; la correction proposée d'une faute de frappe dans l'adresse ; une
  adresse déjà inscrite connecte, puis fait choisir l'organisation ; les conditions acceptées par une mention ; le
  type d'organisation reporté à l'étape Mollie ; après le compte, une seule chose à faire (relier Mollie ou publier).
- À sa décision : le passage sans mot de passe (US-AUTH-01, US-AUTH-03, RG-AUTH-02, RG-AUTH-03 ; durée et nombre
  d'essais du code à fixer), le type d'organisation plus tard (US-ONB-01), la mention au lieu de la case (RG-LEG-05)
  et, pour le parcours 3, un brouillon sans heure ni lieu.
- Recommandation : le parcours 1 pour commencer (le plus proche de `/start`, le moins de travail), puis tester le 3
  ou le 4 contre lui une fois le suivi des parcours en place.

## 19 décembre 2026 : page d'accueil complète

Maquettes : `UIUX/page-accueil.html`, désormais la page complète (le haut de page validé, puis les sections), et
`UIUX/fonctionnalites.html` ; sources et relecture dans `UIUX/charte/page-accueil-final-sources.zip`. La page qu'elle
remplace (le haut de page validé avec les sections du 17 décembre) est archivée dans
`UIUX/archives/page-accueil-17-decembre-soir.html` ; le générateur part d'elle.

Validée par le porteur le jour même, après la relecture neuve : « Je valide ».

Son choix sur le troisième tour, le jour même :

- Rappels et campagnes : G7, en miroir.
- Jour J : C2, le scanner à essayer, en clair ; la version de nuit (C6) est écartée, et la page n'a plus de section de
  nuit.
- L'ordre allégé qui lui était proposé : les étapes (B1), la personnalisation (E5), les moyens de paiement (A5),
  l'espace organisateur (I1), le prix (K3), les rappels et les campagnes (G7), la revente (F4), le billet Wallet (H1),
  le jour J (C2), les fonctions (D3), les questions (M1), l'appel final (N4), le pied de page (O0). Le prix vient juste
  après l'espace organisateur : après ce qu'on encaisse, ce que ça coûte, et une pause entre les démonstrations.
  L'assistant (J1, « Bientôt ») quitte l'accueil pour la page Fonctionnalités, sous le bento et avant l'appel final.

Décisions de la page complète :

- Une variante par sujet, plus de panneau « Réglages ». La barre du site garde ses quatre liens, « Fonctionnalités »
  mène à la nouvelle page, et le logo de cette page mène à l'accueil.
- C2 décrit sa scène muette aux lecteurs d'écran (« Au départ, l'écran du scanner affiche : billet valide, Léa Martin,
  tarif Normal… »), comme C6 au troisième tour ; ses billets valides portent des noms différents et l'heure de la barre
  d'état suit les scans.
- Titre de l'onglet de la page Fonctionnalités : « Fonctionnalités | Evoly » ; le référencement des deux pages est à
  reprendre avant la mise en ligne (`docs/A_FAIRE.md`).
- Longueur : l'accueil fait 15,8 écrans à 1 440 px (17,4 au troisième tour) et 19,7 sur téléphone (22,2) ; la page
  Fonctionnalités, 5 écrans et 8,5 sur téléphone.

Relecture neuve (`relecture-final.md` dans le zip) : aucun bloquant, deux constats importants et cinq finitions, tous
corrigés sauf un, gardé.

- « Scanner le suivant », dans le téléphone de C2, avait l'air d'un bouton sans rien faire, et la carte « Présents » en
  coupait le « S » de 480 à 1 279 px (à 480 px, elle sortait de l'écran) : un clic y fait passer le billet valide
  suivant, et sous 75 em la carte couvre tout le bouton (elle se pose à côté au-delà). Les autres faux boutons des
  scènes gardent la flèche de la souris.
- Le billet de Léa revendu en F4 (EV-1048-1) était encore valide en H1 et en C2 : F4 revend son deuxième billet
  (EV-1048-2), et la propriétaire de l'espace organisateur d'I1 s'appelle Julie Gérard.
- Gardé : en B1 et en H1, le bouton « Créer mon événement » de la section et celui de la barre se voient en même temps.
  Le porteur a gardé ces sections telles quelles, et faire partir la barre à leur passage la ferait partir et revenir
  deux fois.
- La carte « Présents » est opaque ; la page Fonctionnalités a un titre h2 caché (« Les fonctions ») entre son h1 et
  ses tuiles ; le code du panneau « Réglages » et les ancres `#v-…` sont retirés ; l'annonce du résultat d'un scan
  attend 100 ms, même en mouvement réduit, pour que deux résultats pareils de suite soient annoncés deux fois.
- Texte agrandi (police du navigateur à 32 px, WCAG 1.4.4) : plus de défilement de côté ni de texte coupé de 320 à
  600 px sur les deux pages. Titres, boutons et pastilles passent à la ligne, avec des règles qui ne jouent jamais à la
  taille normale (aucun pixel changé, vérifié de 320 à 1 440 px). Restent les jours du petit graphique de l'assistant,
  qui se touchent dans la carte d'exemple, ses deux montants, qui débordent un peu de la carte à 320 px, et les scènes
  dessinées, qui gardent leur cadrage (leur contenu est dit en texte à côté).
- Contraste le plus faible : 3,65:1 pour la moitié grise du titre de D3 et du h1 de Fonctionnalités (grand texte, seuil
  de 3:1) ; 4,56:1 pour un texte courant (blanc sur le bleu des en-têtes d'e-mail de G7). Le billet désactivé de F4,
  grisé exprès et caché aux lecteurs d'écran, descend à 2,31:1.

## 19 décembre 2026 : sections, troisième tour

Maquettes : `UIUX/accueil-sections-tour-3.html` (l'accueil) et `UIUX/fonctionnalites-tour-3.html` (la nouvelle page
Fonctionnalités) ; sources et relecture dans `UIUX/charte/accueil-sections-tour-3-sources.zip`. Seulement ce que le
porteur a retenu, sans les autres variantes. Son choix entre les deux versions et l'ordre convenu ensuite sont dans
l'entrée de la page d'accueil complète.

Son choix sur le deuxième tour, sujet par sujet (le 18 décembre au soir) :

- Entrée des titres : mot à mot dans le flou, comme le haut de page.
- Gardées : B1 (les étapes), E5 (la personnalisation), A5 (les moyens de paiement), I1 (l'espace organisateur), F4
  (la revente), H1 (le billet Wallet), J1 (l'assistant) ; K3, M1 et O0, déjà gardés au premier tour, restent.
- Rappels et campagnes : les rappels de G5 sans onglets, et la phrase de G4 dans une section à part ; ou les deux l'un
  sous l'autre, en miroir (un titre à gauche et son contenu à droite, puis l'inverse), cohérent, tout visible sans
  clic. Il garde le titre « Les bons e-mails, au bon moment. », avec un chapeau qui dit que les rappels sont
  automatiques (bien mieux que « partent tout seuls »).
- Jour J : il préfère C2 de loin, mais veut l'essayer sur un fond de nuit, avec la disposition de C5.
- Fonctions : il aime le bento D4 et D3, simple ; il hésitait, et proposait D3 sur l'accueil et une page
  « Fonctionnalités » à part avec le bento.
- Appel final : N1, avec pour troisième objet un aperçu du tableau de bord et de ses ventes : la suite logique créer,
  vendre, encaisser, et du vert et de l'argent qui attirent l'œil.

Décisions du troisième tour :

- G7 (par défaut) : les deux sujets l'un sous l'autre, en miroir, l'écart d'une seule section entre eux. Titres
  « Les bons e-mails, au bon moment. » et « Vos campagnes touchent les bonnes personnes. » ; chapeau des rappels « Des
  rappels automatiques partent avant et après la soirée, aux couleurs de votre organisation. Vous choisissez ceux qui
  partent. » Le miroir commence à 75 em (1 200 px) : chaque titre reste à l'écran pendant qu'on parcourt son
  contenu, et la frise des rappels est verticale (la colonne est trop étroite pour la frise horizontale de G1). Plus
  étroit, « bonnes personnes » sortait de sa colonne : chaque titre passe au-dessus de son contenu. À 320 px, le
  moment d'un rappel peut passer sur deux lignes, pour garder 12 px avant son interrupteur. Dans la phrase des
  campagnes, les pastilles sont centrées sur la ligne et gardent 8 px entre deux rangées. G6 (dans les réglages) : les
  mêmes contenus en deux sections à la suite.
- C6 (par défaut, pour juger l'essai) : le titre de C2 et le chapeau de C5 (celui de C2 redisait les trois faits),
  l'iPhone au centre avec le scanner à essayer, la jauge à gauche qui avance avec les billets valides (la porte
  principale aussi), l'essai à droite dans une carte, hors de la scène décorative (de vrais boutons), puis les trois
  faits. Sous 62,5 em, l'essai passe sous le téléphone et la jauge s'efface ; jusqu'à 75 em, la scène glisse un peu
  à gauche pour que l'essai garde sa largeur et que la jauge ne cache pas le résultat du scan. Sur téléphone, le
  nuage de « + » du fond de nuit se resserre (640 px, 540 px sous 360 px) pour rester un nuage doux. Dans l'essai,
  chaque billet valide porte un nom différent (64 avant qu'un nom revienne) et l'heure de la barre d'état suit les
  scans. C2 reste dans les réglages.
- N4 : le tableau des ventes remplace la notification. « Encaissé 6 244 € », « +2 816 € en 7 jours » en vert, les
  billets vendus par jour des deux dernières semaines : les sept derniers jours (ceux du « +2 816 € ») en vert, les
  sept d'avant en gris. Mêmes chiffres que I1, la même soirée. Le vert est celui de l'état réussi du système
  (`--positive`) ; le montant reste à l'encre, et le zéro de K3 reste le seul grand chiffre rose. Sous 62,5 em, la
  scène se réduit par paliers ; sous 640 px, le billet et la carte se posent côte à côte sur la moitié basse de l'écran
  du téléphone, qui garde son image et le nom de l'événement en entier, et la partie blanche de la page de vente reste
  vide (un bout de mot passait entre les deux objets).
- Fonctions, avis donné au porteur : oui, D3 sur l'accueil (elle garde la page légère) et une page Fonctionnalités avec
  le bento D4, qui détaille chaque fonction dans sa fenêtre. D3 y mène par « Voir toutes les fonctionnalités ». La
  barre du site reprend les quatre liens de la page validée ; « Fonctions » devient « Fonctionnalités » et mène à la
  nouvelle page.
- Page Fonctionnalités : la barre du site, puis un titre propre à la page, « Toutes les fonctions d'Evoly, pour
  chaque événement. », et son chapeau, « Sans abonnement ni option à débloquer, et c'est gratuit pour vous. » (elle
  reprenait le titre de D3, ce que la relecture a relevé). Sous le chapeau, six liens mènent aux grands sujets de
  l'accueil que le bento ne redit pas, dans l'ordre de l'accueil : à vos couleurs, les moyens de paiement, l'espace
  organisateur, rappels et campagnes, la revente, le scanner du jour J (boutons secondaires de 34 px). Le bouton qui
  arrête les animations des tuiles est au bout de cette rangée, avant les tuiles. Puis le bento D4, l'appel final N4
  et le pied de page ; le logo et les liens de la barre mènent à l'accueil. Sur téléphone, les tuiles s'empilent au
  lieu de défiler de côté (c'est tout le contenu de la page) et montrent leur morceau d'interface en entier : rogné,
  il coupait « Jour J » et « 38 inscrits » en deux. À 768 px, les six places de la tuile Tables tiennent sur une
  rangée.
- Réglages : seulement les deux sujets qui ont encore deux versions (G7 ou G6, C6 ou C2) et les deux pages ; plus de
  parcours ni d'index. Sous 48 em, un clic sur le nom d'un sujet ferme le panneau, qui couvrait la section.
- Relecture neuve (`relecture-tour-3.md` dans le zip) : aucun bloquant, quatre points importants (N4 sur téléphone, le
  nuage de C6, G7 à 320 px, la page Fonctionnalités) et huit finitions, tous suivis. Plus faible contraste mesuré :
  3,65:1 pour la partie grise du titre de D3 (56 px, seuil 3:1) ; en petit texte, 4,56:1 (blanc sur le bleu de
  l'événement). Elle juge le milieu de l'accueil dense (de I1 à C6, huit écrans de démonstrations à la suite) : c'est
  la question de l'ordre des sections, posée au porteur.

## 18 décembre 2026 : sections, deuxième tour

Maquettes : `UIUX/accueil-sections-tour-2.html` (index : pour chaque sujet, le retour du porteur et ce qui change ;
l'ordre conseillé et pourquoi) et `UIUX/accueil-sections-tour-2-1.html` à `-3.html` (trois ordres) ; sources et
relecture dans `UIUX/charte/accueil-sections-tour-2-sources.zip`. Son choix, sujet par sujet, est dans l'entrée du
troisième tour. La version finale se construira sur les sections et l'ordre retenus, avec des retouches si besoin.

Son verdict sur le premier tour, variante par variante :

- Gardées telles quelles : B1 (les étapes), H1 (l'éventail des billets Wallet, « absolument magnifique », avec un
  mouvement du centre vers l'extérieur plus marqué, à la descente comme à la remontée), I1 (l'espace organisateur), J1
  (l'assistant), K3 (le prix), M1 (les questions), O0 (le pied de page).
- B2 : à garder, avec des étapes plus courtes. B3 : simple et efficace, mais ennuyant.
- Personnalisation : E2, plus clair. E1 ne montrait que la couleur alors qu'on propose bien plus ; E3 écartée.
- Revente : F1 trop complexe, F2 et F3 trop de texte. La section doit dire clairement que la revente lutte contre la
  fraude : l'ancien billet est désactivé, donc la revente en masse est impossible.
- Paiements : il aime le défilement jusqu'au bord de l'écran (A1), la simplicité (A2) et adore les pictogrammes et
  l'apparition du texte de A3 ; à essayer : A1 ou A2 dans le style de A3. A4 écartée.
- Jour J : C2 facile à comprendre ; C1 bizarre sans téléphone ; C3 sans démonstration et trop de texte. La consigne
  « Présentez un billet au scanner » était bizarrement formulée.
- Fonctions : D3 adorée (simple, claire, complète, le titre efficace), même peu vivante. D1 répétitive, tout blanc sur
  gris ; D2 trop peu d'informations en notre faveur.
- E-mails : G1 (les rappels programmés, à activer ou non) et G2 (le nombre de personnes et l'e-mail qui changent avec
  la sélection) montrent deux choses différentes, toutes deux à garder ; les listes de G2 font bon marché, avec des
  pictogrammes à ajouter. G3 écartée.
- Wallet toujours à jour : pas une section entière (H2), quelques mots dans H1 et D3 suffisent.
- Assistant : un petit logo d'IA devant « Vos », et une ou deux demandes d'action (publier un événement, ajouter un
  tarif enfant à 5 € pour un événement).
- Prix : ne parler ici ni des frais de service ni des frais bancaires.
- Appel final : N1 très belle, mais la tuile Apple Pay à droite n'est pas un objet fin. N2 et N0 sans âme.
- Pied de page : O0 adoré. O1 fait deux appels à la création à la suite, alors qu'un pied de page doit rester un pied
  de page (il aime pourtant le cercle) ; O2 bizarre.
- I2 utile mais attendue, et trop de texte : elle surchargerait la page.
- Blocs de nuit : il les a tous écartés et trouve qu'ils repoussent l'œil, tout en regrettant le contraste perdu ;
  proposer autre chose si un contraste semble nécessaire.

Décisions et réponses du deuxième tour (relecture neuve comprise) :

- Jamais le mot « bénévoles » : « votre équipe » partout (l'équipe peut compter des salariés).
- Ordre conseillé, parcours 1 « Le fil de la soirée » : B1, E4, A5, I1, G5, F4, H1, C2, J1, D3, K3, M1, N1, O0.
  L'assistant (J1), qui n'existe pas encore, passe après ce qui existe ; pour raccourcir, retirer J1, puis G5.
  Parcours 2 « L'essentiel » : B2, E2, A6, I1, F4, H1, D3, K3, M1, N3, O0 (D6, long au téléphone, reste dans les
  réglages). Parcours 3 « Plus vivant, avec un bloc de nuit » : B1, D4, E5, A7, I1, G4, F5, H1, C5, J1, K3, M1, N1, O0.
- Aucun bloc de nuit conseillé : le contraste vient de la scène du haut de page, des billets aux couleurs d'événement
  et du rose en signal. C5 (le scanner dans un bloc de nuit) n'est que dans le parcours 3, pour comparer.
- Un seul grand chiffre rose par page : le zéro de K3, qui redit « gratuit » comme le rose du haut de page ; le
  « 24 » d'I1 passe à l'encre.
- Les couleurs d'événement vont aux objets : dans D4, les jauges, jetons et paliers sur les cartes grises de la charte
  (une teinte de fond donnait du lilas, du rose pâle et de la pêche) ; dans D5, des aplats profonds, sans dégradé.
- La personnalisation « À votre marque » (E4) prend la couleur choisie dans le haut de page : un seul Bal des
  Lumières, de la même couleur d'une section à l'autre.
- Les mots du scanner de l'application : « Billet désactivé · Revendu », « Déjà scanné », « Scanné à 20:42, entrée
  principale ».
- L'assistant porte une seule marque, l'étincelle demandée par le porteur (« un petit logo IA »), devant « Vos » et en
  avatar : Sparkles de Hugeicons, téléchargé avec son accord (AiMagic, comparé, perd sa petite croix à 16 px).
- Les sections avec un mouvement continu ont un bouton pour l'arrêter (bandes de A5 et A6, étapes de B2, tuiles de D4
  et D5) ; rien ne bouge avec le mouvement réduit.
- Logos de paiement : Wero, Satispay et eps ajoutés le même jour, avec son accord, d'après les fichiers officiels (le
  badge de Wero sans son fond, les icônes de paiement de Mollie), faits comme les pastilles du 14 décembre ; ordre de la
  recherche sauf deux écarts, pour que deux jaunes (Wero, iDEAL | Wero) ou deux roses (eps, Klarna) ne se suivent
  jamais. Manquent Visa (son Brand Center) et CB (réservé aux commerçants qui l'acceptent) ; MobilePay devient Vipps le
  12 janvier 2027. Provisoire : le logo de balance du cercle fictif (E4, E5).

## 18 décembre 2026 : sections sous le haut de page (propositions)

Maquettes : `UIUX/accueil-sections.html` (index des sujets et des variantes) et `UIUX/accueil-sections-1.html` à
`-3.html` (trois parcours, une page entière chacun sous le haut de page validé) ; sources et relectures dans
`UIUX/charte/accueil-sections-sources.zip`. Son verdict, variante par variante, est dans l'entrée du deuxième tour.

Ses retours sur les sections de la page du 17 décembre, qui ont guidé les propositions :

- Moyens de paiement : le contenu lui plaît, pas forcément les moyens montrés ni la deuxième place ; à essayer en deux
  bandes qui défilent en sens contraires, plus discrètes, qui servent aussi de séparateurs.
- Étapes : importantes, mais trop longues et pas belles.
- Jour J : la jauge est correcte, le téléphone est moche ; autre chose à proposer.
- Fonctions : une liste ennuie ; plutôt un bento, des cartes ou autre chose, sans en faire trop.
- Billetterie à votre image : trop vide ; plus représentative, avec le même téléphone et le même billet que le haut.
- Revente : mérite sa propre section, avec un schéma clair et pro, sans animation bon marché.
- FAQ : à garder telle quelle. « Votre page de vente aura sa propre adresse » : dans la personnalisation.
- Pied de page : il l'aime ; d'autres essais possibles, dont celui de Saro.

Règles que les propositions se sont données :

- Les objets du haut de page (iPhone, billet, notification, tuiles de paiement, halo gris) sont repris tels quels.
- Une donnée d'exemple qui pourrait passer pour réelle est marquée « Exemple » ; les montants suivent la grille des
  frais de service (RG-FEE-01 à 05) et la revente ses règles (RG-RSL, RG-FEE-50 et 51).
- Le rose reste un signal : une surbrillance, un grand chiffre isolé par page. La surbrillance rose est celle du haut
  de page ; celles des sections sont grises (leur version de nuit dans un bloc de nuit). Aucun dégradé décoratif hors
  des objets du haut de page.
- Une seule histoire de chiffres : le même Bal des Lumières (450 places, prévente partie en novembre, 312 billets le
  16 décembre), les mêmes ambassadeurs, une seule devise par organisation ; la courbe annotée montre la soirée de l'an
  dernier, marquée « Exemple », le produit ne dessinant que des barres par jour.
- Pas d'initiales sur les acheteurs (INTERFACE.md) : le nombre de billets, un billet ou un pictogramme à la place ;
  les initiales restent pour l'équipe.
- Rien ne bouge plus de 5 secondes sans bouton pause ; rien ne bouge avec le mouvement réduit (les bandes de paiement
  deviennent une liste fixe et entière).
- La prévision « Complet vers le 2 janvier » (espace organisateur) vient du design system validé ; elle est codée
  (`packages/core/src/pace.ts` donne bien cette date), mais pas encore décrite dans le cahier des charges.
- À trancher dans « Réglages » : l'entrée des titres des sections, mot à mot dans le flou comme le haut de page, ou
  d'un bloc en fondu.

## 17 décembre 2026 : haut de la page d'accueil

Maquette : `UIUX/page-accueil.html`, dont le porteur a validé le haut de page (le reste de la page attend son avis) ;
sources et relecture dans `UIUX/charte/haut-de-page-final-sources.zip`. Choisi après trois tours de propositions
(`UIUX/page-accueil-haut.html`, `UIUX/haut-de-page*.html`, `UIUX/haut-de-page-tour-3*.html`).

- Titre « Votre billetterie, en 2 minutes. », sans « prête » ni petit billet dans le texte. Sous le titre, deux
  surbrillances : rose pour « 100 % gratuit », grise pour « ni abonnement ni commission ».
- À droite, une scène en 3D à profondeur douce, sur un halo gris resserré derrière elle : un vrai iPhone (barre d'état
  d'iOS, sans barre d'adresse de Safari) qui montre la page de vente de « Bal des Lumières » ; le billet devant, côté
  texte, décalé du téléphone ; une notification « 2 billets vendus » collée au téléphone, presque de face ; Apple Pay
  devant, Mastercard derrière, floutée.
- La personnalisation se montre sans un mot : le carré de couleur de l'aperçu, sous la barre, ouvre huit couleurs que la
  page et le billet prennent aussitôt.
- La barre de création, blanche et en relief, envoie le nom, la date (calendrier maison) et le prix dans la scène ; les
  exemples sont des textes indicatifs, jamais des valeurs. Au bureau, c'est la même barre qui se pose en bas de l'écran
  au défilement, en verre très transparent (plus dense sur les décors sombres, sombre sur le bloc de nuit) ; posée, elle
  affiche le nom de ses cases. Entre 768 et 1 000 px, une deuxième barre ; au téléphone, un bouton.
- La case active ne se distingue pas : ni contour noir au clic, ni surbrillance. Seul un anneau apparaît au clavier.
- Gardés pour plus bas dans la page : « Vendez vos billets dès ce soir », « Simple, du premier billet au dernier scan »
  (section du scanner) et les trois objets de la proposition 5 du deuxième tour (téléphone, pass, tuile de paiement).
- Écarté : l'anneau rose autour du téléphone (proposition 7 du deuxième tour), que le porteur déteste.

## 13 décembre 2026 : frais de service à l'acheteur

Maquette : `UIUX/frais-de-service.html` ; règles : `docs/FRAIS_DE_SERVICE.md`.

- Le prix d'un tarif reste affiché tel que l'organisateur l'a fixé. Les frais de service ne sont jamais fondus dans
  ce prix : une ligne « Frais de service » et le total apparaissent dans le récapitulatif dès qu'un billet payant est
  choisi, avant le bouton de paiement.
- Les pages de l'organisateur sont au prix du billet : ni frais de service, ni commission, ni frais bancaires, ni
  montant « perçu ». Rien à l'inscription ; l'explication des frais est dans la FAQ du site.
- Titre du site : « Billetterie en ligne 100 % gratuite », puis « Evoly ne facture ni abonnement ni commission, quel
  que soit le nombre de billets vendus. » Les frais de service et ceux de Mollie sont expliqués dans la FAQ, pas à côté
  du titre.

## 13 décembre 2026 : écarts d'interface du nouveau modèle

Écarts avec les maquettes A3 d'avant, voulus par le nouveau modèle (maquette `UIUX/frais-de-service.html`, règle
RG-FEE-21) :

- **Carte de l'organisation** (barre latérale) : plus de ligne d'offre. « Offre Free » et « Offre Pro » n'ont plus de
  sens avec la formule unique ; seule « Offre Partenaire » reste affichée.
- **Page Finances** : trois indicateurs (ventes, remboursements, total) au lieu de cinq, et un tableau par événement à
  cinq colonnes (événement, billets, ventes, remboursements, total). Commission, frais bancaires et net sont retirés ;
  les anciens relevés de commissions ne s'affichent que s'il en existe.
- **Écran d'un tarif** : un seul champ de prix. Le champ « Vous percevez », les prix arrondis proposés et l'estimation
  des frais sont retirés.
- **Page Abonnement** : retirée du menu, sans choix d'offre, comparatif ni onglet de parrainage ; elle reste à son
  adresse pour un abonnement en cours, les anciennes factures et l'onglet du lieu partenaire.

## 13 décembre 2026 : facture Pro en PDF

Maquette : `UIUX/facture.html`. Le porteur a choisi la variante sobre (feuille blanche, filets fins, la marque
seulement dans le logo) plutôt que la variante aux formes A3 (filet charbon, total sur charbon, rectangle rose).

- En-tête : « Facture » à gauche, le vrai logo au centre (56 px de haut), le numéro à droite.
- Pastilles grises « Émetteur », « Client » et « Paiement » ; date d'émission et période sur une ligne.
- Tableau à filets : la ligne d'abonnement hors TVA, le total hors TVA, la TVA avec sa mention, puis le total en gras.
  Sans TVA (autoliquidation, hors Union européenne), la ligne et le total seulement, et la mention sous le paiement.
- Polices de la charte (Poppins), comme les billets ; Helvetica si un caractère du client manque à Poppins.
- Écart avec l'exemple fourni par le porteur : ni logo du client ni code QR (la facture est déjà payée).
- Le code (`apps/app/src/server/proInvoices.ts`) reprend les mesures de la maquette, 1 px pour 0,75 point. Les relevés
  de commissions gardent leur ancienne mise en page.

## 21 novembre 2026 : pass Wallet aux couleurs de l'organisateur

Maquettes validées par le porteur du projet : `UIUX/wallet-pass.html`. Le pass Apple et le pass Google suivent la règle
de la page des billets et du PDF (section 9.12 du cahier des charges).

- **Pro** : nom affiché de la marque, son logo seul (le nom n'est pas répété à côté), son favicon comme icône (sinon
  celle d'Evoly, comme l'onglet du navigateur), la couleur principale en fond, la couleur d'accent sur les libellés.
  Sans logo, le nom affiché en texte, jamais le logo d'Evoly.
- **Style propre de l'événement** : ses couleurs remplacent celles de la marque, réglage par réglage ; le logo reste
  celui de l'organisation.
- **Free** : comme avant (logo d'Evoly, nom de l'organisation à côté, fond charbon), avec les libellés en rose Evoly.
- **Logo peu lisible** (option B retenue) : si moins de la moitié du logo ressort sur la couleur principale, le pass prend
  le fond de la page, où le logo est fait pour être lu. L'option A (toujours la couleur principale, comme le bandeau du
  PDF) a été écartée.
- **Mention « Billetterie Evoly »** au verso du pass Apple et dans le détail du pass Google, quand la page et le PDF
  l'affichent.
- Pour plus tard : la même mesure du logo pour le bandeau du PDF ; le PDF aligné sur la page en fin d'offre Pro ; le
  pass dans l'aperçu de la page Marque.

## 7 novembre 2026 : conformité aux maquettes A3, toutes les pages

Le porteur du projet veut chaque écran conforme aux maquettes « à 100 % ». Les écrans maquettés sont comparés pixel par
pixel (captures et images de différence) ; les autres reprennent les mêmes formes.

- **Plus de cartes encadrées** dans l'espace organisateur : des parties séparées par des filets, des rangées de
  réglages (titre à gauche, champs à droite), des tableaux à filets.
- **Fenêtres** : toutes au modèle de « Nouveau tarif » (pied gris, boutons à droite, « Annuler » avant le bouton
  principal).
- **Téléphone** : la barre d'onglets blanche de la maquette remplace la capsule flottante (variante D), y compris dans
  un événement ; plus de barre en haut (les notifications passent dans « Plus ») ; les tableaux deviennent des lignes
  séparées par des filets.
- **Écarts assumés**, chacun pour une raison : la maquette coupe la colonne « Date » des commandes à 1200 px (le tableau
  défile) ; sur les téléphones de la maquette, les champs et « Exporter » perdent leur filet par une erreur de la
  maquette (variable `--line2` définie seulement dans `.desk`) ; des fonctions existantes absentes des maquettes
  restent (filtre « Canal », réglages de revente repliés, protection anti-robots, « Plus d'options » d'un tarif).
- **Accessibilité avant le pixel** : le gris des onglets inactifs de la barre du téléphone passe de `#8f8782`
  (maquette, contraste 3,5:1) à `#7a736e` (4,6:1, exigé pour un texte de 11 px, test d'accessibilité et test des
  jetons) ; le nom d'une option reste l'en-tête de sa ligne dans Finances.
- **Statut toujours visible** : sur téléphone, l'en-tête d'un événement en vente n'a pas de pastille (comme la
  maquette), mais un brouillon, un événement programmé, annulé ou terminé garde la sienne ; la liste des événements,
  sans maquette sur téléphone, montre la pastille sous le lieu.

## 6 novembre 2026 : refonte « A3 » du tableau de bord

Direction choisie après comparaison de trois pistes (outil sobre, charte assainie, « Jour J ») puis de quatre doses de
marque. Maquettes : `UIUX/propositions-a3.html` (accueil, option 2), `UIUX/pages-a3.html` et
`UIUX/pages-a3-suite.html` (autres pages).

**Base : l'outil sobre.**

- Police du système pour tout le texte, les titres de page compris (« Accueil » en police normale, pas en Archivo
  Black).
- Des lignes séparées par des filets plutôt que des cartes. Une seule surface par niveau, jamais de carte dans une
  carte, pas d'ombre sauf pour ce qui flotte (fenêtre, menu).
- Pas de salutation ni d'écriture script dans l'app : Yellowtail reste à evoly.me et à la billetterie publique.
- Pas de décor à la place du contenu (ronds, carrés tournés), pas de point qui pulse en continu, pas de pastille
  d'initiales sur les commandes (le nombre de billets à la place). Les initiales restent pour les membres de l'équipe,
  en gris neutre.
- Aucun caractère comme icône (`→`, `›`, `⌄`, `•••`) : des icônes dessinées.

**Touches de marque (dose « A3 »).**

- Barre latérale en charbon. La page active est marquée d'un trait rose.
- Archivo Black pour les grands chiffres (indicateurs) et le jour des feuilles de calendrier, nulle part ailleurs.
- Rose réservé à trois rôles : la page active, le trait du rythme sur les jauges, ce qui est mis en avant ou
  sélectionné.
- Vert, orange et rouge réservés aux statuts.

**Accueil.**

- Trois indicateurs en ligne, sans carte, avec leur évolution et l'histogramme de la recette.
- Bandeau du prochain événement en rose pâle : compte à rebours, jauge du rythme, « Copier le lien » et « Ouvrir ».
- En dessous, le tableau des événements suivants, chaque ligne commençant par une feuille de calendrier (mois en
  rose, jour en Archivo Black).
- Puis les dernières commandes et « À faire ».
- La frise des semaines à venir a été essayée puis écartée.

**Le trait rose du bandeau et des lignes sélectionnées.** C'est un rectangle de 7 px posé contre le bord gauche,
pas une bordure ni une ombre intérieure : la surface arrondie qui le contient le découpe, il est donc arrondi à
gauche et droit à droite.

**La jauge du rythme.** Toute jauge de ventes porte un trait rose à la part de la période de vente déjà passée.
La phrase dit « en avance », « dans le rythme », « un peu lent » ou « complet ». La règle est dans
`packages/core/src/pace.ts`.
