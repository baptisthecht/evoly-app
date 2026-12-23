# Propositions de la deuxième relecture

Le 23 décembre 2026, chaque langue du site a été relue par Claude, par un relecteur neuf qui n’avait pas vu la
traduction se faire (`i18n/relecture.md`, « Deuxième relecture »). Ses corrections sûres sont faites. Restent ici ses
propositions de style, non appliquées : à trancher par une personne de la langue. Pour chacune : l’identifiant du
texte (`i18n/source.json`), la traduction proposée, puis la raison.

## Anglais (Irlande)

- `af16ac4fbe` : « Start selling your tickets tonight. » (« from tonight » se comprend mais sonne traduit).
- `152ad79874` : `<span data-o="pDate">Saturday 9 January 2027</span>, <span data-o="pPrix">tickets €22</span>` (Forme
  habituelle d’une fiche d’événement (« tickets €22 ») ; à changer avec 8925261b1f).
- `8925261b1f` : `tickets ` (Même forme que 152ad79874, espace finale gardée).
- `1a4a84988b` :
  `Each ticket arrives by <span class="h-nw"><span class="sx-nw">email</span></span> as a PDF, and can be added to Apple Wallet or Google Wallet. Time or venue changed? In the Wallet, it updates itself.`
  (« s’ajoute à » : le billet s’ajoute au Wallet, il n’y va pas tout seul).
- `a161b34c37` : « When a place frees up, the first person on the list is notified. » (« notified » est le mot attendu
  pour une liste d’attente ; « told » est familier).
- `f9de09aeda` : « A place frees up: the first person on the list is notified. » (« notified » est le mot attendu pour
  une liste d’attente ; « told » est familier).
- `9358cfd631` : « People on the list are notified in order. » (« notified » est le mot attendu pour une liste d’attente
  ; « told » est familier).
- `5b0edfc207` : « Your members, with roles you define. » (« put together » sonne approximatif pour des rôles composés à
  la carte).
- `bedb30853c` : « In the visitor’s language (one of Evoly’s 7). » (« among Evoly’s 7 » calque « parmi les 7 »).
- `ee87aa63b2` : « That of the page hosting the ticket shop, or the one set in the code, from Evoly’s 7 languages. » («
  among » calque « parmi » ; « from » dit le choix dans la liste).
- `c464a4360f` : « In the language of the page hosting it, or the one you set in the code, from Evoly’s 7 languages:
  French, English, Dutch, German, Spanish, Italian and Portuguese. » (« among » calque « parmi » ; « from » dit le choix
  dans la liste).
- `5fae894ed0` :
  `Invite members by <span class="sx-nw">email</span>, each with their own role: event management, box office, entry control or read-only. Without access to finances, amounts stay hidden. When the committee changes, ownership can be transferred.`
  (« is transferred » laisse croire à un transfert automatique).
- `4265532697` : « The step-by-step guide, from creating the event to the first ticket sold. » (« from the event » se
  lit comme le jour de l’événement, qui vient après la première vente).
- `074965a841` : « The step-by-step guide, from creating the event to opening sales. » (« from the event » se lit comme
  le jour de l’événement).
- `8ba6c5287f` : « Demand at a glance » (« in plain sight » évoque surtout « hidden in plain sight »).
- `e2b796c0e0` : « The price of a tier with sales » (« has sold » sans complément est ambigu).
- `592f8da6f2` : « Try it: change the colour, remove the logo or the Evoly mention, switch to your domain. The four
  formats update with each setting. » (Calque de « suivent chaque réglage »).
- `a977e9182e` : « On each colour, the text switches to white or black, chosen automatically, and the sales page preview
  updates with each setting. » (Calque de « suit chaque réglage »).
- `f3faa4e2ad` : « Directly in the organisation’s Mollie account, which you create or connect from Evoly. Depending on
  that account’s settings, the money is then transferred to the organisation’s bank account, and you track the balance
  and payouts from Evoly. A free event is published without this account. » (« track » plus naturel que « follow » pour
  un solde (l’application dit « track your sales »)).
- `d7a45a2a78` : « You track entries live » (« track » plus naturel que « follow » pour un suivi en direct).
- `057d06d746` : « Yes. Create a link per entrance or per person: each scan keeps its entrance, and you track who has
  checked in by entrance and by ticket type, live. » (« track » plus naturel que « follow » pour un suivi en direct).
- `a702fb67fe` : « Can I track my sales live? » (L’application dit « track your sales »).
- `d966e40a83` : « How your buyers pay, where the money goes, and what you can track live. » (« track » plus naturel que
  « follow » pour un suivi en direct).
- `5378fb363f` : « 36 available · 2 held · 20 sold · 2 blocked » (La légende du même plan dit « Available » (choix de
  relecture.md) ; l’application dit pourtant « free »).
- `4e6cf930cc` : « Your dashboard counts the available, held, sold and blocked seats of each plan. » (Comme la légende «
  Available » du plan ; « free seats » peut se lire « places gratuites »).
- `595a9e9ca2` : « The buyer chooses: they take row C, seats 5 and 6, on the plan. In your dashboard: 36 seats
  available, 2 held, 20 sold and 2 blocked. » (Comme la légende « Available » du plan).
- `dd7c9a13b8` : « Evoly assigns: after payment, the tickets show row C, seats 3 and 4. In your dashboard: 36 seats
  available, 22 sold and 2 blocked. » (Comme la légende « Available » du plan).
- `ec9278fbe0` : « Example plan for the Lantern Ball: Front rows category, rows A and B, linked to the €22 ticket type;
  Hall category, rows C to F, linked to the €18 ticket type; row C has 10 seats numbered 1 to 10; the buyer chooses their
  seats; 36 seats available, 2 held, 20 sold and 2 blocked. » (Comme la légende « Available » du plan).
- `fa306ce973` : « Yes, except what has already been sold: add rows, renumber or block available seats. A sold seat
  keeps its number, and a row that contains sold seats can’t be deleted. » (« free seats » peut se lire « places
  gratuites » ; « Available » comme la légende du plan).
- `54236a07a5` : « From your plan, with nothing to retype, the venue kit prints labels to stick on the chairs and a
  setup guide for your team. » (Ordre des mots calqué du français : le complément sépare le verbe de son objet).
- `4f655872e1` : « Demo with sample data: the code for your own event is on its Distribution page, under “On your
  website”. » (« your code, with your event » calque le français).
- `e563803c40` : « The page goes live straight away and can be shared. Its tickets show “on sale soon” until you connect
  Mollie, in the next step. » (« right after » en fin de phrase reste en l’air).
- `6dbeca3678` : `Print it on your posters: it opens <b data-o="url"></b>.` (« To print on your posters » calque « À
  imprimer » ; « posters » gardé).
- `77db4d94ac` : « The name appears on the page and on the tickets. For example: Law Students’ Society. » (« It » n’a
  pas d’antécédent clair sous « Who is organising? »).

## Néerlandais (Flandre)

- `42a74fdb7f` : « In dit tempo een week voor het evenement. Denk eraan de wachtlijst te openen. » (Le français dit «
  ouvrir la liste d'attente » ; « Denk aan de wachtlijst » perd l'action).
- `4c04e5cfa6` : `ontvangers die allemaal je <span class="sx-nw">e-mails</span> willen ontvangen` (« akkoord met je
  e-mails » peut se lire « d'accord avec le contenu » ; reprend la formule de l'aide (« die je e-mails willen ontvangen
  »)).
- `81a6f01b21` : « ${nombre(n)} ontvangers die allemaal je e-mails willen ontvangen. Onderwerp: ${s} » (Même tournure
  que 4c04e5cfa6, à garder identique).
- `47bdcc832e` :
  `Stel in hoe vaak de code gebruikt mag worden, in totaal en per <span class="sx-nw">e-mailadres</span>. Elk gebruik telt bij de betaling, zonder ooit de limiet te overschrijden.`
  (« een maximum aantal keer gebruik » est lourd ; formule de l'aide (f02964906c)).
- `64cde69e3d` : « Ja, op een subdomein van je website, bijvoorbeeld tickets.rechtenkring.be. Maak bij je
  domeinregistrar het CNAME-record aan dat Evoly je toont: zodra de DNS gecontroleerd is, wordt het SSL-certificaat
  automatisch uitgegeven en daarna vanzelf vernieuwd. Een organisatie kan tot 10 domeinen koppelen. » (« zonder jou
  vernieuwd » calque « sans vous » et sonne « en ton absence »).
- `04423cffd0` : « De plaatsingsgids bevat het plan, het aantal stoelen per rij en de routekaart, met rij- en
  zoneborden. Zonder de naam van het evenement, de standaardinstelling, zijn de etiketten herbruikbaar van het ene
  evenement naar het andere. » (« van het ene … naar het andere » est la tournure idiomatique pour un réemploi).
- `e7a603fafd` : « Met de scanner van Evoly, die in de browser van de telefoon opent, zonder app. Hij leest de QR-code
  van het ticket en reageert meteen, in kleur, met een geluid en een trilling. Een onleesbare code? Het team voert de
  korte code van het ticket in, of zoekt de bezoeker op naam of e-mail. » (Un scanner « reageert » ; « antwoordt in kleur
  » calque « répond en couleur »).
- `4c18e1f613` : « De resultaten, je bezoekers en de volgende editie. » (« balans » pour « bilan » sonne comptable
  (bilan financier) ; l'application dit « Overzicht » pour « Bilan »).
- `3341899e25` : « Waar zie je de verkoopresultaten? » (Même remarque que 4c18e1f613 sur « balans »).
- `3a685d7ef6` : `Voor je publiceert: <span data-reste-n>drie details</span>` (Un titre sans verbe après une subordonnée
  se lie par deux-points en néerlandais ; la virgule calque le français).
- `e563803c40` : « De pagina is meteen zichtbaar en kan gedeeld worden. De tickets staan op ‘binnenkort te koop’ tot je
  meteen daarna Mollie koppelt. » (« meteen daarna » rejeté en fin de phrase reste en suspens ; même sens, rien d'ajouté
  sur Mollie).

## Allemand (Allemagne)

- `8913a42564` : `Weiterverkauf, <span class="hl">ohne Betrug</span>.` (Le français dit « sans fraude » ; «
  Weiterverkauf ohne Betrug » ailleurs sur le site (a3b9ad9774) ; même longueur que le français).
- `e6336321b1` : « In Ihren Farben, ohne Evoly-Hinweis » (Le reste du site dit « Evoly-Hinweis » ou « Hinweis auf Evoly
  » ; « Erwähnung » est juste mais isolé).
- `08741ca1a1` : `<span class="hl">Kostenloser</span> Online-Ticketverkauf für Ihren Verein.` (Référencement : rapproche
  le H1 de « online ticketverkauf für vereine » (docs/SEO.md)).
- `295151fe90` : « Hilfe: Tickets online verkaufen, was beachten? | Evoly » (Référencement : la recherche visée par
  l’aide (« tickets online verkaufen was beachten », docs/SEO.md) est absente du title ; 54 signes ; à peser contre
  l’accueil, qui vise « tickets online verkaufen »).
- `cc16ef72fa` :
  `Von der Anmeldung bis zur veröffentlichten Seite. Den ganzen Ablauf zeigt die <a class="link" href="/creer-une-billetterie-gratuite/">Anleitung, um Tickets online zu verkaufen</a>.`
  (« bis zur Seite online » n’est pas une tournure allemande).
- `abbb991c2c` : « Nein. Die Zahlung erfolgt immer auf derselben sicheren Zahlungsseite, unabhängig von der Adresse
  Ihres Ticketverkaufs: Es muss keine Domain angemeldet werden, nicht einmal für Apple Pay. » (Ordre des mots plus
  naturel).
- `f0e1bcb9c6` : « Ja. Stellen Sie den Tarif auf „nur mit Code“ und geben Sie den Code dann an die betreffenden
  Personen: Er schaltet den Tarif auf der Verkaufsseite frei. Eine Veranstaltung kann auch nicht gelistet bleiben oder
  privat mit Zugangscode. » (« den Tarif Codes vorbehalten » est lourd ; même tournure que l’aide (178c1420d8) et que
  l’application (« nur mit Code »)).
- `8473fb5b52` : « Ein kostenloses Konto, ohne Passwort und ohne Kreditkarte. » (Le reste du site promet « ohne
  Kreditkarte », la tournure courante ; l’application dit « ohne Bankkarte » (auth.registerIntro) et pourrait suivre).
- `84b1c68ee7` :
  `Kostenlos, ohne Passwort und ohne Kreditkarte. <span data-o="nom">Lichterball</span> wird darin gespeichert.` (Comme
  8473fb5b52).
- `e431c7880d` : « Ein Passkey meldet Sie mit einem Blick oder per Fingerabdruck an, auf diesem Gerät. Der Code per » («
  per Finger » est inhabituel ; l’application dit « Fingerabdruck » (passkeys.intro)).
- `ad27558425` : « Die künftigen Daten und das Kontingent » (En tête de cellule, « Ihre » se lit « vos » (« vos données
  futures ») ; il s’agit des dates et du quota du palier).
- `f98a5f31d5` : « Name, Preis, Daten und Kontingent. » (En tête de cellule, « Ihr Name » se lit « votre nom » ; sans
  possessifs, plus de doute).

## Espagnol (Espagne)

- `43e8761aee` : « Nada extra: los tramos y los códigos promocionales forman parte de Evoly, sin complementos que
  comprar, ni suscripción ni comisión. » (En réponse à « ¿Cuánto cuestan…? », « Nada más » se lit aussi « c’est tout » ;
  « Nada extra » dit « rien de plus »).
- `73f4683bb8` : « La preventa abre el sábado a las 10:00. Reserva antes que nadie. » (Une seule prévente annoncée : le
  singulier est plus naturel en espagnol).
- `1f00ceda9b` : `Venta de entradas <span class="hl">con tus colores</span> y en tu dominio.` (« En tu dirección » peut
  se lire comme une adresse postale ; le title de la page dit déjà « dominio »).
- `87455cbcbe` : « Tu logo y tus colores en la página de venta, los correos, las entradas y los pases de Wallet, en tu
  dominio. Sin suscripción ni comisión. » (Même raison que le titre : « dirección » seul peut se lire comme une adresse
  postale ; le title dit « dominio »).
- `449a4ec6a4` : « Sí. Al abrirse, descarga la lista de entradas del evento: así que abre el enlace la primera vez con
  cobertura. Después, valida las entradas en el móvil y envía los accesos en cuanto vuelve la conexión. Si dos móviles
  han escaneado la misma entrada sin conexión, el primer escaneo prevalece y los siguientes pasan a «Ya escaneada». » («
  Una primera vez » est calqué du français ; « la primera vez » est la tournure naturelle).
- `e2b796c0e0` : « El precio de un tramo con ventas » (Un tramo ne « vend » pas ; la FAQ dit déjà « en cuanto tiene
  ventas »).
- `40b73fc9fb` : « Tus asistentes revenden su entrada al precio pagado o menos, en tu página o con un enlace; puedes
  desactivar la reventa para un evento o una tarifa. » (« la » renvoie grammaticalement à « su entrada » ; nommer la
  revente lève l’ambiguïté).
- `04a754b218` : « Venta abierta: en cada tarifa se elige la cantidad. Preventa: 64 entradas vendidas de 120. » (« Se
  elige por cantidad » est peu naturel ; on choisit la quantité de chaque tarif).
- `c40fe3df61` : « Tus entradas son gratis: no necesitas Mollie. Las reservas se abren en cuanto publiques. » (La
  publication est à venir : le subjonctif est plus juste, comme « en cuanto guardes » sur la même page).
- `e431c7880d` : « Una llave de acceso te permite iniciar sesión con una mirada o con el dedo, en este dispositivo. El
  código por » (Partout ailleurs, se connecter est « iniciar sesión » (application comprise) ; « te conecta » est flou).

## Italien (Italie)

- `4267c0616f` : « Come creare una biglietteria online gratis? | Evoly » (Le title perd le « Comment créer » du français
  et du H1 ; la recherche visée reste entière (51 signes)).
- `10f9f10511` :
  `Ricevi questa <span class="sx-nw">e-mail</span> perché hai accettato di ricevere le nostre novità. <u>Disiscriviti con un clic</u>`
  (Plus naturel dans un pied d’e-mail ; « accettare le novità » est le terme de l’application, donc juste mais un peu
  sec).
- `7e2a6ed236` : « Sì, al massimo al prezzo pagato, sulla tua pagina di vendita o tramite un link. Il vecchio biglietto
  viene disattivato e non passa più all’ingresso, l’acquirente ne riceve uno nuovo a suo nome e il venditore viene
  rimborsato automaticamente, al netto dei costi bancari. Puoi disattivare la rivendita per un evento o una tariffa. » («
  o a meno » est familier ; l’application dit « al massimo al prezzo pagato ». Même remplacement dans 2b1ec8cb3e,
  86dbe01593, 40b73fc9fb, c4564e144a, 7b7e05a9f6, 1f8fe7c681, et « Al massimo al prezzo pagato » en tête de c6a53ca4f4).
- `ca46059bad` : « L’assistente arriva nella tua area: chiedigli un dato o affidagli un compito, come a un collega.
  Risponde con le tue vendite, i tuoi ingressi e le tue campagne, e non cambia nulla senza il tuo consenso. » (« chiedere
  un’attività » se dit mal ; on « affida un compito »).
- `ba442750aa` : `<span class="sx-nw">Si possono</span> riutilizzare le fasce per l’evento successivo?` (« riprendere »
  peut se lire « reprendre/récupérer » ; « riutilizzare » est le sens voulu (la réponse parle de dupliquer)).
- `b88aaa1876` : `Quale confronto <span class="hl">leggere</span>?` (Le titre perd « lire » ; cette forme a la longueur
  du français et garde la mise en valeur sur le verbe).
- `41cb286783` : « Il link è stato copiato. » (Forme plus naturelle pour l’annonce d’une action faite).
- `8bbfac51bc` : « La didascalia è stata copiata. » (Même remarque que 41cb286783).

## Portugais (Portugal)

- `c60f0aeeba` : `Plataforma de venda de bilhetes online 100&nbsp;% grátis | Evoly` (Le mot clé du title de l’accueil
  (SEO.md : « plataforma de venda de bilhetes (online) ») manquait ; « vender bilhetes online » reste dans la description
  et vise le guide (H1 et title), qui ne fait plus concurrence à l’accueil. Non appliqué : docs/SEO.md fait de « vender
  bilhetes online » l'expression de tête de l'accueil ; le title actuel la porte en premier).
- `4267c0616f` : « Como vender bilhetes online grátis? | Evoly » (Suit la question du français et ajoute « como vender
  bilhetes online » (SEO.md, guide), en gardant « vender bilhetes online »).
- `759fd75f91` : `<i class="state-pt"></i>Acima do ritmo` (« À frente do ritmo » est un calque ; « Acima do ritmo » est
  plus naturel (à reporter alors dans l’aria-label 499ab5f61f)).
- `cb9a7097b6` : « Escolha quando a bilheteira abre e fecha, para todo o evento ou para uma só tarifa. Os lugares ficam
  reservados para o comprador durante o pagamento, sem venda em excesso possível, e uma lista de espera entra em ação
  quando uma tarifa esgota. » (« assumir » sans complément calque « prendre le relais »).
- `43c023782d` : « Programe a abertura, e a lista de espera entra em ação quando esgotar. » (« assumir » sans complément
  calque « prendre le relais »).
- `d393b8fd0d` : « Aplica-se o primeiro escalão em curso e não esgotado; sem escalão em curso, é o preço base. A Evoly
  assinala-lhe os intervalos e as sobreposições de datas. » (« falhas » se lit aussi « erreurs » ; « intervalos » dit le
  trou entre deux dates).
- `bd08aa3374` : « A Evoly assinala-o no ecrã da tarifa: durante a sobreposição, aplica-se o primeiro escalão da lista.
  Um intervalo entre dois escalões também é assinalado: durante esse período, aplica-se o preço base. » (« falha » se lit
  aussi « erreur » ; « intervalo » dit le trou entre deux dates).
- `a7ed45e320` : « Os lembretes automáticos são enviados antes e depois do evento, com as cores da sua organização. Pode
  escolher quais são enviados. » (« Escolhe » se lit aussi comme un impératif familier (tu) ; le site vouvoie).
- `4194fc0c1b` : « O que vê o comprador? » (« comprador » pour « acheteur », comme dans la suite de la section
  (b1dc8bd0fa) et partout ailleurs).
- `c5d5a4e5be` : « O preço sobe numa data ou depois de um certo número de bilhetes. » (Plus naturel avec « certo »).
- `da237cbccb` : « Pré-venda, normal, dia do evento: o preço sobe sozinho, numa data ou depois de um certo número de
  bilhetes. » (Plus naturel avec « certo »).
- `01f83e79b6` : « Programe uma pré-venda, uma tarifa normal e uma tarifa para o dia do evento: a Evoly passa de um
  preço para o outro na data escolhida ou depois de um certo número de bilhetes vendidos. A página de venda mostra o
  preço do momento e anuncia o próximo escalão. » (Plus naturel avec « certo »).
- `7e2a6ed236` : « Sim, ao preço pago ou menos, na sua página de venda ou através de um link. O bilhete antigo é
  desativado e deixa de passar à entrada, o comprador recebe um novo em seu nome e o vendedor é reembolsado
  automaticamente, deduzidas as taxas bancárias. Pode desativar a revenda para um evento ou uma tarifa. » (Même formule
  que les sept autres textes sur la revente (« ou menos »)).
- `2b1ec8cb3e` : « Um participante que já não pode ir volta a pôr o seu lugar à venda, ao preço pago ou menos. O novo
  comprador recebe um bilhete em seu nome, e o antigo deixa de passar à entrada. » (Même formule que les sept autres
  textes sur la revente (« ou menos »)).
- `68945be6ad` : « O preço pode ser alterado depois; outras tarifas acrescentam-se na sua área. » (« altera-se depois »
  peut se lire « le prix change plus tard, tout seul »).
- `3d075fc533` : « Escolha na lista: a cidade e o mapa vêm incluídos. » (« ele » n’a pas d’antécédent (« lista » est
  féminin)).
- `ac0882f850` :
  `A tabela de preços pública do Billetweb não diz quem paga a comissão, se o comprador ou o <span class="sx-nw">organizador<a class="cm-src" href="#source-2"><span class="sr-only">fonte </span>2</a></span>: escrevemo-lo tal como está, sem adivinhar.`
  (« A sua » se lit « votre » sur ce site ; il s’agit de Billetweb).
- `f02964906c` : « No separador Códigos promocionais do evento: um desconto em percentagem, um montante fixo por bilhete
  ou a entrada gratuita, em todas as tarifas ou só em algumas. Define as datas de validade e o número de utilizações, no
  total e por endereço de e-mail. » (« gratuitidade » est rare ; « a entrada gratuita », comme dans 19c280891c et
  d4abc7f5ca).
