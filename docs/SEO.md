# Référencement (SEO) du site vitrine

Établi le 20 décembre 2026 à la demande du porteur, après une veille complète : consignes de Google et de Bing, guides
et études de 2026, assistants IA, concurrents, mots clés des 7 langues et outils gratuits. Ce document sert pendant le
code du nouveau site (maquettes [`UIUX/page-accueil.html`](../UIUX/page-accueil.html) et
[`UIUX/fonctionnalites.html`](../UIUX/fonctionnalites.html)) : plan du site, mots clés, liste de contrôle, outils de
test et démarches du porteur. Le rapport complet de la veille, avec toutes ses sources, est gardé hors du dépôt, dans
`marketing/seo/`.

## Objectif

Être premier sur « créer une billetterie (en ligne) gratuite » et ses variantes, dans les 7 langues et les 13 pays
d'Evoly, en commençant par la France, pour tous les organisateurs (décision du porteur, 28 décembre 2026 : ni la
Belgique d'abord, ni les cercles étudiants).

- **Ce qui gagne en 2026 : être le produit, pas un article.** Sur plus de 400 sites étudiés par Zyppy, 70 % des
  gagnants proposent un produit et 84 % laissent accomplir la tâche sur la page, contre 35 % et 50 % des perdants. Les
  consignes des évaluateurs de Google (10 décembre 2026) jugent une page de requête d'action (« créer ») sur la
  possibilité d'agir, et classent une promesse exagérée en qualité faible.
- **Ce qui ne rapporte plus** : les FAQ et HowTo en résultats enrichis (retirés), les pages par ville, le contenu
  purement informatif (aux États-Unis, 68 % des recherches Google finissent sans clic), `llms.txt` (presque jamais
  lu), les balises « pour l'IA ».
- **Réaliste** : la France d'abord, sur les formes longues, par type d'événement et d'organisateur (concert, club de
  sport, spectacle d'humour, soirée, salle : mots à mesurer, voir « Pages par type d'événement »), puis l'italien et le
  portugais, où la concurrence est faible. La tête de requête (« billetterie en ligne gratuite ») demande des mois de
  signaux extérieurs : mentions, liens de sources de confiance, avis, recherches de la marque.
- **L'argument** : 0 € pour l'organisateur, sans abonnement ni commission, toutes les fonctions incluses. Les frais de
  l'acheteur (aucun concurrent trouvé n'a un plafond aussi bas que 1,49 €) et Mollie restent discrets, règle du porteur
  du 21 décembre 2026 : ni calculateur, ni section, ni étape, ni tableau, ni question qui leur soit consacrés ; une
  note en petit près de « gratuit » et la fin d'une réponse, pas plus. Aucun frein mis en avant.
- **Les assistants IA** (AI Overviews, AI Mode, ChatGPT, Copilot, Claude, Perplexity) citent d'abord ce que Google,
  Bing et Brave classent, et ce que des tiers disent de la marque : pas de chantier séparé, mais des chiffres
  identiques partout et des mentions extérieures.

## État au 20 décembre 2026

- **PageSpeed Insights** (Lighthouse 13.8.0, accueil) : SEO 100, Bonnes pratiques 100, Accessibilité 97, sur mobile
  comme sur ordinateur. Performances 86 sur mobile (LCP 3,1 s pour un seuil de 2,5 s, TBT 290 ms, 730 ms de requêtes
  qui bloquent le rendu, 143 Kio de JavaScript inutilisé venus de la balise Google) et 89 sur ordinateur (CLS 0,213
  pour un seuil de 0,1). Aucune donnée de terrain : le trafic est trop faible pour le Chrome UX Report.
- **Contrôle complet** (`apps/web/tools/seo.py`, 76 pages) : 324 erreurs d'une seule cause. Le lien hreflang « fr »
  des 54 versions traduites des pages intérieures pointait vers la page elle-même (`/en/ticket-launch/` se déclarait sa
  propre version française). Corrigé le 20 décembre 2026 dans `head_for` (`apps/web/i18n.py`), sans être envoyé : le
  site actuel n'est plus touché (dernière section).
- **Restent 107 avertissements** : aucun `lastmod` dans le sitemap ; `areaServed` vaut « Worldwide », « Europa » ou
  « Europe » selon l'endroit ; 21 titres de plus de 60 signes et 5 de moins de 20 (pages « À propos ») ; six meta
  descriptions d'accueil dépassent 160 signes ; les 6 pages légales n'ont pas d'Open Graph ; `llms.txt` donne des
  adresses nues au lieu de liens Markdown.
- **Index** : un moteur résumait encore Evoly avec l'ancien tarif (« plan Free » à 0,29 € + 2 %). On ne sait pas si
  la Search Console est ouverte ; Bing Webmaster Tools ne l'est pas.

## Plan du site

### Principes

- **Garder les 76 adresses actuelles** : leurs pages sont refaites dans la nouvelle charte, aux mêmes adresses. Une
  adresse qui change ou disparaît reçoit une redirection 301 vers son équivalent le plus proche (jamais toutes vers
  l'accueil), gardée au moins un an.
- **Une page par intention et par langue** : français à la racine, puis `/en/`, `/es/`, `/de/`, `/it/`, `/pt/` et
  `/nl/`, adresses traduites, x-default vers l'anglais. Pas de page par ville, ni une page par variante d'une même
  requête : toute la famille « créer une billetterie gratuite » vise la seule page guide.
- **Pages au vocabulaire local dans une seule langue** (« fuif » en néerlandais, « debs » en anglais) : sans hreflang,
  avec leur seule canonical.
- **Comparatifs dans les langues où le concurrent est présent.** Les comparatifs actuels restent dans les 7 langues
  pour l'instant ; une version sans aucune impression dans la Search Console après trois mois est retirée, avec une
  redirection vers la page d'ensemble des comparatifs de sa langue.
- **Pages d'application** (`/start`, compte, paiement) : `noindex`, hors du sitemap, jamais bloquées par `robots.txt`.
  Nos publications mènent à `/start/` : partagé, son lien montre le titre, la description et l'image de l'accueil, dans
  la langue de la page.
- **Chaque page mène à la création** : la barre « Créer mon événement » ou un bouton vers `/start`.

### Les pages

P0 : prêtes à la mise en ligne. P1 : dans les trois premiers mois. P2 : ensuite.

| Page                                                               | Adresse en français                  | Requête visée                               | À faire                                      | Priorité |
| ------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------- | -------------------------------------------- | -------- |
| Accueil                                                            | `/`                                  | billetterie en ligne gratuite               | Maquette validée ; meta description à écrire | P0       |
| Guide « Comment créer une billetterie en ligne gratuite ? »        | `/creer-une-billetterie-gratuite/`   | créer une billetterie en ligne gratuite     | À créer : pas à pas (maquette retenue)       | P0       |
| Fonctionnalités                                                    | `/fonctionnalites/`                  | logiciel de billetterie                     | Maquette validée                             | P0       |
| Tarifs                                                             | `/tarifs/`                           | billetterie sans commission, sans frais     | À créer : le 0 € (maquette retenue)          | P0       |
| Associations                                                       | `/associations/`                     | billetterie association                     | À refaire : maquette du 21 décembre          | P0       |
| Ouverture des ventes, prix dynamiques, votre marque, plan de salle | `/ouverture-des-ventes/` et voisines | requêtes de fonction (volume inconnu)       | À refaire : maquettes du 21 décembre         | P0       |
| Evoly ou Eventbrite, Weezevent, Billetweb                          | `/evoly-ou-eventbrite/` et voisines  | frais de Weezevent, commission de Billetweb | À refaire : maquettes du 21 décembre         | P0       |
| À propos                                                           | `/a-propos/`                         | Evoly                                       | À refaire : maquette du 21 décembre          | P0       |
| Pages légales (6, en français)                                     | `/cgu/` et voisines                  |                                             | Texte gardé ; maquettes du 21 décembre       | P0       |
| Scanner de billets                                                 | `/scanner-de-billets/`               | billetterie QR code                         | À créer : maquette du 21 décembre            | P1       |
| Billetterie sur votre site                                         | `/billetterie-sur-votre-site/`       | vendre des billets sur son site             | À créer : maquette du 21 décembre            | P1       |
| Comparatifs, page d'ensemble                                       | `/comparatifs/`                      | alternative à une billetterie               | À créer : maquette du 21 décembre            | P1       |
| Nouveaux comparatifs                                               | `/evoly-ou-helloasso/` et voisines   | frais billetterie HelloAsso                 | HelloAsso en maquette ; les autres à créer   | P1       |
| Concerts et spectacles (en français)                               | `/billetterie-concert-spectacle/`    | billetterie en ligne spectacle, concert     | Écrite le 29 décembre 2026                   | P1       |
| Guides « Organiser un concert », « Organiser un tournoi »          | `/organiser-un-concert/` et voisine  | organiser un concert, organiser un tournoi  | Écrits le 29 décembre 2026, en français      | P1       |
| Pages par type d'événement                                         | liste ci-dessous                     | vocabulaire local                           | 4 maquettes en français ; autres à créer     | P1       |
| Aide                                                               | `/aide/`                             | questions des organisateurs                 | À créer : maquette du 21 décembre            | P1       |
| Outils gratuits                                                    | à définir                            | créer des billets, budget d'une soirée      | Générateur de billets ou d'affiches, budget  | P2       |

Adresses des nouvelles pages P0 dans les autres langues (à faire relire avec les textes) :

- Guide : `/en/sell-tickets-online-free/`, `/es/vender-entradas-online-gratis/`,
  `/de/tickets-online-kostenlos-verkaufen/`, `/it/biglietteria-online-gratis/`, `/pt/vender-bilhetes-online-gratis/`,
  `/nl/gratis-online-tickets-verkopen/`.
- Fonctionnalités : `/en/features/`, `/es/funcionalidades/`, `/de/funktionen/`, `/it/funzionalita/`,
  `/pt/funcionalidades/`, `/nl/functies/`.
- Tarifs : `/en/pricing/`, `/es/precios/`, `/de/preise/`, `/it/prezzi/`, `/pt/precos/`, `/nl/prijzen/`.
- Pages P1 codées dans les 7 langues le 22 décembre 2026 (`apps/web/plan.py`) : scanner `/en/ticket-scanner/`,
  `/es/control-de-acceso/`, `/de/ticket-scanner/`, `/it/controllo-accessi/`, `/pt/bilhetes-com-qr-code/`,
  `/nl/ticket-scanner/` ; billetterie sur votre site `/en/sell-tickets-on-your-website/`, `/es/vender-entradas-en-tu-web/`,
  `/de/tickets-auf-ihrer-website/`, `/it/vendere-biglietti-sul-tuo-sito/`, `/pt/vender-bilhetes-no-seu-site/`,
  `/nl/tickets-verkopen-op-je-website/` ; comparatifs `/en/compare/`, `/es/comparativas/`, `/de/vergleich/`,
  `/it/confronti/`, `/pt/comparacoes/`, `/nl/vergelijken/` ; aide `/en/help/`, `/es/ayuda/`, `/de/hilfe/`,
  `/it/aiuto/`, `/pt/ajuda/`, `/nl/hulp/`.

### La page guide, page de conquête

Elle reprend le format qui gagne aujourd'hui (Infomaniak, première sur « billetterie gratuite »), en mieux : le title
et le H1 reprennent la question exacte, la première phrase y répond (gratuit pour l'organisateur, sans abonnement ni
commission). Elle contient :

- la barre de création en direct (la tâche s'accomplit sur la page) ;
- les étapes, avec des captures ou une courte vidéo ;
- une FAQ visible : l'argent des ventes, moyens de paiement par pays, scan à l'entrée, pays ouverts ; les frais de
  l'acheteur et Mollie seulement à la fin d'une réponse, et dans la note en petit près de « gratuit » ;
- des liens vers les tarifs, les comparatifs et les pages par type d'événement ;
- la date de vérification des chiffres.

L'accueil garde son H1 validé, « Votre billetterie, en 2 minutes. » ; son title et ses textes portent l'expression de
tête, la page guide la question « comment créer ». Si la Search Console montre les deux pages en alternance sur la
même requête, il faut les fusionner.

Propositions à faire relire par une personne de la langue et à peser avec le Keyword Planner ; le title finit par
« | Evoly ».

| Langue      | Expression de tête de l'accueil              | Title de la page guide                            | H1 de la page guide                                     |
| ----------- | -------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------- |
| Français    | billetterie en ligne gratuite                | Comment créer une billetterie en ligne gratuite ? | Comment créer une billetterie en ligne gratuite ?       |
| Néerlandais | online tickets verkopen                      | Gratis online tickets verkopen voor je evenement  | Hoe verkoop je gratis online tickets voor je evenement? |
| Allemand    | tickets online verkaufen                     | Tickets online kostenlos verkaufen                | Wie kann ich Tickets online kostenlos verkaufen?        |
| Anglais     | sell tickets online, free ticketing platform | Sell tickets online for free                      | How to sell event tickets online for free               |
| Espagnol    | vender entradas online                       | Vender entradas online gratis                     | ¿Cómo vender entradas online gratis?                    |
| Italien     | vendere biglietti online                     | Biglietteria online gratis                        | Come creare una biglietteria online gratis?             |
| Portugais   | vender bilhetes online                       | Vender bilhetes online grátis                     | Como vender bilhetes online gratuitamente?              |

### Pages par type d'événement (P1)

Une page par mot local, dans sa seule langue, chacune avec son contenu propre : liste de contrôle, exemples de tarifs
(prix des billets seulement), prévente et vente sur place, passage au comité suivant. En ligne et indexées avant la
saison du mot.

- Français, **la France d'abord, tous les organisateurs** (décision du porteur, 28 décembre 2026). Écrites le 29, avec son
  accord, après avoir mesuré les mots en France, et acceptées par lui le 30 :
  - « Concerts et spectacles » (`/billetterie-concert-spectacle/`), une seule page pour les concerts, l'humour, le
    théâtre, les salles et les producteurs : ils cherchent les mêmes mots, et une page par métier se ferait concurrence ;
  - deux guides, « Organiser un concert » et « Organiser un tournoi » : un club de sport ne cherche pas « billetterie », il
    cherche comment organiser son tournoi. Chaque guide laisse faire quelque chose sur place (les délais calculés depuis la
    date choisie, le nombre de billets à vendre, la durée des matchs) et cite la source de chaque règle.
  - Restent la soirée en bar ou en club et l'événement sportif : seulement si leurs mots sont cherchés.
- Français, en ligne : cercles et TD, souper et soirée d'ASBL, bal de rhéto (Belgique) ; gala étudiant et BDE (France).
- Néerlandais : fuif, galabal, eetfestijn (Flandre) ; kaartverkoop pour une vereniging et toneel (Pays-Bas).
- Allemand : Abiball (Allemagne), avant avril ; Maturaball (Autriche), avant août, pics en octobre et novembre.
- Anglais : debs et table quiz (Irlande), debs avant mai ; événements caritatifs (Royaume-Uni).
- Espagnol : entradas solidarias. Italien : teatro, et une page d'aide sur la SIAE. Portugais : baile de finalistas,
  jantar de curso.
- Adresses proposées : `/billetterie-cercles-et-td/`, `/nl/tickets-fuif/`, `/de/maturaball-karten/`,
  `/en/debs-tickets/`, etc. ; fixées avec les maquettes.

### Liens entre les pages

- La barre du haut reste celle de la maquette validée. Le pied de page ajoute la page guide, Fonctionnalités, Tarifs,
  le scanner, les comparatifs et l'aide.
- L'accueil mène à la page guide par un lien dont l'ancre est la question (voir « Décidé avec le porteur »), et à
  Tarifs depuis sa section « Evoly ne vous coûte rien. ».
- Fonctionnalités mène à chaque page de fonction, qui mène en retour à Fonctionnalités et à la page guide.
- La page guide mène aux tarifs, aux comparatifs, aux pages par type d'événement et à l'aide.
- Une page qui n'existe qu'en français se relie sans traduction : le générateur retire des autres langues les éléments de
  liste et les liens du pied qui y mènent. Depuis le 29 décembre 2026, le pied français mène à « Concerts et spectacles »
  et aux deux guides « Organiser », que relient aussi le guide, les associations, l'aide, le plan de salle et l'ouverture
  des ventes.
- Le sélecteur de langue mène à la même page dans l'autre langue (dans les maquettes, il mène aux accueils).

### Billetteries des organisateurs

Les billetteries (`<organisation>.evoly.me`, domaines personnalisés, widget) ont déjà robots.txt, sitemap, canonical,
données Event et `noindex` sur les pages privées. Chaque page d'événement est vue par des acheteurs qui organisent
eux-mêmes : c'est le meilleur relais de la marque.

- « Billetterie propulsée par Evoly » mène à l'accueil dans la langue de la page, avec une ancre de marque (« Evoly »,
  jamais « billetterie gratuite »), `rel="nofollow"` sur les domaines personnalisés, et n'est jamais imposée par les
  conditions ; le widget n'en a pas (RG-EMB-05). Fait le 28 décembre 2026 (`apps/app/src/lib/siteLinks.ts`, RG-BRD-08).
- « Vous organisez aussi ? », sur la confirmation de commande (décidé le 20 décembre 2026, fait le 28), mène à la création
  rapide dans la langue de l'acheteur ; la page des billets, privée, reste en `noindex`.
- Les liens écrits par les organisateurs sont en `rel="ugc nofollow"` ; les pages de partage en `noindex` ; un
  événement supprimé répond 404 ou 410.
- Données Event complètes pour les événements publics à lieu physique : name, startDate, location (Place et
  PostalAddress), image d'au moins 720 px en 16:9, 4:3 ou 1:1, offers. Parmi les 13 pays, le résultat enrichi
  d'événement ne s'affiche qu'en Allemagne, en Espagne et au Royaume-Uni.
- Quand une nouvelle organisation devient indexable : voir « Décidé avec le porteur ».

## Mots clés visés, par langue

Classés par preuves (autocomplétion de Google et de Bing pays par pays, Google Trends, 20 décembre 2026), du plus sûr
au moins sûr, avec la page qui les vise. Aucun volume public n'existe pour ces requêtes : les volumes se mesurent avec
le Keyword Planner, puis avec la Search Console.

**Français** (France, Belgique, Suisse, Luxembourg) ; « billetterie en ligne » est en hausse en France (Trends 44)

- Accueil : billetterie en ligne ; billetterie en ligne gratuite (title) ; billetterie gratuite en ligne ; vente de
  billets en ligne ; billetterie en ligne belgique.
- Guide : créer une billetterie en ligne gratuite ; comment créer une billetterie en ligne (gratuite) ; créer une
  billetterie en ligne ; billetterie gratuite.
- Fonctionnalités : logiciel de billetterie ; logiciel billetterie gratuit (title, description et chapeau depuis le 29
  décembre 2026).
- Tarifs : billetterie en ligne gratuite sans commission ; sans frais.
- Associations : billetterie en ligne association (title depuis le 29 décembre 2026) ; billetterie gratuite association ;
  billetterie association loi 1901.
- Comparatifs : frais billetterie helloasso ; alternative helloasso ; alternative eventbrite ; eventbrite gratuit ;
  weezevent gratuit ; alternative weezevent.
- Scanner : billetterie qr code.
- Concerts et spectacles : billetterie en ligne spectacle ; billetterie en ligne concert ; logiciel billetterie
  spectacle ; créer des billets de spectacle.
- Guides : organiser un concert (démarches, autorisation, Sacem, budget) ; organiser un tournoi (football, pétanque,
  poker, jeux vidéo ; matchs, inscription).

**Néerlandais** (Belgique, Pays-Bas) ; aux Pays-Bas, « kaartverkoop » (Trends 30) pèse plus que « tickets verkopen » (4)

- Accueil : online tickets verkopen ; online tickets verkopen evenement ; tickets verkopen online.
- Guide : online tickets verkopen gratis (H1) ; tickets maken voor evenement ; zelf (online) tickets verkopen ; zelf
  tickets maken (gratis) ; inkomkaarten drukken, inkomkaarten maken (Flandre) ; online kaartverkoop, kaartverkoop
  online regelen (Pays-Bas) ; ticketsysteem gratis, toujours avec « evenementen ».
- Fonctionnalités : (online) ticketverkoop systeem.
- Tarifs : tickets verkopen zonder commissie.
- Comparatifs : eventbrite alternatief ; online tickets verkopen vergelijken.
- Pages par type : ticketsysteem voor vereniging, studentenactiviteiten, toneel ; fuif, galabal, eetfestijn, kwis.
- Scanner : ticket qr code scanner.

**Allemand** (Allemagne, Autriche, Suisse)

- Accueil : tickets online verkaufen ; tickets verkaufen plattform.
- Guide : tickets online verkaufen kostenlos (H1, la preuve la plus forte de l'allemand) ; eintrittskarten verkaufen
  online ; eintrittskarten erstellen kostenlos.
- Fonctionnalités : ticketverkauf online (kostenlos, system).
- Vereine : tickets online verkaufen verein ; online ticketverkauf für vereine.
- Pages par type : abiball tickets verkaufen ; maturaball karten (Autriche, Trends 27 contre 0,7 pour « tickets
  verkaufen »).
- Comparatifs : eventbrite alternative (kostenlos) ; eventbrite gebühren (rechner) ; pretix kosten ;
  pretix alternative.
- Aide : eintrittskarten verkaufen legal ; tickets online verkaufen was beachten.

**Anglais** (Royaume-Uni, Irlande, Finlande) ; « eventbrite » seul pèse environ 167 000 recherches par mois au
Royaume-Uni

- Accueil : sell tickets online ; free ticketing platform (for events), dans le title.
- Guide : sell tickets for free ; sell event tickets online for free (H1) ; create tickets for an event (free) ; how
  to make tickets for an event.
- Fonctionnalités : ticketing platform for (small) events ; event ticketing software (free).
- Tarifs : sell tickets online no fees.
- Nonprofits et caritatif : charity event tickets ; free ticketing platform for nonprofits.
- Comparatifs : eventbrite alternative (uk, ireland, free) ; eventbrite fees (calculator) ; ticket
  tailor alternative ; ticket tailor fees.
- Scanner : qr code tickets for events. Billetterie sur votre site : sell tickets on my website.
- Pages par type : debs, table quiz (Irlande) ; charity events (Royaume-Uni).

**Espagnol** (Espagne)

- Accueil : vender entradas online ; plataforma de venta de entradas, plataforma para vender entradas (title) ; venta
  de entradas online.
- Guide : vender entradas online gratis (H1) ; crear entradas para eventos (gratis).
- Fonctionnalités : software venta de entradas.
- Scanner : crear entradas con qr gratis ; control de acceso para eventos (gratis).
- Comparatifs : alternativa a eventbrite ; eventbrite comisiones.
- Pages par type : entradas solidarias ; entradas numeradas (plan de salle).

**Italien** (Italie, Suisse)

- Accueil : vendere biglietti online ; vendita biglietti online.
- Guide : biglietteria online gratis (H1 ; la forme « gratuita » n'a aucune suggestion) ; creare biglietti per eventi
  (gratis).
- Fonctionnalités : piattaforma vendita biglietti.
- Aide : biglietteria elettronica ; biglietteria siae ; vendita biglietti online normativa.
- Comparatifs : alternativa a eventbrite ; eventbrite costi.
- Pages par type : teatro.

**Portugais** (Portugal)

- Accueil : vender bilhetes online ; plataforma de venda de bilhetes (online), dans le title ; venda de bilhetes
  online.
- Guide : vender bilhetes online (H1) ; criar bilhetes para eventos ; criar bilhetes online (grátis) ; como vender
  bilhetes online.
- Scanner : bilhetes com qr code. Comparatifs : alternativas ao eventbrite.
- Pages par type : baile de finalistas ; jantar de curso.

**À éviter comme cible principale** (surtout des acheteurs ou un autre sens) : « billetterie » seul, « vendre des
billets » ou « des places » (revente), « prévente », « ticketing » (football belge, assistance informatique),
« billetterie CSE » ; « tickets verkopen » seul et « ticketsysteem » (néerlandais) ; « Ticketsystem », « Ticketing
Software » et « Billett » en Suisse (allemand) ; « free ticketing system » (anglais) ; « creare biglietti » seul
(cartes de visite) ; « ingressos », « bilheteria » et « aplicativo » (portugais du Brésil).

**Saisons** : en France, la demande culmine en septembre et creuse en janvier ; en Belgique, « ticketverkoop »
culmine en janvier et en novembre et tombe en juillet et août ; « tickets verkaufen » culmine en juin, « vender
entradas » en mai et juin, « vendere biglietti » en juin. Les pages françaises et belges sont indexées avant fin août,
les pages allemandes, espagnoles et italiennes avant avril, les pages « alternative à Eventbrite » avant septembre (pic
d'Eventbrite au Royaume-Uni).

## Liste de contrôle pour le code

Chaque point se vérifie par un test, un outil ou une lecture précise. P0 bloque la mise en ligne du nouveau site ; le
« contrôle SEO » désigne `apps/web/tools/seo.py`.

État dans le code du nouveau site (22 décembre 2026, sur sa branche, pas encore en ligne ; détail dans
`apps/web/README.md`, « Référencement ») :

- Fait et vérifié : contrôle SEO à 0 erreur et 0 avertissement sur les 130 pages ; plan du site (dates tirées de Git,
  mêmes hreflang que les pages) ; une seule adresse par page et 301 en un saut pour les 76 adresses de l'ancien site et
  les adresses devinées (`tools/redirections.py`, 0 défaut) ; données structurées (organisation unique avec le logo
  carré, WebSite sur l'accueil français seulement) ; images d'aperçu par langue ; polices du haut préchargées ;
  `llms.txt` en liens Markdown ; titres des comparatifs avec la requête en tête et prix dans chaque description ; un
  seul fait de prix (test qui compare chaque montant affiché, `llms.txt` et la barre de création à la grille des
  règles).
- Prêt, à brancher au déploiement : la clé IndexNow et `tools/indexnow.py` (pages nouvelles, changées ou retirées).
- Mesuré dans Chromium, réseau lent et processeur ralenti (150 ms, 1,6 Mbit/s, quatre fois moins vite) : CLS de
  0,064 au plus (l'accueil à 375 px, quand la scène du haut prend sa taille ; 0,009 au plus à 1440 px), LCP de 2,3 s
  au plus (pages intérieures : le chapeau du haut apparaît en fondu quand les scripts sont chargés). Les décalages dus
  aux polices ne dépassent pas 0,003 : une police de secours aux mêmes métriques n'apporterait presque rien.
- Depuis le 29 décembre 2026, le haut des pages intérieures apparaît en CSS seul, comme celui de l'accueil. Même
  téléphone lent simulé, page guide, médiane de trois : titre entier lisible à 1,1 s au lieu de 2,1 s, LCP de 0,65 s au
  lieu de 2,7 s ; les 123 pages intérieures montrent leur haut même sans aucun script. Un test le garde
  (`test_le_haut_n_attend_pas_les_scripts`).
- Accessibilité : `apps/web/tools/axe.mjs` (axe des tests de l'app, règles WCAG 2.2 A et AA, contraste compris),
  aucune violation sur les 130 pages à 1440 et à 375 px, après une correction : au téléphone, la liste des quatre
  supports de l'accueil et de « Votre marque », qui défile de côté, se prend au clavier.
- Suivi des visiteurs : la balise Google et PostHog se chargent après l'affichage (après « load », quand le
  navigateur est libre ; vérifié par `tools/suivi.mjs`), pour tous et sans cookie avant l'accord, Google en mode de
  consentement avancé comme dans l'app. La décision du 21 décembre 2026 (Google tel quel, `docs/A_FAIRE.md`, point 2)
  remplace le « après le consentement » de la liste ci-dessous. Le bandeau ne décale rien : CLS et LCP mesurés comme
  ci-dessus, bandeau ouvert ou fermé (de nouveau le 25 décembre 2026, avec la carte qui flotte en bas).
- HTML et données structurées (22 décembre 2026, `apps/web/tools/html.mjs`) : html-validate (règles recommandées,
  accessibilité et document) sans aucune remarque sur les 130 pages, et les 201 objets des données structurées sans
  aucun problème au validateur d'Adobe. Corrigé pour y arriver : attributs entre guillemets doubles, « & » écrit
  `&amp;`, les pastilles de couleur et la barre de côté de l'illustration hors d'un formulaire et d'une navigation.
- Lighthouse 13.7 (22 décembre 2026, `apps/web/tools/lighthouse.mjs`, aperçu servi par Caddy) : référencement,
  accessibilité et bonnes pratiques à 100 sur les 130 pages, au téléphone et sur ordinateur (260 passages sur 260) ;
  performances des cinq gabarits, médiane de trois passages, de 98 à 99 au téléphone (LCP de 1,96 à 2,26 s, CLS de
  0,043 au plus) et 100 sur ordinateur ; navigation agentique à 100, `llms.txt` valide. Corrigé pour y arriver : la
  phrase de Saro de l'accueil, dont les mots pâles s'allument au défilement, est transparente hors de l'écran
  (Lighthouse lisait ses mots pâles sans défiler, d'où un contraste trop faible).
- Pas encore vérifié : la relecture des langues, le `noindex` de `/start` et l'ouverture des outils des moteurs
  (Démarches du porteur).

### Exploration et indexation (P0)

- [ ] Contenu, liens `<a href>`, canonical, hreflang, meta robots et JSON-LD dans le HTML initial, identiques sur
      mobile et sur ordinateur. Vérification : `curl` de chaque gabarit ; mêmes liens à 375 et à 1440 px.
- [ ] HTML de chaque page sous 500 Ko (Googlebot ne lit que les 2 premiers Mo ; les maquettes pèsent 735 et 530 Ko) :
      images, polices et scripts en fichiers externes, jamais en base64 dans la page. Vérification : contrôle SEO.
- [ ] Codes justes : 200 pour les pages, 404 ou 410 pour les absentes ; aucun 403 aux robots de Google, Bing, OpenAI,
      Anthropic et Perplexity (pare-feu, protection contre les robots). Vérification : contrôle SEO ; requêtes avec
      leurs user-agents. Depuis le 29 décembre 2026, une adresse absente répond 404 avec une page dans sa langue
      (`noindex`, hors du sitemap), au lieu d'une réponse vide.
- [ ] `robots.txt` ouvert à tous, avec la ligne Sitemap ; `/start` et les pages d'application en `noindex`, hors du
      sitemap, jamais bloquées. Vérification : contrôle SEO ; `curl -I /start` et sa meta robots.
- [ ] Sitemap égal aux adresses canoniques indexables, en https, sans redirection, avec un `lastmod` vrai (dernière
      modification réelle du contenu, tirée de Git, jamais la date de construction) ; balises `priority` retirées.
      Vérification : contrôle SEO.
- [ ] Canonical absolue vers la page elle-même, égale à `og:url` et à l'adresse du JSON-LD. Vérification : contrôle
      SEO.
- [ ] Adresses en minuscules, avec des tirets, dans la langue de la page ; une seule adresse par contenu (barre finale
      fixe, paramètres non indexés). Vérification : contrôle SEO.
- [ ] Redirections 301 une à une pour toute adresse actuelle qui change, gardées au moins un an ; liens internes vers
      l'adresse finale. Vérification : script qui suit chaque ancienne adresse (un saut, 301, cible en 200).
- [ ] IndexNow : fichier de clé servi par le site, adresses modifiées envoyées à chaque déploiement (Bing, Yandex,
      Seznam, Naver ; pas Google). Vérification : réponse 200 ou 202 notée dans le journal du déploiement.

### Langues (P0)

- [ ] hreflang complets et réciproques entre les 7 langues, page elle-même et x-default compris, produits par la même
      fonction dans la page et dans le sitemap. Vérification : contrôle SEO sans erreur hreflang.
- [ ] Aucune redirection selon l'adresse IP ou la langue du navigateur ; sélecteur de langue en liens `<a>` vers la
      même page. Vérification : `curl` avec et sans `Accept-Language: nl`, même page en 200.
- [ ] Chaque langue relue par une personne qui la parle (vocabulaire, moyens de paiement, exemples du pays) ; `lang`
      égal à la langue du dossier ; pas de variante par pays (fr-BE, de-AT, en-IE) sans contenu vraiment différent.
      Vérification : contrôle SEO ; relecture notée dans le commit.

### Contenu et promesse (P0)

- [ ] La page guide dans les 7 langues, telle que décrite plus haut. Vérification : title et H1 conformes ; la barre
      de création essayée sur chaque page.
- [ ] Un seul fait de prix dans le code (0 € pour l'organisateur ; 0,49 € + 3 % plafonnés à 1,49 € par billet payant
      pour l'acheteur ; billets gratuits sans frais ; frais de Mollie à l'organisateur), repris par les pages, l'offre
      du JSON-LD, `llms.txt` et les comparatifs. Vérification : test qui compare chaque montant affiché à la constante.
- [ ] « Gratuit » toujours précisé : la phrase qui suit dit ce qui est gratuit (« ni abonnement ni commission ») ;
      aucune page ne promet « aucun frais » sans précision. Vérification : relecture des promesses près des titres.
- [ ] La réponse dans le premier tiers visible de chaque page, jamais seulement dans une image, un onglet ou un
      contenu chargé au clic ; les frais de l'acheteur et Mollie toujours discrets (une note en petit près de
      « gratuit », la fin d'une réponse ; jamais un titre, une section, une étape, un tableau, un calculateur ni une
      question). Vérification : lecture du HTML de chaque gabarit.
- [ ] Qui, comment, pourquoi : page À propos avec l'éditeur et le contact ; méthode, sources et date sur chaque
      comparatif. Vérification : présence sur chaque page concernée.
- [ ] Aucune date affichée sans vraie modification, aucun texte caché, aucune instruction cachée pour les IA, aucun
      piège du bouton retour (interdit depuis le 13 avril 2026, parcours `/start` compris). Vérification : date affichée
      égale au `lastmod` ; bouton retour essayé à chaque étape.
- [ ] Aucune série de pages sans contenu propre ; toute nouvelle famille de pages testée sur 25 à 50 pages, avec une
      règle d'arrêt écrite. Vérification : revue de chaque famille.
- [ ] Tout texte écrit avec l'IA relu par une personne avant publication, chiffres compris (Google le demande depuis
      le 1er octobre 2026). Vérification : relecture notée dans le commit.

### Données structurées (P0)

- [ ] WebSite (name, url, alternateName) sur l'accueil seulement ; Organization avec un logo carré d'au moins 112 px
      (nouveau logo), des `sameAs` à jour et un `areaServed` identique partout (les 13 pays) ; `inLanguage` égal à la
      langue de la page. Vérification : contrôle SEO ; validateur de données structurées.
- [ ] SoftwareApplication avec l'offre à 0 € pour l'organisateur, sans note ni avis tant que de vrais avis ne sont pas
      affichés ; BreadcrumbList sur les pages intérieures ; FAQ gardée visible, sans en attendre de résultat enrichi.
      Vérification : validateur ; lecture du JSON-LD.

### Vitesse (P0)

- [ ] LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 ; Performances ≥ 90 sur mobile pour chaque gabarit. Vérification :
      Lighthouse CI, trois passages, médiane, mobile et ordinateur ; plus tard, données de terrain.
- [ ] Balise Google chargée après le consentement et après le rendu ; aucune ressource qui bloque le rendu (CSS
      critique dans la page) ; plus rien sur jsDelivr. Vérification : audit « render-blocking resources » vide ; liste
      des domaines appelés au chargement.
- [ ] Polices Stack Sans servies par evoly.me, préchargées, avec `font-display` et une police de secours aux mêmes
      métriques ; images avec `width` et `height` ; bannière de consentement et barre flottante sans décalage.
      Vérification : CLS ordinateur ≤ 0,1 (0,213 aujourd'hui) ; contrôle SEO.
- [ ] Haut de page en 3D (iPhone incliné, billet) affiché sans JavaScript ; élément LCP en texte ou en image
      prioritaire (`fetchpriority="high"`, AVIF ou WebP) ; animations en `transform` et `opacity` seulement.
      Vérification : élément LCP indiqué par Lighthouse ; trace de performance.

### Titres, extraits et accessibilité (P0)

- [ ] Title unique par page et par langue, requête en tête, marque à la fin, de 20 à 60 signes ; meta description
      unique et utile, prix compris, de 70 à 160 signes ; Open Graph complet sur toutes les pages, légales comprises.
      Vérification : contrôle SEO.
- [ ] Un seul H1 par page, titres hiérarchisés, textes de liens descriptifs, `alt` sur chaque image informative ;
      favicon carré tiré du nouveau logo. Vérification : contrôle SEO ; html-validate.
- [ ] Jamais `nosnippet`, `noarchive` ni `max-snippet` limité sur les pages commerciales. Vérification : contrôle SEO.
- [ ] Accessibilité 100 dans Lighthouse et aucune violation axe (WCAG 2.2 AA), contraste compris. Vérification :
      Lighthouse CI ; axe dans Playwright.

### Assistants IA (P0)

- [ ] `robots.txt` ouvert aux robots des assistants (déjà le cas) ; aucun CDN ni pare-feu ne les bloque (OpenAI en
      fait une condition). Vérification : requêtes avec leurs user-agents.
- [ ] `llms.txt` en liens Markdown `[texte](adresse)`, aligné sur le fait de prix ; aucun effet attendu, mais c'est
      gratuit. Vérification : contrôle SEO ; catégorie « Navigation agentique » de Lighthouse.

### Billetteries des organisateurs (P0)

- [x] La mention d'Evoly et « Vous organisez aussi ? » comme décrits plus haut : une page en néerlandais
      (`locales.spec.ts`) et un domaine personnalisé (`brand.spec.ts`) dans les parcours, depuis le 28 décembre 2026.
- [ ] Liens des organisateurs en `rel="ugc nofollow"`, pages de partage en `noindex`, événements supprimés en 404 ou
      410, règle d'indexation des nouvelles organisations. Vérification : tests avec une organisation neuve et un
      événement supprimé.
- [ ] Données Event complètes pour les événements publics à lieu physique. Vérification : test des résultats enrichis
      de Google sur trois événements.

### Mise en ligne (P0)

- [ ] Search Console, Bing Webmaster Tools et Ahrefs Webmaster Tools vérifiés, sitemap envoyé, réglage « Search
      generative AI » actif, avant la bascule. Vérification : rapports « Pages » ouverts dans les trois outils.
- [ ] Mesure de référence avant la bascule : requêtes et positions de la Search Console, panel de questions aux
      assistants, relevé manuel des résultats sur google.be, .fr, .nl, .de et .ie. Vérification : fichier daté.
- [ ] Bascule hors d'une mise à jour principale annoncée (une est annoncée pour janvier 2027) ; aucun script qui
      interroge Google pour suivre les positions (interdit). Vérification : Search Status Dashboard lu le jour même.
- [ ] Après la bascule, indexation demandée dans la Search Console pour l'accueil, la page guide et les tarifs (l'index
      montre encore l'ancien tarif). Vérification : date de dernière exploration dans l'inspection d'URL.

### Les trois premiers mois (P1)

- [ ] Comparatifs sourcés et datés en français et en néerlandais (HelloAsso, Weezevent, Billetweb, Eventbrite,
      PassPass, Yurplan, Shotgun, Billetto, Weeztix, Ticketkantoor), puis pretix, Ticket Tailor et TryBooking :
      différences, méthode, « non trouvé dans la documentation publique » quand c'est le cas ; les frais, une rangée
      sobre du tableau, jamais le sujet de la page.
- [ ] Pages par type d'événement (liste plus haut) et aide dans les 7 langues, sur les vraies questions des
      organisateurs : versements, moyens de paiement par pays, scan à l'entrée, remise au comité suivant.
- [ ] Sous-questions des assistants couvertes par des pages d'un seul sujet : moyens de paiement par pays, scan à
      l'entrée, pays ouverts, comparaisons ; les frais exacts et les délais de versement, seulement dans une réponse.
- [ ] Fiches G2, Capterra, GetApp et Appvizer ; invitations à laisser un avis envoyées à de vrais organisateurs, sans
      contrepartie liée à la note (les faux avis sont interdits dans l'Union européenne, directive Omnibus).
- [ ] Evoly proposé aux auteurs des listes qui se classent (Blog du Modérateur, La Fabrique du Net, hackceleration,
      Leptidigital, OMR, Dr. Web), à la presse française et aux réseaux d'organisateurs (salles, sport, spectacle).
- [ ] Tutoriels courts sur YouTube (français, puis néerlandais et anglais) et publications LinkedIn, liés depuis la
      page guide.
- [ ] Mesure de l'IA : rapports de la Search Console et de Bing, canal « assistants IA » dans la mesure d'audience,
      robots comptés dans les journaux du serveur, panel mensuel de 20 questions dans les 7 langues (ChatGPT, AI Mode,
      Gemini, Copilot, Perplexity, Claude) ; présence sur search.brave.com vérifiée à la main.
- [ ] Volumes réels : Keyword Planner par pays et par langue, puis requêtes de la Search Console après quatre à huit
      semaines ; listes de mots clés reclassées.

### En continu (P2)

- [ ] Revue trimestrielle des tarifs et des comparatifs ; mise à jour seulement si un fait change, avec date visible,
      `lastmod` et IndexNow.
- [ ] Les guides « Organiser », relus à leurs sources deux fois par an, en janvier (barème de la Sacem, seuils d'impôt) et en
      juillet (règles des fédérations) : la date affichée en haut de page ne change qu'après cette relecture.
- [ ] Étude annuelle de données anonymisées (prix des billets de concert et de soirée en France, par exemple) pour
      gagner des liens.
- [ ] Outils gratuits secondaires (générateur de billets ou d'affiches, QR code de billet, budget d'une soirée ou d'un concert),
      chacun menant à la création.
- [ ] Élément Wikidata quand des sources indépendantes existent ; jamais d'article Wikipédia écrit par Evoly.
- [ ] Expériences avant et après sur des groupes de pages, avec un groupe témoin, hors mises à jour principales.
- [ ] Jamais de liens achetés, de mentions payées ni de faux avis.
- [ ] Chaque mois, le journal de Search Central : unités « things to do » de l'EEE, résultats d'événements en Belgique
      et en France, WebMCP.

## Outils et tests

Un score dans un seul outil ne suffit pas : la catégorie SEO de Lighthouse ne compte que 10 audits, et son audit
hreflang vérifie les codes de langue, pas la réciprocité (il n'aurait pas vu le défaut des 54 pages). Le « score
maximum » se définit donc par des barrières :

- zéro erreur et zéro avertissement au contrôle SEO ;
- 100 en SEO, Accessibilité et Bonnes pratiques sur chaque page dans Lighthouse ;
- au moins 90 en Performances mobile sur chaque gabarit ;
- Core Web Vitals au vert dès qu'existent des données de terrain ;
- toutes les adresses du sitemap « indexées » dans la Search Console, sans erreur de canonical ni de données
  structurées.

### Le contrôle SEO

`apps/web/tools/seo.py` n'a aucune dépendance (Python 3.9 ou plus). Il lit `robots.txt`, `llms.txt` et `sitemap.xml`,
puis chaque page du sitemap sans suivre les redirections, et vérifie ce que Lighthouse ne vérifie pas : `noindex` et
`nosnippet`, canonical, langue de la page, titres et descriptions uniques et de bonne longueur, un seul H1, hreflang
(codes, adresses absolues, page elle-même, x-default, accord avec le sitemap, réciprocité), JSON-LD (lecture, adresse
et langue, `areaServed`, fil d'Ariane), Open Graph, images (`alt`, dimensions), poids des pages, liens internes
(cassés, redirigés, absents du sitemap) et liens de `llms.txt`. Il sort avec le code 1 s'il trouve une erreur.

```sh
python3 -I apps/web/tools/seo.py https://evoly.me
python3 -I apps/web/tools/seo.py http://localhost:8080 --site https://evoly.me
```

La validation du JSON-LD par le validateur hors ligne d'Adobe est dans `apps/web/tools/html.mjs`. La comparaison des
montants affichés au fait de prix est un test du site (`apps/web/test_site.py`, classe `Prix`), et
`apps/web/tools/redirections.py` vérifie les anciennes adresses (un saut, 301 ou 308, cible en 200).

### Avant chaque envoi, une fois le nouveau site codé

1. Le contrôle SEO sur la construction locale.
2. html-validate sur toutes les pages construites, et le validateur d'Adobe (`apps/web/tools/html.mjs`).
3. Lighthouse (`apps/web/tools/lighthouse.mjs`) : adresses tirées du sitemap, audits SEO, Accessibilité et Bonnes
   pratiques exigés à 100 sur chaque page, Performances mesurées sur cinq gabarits en trois passages (médiane), mobile
   et ordinateur ; rapports écrits sur disque, jamais dans le stockage public temporaire de Lighthouse CI.
4. axe dans Playwright, sur le site vitrine et sur les pages publiques d'événements.

Deux pièges, réglés : un test sur `localhost` faisait échouer l'audit canonical de Lighthouse (92 au lieu de 100),
car la canonique mène à evoly.me ; l'aperçu pour Lighthouse se construit donc pour son adresse
(`build.py --apercu DOSSIER --site http://127.0.0.1:8081`). Et le générateur marche avec le Python 3.9 du Mac.

### Après chaque déploiement du porteur

- Unlighthouse sur le site entier, avec des budgets à 100 en SEO, Accessibilité et Bonnes pratiques et à 90 en
  Performances.
- L'API PageSpeed Insights sur cinq à dix adresses clés (avec une clé : l'accès anonyme répondait HTTP 429 le
  20 décembre 2026), puis l'API CrUX quand le trafic suffira.
- L'API d'inspection d'URL de la Search Console (2 000 adresses par jour) sur chaque adresse du sitemap : verdict
  PASS, canonical choisie par Google égale à la canonical déclarée, aucun résultat enrichi en erreur. Un export
  hebdomadaire des requêtes, pages, pays et positions sert de suivi de positions, gratuit et permis.
- IndexNow pour les adresses modifiées.
- À la main : le test des résultats enrichis de Google, l'audit de site de Bing Webmaster Tools, l'audit mensuel
  d'Ahrefs Webmaster Tools, et la version gratuite de Screaming Frog (500 adresses) avant la bascule.

### Versions à installer (règle des 14 jours)

Admissibles au 20 décembre 2026 : `@lhci/cli@0.16.1` (qui embarque Lighthouse 13.6.0), `lighthouse@13.7.0`,
`@unlighthouse/cli@0.20.0`, `html-validate@11.26.0`, `@adobe/structured-data-validator@1.7.1`,
`@axe-core/playwright@4.14.1`, `linkinator@8.1.0` et `robots-parser@3.1.2`. Lighthouse 13.8.0 (celui de PageSpeed
Insights) et `@lhci/cli@0.17.0` le deviennent le 23 décembre 2026. Installés le 22 décembre 2026, avec l'accord du
porteur, dans `apps/web/tools/package.json`, hors du workspace pnpm (dans `@evoly/web`, ils entreraient dans l'image
de production) : `lighthouse@13.7.0`, lancé un passage par processus (Lighthouse CI n'y ajoute rien, ses rapports
iraient aussi sur disque), `html-validate@11.26.0`, `@adobe/structured-data-validator@1.7.1` et
`@marbec/web-auto-extractor@2.2.1`, qui lit les données des pages pour lui ; toutes leurs dépendances publiées avant le
8 décembre 2026 (`npm install --before`), sans faille connue (`npm audit`) ni script d'installation. Mode d'emploi dans
`apps/web/README.md` (« Référencement »).

À écarter : les outils de suivi de positions qui interrogent Google (SerpBear et voisins, contraires à ses règles),
pa11y et vnu-jar (redondants avec axe et html-validate), les paquets abandonnés.

## Démarches du porteur

Six accès, dans cet ordre, guidés une étape à la fois. Aucune clé ne passe par la conversation : elles vont dans le
`.env`.

1. **Search Console** : propriété de domaine `evoly.me`, vérifiée par un enregistrement DNS TXT chez le registraire ;
   envoi de `https://evoly.me/sitemap.xml` ; réglage « Search generative AI » laissé actif. Elle couvre les 7 langues,
   `app.evoly.me` et les billetteries des organisateurs. Dès qu'elle est ouverte : demander l'indexation de l'accueil
   et des pages qui citent le prix (l'index garde l'ancien tarif).
2. **Bing Webmaster Tools** : connexion, puis « Importer » depuis la Search Console (vérification, sitemaps, audit de
   site, rapport AI Performance, clé IndexNow).
3. **Ahrefs Webmaster Tools** : compte gratuit vérifié par la Search Console (audit mensuel, liens entrants, mots clés
   réels).
4. **Projet Google Cloud** : activer les API PageSpeed Insights, Chrome UX Report et Search Console ; créer une clé
   limitée à PSI et CrUX, et un compte de service ajouté comme utilisateur de la Search Console.
5. **Keyword Planner**, dans le compte Google Ads déjà ouvert : volumes des mots clés de ce document, par pays et par
   langue.
6. Facultatif : relevés à la main sur google.be (en français et en néerlandais), .fr, .nl, .de et .ie, en navigation
   privée, sur les requêtes de la page guide.

## Décidé avec le porteur

Le 20 décembre 2026, le porteur accepte le plan du site et s'en remet aux recommandations de Claude pour les deux
points ouverts :

1. **Le lien de l'accueil vers la page guide**, avec la question pour ancre, dans la section « Questions fréquentes »
   de l'accueil validé : un ajout de texte, rien d'autre ne change.
2. **Quand une nouvelle organisation devient indexable.** Aujourd'hui, sa page et ses événements le sont dès la
   création ; Google conseille de garder en `noindex` le contenu des nouveaux utilisateurs tant qu'ils n'ont pas
   d'historique. Retenu : indexable dès que son compte Mollie est vérifié ou que son premier billet est émis.

Le même jour, pour les maquettes : un gabarit par type de page, le même cadre partout (barre du haut, pied, composants,
barre de création) et un contenu propre à chaque type, pensé pour la question du visiteur. Maquettes du 21 décembre
dans `UIUX/gabarits.html` (décisions dans `docs/DECISIONS.md`). Le porteur garde le guide pas à pas et les tarifs
« le 0 € » (les autres variantes sont dans `UIUX/archives`), avec sa règle pour tout le site : les frais de l'acheteur
et Mollie ne sont jamais mis en avant (voir « L'argument », plus haut). Les autres pages de chaque famille suivent le jour
même : vingt maquettes (`UIUX/page-*.html`), dont la page d'ensemble des comparatifs, Evoly ou HelloAsso, l'aide et
quatre pages par type d'événement en français (cercles et TD, souper d'ASBL, bal de rhéto, gala étudiant).

À vérifier aussi : le droit de la consommation belge et français sur le mot « gratuit » (la veille ne l'a pas
étudié) ; les positions réelles (les résultats observés venaient d'un moteur situé aux États-Unis) ; les volumes
(Keyword Planner).

## Le site actuel

Décision du porteur, le 20 décembre 2026 : on ne touche plus au site actuel, qui va disparaître ; tout l'effort va au
nouveau. Ce que le contrôle y a trouvé sert de leçon au nouveau site, dont la liste de contrôle couvre chaque point :
le lien hreflang « fr » des 54 pages (corrigé dans `apps/web/i18n.py`, gardé pour le nouveau site), des liens Markdown
dans `llms.txt`, un seul `areaServed` (les 13 pays), des meta descriptions d'accueil sous 160 signes, des titres « À
propos » complets et des titres sous 60 signes, l'Open Graph des pages légales et des `lastmod` vrais dans le sitemap.

## Sources

Le rapport complet en cite environ 150 ; les principales :

- Google, règles et documentation : [règles anti-spam](https://developers.google.com/search/docs/essentials/spam-policies),
  [versions localisées](https://developers.google.com/search/docs/specialty/international/localized-versions),
  [sites multirégionaux](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites),
  [changement d'adresses](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes),
  [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap),
  [Googlebot](https://developers.google.com/search/docs/crawling-indexing/googlebot),
  [JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics),
  [meta robots](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag),
  [titres](https://developers.google.com/search/docs/appearance/title-link),
  [extraits](https://developers.google.com/search/docs/appearance/snippet),
  [noms de site](https://developers.google.com/search/docs/appearance/site-names),
  [Event](https://developers.google.com/search/docs/appearance/structured-data/event),
  [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization),
  [applications](https://developers.google.com/search/docs/appearance/structured-data/software-app),
  [prévenir les abus](https://developers.google.com/search/docs/monitor-debug/prevent-abuse),
  [optimisation pour l'IA](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide),
  [outils tiers](https://developers.google.com/search/docs/fundamentals/third-party-seo),
  [mises à jour principales](https://developers.google.com/search/docs/appearance/core-updates),
  [journal de Search Central](https://developers.google.com/search/updates),
  [Search Status Dashboard](https://status.search.google.com/summary),
  [rapports d'IA de la Search Console](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights),
  [Core Web Vitals](https://web.dev/articles/vitals).
- Autres moteurs : [Bing, AI Performance](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/),
  [IndexNow](https://www.indexnow.org/faq), [robots d'OpenAI](https://developers.openai.com/api/docs/bots).
- Études : [Zyppy](https://signal.zyppy.com/p/winning-google),
  [SparkToro](https://sparktoro.com/blog/in-2026-less-than-one-third-of-google-searches-still-send-a-click/),
  [consignes des évaluateurs de décembre 2026](https://www.searchenginejournal.com/googles-quality-rater-guidelines-update-is-not-minor-as-claimed-4-changes-compared/601673/),
  [Ahrefs, hreflang](https://ahrefs.com/blog/hreflang-study),
  [Ahrefs, mentions de la marque](https://ahrefs.com/blog/ai-overview-brand-correlation/),
  [Ahrefs, llms.txt](https://ahrefs.com/blog/llmstxt-study/), [Ahrefs, Wise](https://ahrefs.com/blog/wise-seo-case-study),
  [directive Omnibus](https://www.mondaq.com/dodd-frank-consumer-protection-act/1189542/the-omnibus-directive-consumer-reviews).
- Concurrents : [Infomaniak](https://www.infomaniak.com/fr/billetterie/fonctionnement),
  [PassPass](https://pro.passpass.be/en/solutions/student-event-ticketing),
  [Billetto](https://go.billetto.com/en-gb/pricing), [Weezevent](https://weezevent.com/fr/).
- Outils : [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md),
  [Unlighthouse](https://unlighthouse.dev/integrations/ci),
  [API PageSpeed Insights](https://developers.google.com/speed/docs/insights/v5/get-started),
  [API CrUX](https://developer.chrome.com/docs/crux/api),
  [limites de la Search Console](https://developers.google.com/webmaster-tools/limits),
  [Ahrefs Webmaster Tools](https://ahrefs.com/webmaster-tools),
  [validateur d'Adobe](https://github.com/adobe/structured-data-validator).
