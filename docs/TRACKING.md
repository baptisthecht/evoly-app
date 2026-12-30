# Traçage : mesure d'audience, parcours des organisateurs, Google Ads et source des inscriptions

Sans accord, rien n'est déposé sur l'appareil : seulement les cookies nécessaires et une mesure d'audience sans cookie
(PostHog). Avec l'accord « Mesure d'audience », la mesure complète ; avec l'accord « Publicité », Google Ads, qui mesure les
inscriptions venues des annonces ; la personnalisation des annonces reste toujours refusée (`ad_personalization`). Un geste
suffit pour refuser comme pour accepter, et le choix se change à tout moment (« Gérer les cookies »). **Jamais** de
traçage sur les billetteries des organisateurs, la billetterie intégrée (`/integre`), le scanner, le back-office, les
pages des acheteurs (espace participant, liste d'attente, alerte, désinscription, ambassadeur) ni les liens à jeton
(invitation, nouveau mot de passe, rappel de la création rapide, arrêt des rappels) : les acheteurs de billets ne sont pas suivis (RG-RGPD-04).

## Ce qui est mesuré

| Où                                   | Quoi                                                                                                                                                                                                     | Outil                            |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Application, sans accord             | Pages vues, clics, cartes de clics, vitesse des pages ; visiteurs du jour comptés par une empreinte que PostHog calcule (adresse IP, navigateur, sel changé chaque jour) ; ni compte reconnu, ni session | PostHog, mode sans cookie        |
| Application, avec accord             | En plus : identifiant gardé (cookie sur tout evoly.me), compte et organisation reconnus, sessions rejouées                                                                                               | PostHog, Google Analytics 4      |
| Serveur, pour tout le monde          | Étapes du parcours d'un organisateur, sous l'identifiant interne du compte (RG-RGPD-05), voir plus bas ; rien pour un compte de test (RG-RGPD-07)                                                        | PostHog, API de capture          |
| Site vitrine (evoly.me)              | Comme l'application, sans puis avec accord (sans compte à reconnaître) ; clics vers la création (`sign_up_start` : un lien ou la barre de création), avec accord                                         | PostHog, Google Analytics 4      |
| Application et création rapide       | Inscription confirmée (`sign_up`), organisation créée (`organization_created`), avec accord                                                                                                              | Google Analytics 4 et Google Ads |
| Base de données (aucun cookie tiers) | Source de la première visite de chaque organisation : campagne, site d'origine, identifiant de clic                                                                                                      | `Organization.acquisition`       |
| Administration › Acquisition         | Par source et campagne : organisations, publication, première vente ; sans les comptes de test (RG-RGPD-07)                                                                                              | `/admin/acquisition`             |
| Export pour Google Ads               | Conversions hors ligne « Organisation créée » et « Premier billet vendu » ; sans les comptes de test (RG-RGPD-07)                                                                                        | `/admin/acquisition/export`      |

Étapes envoyées par le serveur (`apps/app/src/server/productAnalytics.ts`), après la réponse (une panne de PostHog ne
bloque rien) : `sign_up` (méthode : `email`, `google`, `apple`, et depuis `evoly.me/start` `google_one_tap` ou
`email_code`), `email_verified`, `organization_created` (pays, type,
source, support et campagne de la première visite), `event_created` (payant ou non, copies comprises), `event_published` (première de
l'organisation ou non), `payments_connected` (Mollie relié), `payments_ready` (Mollie prêt à encaisser),
`first_ticket_sold` (première commande payée de l'organisation, toutes sources). Les étapes qui ne viennent pas d'un clic
(Mollie, premier billet) sont au nom du créateur de l'organisation. Jamais une adresse e-mail ni une donnée d'acheteur.

Ce que PostHog ne reçoit jamais (RG-RGPD-04) :

- les saisies : masquées dans les sessions, jamais lues par les clics ;
- les textes de l'espace organisateur (`/o/…` : noms et adresses des acheteurs) : des étoiles dans les sessions, retirés
  des clics ;
- ailleurs, une adresse e-mail affichée, et ce que la page redit de la saisie à la création rapide (`/start/`), sur
  l'accueil et dans l'exemple en haut des pages du site, que leur barre remplit : nom de l'événement, jour choisi au
  calendrier, lieu, prix, organisation, nom du visiteur et de son premier acheteur. L'heure et le prix choisis sur un
  bouton tout fait restent lisibles, comme le mois affiché au calendrier ;
- dans une session, ce que dit un attribut (`aria-label`, `title`, `alt`) et l'aperçu d'un e-mail (`srcdoc`) ;
- les paramètres d'adresse autres que `utm_*` (adresse e-mail, recherche, jeton, événement tapé sur l'accueil), où qu'ils
  soient : page, page précédente, liens, mesures de vitesse, cartes de clics. L'adresse d'une billetterie, tirée du nom de
  l'événement, part sous la forme `*.evoly.me`, celle d'un autre site réduite à ce site ;
- l'adresse de la page que le navigateur joint à chaque demande au relais (`Referer`) : Caddy n'en laisse que le site ;
- le code d'accès au scanner, les réglages du compte et la double authentification : aucune session enregistrée ; si l'une
  y arrivait, que des étoiles, et ni la clé ni les codes de secours.

Un élément qui redit une saisie se masque de deux façons : `ph-no-capture` (un bloc vide dans une session, les clics
dessus ne sont pas comptés), à poser sur la balise même qui l'affiche ; `ph-mask ph-sensitive`, toujours ensemble (des
étoiles dans la session, des clics comptés sans leur texte ni leurs attributs), pour un bouton ou une liste où l'on
choisit. Un nouvel élément de ce genre porte l'une des deux (`apps/web/test_site.py`, `quick-start.spec.ts` et
`QuickStartForm.test.tsx` le vérifient). Seul l'identifiant de l'organisation, tiré de son nom quand elle est née dans
l'application, reste dans l'adresse des liens vers l'espace (`/o/…`). Le dernier contrôle de chaque événement est
`scrubEvent` (`packages/core/src/tracking.ts`) ; celui de chaque session, `replayText` et `replayAttribute`, car PostHog la
comprime avant de l'envoyer. Les fonctionnalités à activer à distance sont coupées dans le navigateur
(`advanced_disable_feature_flags`) : leur demande portait l'adresse entière de la première page, et rien ne s'en sert. À
rouvrir, adresse nettoyée, le jour où un essai en a besoin.

Ce que Google reçoit : l'adresse de la page et de la précédente sans leurs paramètres, sauf ceux qui relient une visite à
son annonce (`utm_*`, `gclid` et ses voisins), données par `gtag("set", …)` avant tout envoi puis à chaque page ouverte
(`googlePage`). Sans elles, Google Analytics et Google Ads lisaient l'adresse entière, nom de l'événement ou adresse
e-mail compris. Une page de l'espace organisateur ouverte sur une recherche (`?q=`, souvent le nom d'un acheteur) ne charge
pas Google : il relève lui-même les mots d'une recherche. Une connexion qui mène à cette recherche ou à un lien à jeton
(`?next=`) non plus : il relève l'adresse d'une page ouverte sans rechargement. Un retour arrière vers l'une de ces pages
la recharge en entier, sans lui (`Tracking.tsx`).

Une page du site demandée avant le clic (`scripts/pret.js`) n'est pas une visite : rien ne s'y lance avant qu'elle soit ouverte. Une page que
le navigateur dessine de lui-même (une adresse commencée dans sa barre) non plus (`prerenderingchange` dans `apps/web/tracking.js`).
Dans l'application, une page préparée avant le clic (`PreparePages`) non plus : la mesure et le compteur de visites d'un événement
attendent qu'elle soit ouverte.

Ces outils ne se chargent que sur l'adresse de l'application, celle que le visiteur a demandée (`visitedHost`, l'en-tête
`X-Forwarded-Host` de Caddy) : après une connexion, Next.js se demande lui-même la page suivante, sous un autre nom. Quand
la mesure quitte la page, la session s'arrête avec elle (`productAnalyticsLeft`).

## D'où vient un compte (RG-RGPD-08)

- **À l'arrivée**, avec un accord : la campagne (`utm_*`), sinon un clic sur une annonce de Google (`gclid`, ou `gbraid` et
  `wbraid` sur iPhone), sinon le site d'origine, sinon « direct ». Gardée 90 jours (`evoly_src`), la première l'emporte.
- **Sans réponse au bandeau**, rien n'est gardé sur l'appareil : la campagne suit les liens d'Evoly, dans l'adresse des
  pages, jusqu'à celle où l'accord est donné, nouvel onglet compris (`barre.js`, `liaison.js` et `start.js` pour la
  création, `tracking.js` pour les autres liens ; jamais vers une billetterie). Un site d'origine sans campagne ne suit
  pas.
- **Jamais inventée** : venir d'une page d'Evoly, ou revenir de la connexion chez Google ou Apple, ne donne ni « direct »
  ni une recherche Google.
- **À la création de l'organisation**, dans l'application comme sur `evoly.me/start/`, elle est inscrite sur elle
  (`Organization.acquisition`) et ne change plus. Un accord donné plus tard dans la création rapide par son propriétaire
  la complète à l'étape suivante, jusqu'à la publication (`completeAcquisition`).
- **Sans accord**, l'organisation compte sous « inconnue » dans Administration › Acquisition.
- **Google** apprend l'inscription et l'organisation créée une seule fois : Google Analytics avec un accord, Google Ads
  (la conversion) avec l'accord à la publicité ; l'application par le cookie `evoly_evt`, qui attend dix minutes au plus une
  page où Google est chargé, `evoly.me/start/` par la réponse de l'app (`mesure`), sans attendre une autre page. Une
  création répétée n'est pas transmise de nouveau.

Cookies : `evoly_consent` (choix, 1 an, nécessaire), `evoly_interne` (appareil d'Evoly, 1 an, nécessaire), `evoly_src`
(source, 90 jours, avec accord), `evoly_evt` (événement confirmé, 10 minutes, avec accord), `ph_<clé>_posthog`
(PostHog, 1 an, avec accord), cookies Google (avec accord). Sans accord, PostHog ne garde rien sur l'appareil ; au
retrait de l'accord, tout ce qu'il gardait est effacé.
Liste publique : `apps/web/legal/cookies.md`. Le code : `packages/core/src/tracking.ts` (règles),
`apps/app/src/components/tracking/` (bandeau, Google, PostHog), `apps/app/src/lib/posthog.ts` (clé et adresses),
`apps/app/src/server/trackingServer.ts` et `productAnalytics.ts` (côté serveur), `apps/web/tracking.js` (site vitrine :
le même bandeau, les mêmes textes, les mêmes réglages de PostHog, vérifiés par `apps/web/test_site.py` et essayés par
`apps/web/tools/suivi.mjs` ; Google et PostHog s'y chargent après l'affichage de la page, quand le navigateur est libre,
pour ne rien prendre au rendu).

**Le bandeau** est le même sur le site et dans l'application (`ConsentBanner.tsx`, `useConsentCard.ts` et
`consent.css`) : une carte qui flotte en bas sans bloquer la page et reste là jusqu'à la réponse (`docs/DECISIONS.md`,
25 décembre 2026). Il ne vient pas de lui-même sur les pages légales du site. Une réponse donnée dans un autre onglet, un
accord retiré compris, vaut dès qu'on revient sur la page. Chaque réponse enregistrée envoie une fois l'événement
`consent_choice` à PostHog, avec ou sans accord : le bouton (`refuse`, `accept`, `refuse_all`, `accept_all` ou `save`),
l'écran (`consent_screen` : `question`, ou `detail` sous « Personnaliser ») et le choix fait (`analytics`, `ads`). Seule
manque la réponse de qui quitte la page avant l'arrivée de PostHog : la garder pour l'envoyer plus tard serait déposer
sans accord. Les clics automatiques portent les mêmes mots, quelle que soit la langue (attributs
`data-ph-capture-attribute-…` de chaque bouton), avec en plus `customize` (« Personnaliser ») et `close` (la croix qui ne
change rien).

PostHog passe par l'adresse de la page : `app.evoly.me/relais/…` dans l'app, `evoly.me/relais/…` sur le site, relayés
par Caddy vers la région UE de PostHog (`ops/Caddyfile`, sans les cookies d'Evoly ni l'adresse de la page, avec l'adresse
réelle du visiteur pour le compter sans cookie) ; en développement, par Next.js (`next.config.ts`). Le navigateur ne parle jamais à un
domaine de PostHog, sauf la barre d'outils des cartes de clics, ouverte par Evoly depuis PostHog.

## Ne pas compter Evoly (RG-RGPD-07)

- **Les appareils** : le cookie `evoly_interne` marque un appareil d'Evoly, sur tout evoly.me et pour un an. Il est posé
  quand un compte de l'équipe se connecte, à chaque visite du back-office, ou en ouvrant
  **`https://evoly.me/?interne=oui`** (`?interne=non` l'enlève) ; une phrase le confirme. Ni PostHog, ni Google
  Analytics, ni Google Ads ne s'y chargent, sur le site comme dans l'application, et un onglet déjà ouvert n'envoie plus
  rien à PostHog ; le bandeau s'y affiche comme ailleurs. C'est toujours le serveur qui le pose (la connexion,
  `/api/admin/appareil`, `ops/Caddyfile`) : Safari ne garde que sept jours un cookie écrit par un script.
- **Sur l'appareil de quelqu'un d'autre** : l'équipe qui s'y connecte le marque aussi, et un compte créé ensuite dessus
  naît « Test ». Y ouvrir `https://evoly.me/?interne=non` après s'être déconnecté, et enlever l'étiquette d'un vrai
  compte.
- **Les comptes** : un compte créé sur un tel appareil est un compte de test (`User.isTest`), comme tout compte de
  l'équipe. Aucune étape n'est envoyée en son nom, même plus tard par un webhook (l'étiquette est lue au moment de
  l'envoi), et l'organisation qu'il a créée ne compte ni dans Administration › Acquisition ni dans l'export pour Google
  Ads. L'étiquette « Test » se met et s'enlève dans Administration › Comptes.
- **Mise à la main**, l'étiquette vaut pour la suite et pour le compte seul : les appareils de la personne se marquent
  avec l'adresse ci-dessus, un par un et navigateur par navigateur.
- **Ce que PostHog a déjà reçu** s'écarte dans PostHog, à la main et sans rien effacer (fait le 26 décembre 2026 pour les
  essais d'avant) : la propriété `$internal_or_test_user`, à `true`, sur la fiche d'une personne, que le groupe
  « Internal / Test users » reconnaît ; pour une visite sans compte, sa session (`$session_id`), ajoutée au filtre des
  essais dans les réglages du projet. Le tableau « Conversions » suit ces deux réglages ; « Attendu contre réel » a ses
  propres listes, à la minute d'arrivée. Seul, ce filtre n'écarte personne : il cherche une adresse e-mail, qu'Evoly
  n'envoie jamais.

## Comptes à créer (une seule fois)

1. **Google Analytics 4** (analytics.google.com) : un compte « Evoly », une propriété (fuseau Europe/Bruxelles, euro),
   un flux Web pour `evoly.me`. Noter l'identifiant de mesure `G-XXXXXXX`. Dans Administration › Flux de données ›
   Configurer les paramètres du tag › Configurer vos domaines : ajouter `evoly.me` et `app.evoly.me`.
2. **Google Ads** (ads.google.com), **par la page de l'offre promotionnelle**, en « mode expert » : Outils ›
   Conversions › Nouvelle action › Site Web, créer **« Inscription »** et **« Organisation créée »** (catégorie
   « Inscription », valeur aucune, comptage « une »). Noter l'identifiant `AW-XXXXXXXXX` et le libellé de chacune.
   Créer aussi une action **« Premier billet vendu »** de type « Importer › Clics sur les annonces », et une
   **« Organisation créée »** importée si l'on préfère l'import au tag. Saisir le numéro de TVA (facturation par Google
   Ireland, autoliquidation).
3. **Associer Google Ads et Analytics** (Analytics › Administration › Liens Google Ads).
4. **Google Search Console** (facultatif, recommandé) : propriété de domaine `evoly.me`, vérifiée par DNS.
5. **PostHog** (eu.posthog.com), **région UE** (elle ne se change plus ensuite), formule gratuite (plafonnée, rien
   n'est facturé ; conservation d'un an) : projet « Evoly », créé le 21 décembre 2026. Réglages du projet, faits le
   jour même : Web analytics › **Cookieless tracking** activé (sans lui, PostHog rejette les visites sans cookie),
   adresses autorisées `https://app.evoly.me` et, depuis le 23 décembre 2026, `https://evoly.me` (cartes de clics), fuseau Europe/Bruxelles, euro ; Session replay activé,
   journaux de la console désactivés ; clics, cartes de clics et vitesse des pages activés. Aucune source de données
   reliée (jamais la base de production : les données des acheteurs n'en sortent pas). La **clé du projet** (`phc_…`,
   publique, elle figure dans chaque page) est dans `EVOLY_POSTHOG_KEY` (`apps/app/src/lib/posthog.ts`). Reste :
   l'accord de sous-traitance de PostHog (posthog.com/dpa).

## Réglages

Identifiants publics d'Evoly, inscrits dans le code et utilisés **seulement sur evoly.me** (jamais en local ni en CI) :
Google Analytics `G-CCC58XTQ4D` (`EVOLY_IDS` dans `apps/app/src/components/tracking/Analytics.tsx`, et `build.py` pour
le site), Google Ads (l'identifiant `AW-…` et les libellés des deux conversions, aux mêmes endroits), PostHog
`EVOLY_POSTHOG_KEY` (`apps/app/src/lib/posthog.ts`). Les variables ci-dessous les remplacent partout.
La règle de sécurité du contenu de l'application (`apps/app/src/lib/csp.ts`) laisse passer les destinations du guide de
Google sur la CSP du Google tag, dont `pagead2.googlesyndication.com` et le domaine de Google des 13 pays ; une mesure
bloquée se voit dans la console du navigateur.

Application (variables d'environnement, voir `.env.example`) :

```
NEXT_PUBLIC_GA_ID=G-XXXXXXX
NEXT_PUBLIC_GOOGLE_ADS_ID=AW-XXXXXXXXX
NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL=libellé de « Inscription »
NEXT_PUBLIC_GOOGLE_ADS_ORG_LABEL=libellé de « Organisation créée »
NEXT_PUBLIC_POSTHOG_KEY=phc_… (pour essayer PostHog en local : la clé d'un autre projet, celle d'Evoly ne sert que sur evoly.me)
```

Site vitrine (à la construction, `pnpm --filter @evoly/web build`) : `EVOLY_GA_ID`, `EVOLY_GOOGLE_ADS_ID`,
`EVOLY_GOOGLE_ADS_SIGNUP_LABEL`, `EVOLY_GOOGLE_ADS_ORG_LABEL`, `EVOLY_POSTHOG_KEY`, `EVOLY_BASE_DOMAIN=evoly.me` ; sans elles, les identifiants publics de l'app (`apps/web/build.py`).
Une variable vide retire son outil (le bandeau et la source restent actifs). Le choix du bandeau vaut pour le site et
l'app (même cookie, même version : `CONSENT_VERSION`, passée à 2 le 21 décembre 2026 avec PostHog, ce qui redemande le
choix à tout le monde).

Au déploiement : appliquer la migration `20261020120000_acquisition` (colonne `Organization.acquisition`). Un
Caddyfile modifié est vérifié par `ops/deploy.sh` avant de remplacer Caddy.

## Vérifier

- Google Tag Assistant (tagassistant.google.com) sur evoly.me puis app.evoly.me : avant le choix, les signaux de
  consentement sont tous « denied » ; après « Accepter », « granted », sauf `ad_personalization`, toujours « denied ».
- Analytics › Rapports › Temps réel : la visite apparaît après acceptation, pas avant.
- Google Ads › Conversions : « Inscription » passe à « Enregistrement des conversions » après une inscription de test.
- L'origine d'un compte : ouvrir `https://evoly.me/?utm_source=essai&utm_medium=cpc`, accepter les cookies, créer un
  événement ; Administration › Acquisition montre l'organisation sous « essai ». Lui mettre ensuite l'étiquette « Test ».
- Les essais ci-dessus et ci-dessous se font sur un appareil qui n'est pas marqué (`https://evoly.me/?interne=non`), à
  marquer de nouveau ensuite. Sur un appareil d'Evoly, Réseau ne montre aucun envoi vers `/relais/`, Google Analytics ou
  Google Ads, même après « Accepter » (RG-RGPD-07).
- PostHog, avant tout choix : outils du navigateur › Application, aucun cookie ni stockage `ph_` ; Réseau, les envois
  partent vers `app.evoly.me/relais/…` (`evoly.me/relais/…` sur le site), jamais vers un domaine de PostHog ;
  PostHog › Activité, les pages vues arrivent.
- PostHog, après « Accepter » : cookie `ph_…_posthog` sur `.evoly.me`, la session apparaît dans Session replay
  (saisies masquées, textes de `/o/…` en étoiles ; sur `/start/`, des blocs vides à la place de l'événement, du lieu, du
  prix et de l'adresse e-mail), et `consent_choice` dans Activité. Se connecter ensuite avec un mot de passe et ouvrir
  « Sécurité » dans le compte : la session s'arrête avant cette page.
- PostHog, étapes : une inscription de test fait apparaître `sign_up` puis `email_verified` sous l'identifiant du
  compte (PostHog › Activité) ; mettre ensuite l'étiquette « Test » à ce compte.

## Dans PostHog

- **Tableau « Conversions »** (épinglé, créé le 23 décembre 2026) : visiteurs du site, inscriptions, organisations créées,
  événements publiés ; visiteurs par jour, de l'inscription au premier billet vendu, provenances, pages les plus vues,
  organisations par source. Sans accord, une visite n'est pas reliée à un compte : les totaux se comparent.
- **Visites par lien** (tableau « Attendu contre réel », depuis le 28 décembre 2026) : les personnes venues par chaque lien
  étiqueté, sur 30 jours, accord ou non, sans les essais d'Evoly. Un nouveau lien y apparaît tout seul ; son nom lisible est
  une ligne du `multiIf … AS lien` de la requête. Depuis le 29 décembre 2026, les robots qui ouvrent les liens (sécurité des
  messageries, moteurs) sont mis à part : horloge réglée hors d'Europe, ou fenêtre d'ordinateur exactement aussi grande que
  l'écran ; et qui accepte les cookies n'est plus compté deux fois.
- **Clics sur les liens des e-mails** (depuis le 29 décembre 2026, à la demande du porteur) : une ligne par vraie visite venue
  de `utm_source=invitation`, avec l'heure, la famille d'événements, la langue, l'appareil, le temps passé et « Voir ma page »
  ouvert ou non ; les robots sont écartés par la même règle. Une visite s'arrête après 30 minutes sans rien, et qui accepte les
  cookies y reste la même visite. L'alerte « Clic sur un lien des e-mails », vérifiée une fois par heure, vers la minute 10, envoie au
  porteur un e-mail pour les visites de l'heure pleine d'avant : chacune est dite une fois. Elle dit la famille, jamais
  l'organisateur, l'étiquette étant la même pour tous (« Liens de campagne », plus bas). L'offre gratuite de PostHog permet
  5 alertes, vérifiées chaque heure au plus vite.
- **Nouveaux comptes, organisations et événements** (depuis le 29 décembre 2026, à la demande du porteur) : une ligne par
  personne et par heure, faite des étapes du serveur, donc complète, accord aux cookies ou non, sans les comptes de test.
  Elle dit le compte et la façon de s'inscrire, l'organisation (son pays), l'événement (payant ou gratuit), sa publication
  et la première vente, jamais un nom ni une adresse : son lien ouvre la fiche dans l'administration. L'alerte « Du nouveau
  sur Evoly », vérifiée une fois par heure, vers la minute 14, en envoie les lignes de l'heure pleine d'avant au porteur : elle
  est à arrêter dès que le premier vrai e-mail de RG-ADM-05 est arrivé, où Evoly écrit lui-même, en une minute et avec le nom
  (en ligne depuis le 30 décembre 2026).
- **Parcours** (Product analytics › Funnel) : `sign_up` → `email_verified` → `organization_created` → `event_created`
  → `event_published` → `payments_ready` → `first_ticket_sold`, par personne, sur 30 jours ; le décomposer par
  `source` ou `campaign` (propriétés de `organization_created`).
- **Audience** (Web analytics) : pages d'arrivée, sources, appareils, pays (mode complet seulement).
- **Réponses au bandeau** (Product analytics › Trends) : `consent_choice` en visiteurs uniques, décomposé par `analytics`,
  puis par type d'appareil ; la part de `true` est le taux de oui. Ceux qui ne répondent pas : les visiteurs de la même
  période sans `consent_choice`.
- **Sessions** (Session replay) : filtrer sur une étape manquée (par exemple « a vu `/o/…/events` sans
  `event_published` »).
- **Tests A/B** : avec le nouveau parcours de création (`/start`), drapeaux évalués par le serveur sur l'identifiant
  du brouillon ; règles de décision fixées d'avance (rapport « Suivi des visiteurs et tests AB » dans `marketing/`).

## Chaque mois : conversions hors ligne

Administration › Acquisition › « Conversions pour Google Ads (CSV) », puis Google Ads › Outils › Conversions ›
Importer › Importer depuis un fichier. Google apprend ainsi quelles annonces amènent des organisateurs qui vendent
vraiment (et pas seulement des inscriptions). « Organisation créée » y est déjà comptée par la balise : ne pas créer en plus
l'action importée du même nom, elle la compterait deux fois. Seuls les clics acceptés par l'internaute (publicité) y figurent ;
Google n'accepte que les 90 derniers jours.

## Liens de campagne

Un lien vers la connexion partagé sur un réseau social mène au site avec `utm_campaign=lien-connexion` (RG-AUTH-14) :
relevé le 23 décembre 2026, quand 27 des 41 premiers visiteurs, venus de Facebook, arrivaient sur la connexion.

Toujours des paramètres `utm_*` sur les liens partagés (e-mails, réseaux, partenaires), par exemple
`https://evoly.me/?utm_source=newsletter&utm_medium=email&utm_campaign=rentree-2026`. Ceux des profils Instagram et
LinkedIn sont dans `social-networks/profils/textes.md` (`utm_campaign=profil`). Google Ads ajoute lui-même `gclid`
(balisage automatique, activé par défaut).

**Des e-mails aux organisateurs** (depuis le 28 décembre 2026) : `utm_source=invitation`, `utm_medium=email`, et la famille
d'événements dans `utm_campaign` (`soirees`, `concerts`, `spectacles`, `festivals`, `sport`), jamais le destinataire. Le lien
ouvre la création rapide avec le nom de l'événement déjà écrit (`/start/?evenement=…`) ; ce nom ne part ni à PostHog ni à
Google (RG-RGPD-04).

**Des billets vers Evoly** (RG-BRD-08, depuis le 28 décembre 2026) : les liens d'Evoly vus par les acheteurs portent
`utm_source=billets`, et l'endroit dans `utm_campaign`. L'étiquette est la même pour tous les acheteurs : elle dit d'où vient
une visite, jamais qui a touché le lien (`apps/app/src/lib/siteLinks.ts`).

| `utm_campaign`  | Où                                                          | Mène à             |
| --------------- | ----------------------------------------------------------- | ------------------ |
| `confirmation`  | Carte ou ligne « Vous organisez aussi ? », page des billets | la création rapide |
| `email-billets` | « Créez votre billetterie », dans l'e-mail des billets      | la création rapide |
| `mention`       | « Billetterie propulsée par Evoly », pages publiques        | l'accueil          |
| `email-mention` | La même mention, dans les e-mails                           | l'accueil          |
| `pass`          | Le lien d'Evoly au dos des pass Wallet                      | l'accueil          |

Où le lire : Administration › Acquisition › « Venues des billets » (les organisations créées, face aux commandes en ligne qui
montraient le lien), et PostHog, Web analytics filtré sur `utm_source = billets`, pour les visites, accord ou non. Une visite
sans accord reste comptée, mais l'organisation créée ensuite reste « inconnue » (RG-RGPD-08) : le nombre d'organisations venues
des billets est donc un minimum.
