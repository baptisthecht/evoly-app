# Relecture de la maquette de l’application, deuxième tour (22 décembre 2026)

Maquette : `UIUX/appli-charte/index.html` (artefact « L’application Evoly dans la nouvelle charte »). Relue selon
desaign (`references/relecture.md`) par des relecteurs neufs, qui n’avaient pas vu la conversation : trois sur le
premier tour, puis onze sur les corrections successives (deux, deux, un, un, un, un, un, un et un).

## Verdict

Conforme à la charte validée et à desaign sur tous les écrans relus. Evoly est le style par défaut partout ; la
personnalisation (six styles prêts, cinq polices, quatre dispositions, les formes) passe le plancher dans toutes ses
combinaisons ; au téléphone, de 320 à 390 px, rien ne sort de l’écran ni ne se coupe mal quand le texte est agrandi
jusqu’à 200 %. Quatorze relecteurs neufs l’ont relue, trois sur le premier tour et onze sur les corrections successives ;
les deux dernières corrections sont les valeurs que le dernier avait essayées et mesurées, remesurées sur cette page.
Plus faibles contrastes mesurés : 3,07:1 pour un grand chiffre (seuil 3:1) et 4,56:1 pour du texte courant (seuil
4,5:1).

## Les trois plus grands changements

1. **Evoly par défaut, partout.** L’atelier s’ouvre sur le style Evoly et Stack Sans ; « Automne » (crème,
   terracotta) et « Élégante » (Playfair Display, Lora) sont retirés, pas seulement décochés. L’en-tête prend la couleur
   de l’événement : le bleu quand on l’a créé sans en choisir une, comme la barre de création de la page d’accueil
   (#1E6BFF, lueur #3B6DFF) ; sans marque ni couleur, le thème d’Evoly (encre, libellés roses, anneau du logo), comme
   les billets validés. La lueur lie-de-vin et rose venait de moi : elle est retirée. Un autre style n’apparaît que là
   où la maquette montre la personnalisation.
2. **La personnalisation passée par desaign.** Six styles prêts (Evoly, Nuit, Cobalt, Jaune, Lie-de-vin, Ciel), chacun
   mesuré ; polices des exemples hors des polices les plus vues (Young Serif, Big Shoulders, Gloock avec Crimson Pro,
   National Park, licence OFL) ; photos d’exemple sans flou lumineux ni néon ; les coins deviennent un réglage à part
   (« Formes » : carré, léger, moyen, arrondi) ; toutes les combinaisons de l’atelier mesurées, voile sous le texte
   compris. Le billet et le pass gardent le dessin validé : seules la teinte, la police du nom et la photo changent.
3. **Tous les constats corrigés, puis relus.** Un seul appel par écran ; Mollie discret (une note, jamais une
   section) ; des chiffres nets qui se recoupent d’un écran à l’autre ; au téléphone, des onglets lisibles dans les
   sept langues, et rien ne sort de l’écran quand le texte est agrandi jusqu’à 200 % ; la connexion retrouve Google, Apple et le code par e-mail, avec un bouton pause sur
   l’animation ; la page de vente allégée (titre et date une seule fois) ; le scanner a ses six résultats et le mode
   sans réseau ; tout se fait au clavier et chaque champ a son libellé.

## Première relecture : constats et corrections

### A. Tout se personnalise

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Billet PDF en bannière ou plein écran : le nom de l’organisation sur la photo à 1,81:1 | Voile plus dense en haut du billet (82 %, 72 % au milieu) : 8,87:1 pour le nom, 5,88:1 au plus faible (« 5 janv. ») |
| bloquant | L’ordre des sections ne change qu’en glissant : impossible au clavier | Boutons « Monter » et « Descendre » sur chaque rangée (désactivés aux deux bouts), la poignée reste |
| important | Sans réglage, en-tête, e-mail, billet et pass lie-de-vin, sous une lueur rose | La couleur de l’événement (bleu s’il a été créé sans choisir, comme la page d’accueil) ; sans marque, le thème d’Evoly des billets validés |
| important | Un titre long sort de l’en-tête de hauteur fixe | L’en-tête grandit avec le titre, qui se réduit sous 360 px |
| important | Texte du bouton d’achat sans limite, bouton sur une ligne : le total tombe à 36 px | 24 signes au plus, avec compteur ; le bouton passe à la ligne s’il le faut ; le total garde 7,5 rem |
| important | L’aperçu reste en haut quand on fait défiler | L’aperçu suit le défilement |
| important | Ni « Enregistrer », ni état : on ne sait pas si un changement est en ligne | Barre « Modifications non enregistrées » (« Annuler », « Enregistrer ») ; sous l’aperçu, « Aperçu de vos changements, pas encore en ligne » |
| important | Rien ne distingue ce qui suit la marque | Badge « Comme la marque » sur chaque groupe qui la suit |
| important | De nuit, le style Evoly affiche « #FFFFFF » et « #121216 » | « Automatique » : blanc de jour, encre de nuit ; les autres styles gardent leurs couleurs, et la phrase le dit |
| important | « Et 6 autres polices » sans moyen de les voir ; la feuille cache l’aperçu | Demi-feuille avec les six polices ; l’aperçu reste visible au-dessus |
| finition | 48 px entre le titre d’une section repliée et ses champs | 16 px |
| finition | De nuit, la pastille #121216 disparaît sur le champ | Liseré gris sur chaque pastille |
| finition | Au téléphone, la pastille touche « Evoly » | 8 px |
| finition | « Réserver » ici, « Continuer » là ; « 20:00 » et « 20 h » | « Réserver » partout pour cet événement, « 20 h » partout |

### B. Connexion, vente, scanner

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Plus de Google, d’Apple, de « ou », ni de code par e-mail | Google et Apple (Apple d’abord sur iPhone), « ou », « Recevoir un code par e-mail », clé d’accès proposée dans le champ e-mail |
| bloquant | Les scènes cachées aux lecteurs d’écran gardent des boutons atteignables au clavier (44 arrêts dans C) | Scènes inertes : aucun arrêt |
| bloquant | Tout bouge sans fin, sans bouton d’arrêt | Bouton pause sur chaque panneau ; rien ne bouge si l’appareil demande moins d’animations |
| bloquant | Six champs sans libellé relié, sans `autocomplete` | Libellés reliés, `autocomplete` (prénom, nom, e-mail, mot de passe), aide et refus reliés |
| bloquant | Page de vente sur ordinateur à 640 px (zoom 200 %) : deux colonnes écrasées | Une colonne sous 56 rem, les billets juste après la date et le lieu |
| important | Titre et date écrits deux fois en 250 px | Titre et date une seule fois, lieu en lien ; page allégée |
| important | Scanner : trois résultats sur quatre, pas de mode sans réseau | Six résultats (valide, déjà scanné, désactivé, autre événement, inconnu) et « Sans réseau » |
| important | À 320 px, un nom long sort de la couverture ; « Télécharger le PDF » dépasse | La couverture grandit ; boutons du billet l’un sous l’autre, pleine largeur |
| important | Le logo blanc de C passe sur les tuiles claires du mur (1,67:1 au pire) | Voile plus dense en haut du mur sur ordinateur, voile uni sous le logo au téléphone |
| finition | Le paiement refusé perd quatre éléments | L’écran refusé garde tout, avec l’avis relié au bouton |
| finition | Phrases construites avec un nom (« les actualités de Les Nuits Mosanes ») | « Recevoir les actualités de l’organisateur » ; « Ce QR code ne correspond à aucun billet » |
| finition | La liste d’attente n’est dessinée nulle part | « Rejoindre la liste d’attente » sous un tarif épuisé (la suite reprend la fenêtre de la planche) |
| finition | Billet « 20:00 », page de vente « 20 h » | « 20 h » partout |
| finition | 20 px entre les groupes du formulaire au téléphone | 32 px, comme sur ordinateur et dans la planche |
| finition | « FR » inerte ; « Je fais partie de l’équipe » | Vrai choix de la langue ; « Me connecter pour scanner » |

### C. Espace organisateur

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Au téléphone, montant et badge sortent de l’écran | Badge sous le nom, montant à droite, rien ne passe la marge |
| bloquant | Les recherches en Arial 13 px | Police et encre de la charte |
| bloquant | Numéros de « Ce qui change » à 3,65:1 ; écrans d’ordinateur réduits à 27 % au téléphone | Numéros en gris foncé (7,37:1) ; au téléphone, « Réglages » dans le sommaire et une phrase pour agrandir les écrans d’ordinateur |
| important | « Reliez Mollie » à côté de 6 666 € encaissés | Plus d’avis quand il y a des ventes : l’avis seulement dans le nouvel écran du premier jour |
| important | 4 998 € ici, 5 016 € là pour le même événement | Chiffres recalculés, nets des remboursements : 4 998 € partout |
| important | Deux boutons principaux sur un écran | Un seul par écran ; « Nouveau tarif » en secondaire ; Mollie en lien dans l’avis |
| important | Listes coupées par leur chevron | Les listes prennent la largeur de leur texte |
| important | Onglet actif du bas à 2,54:1 de ses voisins | Trait au-dessus de l’onglet actif |
| important | De nuit, la fenêtre se confond avec la page | Fenêtre sur la surface de nuit, voile plus dense |
| important | 20 boutons « … » s’appellent tous « Actions » | Noms uniques (« Actions pour EVO-KQW8-WZ82 », « Retirer Inès Dubois »…) |
| important | L’encart de l’événement répète la date et le lieu | L’encart du rythme de la planche et le graphique « 7 j, 14 j, Tout » |
| important | Initiales des acheteurs ici et pas là | Plus d’initiales pour les acheteurs |
| important | « 20:00 » dans l’espace, « 20 h » ailleurs | « 20 h » partout |
| finition | 20 px de marge dans les encarts au téléphone | 24 px, comme la planche |
| finition | Des comptes qui ne se recoupent pas | Recomptés : 3 en vente, 1 programmé, 1 brouillon, 5 événements |

## Relecture des corrections

Deux relecteurs neufs ont relu les corrections du premier tour : 41 de ses constats corrigés, 5 en partie, et 21
constats nouveaux, dont 3 bloquants, tous corrigés (D et E). Deux autres relecteurs neufs ont relu ces corrections :
16 constats nouveaux, dont 4 bloquants, tous corrigés (F), avec ce que j’ai trouvé en relançant leurs mesures.
Six autres relecteurs neufs ont ensuite relu chaque série de corrections, l’un après l’autre (G, H, J, K, L et M).

### D. Espace organisateur, téléphone, back-office, scanner

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Onglets du bas : libellés qui se chevauchent à 320 px en français, à 390 px en allemand | Colonnes à la largeur des mots, 4 px au moins entre deux libellés, 10 px sous 375 px : mesuré dans les 7 langues, de 320 à 390 px |
| important | Barre d’état écrasée dans trois écrans du téléphone (22,5 à 39,7 px) | 44 px partout |
| important | Téléphone « Un événement » : l’encart n’est ni celui de la planche, ni celui de l’ordinateur | L’ordre de la planche : deux encarts (Encaissé, Billets vendus), puis « Complet vers le 2 janvier », la pastille, la jauge et les places restantes |
| important (reste du premier tour) | « Encaissé » brut pour l’événement (5 016 €), net ailleurs | Net partout : 4 998 € (18 € remboursés) ; hausse et panier moyen recalculés |
| finition (reste) | Ni chargement raté, ni « 1er » écrit d’une seule façon | Écran « Commandes, chargement raté » ; « 1er décembre » partout |
| finition | « +112 sur 30 jours » sous des chiffres déjà sur 30 jours | « sur la période d’avant » ; « +1 247 € » au lieu de « +23 % » dans Finances |
| finition | Devise modifiable dans une organisation qui a déjà vendu | « Euro (EUR) » en texte, « Fixée depuis la première vente. » |
| finition | Onglets d’écran en boutons, titres du téléphone sans niveau de titre | Liens dans une navigation, page courante annoncée ; titres d’écran en titres, à la même hauteur d’un écran à l’autre |
| finition | De nuit, « Annuler » disparaît dans la fenêtre (1,00:1) | Bouton sur le gris de nuit plus clair |
| finition | Mêmes données écrites de deux façons (centimes, heures, dates) | Chiffres clés sans centimes, centimes dans les tableaux ; « aujourd’hui, 9:34 » ; « jusqu’au 5 janvier » |
| finition | Grand chiffre du rythme plus grand que dans la planche | La taille de la planche |
| finition | « € » seul à la ligne avec un montant à sept chiffres | Montant insécable ; au code, la forme courte (123 k€, 1,2 M€) au-delà de cinq chiffres |
| finition | Scanner : un billet revendu d’une acheteuse qui ne revend rien ailleurs | Un autre nom |
| finition (reste) | Compte Mollie en section dans Finances | Une note en petit sous le tableau (votre règle du 21 décembre) |

### E. Personnalisation, vente, connexion

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | « Plein écran » : titre blanc à 2,22:1 sur une photo claire | Voile en dégradé sous le titre seulement, photo sous la barre d’état : titre à 3,95:1 au pire, accents compris, organisateur à 7,22:1 (photo blanche, titre de trois lignes) |
| bloquant | « +5 » de la galerie à 4,13:1 | Voile plus dense : 5,23:1 sur une photo blanche (la tuile ne paraît qu’au-delà de trois photos) |
| important | Big Shoulders à 320 px : un titre de 9 lignes | Taille réduite sous 360 px : 6 lignes pour 68 signes |
| important (reste) | « Bouton d’achat » changé sans état ni retour à la marque ; « Sections » sans état | « Modifié pour cet événement » (« Modifié » au téléphone) et « Revenir à la marque » ; « Comme la marque » sur « Sections » |
| finition (reste) | Case des actualités cochée dans « Paiement refusé » | Décochée partout |
| finition | Barre d’état écrasée dans « Paiement refusé » et « Apparence » au téléphone | 44 px |
| finition | Deux codes pour le même billet | « 7HMC R2XV » partout |
| finition | « Contraste du texte : 17 pour 1 au moins » | « 4,5 pour 1 au moins », le seuil que chaque style tient |
| finition | « Affiche » se choisit sans affiche | Carte désactivée : « Ajoutez d’abord une affiche » |
| finition | Deux filets au-dessus du total | Un seul |
| finition | Bannière : voile sur une carte sans texte | Voile seulement en « Plein écran » |
| finition | « Voir la page » collé au titre au téléphone | Au bord droit |
| finition | « Boutons à contour » proposé, jamais dessiné | Retiré |
| finition | Cibles de 20 px à la connexion (logo, « Mot de passe oublié ? », « Recevoir un code par e-mail ») | 24 px, sans rien déplacer |

### F. Troisième relecture

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Texte agrandi (130 à 200 %) : la barre du bas pousse « Plus » hors de l’écran | Sous 16 rem de large, cinq icônes seules ; chaque libellé reste le nom de son lien, lu par les lecteurs d’écran. Rien ne change au texte normal, même à 320 px |
| bloquant | Texte agrandi : le chiffre clé rétrécit jusqu’à la taille de son libellé | 28 px comme la planche, jamais sous 18 px ; les deux encarts l’un sous l’autre quand ils ne tiennent plus côte à côte |
| bloquant | Scanner au texte agrandi : le viseur carré pousse « Scanner le suivant » hors de l’écran | Le viseur cède la place, puis le résultat défile sous le bouton, qui reste en bas, sous le pouce |
| bloquant | « Plein écran » : l’accent d’une capitale en tête de titre (« Élection ») à 2,52:1 | Voile plus sombre plus tôt : 3,95:1 au pire, accents compris |
| important | Young Serif, Gloock, National Park : l’accent touche la ligne du dessus | Interligne 1,04, et 1 pour Big Shoulders : de 0,9 à 2,9 px d’écart |
| important | Big Shoulders trop grand sur ordinateur à 640 px et au téléphone à 390 px | 56 px aux deux : 6 lignes pour 68 signes au téléphone (7 avant), en-tête de 432 px à 640 px (571 avant) |
| finition | « Hier, 23:54 » sous des barres d’état à 9:41 ; l’admin du back-office porte le nom de l’organisatrice | Commandes de ce matin (7:37 à 9:34) ; Élise Morel au back-office |
| finition | Légende des finances : « le compte Mollie seul, relié » | « Mollie tient en une phrase en petit sous le tableau » |
| finition | Téléphone « Un événement » : « En vente » sous le titre | À droite du titre, comme la planche |
| finition | Navigation de l’événement appelée « Onglets » au téléphone | « Navigation de l’événement », comme à l’ordinateur |
| finition | Back-office : chiffres clés avec centimes ; « mardi » ici, « Mardi » là | « 48 912 € », « 1 874 € » ; « Mardi » partout |
| finition | Disposition : noms des quatre cartes à des hauteurs différentes | Tous à 98 px du haut de leur carte |
| finition | « Revenir à la marque » en 16 px | 14 px, comme les autres petits liens |
| finition | « +5 » sur une galerie de trois photos | Trois photos partout ; « +5 » seulement au-delà de trois |
| finition | La marque peut choisir « Affiche » sans dire ce que montre un événement sans affiche | « Sans affiche : l’en-tête de couleur » sous la carte |
| finition | « Apparence » au téléphone à 320 px : le libellé écrasé par le badge | Badge sous le libellé sur les téléphones de moins de 384 px ; « Modifié » au téléphone, pour que « Bouton d’achat » tienne sur une ligne à 390 px |
| bloquant (trouvé en relançant les mesures) | Texte agrandi à 200 % sur la vente, la personnalisation et la connexion au téléphone : boutons, titres, bandeau de connexion et feuille des polices sortent de l’écran | Barre d’achat sur deux lignes, boutons qui passent à la ligne, action de la barre du haut sous le titre, titre de l’en-tête plafonné, bandeau de connexion qui grandit avec son texte : rien ne sort à 130, 150 et 200 %, de 320 à 390 px. Rien ne change au texte normal : 119 captures comparées au pixel |
| finition (trouvé en relançant les mesures) | Commandes à 200 % : « Remboursée en partie » sort de 36 px | Le badge passe à la ligne |

### G. Quatrième relecture

Relue sur les écrans de téléphone au texte agrandi (115 à 200 %, de 320 à 390 px de large), là où la planche ne
dessine rien.

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Scanner à 200 % : le verdict caché derrière le bouton fixé en bas, puis haché lettre par lettre dans une colonne de 32 px | Quand la hauteur manque, le viseur s’efface après un scan et le résultat prend sa place ; l’icône passe au-dessus du texte. Le verdict se lit d’emblée, à toutes les tailles et largeurs, en mots entiers (un trait d’union au besoin) |
| bloquant | Scanner à 200 % : « Scanner le suivant » coupé ; le nom de l’événement et le compteur se chevauchent | Les boutons passent à la ligne ; l’en-tête se met sur deux rangées (la croix et le compteur, puis le nom) |
| bloquant | Page de vente à 200 % : « Continuer » coupé, bouton hors de l’écran | Le total au-dessus, le bouton sur toute la largeur : le libellé tient à toutes les tailles |
| bloquant | « Apparence » au téléphone : le choix de l’aperçu sort de l’écran, « Voir la page » recouvre le titre | Choix de l’aperçu à la largeur de l’écran (deux par ligne au plus petit) ; « Voir la page » sous le titre ; le badge passe à la ligne |
| important | Scanner : du texte passe sous le bouton, dans la marge du bas | La marge du bas est portée par la zone du bouton, sur fond plein, avec un fondu |
| finition | « Plein écran » au texte agrandi : un titre long poussé sous la barre d’achat, jamais lisible en entier à 200 % | L’en-tête ne dépasse plus la partie visible, titre plafonné : au-dessus de la barre jusqu’à 150 % ; à 200 %, avec une police large, il se lit après un court défilement |
| finition | Commandes à 320 px : l’heure seule sur sa ligne | « aujourd’hui, 9:34 » ne se sépare plus |
| finition | Commandes de la veille sous les ventes « aujourd’hui » de l’accueil | Les huit commandes de la première page sont d’aujourd’hui |
| finition | Accueil à 360 px et 115 % : deux encarts chiffrés encore côte à côte | Ils passent l’un sous l’autre |
| finition | Barre du bas en icônes seules : cibles de 37 px de haut | 44 px au moins |
| finition | Scanner : des noms et des lignes coupés d’un trait d’union, même au texte normal à 320 px | Plus de césure dans les noms et les lignes ; le titre seul en prend une, au plus petit |
| finition | Scanner : le viseur change de taille d’un résultat à l’autre | Après un scan, quand la hauteur manque, le viseur s’efface : le résultat est toujours au même endroit |

En plus : l’appareil ne grandit plus avec le texte (barre d’état, bas de l’écran), comme sur un vrai téléphone ; au
texte agrandi, les notifications décoratives de la connexion B s’effacent : elles ne tenaient plus dans le bandeau.

Mesuré après correction, avec les scripts du relecteur : rien ne sort de l’écran ni ne se coupe, de 115 à 200 % et
de 320 à 390 px ; les onglets du bas dans les sept langues, de 100 à 200 % par pas de 2,5 %, plus petite cible
49 × 49 px ; au texte normal, 119 captures comparées au pixel : seules les heures des commandes changent à l’œil.

### H. Cinquième relecture

Un relecteur neuf a relu les corrections de G : les douze constats de la quatrième relecture sont corrigés ou
presque, rien d’autre n’a changé au texte normal. Il a trouvé 11 constats nouveaux, dont 3 bloquants, tous corrigés :

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Tarifs de la page de vente dès 150 % à 320 px : le nom et le prix coupés lettre par lettre à côté du choix de la quantité | Le choix de la quantité (ou « Épuisé ») passe sous le nom et le prix quand la place manque ; un prix ne se coupe jamais |
| bloquant | Page de l’organisation au texte agrandi : la vignette écrase le texte des cartes (« ja/nv. », « 0/0 ») | La vignette, une image, passe au-dessus du texte |
| bloquant | Billet : le QR grandit avec le texte, sort du billet puis de l’écran | Le QR est une image : 192 px à toutes les tailles, jamais plus large que le billet |
| important | Colonnes écrasées : l’en-tête de l’aperçu de l’e-mail, l’organisation dans « Plus », les dernières commandes de l’accueil (« 36,00 / € ») | L’expéditeur sous l’initiale et l’heure ; la marque et le chevron au-dessus du nom ; le montant sous la commande quand la place manque, jamais séparé de « € » |
| important | Barre du bas : « Événe-/ments », des mots allemands et néerlandais sur deux ou trois lignes | Plus de césure dans la barre : les noms restent entiers dans les sept langues, puis les icônes seules quand ils ne tiennent plus |
| important | Badges qui sortent de leur pastille (commandes, « En avance ») | La pastille va à la ligne dans sa largeur ; le montant et le badge passent sous la commande |
| important | Des titres rapetissent quand le texte grandit (jusqu’à 10 px de moins au moment où la mise en page change) | Une règle par titre, la même à toutes les tailles : jamais sous sa taille du texte normal, il grandit jusqu’à un plafond tiré de la largeur de l’écran. De 100 à 200 % par pas de 1 %, plus aucun titre ne recule |
| finition | Boutons coupés d’un trait d’union (« Conti-nuer », « Recevoir un code par e- / mail ») | Marges des côtés plus courtes au texte agrandi ; « e-mail » ne se coupe jamais |
| finition | « 14 se-ront », « 5 jan-vier », une adresse e-mail coupée n’importe où | Un nombre et le mot qui le suit ne se coupent jamais ; l’adresse passe entière à la ligne, ou se coupe après l’arobase |
| finition | Scanner : le viseur réduit à une bande après un scan | Le viseur s’efface quand la hauteur manque, le résultat prend sa place |
| finition | Une vente « Sur place » à 1:26 du matin pour un concert | « En ligne », à 6:52 |

### I. Chaque écran regardé à 200 %

Les scripts ne voient que ce qui sort de l’écran ou se chevauche. Pendant la cinquième relecture, chaque écran de
téléphone a aussi été regardé en capture, au texte normal et à 200 %, de 320 à 390 px, puis mesuré de nouveau après
ses corrections :

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Feuille des polices à 200 % : son haut (le titre et les trois premières polices) au-dessus de l’écran, impossible à atteindre | La feuille s’arrête sous la barre d’état et son contenu défile, sous son en-tête qui reste en place (J) |
| important | Scanner à 115 % : le viseur change encore de taille d’un résultat à l’autre (la correction ne valait que dès 130 %) | Dès que la hauteur manque (vers 105 %), le viseur s’efface après un scan : le résultat est au même endroit à toutes les tailles |
| important | Affiche à 200 % : son texte grandit avec celui de la page et se coupe (« Bal fol ») ; à 320 px, le titre touche la couronne | L’affiche est une image de l’organisateur : elle se réduit avec sa boîte, son texte ne suit plus la taille du texte |
| important | Bannière à 200 % : l’image double de hauteur et pousse le titre sous la barre d’achat | 240 px à toutes les tailles, comme une photo |
| finition | Paiement refusé et hors ligne au texte agrandi : l’avis dans une colonne de quelques mots, à côté de l’icône | L’icône passe au-dessus quand la place manque ; rien ne change au texte normal, même à 320 px |
| finition | « Vos coordonnées » à 200 % : « Martin » coupé dans un champ trop étroit | Prénom et nom l’un sous l’autre |
| finition | En-tête de la page publique à 200 % : « Les Nuits Mo… », le nom coupé par des points de suspension | Le nom passe à la ligne |
| finition | Scanner à 175 et 200 % : le compteur et le nom de l’événement se touchent | Un petit écart entre les deux rangées |
| important | Encarts chiffrés de l’accueil et des finances : le chiffre rapetisse quand le texte grandit (28 puis 25 px à 115 %) | Jamais sous sa taille du texte normal ; il grandit quand les encarts passent l’un sous l’autre, et reste dans son encart |
| finition | « En avance » à 320 px et 200 % : le mot sort de sa pastille, l’encart doublait sa marge intérieure | Au texte agrandi, les encarts gardent 24 px de marge : la place va au texte |

### J. Sixième relecture

Un relecteur neuf a relu les corrections de H et I, mesurées sans rien casser au texte agrandi : elles tiennent, sauf
deux en partie, la règle des groupes qui ne se coupent jamais (le reste devient les constats A et B) et la vignette de
la page de l’organisation (un détail). Il a trouvé 5 constats nouveaux, aucun bloquant, tous corrigés, et trois
observations qu’il ne comptait pas, corrigées aussi :

| Gravité | Constat | Correction |
| --- | --- | --- |
| important | La balise invisible qui garde un nombre et son mot ensemble prenait le style de règles voisines : « 5 janvier » en petit gris dans le billet, « 2 billets » en gris dans les notifications de la connexion B | La balise prend tout de son parent : les 528 balises de la page ont le style du texte qui les entoure |
| finition | « préle- / vé : » au paiement refusé : deux lettres seules sur la ligne suivante, collées au deux-points | Devant « : ; ! ? », les quatre dernières lettres du mot restent avec le signe ; un mot long se coupe encore, avec quatre lettres au moins sur la ligne suivante |
| finition | « Plein écran » : un titre très long (68 signes) repassait sous la barre d’achat à 200 %, parce que la barre grandissait avec le texte (42 à 47 % de l’écran) | La barre d’achat garde ses marges du texte normal, seul son texte grandit, comme la barre d’état et la barre du bas : 28 à 38 % de l’écran à 200 % ; le titre ne passe plus dessous jusqu’à 150 % et se lit en entier après 74 px de défilement au plus à 200 % (152 avant) |
| finition | Feuille des polices au texte agrandi : la croix partait avec le défilement, et à 175 % elle était seule sur une rangée sous le titre | La poignée, le titre et la croix restent en haut de la feuille quand la liste défile ; le titre passe sur deux lignes à côté de la croix |
| finition | Scanner à 320 px et 200 % : « correspon / d » et « événemen / t » coupés sans trait d’union | Les phrases du résultat se coupent d’un trait d’union quand la carte devient étroite ; les noms jamais |
| détail | La vignette de la page de l’organisation : 124 px au lieu de 104 au texte agrandi | Elle garde 104 px à toutes les tailles, comme une image |
| observation | L’aperçu de la page dans « Apparence » : son titre suivait la largeur du téléphone qui l’affiche, pas celle de la page simulée | La page simulée a sa propre unité : le titre a la taille qu’il aurait sur la page |
| observation | Menu « Plus » au texte agrandi : « Se décon- / necter », « Para- / mètres » | Le menu ne coupe jamais un mot, comme la barre du bas : « Se » et « déconnecter » passent l’un sous l’autre |
| observation | Champ de recherche des commandes à 320 px et 200 % : l’exemple coupé en « Nom, e- », comme un mot coupé | Un exemple trop long finit par des points de suspension |

### K. Septième relecture

Un relecteur neuf a relu les corrections de J : elles tiennent, sauf deux (le menu « Plus » et une coupure au
scanner, ci-dessous), et rien d’autre n’avait changé au texte normal. Il a trouvé 4 constats, dont 2 bloquants venus
des corrections elles-mêmes, tous corrigés :

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | Menu « Plus » à 320 px et 200 % : « déconnecter » sortait de l’écran de 15 px, depuis que le menu ne coupe plus les mots | Au texte agrandi, le menu garde des marges en pixels, comme la barre d’achat : aucun mot ne sort de l’écran ni ne se coupe, dans les sept langues, de 320 à 390 px et jusqu’à 200 % |
| bloquant | Feuille des polices : au clavier, le focus passait sous l’en-tête collant | L’en-tête reste en place et seul le corps de la feuille défile, comme une feuille d’iOS : le choix qui reçoit le focus reste visible, anneau compris (144 déplacements au clavier, de jour et de nuit) |
| finition | La croix de la feuille devenait une capsule au texte agrandi | Elle rétrécit avec la place mais reste carrée |
| finition | Scanner : « événe / ment : » coupé sans trait d’union, au bord de la balise qui garde un mot avec son signe | Trois lettres dans cette balise au lieu de quatre : « événe- / ment : » |

### L. Huitième relecture

Un relecteur neuf a relu les corrections de K, mesurées aux 52 réglages de jour et de nuit et dans les sept langues :
elles tiennent toutes, et rien d’autre n’avait changé au texte normal. Il a trouvé 3 constats nouveaux, aucun
bloquant, venus de la nouvelle feuille des polices et du menu, et une remarque en passant ; tout est corrigé :

| Gravité | Constat | Correction |
| --- | --- | --- |
| important | Feuille des polices à 320 px et 200 % : « Importer une police » restait à sa hauteur minimale, son libellé sur trois lignes en dépassait | Le bouton grandit avec son libellé, comme avant |
| finition | Menu « Plus » au texte agrandi : les titres de section n’étaient plus au bord de leurs icônes, et les liens dépassaient à gauche du titre et de la carte | Titres de section et icônes sur un même bord ; le titre, la carte et les liens sur un autre, comme au texte normal |
| finition | Feuille des polices avec des barres de défilement toujours visibles (un ordinateur) : la croix et le filet du haut dépassaient la liste de 15 px | L’en-tête réserve la même place que la barre ; le filet du haut est tracé dans la liste et s’arrête au bord des rangées |
| en passant | Barre du bas : l’anneau du focus de « Accueil » sortait d’un pixel de l’écran | L’anneau d’un onglet est tracé dedans, comme celui des entrées d’un menu dans la charte |

### M. Neuvième relecture

Un relecteur neuf a relu les corrections de L : elles tiennent, et rien d’autre n’avait changé au texte normal ni au
texte agrandi. Il a trouvé un défaut important, venu de ma correction de l’anneau des onglets, et deux finitions :

| Gravité | Constat | Correction |
| --- | --- | --- |
| important | Barre du bas : l’anneau du focus, tracé dans l’onglet, passait sur le libellé et sur l’icône (« Événements » et « Commandes » à 320 px, dès le texte normal) | L’anneau reste dehors, à 1 px de l’onglet au lieu de 3 : il ne touche plus ni le libellé, ni l’icône, ni le bord de l’écran (2 600 mises au point, jour et nuit) |
| finition | Menu « Plus » au texte agrandi : le titre et la carte à 4 px des titres de section et des icônes, comme un alignement manqué | Le titre, la carte, les titres de section et les icônes sur un seul bord (7 langues, jour et nuit) |
| finition | Feuille des polices avec des barres de défilement toujours visibles : la place de la barre reste réservée quand la liste tient (marge droite de 35 px au lieu de 20) | Gardé : c’est cette place qui garde la croix au bord de la liste quand elle défile ; seulement avec des barres toujours visibles, jamais sur un téléphone (écart ci-dessous) |

Les deux corrections sont les valeurs que ce relecteur avait essayées et mesurées ; je les ai remesurées sur la page
finale, avec ses propres scripts : aucun anneau d’onglet sur un libellé, une icône ou hors de l’écran, le menu dans
les sept langues sans mot coupé ni entrée hors de l’écran, et au texte normal les 300 captures identiques au pixel.

### N. Un constat de la session principale, puis une dixième relecture

La session principale a regardé le deuxième tour. Elle a fait un constat sur la page de vente à l’ordinateur, en
disposition « Affiche ». Dans un navigateur de 1440 px, l’affiche faisait 305 px de large, dans une colonne d’environ
715 px. Rien ne se trouvait à sa droite : il restait un vide d’environ 450 px jusqu’aux billets, sur toute la hauteur
de l’affiche. Pendant ce temps, le titre, la date et le lieu étaient repoussés sous l’affiche. À 200 %, le même vide
revenait dans la colonne unique, et l’affiche s’étirait sans que son dessin suive.

| Constat | Correction |
| --- | --- |
| « Affiche » à l’ordinateur : un vide d’environ 450 px à droite de l’affiche, le titre, la date et le lieu repoussés dessous | Le titre, la date et le lieu sont à droite de l’affiche, depuis son haut ; « À propos » remonte d’environ 190 px, et la page raccourcit d’autant. Quand le texte grandit, l’affiche se réduit comme une image (de 20 à 10 rem) et le texte reste à côté d’elle, de 100 à 200 %. Seule exception : entre 138 et 143 % environ, le texte passe sous l’affiche, avec au plus 3,8 rem de marge à sa droite |

Les trois autres dispositions (« En-tête de couleur », « Bannière », « Plein écran ») n’ont pas changé. À la même
largeur, aucun bloc n’y laisse de vide à côté de lui. Au texte à 100, 150 et 200 %, chaque cadre de la page est
identique au pixel à celui de la page précédente, sauf la disposition « Affiche » des deux pages de vente à
l’ordinateur.

Un relecteur neuf a relu cet écran (dixième relecture, 23 décembre 2026) : le vide a disparu à toutes les tailles
mesurées, mais la colonne de texte étroite qu’ouvre la correction laissait un titre d’un seul mot long sortir de son
cadre. Ses cinq constats, envoyés aussi à la session qui code la billetterie publique, sont corrigés :

| Gravité | Constat | Correction |
| --- | --- | --- |
| bloquant | « Affiche » : un titre d’un seul mot long (néerlandais, allemand) passe sur les billets ou sort du cadre dans la colonne étroite | La règle du téléphone sur le titre : il se coupe d’un trait d’union (au moins 8 signes, 4 de chaque côté), ou au besoin sans trait |
| important | L’affiche descend à 10 rem à côté du texte, puis double d’un coup quand le texte passe dessous | Base de l’affiche à 15 rem : elle ne descend plus sous 240 px à côté du texte ; le texte passe dessous un peu plus tôt (de 131 à 143 % environ) |
| important | Aux écrans de 1536 et 1920 px, un grand blanc entre le texte et les billets (les quatre dispositions) | Le contenu garde la largeur d’un écran de 1280 px (74 rem) ; les fonds vont toujours jusqu’aux bords |
| important | « Plein écran » : l’en-tête fait 32 rem quelle que soit la hauteur de la fenêtre | Au plus la hauteur de la fenêtre moins la barre du haut, comme au téléphone |
| finition | Des groupes se coupent en fin de ligne (« 19 h / 30 », « 5100 / Wépion ») | Une espace insécable entre « h » et les minutes, et entre un code postal et sa ville |

À 1280 px, au texte à 100 %, la page ne change qu’à ces groupes insécables : de 17 à 724 pixels dans huit cadres (les
pages de vente, le téléphone, les fonds animés de la connexion), aucun bloc déplacé.

Limites connues au texte agrandi, mesurées et gardées :

- au scanner, de 175 à 200 %, le détail d’un résultat (le nom, le tarif) se lit après un court défilement ; le verdict
  et le bouton se lisent d’emblée ;
- en « Plein écran », un titre très long (68 signes) passe sous la barre d’achat à 200 % : il se lit en entier après
  un défilement de 74 px au plus, au même contraste (4,06:1 au moins) ; jusqu’à 150 %, il tient au-dessus de la barre ;
  il ne rapetisse plus pour tenir ;
- « Remboursée en partie » tient sur trois lignes à 200 % ;
- à 200 %, les mots longs se coupent d’un trait d’union, jamais un nombre et son mot ni « e-mail » ; un numéro de
  commande (EVO-KQW8-WZ82) se coupe à ses traits d’union ;
- à 320 px, dès 120 %, l’exemple du champ de recherche des commandes (« Nom, e-mail ou numéro ») ne tient plus : il
  finit par des points de suspension (« Nom, … » à 200 %) ; le champ garde son nom pour les lecteurs d’écran
  (« Rechercher une commande ») ;
- à 200 %, les décors de la connexion B (les notifications de vente) s’effacent : ils ne tenaient plus.

## Signaux gardés, avec leur raison

| Signal (tics.md) | Où | Raison |
| --- | --- | --- |
| Quasi-noir #121216 | encre, fond du thème de nuit | charte validée le 16 décembre |
| Bleu #3B6DFF, #1A2A66 | lueur et dégradé de l’en-tête de l’événement | la page de l’événement que vous adorez ; bleu d’un événement créé sans choisir (page d’accueil) |
| Orange #DD6B20 | état « alerte » | couleur d’état de la charte, jamais décorative |
| Dégradés | en-têtes de l’événement, bandeau de l’e-mail, billet, pass | ceux de la planche et des maquettes validées (page d’accueil, billets) |
| Animations en boucle | panneaux de la connexion | votre demande d’une connexion plus vivante ; bouton pause, et rien ne bouge si l’appareil demande moins d’animations |

## Contrastes mesurés

Le plus faible : 3,07:1, le grand chiffre rose « 14 » de l’encart du rythme (grand texte, seuil 3:1 ; le rose et la
taille de la planche). Texte courant le plus faible : 4,56:1, le texte blanc d’un bouton sur le bleu d’un événement
créé sans choisir (#1E6BFF, seuil 4,5:1).

| Style prêt | Texte | Texte second, sur le fond et sur les surfaces | Texte des boutons |
| --- | --- | --- | --- |
| Evoly (jour) | 18,69:1 | 7,37:1 et 6,77:1 | 18,69:1 |
| Nuit | 17,01:1 | 7,74:1 et 7,11:1 | 17,01:1 |
| Cobalt | 18,69:1 | 7,37:1 et 6,77:1 | 6,87:1 |
| Jaune | 14,40:1 | 7,13:1 et 6,06:1 | 14,40:1 |
| Lie-de-vin | 18,69:1 | 7,37:1 et 6,77:1 | 9,91:1 |
| Ciel | 16,21:1 | 6,45:1 et 7,43:1 | 18,69:1 |

Texte posé sur une photo, mesuré au pire pixel sous le texte caché :

- « Plein écran » (téléphone, ordinateur, carte de la page de l’organisation ; six photos, une photo blanche, titres de
  deux et trois lignes et de 68 signes, les cinq polices) : titre à 3,95:1 au pire (grand texte), accents des
  capitales compris (« Ôde », « Élection »), organisateur à 7,22:1 au pire, heure de la barre d’état à 18,69:1 ;
  au texte agrandi jusqu’à 200 %, au téléphone, la page défilée comme le ferait l’acheteur jusqu’à ce que le titre
  soit entier : titre à 4,06:1 au pire, organisateur à 6,9:1 ;
- « +5 » de la galerie (au-delà de trois photos) sur une photo blanche : 5,23:1 ;
- billet PDF sur une photo blanche, style par style : 5,38:1 au plus faible (Jaune) ; pass Wallet : 5,86:1 au moins ;
- bouton pause de la connexion : 12,55:1.

## Écarts voulus avec la planche

- La page de vente est allégée à votre demande : elle ne se compare plus au pixel à la section « L’achat ».
- En bannière et en plein écran, la photo commence sous la barre d’état, comme dans Safari : l’heure reste lisible
  sur toute photo.
- Le réglage « Formes » est nouveau : les styles prêts ne portent plus d’arrondi. « Boutons à contour », jamais
  dessiné, n’est plus proposé.
- Finances : le compte Mollie tient en une note sous le tableau, plus en section (votre règle du 21 décembre).
- Le style « Nuit » ne change que le fond : les boutons gardent la couleur de l’événement.
- Texte agrandi, que la planche ne dessine pas (rien ne change au texte normal) : la barre du bas passe en icônes
  seules quand les noms ne tiennent plus (dès 122,5 % à 320 px, 150 % à 390 px), leurs noms restent lus par les
  lecteurs d’écran ; au scanner, le viseur s’efface après un scan et l’en-tête se met sur deux rangées ; la barre
  d’achat met le total au-dessus du bouton ; les titres sont plafonnés et les mots longs se coupent d’un trait
  d’union ; la barre d’état et le bas de l’écran gardent leur taille, comme sur un vrai téléphone.
- Au téléphone, le badge dit « Modifié » au lieu de « Modifié pour cet événement » : la place d’une rangée.
- Au premier jour, « Pour vendre des billets payants, reliez votre compte Mollie » reste un avis : c’est le seul
  endroit où l’organisateur l’apprend, et il ne parle d’aucun frais.
- Feuille des polices, avec des barres de défilement toujours visibles (un ordinateur, en fenêtre étroite) : la
  place de la barre reste réservée quand la liste tient, la marge de droite fait alors 35 px au lieu de 20. C’est
  elle qui garde la croix au bord de la liste quand la liste défile ; sur un téléphone, rien ne change.

## Le jaune, tranché

Vous avez gardé les teintes profondes (« A, jaune foncé », 22 décembre) : un événement jaune a le dégradé #5A4A12
vers #1F1A06 et le texte blanc sur la page de vente, le billet, le pass et les e-mails. La maquette les suit déjà. Le
fond jaune du style prêt « Jaune » est un autre réglage : la couleur de la page, choisie par l’organisateur.

## Non vérifié

- Les lecteurs d’écran (VoiceOver, TalkBack) sur un vrai téléphone, dont la lecture des groupes qui ne se coupent
  jamais (un nombre et son mot, un mot et son signe).
- La grande taille de texte et le zoom à 200 % sur un vrai téléphone : mesurés dans Chromium seulement (texte de 115 à
  200 %, de 320 à 390 px de large, zoom de la page à 200 %).
- Les écrans d’ordinateur au texte agrandi seul (Firefox) : la maquette ne les dessine qu’à 1 280 px. À 640 px (zoom
  de 200 %), l’application passe à la mise en page du téléphone, mesurée ci-dessus.
- La barre du bas en icônes seules au texte très agrandi, avec un vrai lecteur d’écran.
- Safari, Firefox et les vrais téléphones : tout est rendu dans Chromium, dont des réglages que Safari lit autrement
  ou pas encore : la balise invisible des groupes qui ne se coupent jamais, la césure réglée (quatre lettres au moins
  de chaque côté), les requêtes de conteneur, la place réservée aux barres de défilement, et les coins en
  super-ellipse (des coins ronds ailleurs).
- Les barres de défilement toujours visibles (le réglage de macOS, Windows) : simulées dans Chromium par des barres
  de 15 px.
- Au clavier dans le menu « Plus » : la maquette ne peut pas montrer si un lien qui reçoit le focus passe sous la
  barre d’onglets (le cadre est une image fixe) ; dans le code, la page gardera la hauteur de la barre en marge de
  défilement.
- Au texte agrandi : les tailles entre les points mesurés (pas de 1 à 10 % selon les contrôles), et le thème de nuit
  sur une partie des réglages seulement.
- Le pass sur un vrai iPhone, la carte Google Wallet.
- Les polices dans Gmail et Outlook, qui prennent une police proche.
- Les six autres langues : seuls les libellés des onglets du bas et du menu « Plus » sont mesurés dans les sept
  (les autres textes de la maquette sont en français) ; l’anneau du focus des onglets est mesuré en français, vu en
  allemand, en espagnol et en portugais.
- L’aperçu qui suit le défilement dans « Apparence » : le cadre montre toute la hauteur, l’effet ne se voit pas.
- L’import d’une police par l’organisateur.
- Les montants de plus de cinq chiffres au téléphone : l’application les écrira en forme courte (« 123 k€ »,
  « 1,2 M€ »), le montant exact pour les lecteurs d’écran ; la règle est écrite, pas dessinée.
