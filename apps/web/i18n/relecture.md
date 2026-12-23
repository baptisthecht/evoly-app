# Relecture des traductions

Les 6 autres langues du site ont été traduites par Claude le 22 décembre 2026, à partir des pages françaises. Avant la
mise en ligne, une personne dont c’est la langue relit chacune d’elles (`docs/SEO.md`). Comment faire :

- `i18n/source.json` donne chaque texte français, son identifiant et ses pages ; `i18n/<langue>.json` donne sa
  traduction. Une correction se fait dans `i18n/<langue>.json`, puis `python3 apps/web/test_site.py` la contrôle
  (mêmes balises, ponctuation de la langue, longueur du title et de la description, rien de français).
- Un même texte français a une seule traduction, partout où il paraît.
- Les exemples (noms, villes, associations) suivent `i18n/exemples.md` ; les prix, heures et grands nombres prennent
  seuls le format de la langue.

## Deuxième relecture, le 23 décembre 2026

Chaque langue a été relue une seconde fois par Claude, par un relecteur neuf qui n’avait pas vu la traduction se
faire : sens, fautes, ton, mots clés de `docs/SEO.md` et doutes ci-dessous. Ses corrections sûres sont faites (88 en
tout) ; ses propositions de style, non appliquées, sont dans `i18n/propositions.md`. Les doutes ci-dessous sont
gardés, sauf ceux que cette section dit changés. Son avis : les six langues sont publiables, ces corrections faites ;
une personne de la langue reste la meilleure juge du ton et des propositions.

- Anglais : 27 corrections, surtout des calques du français (« no longer gets in », « a code to copy », « in HTTPS »,
  « always still »), un accord (« Two minutes is enough ») et le H1 du guide, qui porte maintenant la recherche visée
  « sell event tickets online for free » ; plus d’ordinal dans « 1 December ». 34 propositions.
- Néerlandais : 15 corrections : « Britse pond », « dag zelf » sans article, « Een tarief voor iedereen » (le
  contraire du français), « je omgeving » devenu « je organisatoromgeving », et trois mots clés ajoutés (descriptions
  des fonctionnalités et des associations, title des comparatifs). 11 propositions.
- Allemand : 9 corrections : « Was zahlt der Käufer? » devenu « Was sieht der Käufer? » (le sens du français),
  « Was erlebt der Käufer? », l’accord donné à la réception des nouvelles, une virgule, une majuscule. 12
  propositions.
- Espagnol : 10 corrections : le même titre (« ¿Qué precio ve el comprador? »), « comprador » plutôt que « cliente »,
  « funciones de pago », un subjonctif, « Tarifa reducida » comme dans les exemples. 10 propositions.
- Italien : 9 corrections : le même titre (« Che prezzo vede l’acquirente? »), l’accord de « resta da completare »,
  « è stato creato », « carta di credito », « menzione di Evoly », « Scansiona il successivo ». 8 propositions.
- Portugais : 18 corrections : le même titre (« Que preço vê o comprador? »), « 1 de dezembro » sans ordinal, « área
  de organizador » partout, des accords, des sujets ambigus, « no próprio site » (celui de Billetweb). Le title de
  l’accueil est gardé : il porte l’expression de tête, « vender bilhetes online ». 18 propositions.

Les points ci-dessous sont ceux dont les traducteurs ont douté ; l’identifiant permet de retrouver chaque texte.

## Partout

- Certains titres, boutons et noms d’exemple sont plus courts que la traduction mot à mot, pour tenir sur une ligne
  comme en français (par exemple « And promo codes? », « Núcleo de Direito ») : une autre
  formulation garde à peu près la même longueur, et `python3 apps/web/build.py --apercu DOSSIER` montre le résultat.
- Les citations des concurrents (pages Eventbrite, Weezevent, Billetweb et Comparatifs) sont traduites du français, pas
  reprises de leurs sites dans la langue : les remplacer par leur texte officiel s’il existe.
- Une seule traduction pour deux emplois : « Jour J » (onglet de l’accueil, nom de palier, rappel J-0), « Tarifs »
  (lien du menu et étiquette au-dessus des tarifs) et « Billetterie » (onglet de l’accueil et rôle d’une personne de
  l’équipe, nommé autrement dans l’application).
- « 1<sup>er</sup> décembre » (`5c118c432f`) : la balise reste, vide, là où la langue n’a pas d’exposant.
- Référencement (`docs/SEO.md`) : le title d’un comparatif commence par la recherche visée (« Eventbrite
  alternative », « Eventbrite-Alternative », « Eventbrite-alternatief », avec le trait d’union des noms propres en
  néerlandais, « Alternativa a Eventbrite »), et la description des pages de fonction, des comparatifs et de l’aide
  finit par le prix (« No subscription, no commission » et ses équivalents) : garder l’un et l’autre en les relisant.

## Anglais (Irlande)

- `1927eaffab` : le grand titre « Your ticket shop, in 2 minutes. ».
- `44a828e2f6` : le title de Prices évite « no fees », puisque l’acheteur paie des frais de service.
- J-7, J-1 et Jour J : « 7 days before », « Day before », « On the day » (aussi le nom d’un palier).
- `c2397a940d` : « Charity, non-profit » pour « ASBL, association loi 1901 ».
- Les places du plan de salle sont « Available » sur le site ; l’application dit « Free », ambigu à côté d’un prix.
- `e074b4518a` : « Only 8 spots left », comme l’application, alors que le reste du site dit « places ».
- Le title du comparatif Eventbrite : « Eventbrite alternative: Evoly or Eventbrite? ».
- `915e818c2e` « Ticket type », `37899f2d9d` « Bank card », `c7119c1239` « Optional extras », `8913a42564` « Resale,
  fraud-free. », `8837f88dec` « Current ».

## Néerlandais (Flandre)

- `770b98ea7a` : le title « Ticket QR-code scanner zonder app » suit l’ordre du mot clé.
- « zaalkit » (kit de salle) est un mot créé : l’application n’en a pas.
- `4d326a772e` « Juridische documenten » (Informations légales), pour ne pas reprendre « Juridische informatie ».
- `f20030cf32` « Ontdekking door het publiek » : sens du critère à confirmer.
- « JavaScript-gebeurtenissen » vient de l’application ; un développeur dirait « JavaScript-events ».
- « Verwittig mij » (bouton et titre, comme l’application) est flamand ; `849031e0a1` « Op de wachtlijst » est bref.
- « comité » est gardé partout ; « bestuur » est plus courant aux Pays-Bas.
- `4ea42d32ca` : « ticketverkoopsysteem » en un mot, alors que le mot clé cherché est « ticketverkoop systeem ».
- « zonder creditcard » (l’application dit « bankkaart ») ; `9afd030282` « Mijn evenement aanmaken » est plus long
  que le français.
- `f6217d11de` : « par paliers » devient « in stappen » dans le titre, « prijsniveau » partout ailleurs.

## Allemand (Allemagne)

- « Inhaber » (l’application) est gardé pour Julia Wagner ; « Inhaberin » serait plus naturel.
- `5725a19924` « Technik » (régie), « Saal-Kit » (kit de salle), « Vorstand » (comité) où une association étudiante
  dirait peut-être « Team ».
- `32c36b97af` « Lesbare Tickets » (« Les billets lus ») : sens à confirmer.
- `a8d2eed373` « Frame » (le cadre intégré) ; `f0c0ff3ef8`, title raccourci pour tenir en 60 signes.
- `b249c7fb3e` « Index der Sitemap » ; `a22423d2df` « Zentrale Datenbank der Unternehmen (ZDU) » pour la BCE.
- `4011952267` « ohne sich einzuloggen », pour ne pas confondre avec « abmelden ».
- Le rappel J-0 dit « Tag X », le reste du site « Veranstaltungstag ».
- `25920814c3` « Verkaufsstart am … » plutôt que « Vorverkauf ab … » (l’application), qu’on confondrait avec le tarif.
- Les registraires sont ceux du public germanophone (IONOS, Strato…), l’application cite OVH, Gandi…
- `4ea42d32ca` : le title de Funktionen ajoute le mot clé, absent du français.

## Espagnol (Espagne)

- « marketplace » pour « place de marché » ; « mercado online » serait possible.
- Le kit de salle dit « Asiento », comme l’application ; le reste de la page dit « plaza ».
- `5725a19924` « cabina técnica » (régie) ; `a22423d2df` « empresa titular » et la BCE nommée en français, suivie de
  « registro belga de empresas ».
- `2ee2e7fcb5` « Día D » ; dans les phrases, « el día del evento ».
- `490d7f29a3` et `591e678306` : pas d’article devant le nom de l’événement, que le visiteur peut remplacer.
- `bdb450bf5d` « Propietario » pour une femme et `c5e3c29f88` « Listo » (l’application dit « Lista ») ; le site dit
  « correo » où l’application dit « e-mail ».
- `1927eaffab` « Tu venta de entradas, en 2 minutos. », `e63973beb6` « autogestionada », `cc47111ae6` « pagan como
  en casa », `83cce017dc` « desplázate para verlos », « Hola, Lucía: ».

## Italien (Italie)

- `c452f334b9` « Giorno dell’evento » (l’onglet) est long ; « Giorno X » ailleurs.
- `da85cab12d` : « Vendi biglietti online » ajouté en tête du chapeau, pour le mot clé.
- « Tariffe » au menu, alors que l’adresse de la page est `/it/prezzi/`.
- « overbooking » pour « survente » ; « Esaurito » au masculin sur la page de vente, au féminin pour les paliers.
- `9e88b37524` « mappa della sala » ; `770b98ea7a` commence par « Controllo accessi », comme l’adresse.
- « riscatta » (retiré au bar), `d72ff090f7` « follower » (abonnés : « abbonati » s’il s’agit d’abonnés de saison).
- `4eff549b00` « Vuoi un giorno X semplice. », « white paper », « gestore » (éditeur du site), la BCE en « Banca-Carrefour
  delle Imprese ».
- `213e1f1506` « carta di pagamento » (l’application), « carta di credito » ailleurs.

## Portugais (Portugal)

- `bdb450bf5d` « Proprietária » (l’application dit « Proprietário ») ; `c5e3c29f88` « Pronta ».
- La description de Funcionalidades dit « funções », pour tenir en 160 signes.
- « Jour J » devient « Dia do evento » ou « Dia D » selon l’endroit.
- Le corps du texte dit « código QR », comme l’application ; le title et la description du scanner gardent « QR code »,
  le mot clé.
- Les concurrents sont au masculin (« o Eventbrite ») ; `d0d34f46e4`, title reformulé avec le mot clé en tête.
- « marketplace », « livro branco », « quadro incorporado » (le cadre intégré) ; Bancontact reste dans la liste des
  moyens de paiement.

## La création rapide (`/start/`)

Traduite par Claude le 22 décembre 2026 (lot 11), avec les mots de l’application (« Connect Mollie », « On sale
soon », « Draft »…). Points à relire :

- Une phrase reçoit un nombre (« Il reste ${NOMBRES[…]} avant de le publier ») : elle est tournée pour accepter « un
  détail » comme « trois détails » (`102137c517`, `d0d617a6e3`) : « Just one detail left », « Noch eine Angabe vor
  der Veröffentlichung », « Para publicarlo, falta completar un detalle », « Per pubblicarlo, devi ancora completare un
  dettaglio », « Para o publicar, falta completar um detalhe ».
- « Bon retour » sans genre en italien et en portugais (« Ciao di nuovo », « Olá de novo ») ; « Hola de nuevo » en
  espagnol.
- « En ligne » (un événement publié) : « Live » en anglais, « Online » ailleurs, « En línea » en espagnol.
- « Légende » (le texte à coller sous une publication) : « caption », « bijschrift », « Text » en allemand
  (`a74eb110e9`), « texto » en espagnol, « didascalia », « legenda ».
- « Votre espace » : « your dashboard », « je organisatoromgeving », « Ihr Bereich », « tu panel », « la tua area »,
  « a sua área ».
- « À choisir », « À fixer » : « to be set », « te kiezen » ou « te bepalen », « offen », « por elegir » ou « por
  fijar », « da scegliere » ou « da fissare », « por escolher » ou « por definir ».

Après la publication (lot 12, le même jour), les noms d’Instagram sont à vérifier dans l’application de chaque langue :

- « Story Instagram » (`990e41008b`) : « Instagram story », « Instagram-story », « Instagram-Story », « Historia de
  Instagram », « Storia Instagram », « Story do Instagram ».
- L’autocollant « Lien » (`8648c91bb2`) : « sticker » partout, « autocolante » en portugais, et le nom du bouton
  (« Link », « Enlace » en espagnol).
- « places » d’un événement gratuit (`5c7f3694b4`, `8d79f0c231`) : « spots » en anglais, plutôt que « seats » (pas
  forcément assis) ; « affiches » (`6dbeca3678`) : « posters », « affiches », « Plakaten », « carteles »,
  « locandine », « cartazes ».
