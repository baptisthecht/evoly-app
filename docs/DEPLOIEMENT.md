# Mise en production d'Evoly (VPS Debian 13)

Installation sur un seul serveur, sans outil de déploiement tiers : **Caddy** (seul service ouvert sur Internet, certificats HTTPS à la volée), **l'app** et **PostgreSQL**, dans Docker Compose. Tous les fichiers sont dans le dépôt :

| Fichier                                        | Rôle                                                                                                 |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `Dockerfile`                                   | image de l'app (monorepo pnpm, construite sans base ni secret réel)                                  |
| `compose.yaml`                                 | PostgreSQL (jamais exposé), l'app (joignable depuis le serveur seulement), Caddy (ports 80 et 443)   |
| `ops/Caddyfile`                                | site vitrine sur le domaine principal, tout le reste en certificats à la volée après accord de l'app |
| `ops/caddy/`, `ops/certificat.sh`              | Caddy avec le module DNS d'OVH ; un seul certificat pour toutes les adresses d'organisateur          |
| `ops/setup-server.sh`                          | installation du serveur : Docker, mémoire d'échange, pare-feu, mises à jour de sécurité automatiques |
| `ops/new-env.sh`, `ops/env.production.example` | fichier d'environnement, secrets générés                                                             |
| `ops/first-start.sh`                           | premier démarrage : migration initiale, contraintes, données de départ                               |
| `ops/deploy.sh`                                | mises à jour                                                                                         |
| `ops/mesure.sh`                                | vitesse du site pendant une mise à jour, mesurée depuis un poste                                     |
| `apps/web/build.py`, `apps/web/tools/`         | site vitrine, construit sur le serveur par `ops/deploy.sh` ; contrôle des adresses, IndexNow         |
| `ops/cron.sh`, `ops/crontab`                   | tâches planifiées                                                                                    |
| `ops/backup.sh`, `ops/restore.sh`              | sauvegarde quotidienne vers R2, restauration                                                         |
| `ops/apple-client-secret.mjs`                  | secret de la connexion avec Apple (180 jours), à générer sur un poste de confiance                   |

Serveur conseillé au lancement : 2 cœurs, 4 Go de mémoire, 40 Go de disque (par exemple OVH VPS-1), Debian 13.

## 1. Serveur

1. Commander le VPS avec l'image **Debian 13** et une **clé SSH** (pas de mot de passe).
2. Se connecter en root, installer Git et récupérer le code :
   ```
   apt-get update && apt-get install -y git
   git clone <adresse du dépôt> /opt/evoly
   bash /opt/evoly/ops/setup-server.sh
   ```
   Le script installe Docker, crée 4 Go de mémoire d'échange (utilisée en dernier recours, pendant la construction de l'app), ouvre seulement SSH, HTTP et HTTPS dans le pare-feu, active les mises à jour de sécurité automatiques et crée l'utilisateur de service `evoly`.
3. Désactiver la connexion SSH par mot de passe (une fois la connexion par clé vérifiée) : `PasswordAuthentication no` dans `/etc/ssh/sshd_config.d/evoly.conf`, puis `systemctl restart ssh`.

## 2. DNS

Tous les enregistrements pointent vers l'adresse IPv4 du serveur (enregistrement A), et vers son IPv6 si elle existe (AAAA) :

| Nom                | Usage                                                         |
| ------------------ | ------------------------------------------------------------- |
| `evoly.me`         | site vitrine, documents légaux, liens courts `/e/…` et `/r/…` |
| `www.evoly.me`     | redirigé vers `evoly.me`                                      |
| `app.evoly.me`     | tableau de bord, back-office (`/admin`), espace participant   |
| `scanner.evoly.me` | scanner des entrées                                           |
| `*.evoly.me`       | billetteries des organisations et sous-domaines d'événement   |
| `domains.evoly.me` | cible des CNAME des domaines personnalisés                    |

Par défaut, Caddy obtient un certificat par adresse, à sa première visite, uniquement pour un domaine que l'app reconnaît (`/api/domains/allowed`). Un sous-domaine que personne n'utilise donne donc l'erreur du navigateur, pas une page d'Evoly (RG-UI-03). Let's Encrypt en délivre [50 nouveaux par semaine au plus](https://letsencrypt.org/docs/rate-limits/) pour tout `evoly.me` ; le certificat commun lève cette limite.

### Un seul certificat pour toutes les adresses

`ops/certificat.sh` remplace ces certificats par un seul, `*.evoly.me` (RG-DOM-03) : plus de limite, plus d'attente à la
première visite d'une adresse. Les domaines personnalisés gardent chacun le leur. Il faut un jeton OVH, qui prouve à Let's
Encrypt que la zone DNS est à nous.

1. Ouvrir [la page des jetons d'OVH, droits déjà remplis](https://auth.eu.ovhcloud.com/api/createToken?GET=/domain/zone/evoly.me/record&POST=/domain/zone/evoly.me/record&GET=/domain/zone/evoly.me/record/*&PUT=/domain/zone/evoly.me/record/*&DELETE=/domain/zone/evoly.me/record/*&GET=/domain/zone/evoly.me/soa&POST=/domain/zone/evoly.me/refresh),
   avec le compte OVH qui a le domaine : un nom (« Evoly, certificat »), une validité sans limite, et ces droits seulement
   ([ceux que le module demande](https://github.com/libdns/ovh)) :
   ```
   GET    /domain/zone/evoly.me/record
   POST   /domain/zone/evoly.me/record
   GET    /domain/zone/evoly.me/record/*
   PUT    /domain/zone/evoly.me/record/*
   DELETE /domain/zone/evoly.me/record/*
   GET    /domain/zone/evoly.me/soa
   POST   /domain/zone/evoly.me/refresh
   ```
   La page affiche ensuite trois clés : la laisser ouverte.
2. `ops/deploy.sh`, puis `ops/certificat.sh`, qui demande les trois clés et les garde dans `.env` (ce qui est collé ne
   s'affiche pas). Il essaie d'abord au bac à sable de Let's Encrypt, obtient ensuite le vrai certificat à côté du Caddy en
   service, et ne bascule qu'à la fin (moins d'une seconde de coupure à l'essai). À la moindre erreur avant la bascule, rien
   ne change en ligne ; après, il revient de lui-même à un certificat par adresse. Un jeton refusé par OVH est retiré de
   `.env` : relancer, les clés sont redemandées.

- `ops/certificat.sh etat` dit ce que Caddy présente et jusqu'à quand. La tâche quotidienne `certificates` fait ce contrôle
  et alerte (section 11) à moins de 10 jours de la fin : Caddy renouvelle bien avant.
- `ops/certificat.sh retirer` revient à un certificat par adresse.
- **Sécurité** : ce jeton peut modifier la zone DNS d'`evoly.me`, et elle seule. S'il fuite ou si le serveur est compromis, le
  supprimer chez OVH (espace client, « Clés API »), puis en créer un autre.

## 3. Mollie (Connect pour plateformes)

Fonctionnement et règles : `docs/MOLLIE.md`. Chaque organisateur relie son propre compte Mollie à Evoly (OAuth) ; Evoly
y crée les paiements avec sa commission en frais d'application. Le compte Mollie d'Evoly encaisse l'offre Pro.

- **Connect pour plateformes** : à faire activer sur le compte Mollie d'Evoly par le support de Mollie.
- **Application Connect** : Mollie › Développeurs › Vos applications › créer « Evoly », adresse de retour
  `https://app.evoly.me/api/mollie/oauth`. Renseigner `MOLLIE_CLIENT_ID` (`app_…`) et `MOLLIE_CLIENT_SECRET`. Sans
  elles, Paramètres, Encaissement indique que Mollie n'est pas configuré.
- **Compte d'Evoly** (offre Pro) : `MOLLIE_API_KEY`, `live_…` en production, `test_…` en recette. Cartes, Bancontact et
  prélèvement SEPA activés sur le profil d'Evoly (les renouvellements après Bancontact passent par le prélèvement SEPA).
  Webhook des paiements Pro : `https://app.evoly.me/api/webhooks/mollie/pro`, donné à chaque paiement, rien à
  configurer. Les renouvellements, relances et préavis partent de la tâche horaire `maintenance`.
- **Factures et relevés** : `EVOLY_LEGAL_ADDRESS` et `EVOLY_VAT_NUMBER` (adresse complète et numéro de TVA d'Evoly),
  repris sur les factures de l'offre Pro et les relevés de commissions.
- **Mode test** : `MOLLIE_TESTMODE=true` en recette seulement (organisateurs reliés en mode test), jamais en production.
  Pour jouer l'organisateur, un deuxième compte Mollie : Mollie refuse les frais d'application sur l'organisation
  propriétaire de l'application.
- **Webhooks** : `https://app.evoly.me/api/webhooks/mollie` (billets) et
  `https://app.evoly.me/api/webhooks/mollie/boutique` (boutique), donnés par Evoly à chaque paiement, rien à configurer
  chez Mollie. Mollie n'envoie que l'identifiant du paiement, relu chez Mollie avant tout changement ; Mollie relance tant
  qu'Evoly ne répond pas 200 (10 fois en 26 heures).
- **Moyens de paiement des organisateurs** : à la liaison, Evoly crée le profil de site de l'organisateur et y demande
  les cartes, Bancontact et Apple Pay. Aucun domaine à déclarer pour Apple Pay : le paiement se fait sur la page de
  Mollie.
- **État des comptes** : Mollie n'envoie pas d'événement pour l'inscription d'un organisateur ; la tâche horaire
  `maintenance` relit les comptes pas encore prêts, et les autres une fois par jour. Elle signale aussi un versement
  échoué vers la banque d'un organisateur.
- **Jetons OAuth** chiffrés en base avec une clé dérivée de `BETTER_AUTH_SECRET` : changer ce secret oblige chaque
  organisateur à relier de nouveau son compte Mollie (comme pour la double authentification).
- **Reversements aux lieux partenaires** : en pause (décision du 18 novembre 2026). La tâche mensuelle `venues` ne
  verse rien : la part de chaque lieu reste due.

## 4. E-mails (Resend)

- Domaine d'envoi vérifié : SPF, DKIM et DMARC (au minimum `p=quarantine`).
- `RESEND_API_KEY`, `EMAIL_FROM_DOMAIN` (domaine d'expédition vérifié).
- Webhook → `https://app.evoly.me/api/webhooks/resend` (`RESEND_WEBHOOK_SECRET`), événements : `email.delivered`, `email.opened`, `email.clicked`, `email.bounced`, `email.complained`.
- Suivi des ouvertures et des clics à activer dans Resend pour les statistiques des campagnes.

## 5. Fichiers et sauvegardes (Cloudflare R2)

- **Images** : bucket public (par exemple `evoly-uploads`), accessible par `files.evoly.me`, avec un jeton limité à ce bucket (`R2_*`). Sans R2, les images restent sur le serveur (volume `uploads`) et sont incluses dans la sauvegarde. Leur sous-dossier `tailles/` garde les photos réduites à la taille des écrans, refaites à la demande : hors de la sauvegarde, il peut être vidé à tout moment.
- **Sauvegardes** : un **second bucket, privé** (par exemple `evoly-backups`), avec son propre jeton _Object Read & Write_ limité à ce bucket (`BACKUP_R2_*`, R2 → _Account Details_ → _Manage_ à côté d'_API Tokens_). Il ne doit jamais être public : les sauvegardes contiennent des données personnelles.
- **Rétention** : dans ce bucket, _Settings_ → _Object lifecycle rules_ → ajouter une règle qui supprime les objets **30 jours** après leur envoi. Les scripts envoient et téléchargent avec `curl` (signature S3), sans autre outil.

## 6. Apple Wallet et Google Wallet (facultatif)

Les boutons « Ajouter à Apple Wallet » et « Ajouter à Google Wallet » n'apparaissent sur la page des billets que si les identifiants correspondants sont fournis.

**Apple** (compte Apple Developer, 99 $ par an)

1. Certificates, Identifiers & Profiles → Identifiers → Pass Type IDs : créer `pass.me.evoly.ticket` (`APPLE_PASS_TYPE_ID`). L'identifiant d'équipe est `APPLE_TEAM_ID`.
2. Créer le certificat de ce Pass Type ID (demande de signature générée avec `openssl req -new -newkey rsa:2048 -nodes -keyout pass.key -out pass.csr`), télécharger `pass.cer`, puis `openssl x509 -inform DER -in pass.cer -out pass.pem`.
3. Télécharger le certificat intermédiaire « Apple Worldwide Developer Relations - G4 », puis `openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem`.
4. Variables, en base64 sur une ligne : `APPLE_PASS_CERT_PEM=$(base64 -w0 pass.pem)`, `APPLE_PASS_KEY_PEM=$(base64 -w0 pass.key)`, `APPLE_WWDR_PEM=$(base64 -w0 wwdr.pem)` ; `APPLE_PASS_KEY_PASSPHRASE` si la clé est chiffrée.
5. Le certificat expire au bout d'un an : prévoir son renouvellement.

**Google** (console Google Pay & Wallet)

1. Demander l'accès émetteur (Issuer) : l'identifiant est `GOOGLE_WALLET_ISSUER_ID`.
2. Google Cloud : créer un compte de service, activer l'API Google Wallet, lui donner accès à l'émetteur, créer une clé JSON.
3. `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL` = `client_email` de la clé ; `GOOGLE_WALLET_PRIVATE_KEY` = `private_key` de la clé, encodée en base64.
4. Tant que la classe « Billet d'événement » n'est pas validée par Google, les passes restent visibles uniquement par les comptes de test de la console.

Les passes affichent le même QR code que le billet : le scanner reste la seule référence (un billet revendu ou remboursé est refusé à l'entrée, même s'il reste dans le portefeuille).

## 7. Fichier d'environnement

```
sudo -iu evoly
cd /opt/evoly
ops/new-env.sh     # crée .env (lisible par evoly seul) avec les secrets générés
nano .env          # compléter les valeurs « A_REMPLIR » et les services utilisés
```

Les variables publiques (`NEXT_PUBLIC_…`) sont figées dans le code envoyé au navigateur à la construction de l'image : après les avoir modifiées, relancer `ops/deploy.sh`. Changer `BETTER_AUTH_SECRET` déconnecte tout le monde et oblige à réactiver la double authentification.

`NEXT_PUBLIC_SITE_URL` est l'adresse du site vitrine, `https://evoly.me`. L'app n'accepte que de cette origine les
appels de la création rapide (`evoly.me/start`), et les clés d'accès appartiennent à son domaine (RG-AUTH-11) : fausse
ou absente (l'app prend alors `http://localhost:3000`), elle bloque les deux. Pour vérifier les adresses et la
connexion avec Google sans afficher de secret :

```
awk -F= 'BEGIN { split("NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_APP_URL NEXT_PUBLIC_BASE_DOMAIN BETTER_AUTH_URL AUTH_GOOGLE_ID AUTH_GOOGLE_SECRET", n, " ") } { v = substr($0, index($0, "=") + 1); gsub(/"/, "", v); val[$1] = v; vu[$1] = 1 } END { for (i = 1; i <= 6; i++) { k = n[i]; if (!(k in vu)) s = "absent"; else if (val[k] == "") s = "vide"; else if (k ~ /^(NEXT_PUBLIC_|BETTER_AUTH_URL)/) s = val[k]; else s = "renseigné"; print k " : " s } }' .env
```

Attendu, dans l'ordre : `https://evoly.me`, `https://app.evoly.me`, `evoly.me`, `https://app.evoly.me`, puis
`renseigné` deux fois.

## 8. Premier démarrage

```
ops/first-start.sh
crontab ops/crontab
```

Le premier démarrage construit l'image, crée la **migration initiale** de la base (à versionner ensuite : `git add packages/db/prisma/migrations && git commit && git push`), applique les contraintes SQL et les données de départ (offres, rôles), puis démarre l'app. La crontab programme les 13 tâches planifiées et la sauvegarde quotidienne (heures en UTC).

**Premier administrateur du back-office** :

```
docker compose exec db psql -U evoly -d evoly -c "update \"User\" set \"platformRole\" = 'ADMIN' where email = 'prenom@evoly.me';"
```

À la première visite de `/admin`, la double authentification est enregistrée et 8 codes de secours sont affichés une seule fois.

## 9. Mises à jour

```
ops/deploy.sh
```

Récupère le code, reconstruit l'image, applique les migrations, démarre la nouvelle version à côté de l'ancienne, puis bascule sans coupure une fois qu'elle répond. À éviter pendant un événement (scanner, ouverture des ventes).

Compter une dizaine de minutes.

### Depuis un poste, avec une clé réservée

Depuis le 28 décembre 2026, une mise à jour se lance aussi sans ouvrir de session sur le serveur, avec une clé SSH qui ne sert qu'à cela. Sa ligne, dans `/home/evoly/.ssh/authorized_keys`, impose la commande :

```
restrict,command="cd /opt/evoly && case $SSH_ORIGINAL_COMMAND in deploiement) ops/backup.sh && ops/deploy.sh;; *) git log -1 --oneline;; esac" ssh-ed25519 <clé publique> <nom>
```

- Avec le mot `deploiement` : sauvegarde de la base, puis mise à jour. Une sauvegarde ratée arrête tout avant la mise à jour.
- Sans rien, ou avec n'importe quoi d'autre : la version en place, une ligne. Terminal, fichiers et tunnels sont refusés.
- Une clé par poste, créée avec `ssh-keygen -t ed25519`. Pour la retirer, effacer sa ligne.

### Mesurer le site pendant une mise à jour

Depuis un poste, en commençant trois minutes avant la mise à jour :

```
ops/mesure.sh 20
```

Une page par seconde vers l'app, le site et Cloudflare, le témoin, chacun sur une connexion gardée ouverte, et un nouveau
visiteur toutes les 15 secondes vers le site et Cloudflare ; à la fin, le bilan minute par minute.

**Jamais une connexion neuve par seconde.** Vue d'Internet, la ligne du poste n'a qu'une centaine de ports de sortie ; le même
ressert sans doute trop tôt vers le même site, et la connexion se perd. Dans la nuit du 28 au 29 décembre 2026, le site a
ainsi semblé en panne pendant deux mises à jour, et encore après : une connexion sur trois perdue, pendant que 58 autres
réseaux sur 60 l'ouvraient. À traitement égal, une page par seconde chacun, Evoly en perdait 5 sur 75, Cloudflare 10 et
python.org 17. Un autre site sans perte n'accuse pas le serveur pour autant : cela dépend aussi de la façon dont le contrôle
ferme ses connexions.

**Une perte qui ne touche qu'Evoly, sur les connexions gardées ouvertes comme sur les neuves, ne vient pas de la ligne du
poste**, mais du serveur ou du chemin jusqu'à lui. C'est arrivé la même nuit, de 3 h 32 à 3 h 37, hors mise à jour
(`docs/A_FAIRE.md`, « Production »).

Construire l'app sur le serveur n'a pas ralenti les pages mesurées. Mise à jour du 29 décembre 2026, de 4 h 09 à 4 h 19, toutes
les dépendances réinstallées, mesurée pendant vingt minutes : 1 200 pages reçues sur 1 200 pour l'app, autant pour le site, et
80 nouveaux visiteurs sur 80. La moitié des pages arrivaient en 30 ms pour l'app et 20 ms pour le site, comme avant et après. La
bascule ne se voit que sur une page de l'app, arrivée en une seconde. Limite : deux adresses légères (`/api/health` et
`robots.txt`), pas une page d'achat.

### Le site vitrine

`ops/deploy.sh` construit aussi le site vitrine sur le serveur (`apps/web/build.py`, Python seul, sans dépendance :
une minute environ), avant l'image de l'app. Caddy sert `apps/web/dist`, que la construction met à jour sans jamais
remplacer le dossier : les nouvelles pages sont en ligne aussitôt, quelques minutes avant la nouvelle app. Une
construction qui échoue (« Site non construit ») arrête le déploiement sans rien changer en ligne. Quand
`ops/Caddyfile` change, le script vérifie le nouveau fichier avant de recréer Caddy (une ou deux secondes de
coupure) ; refusé, l'ancien reste en service et le script le dit.

Une page du site reste valable cinq minutes dans le navigateur, pour être prête avant le clic (`ops/Caddyfile`) : qui a déjà le
site ouvert voit la nouvelle version cinq minutes plus tard au plus.

Après un déploiement qui change des pages, les signaler aux moteurs qui suivent IndexNow (Bing, Yandex, Seznam,
Naver, Yep), à partir d'une copie du plan du site faite avant :

```
cp apps/web/dist/sitemap.xml ~/sitemap-avant.xml        # avant ops/deploy.sh
python3 -I apps/web/tools/indexnow.py ~/sitemap-avant.xml apps/web/dist/sitemap.xml    # après
```

### Revenir à la version précédente

Avant une mise à jour importante, garder de quoi revenir en arrière (en tant qu'evoly, dans `/opt/evoly`) :

```
git log --oneline -1                               # noter la version en ligne (les 7 premiers caractères)
docker tag evoly-app:latest evoly-app:precedente   # l'image en ligne, que le nettoyage de deploy.sh garde alors
cp -aT apps/web/dist ~/site-precedent              # le site en ligne
```

Pour y revenir (coupure de quelques secondes), avec la version notée :

```
find apps/web/dist -mindepth 1 -delete && cp -aT ~/site-precedent apps/web/dist
git checkout --detach <version notée>
docker tag evoly-app:precedente evoly-app:latest
docker compose up -d --no-deps --force-recreate app caddy
```

Une minute plus tard, `curl -fsS http://127.0.0.1:3000/api/health` répond `{"status":"ok"}`. La base ne revient
pas en arrière : les migrations ne font que des ajouts, que l'ancienne version ignore. Pour repartir ensuite de la
version corrigée : `git checkout main`, puis `ops/deploy.sh` ; s'il signale que Caddy ne lit pas le Caddyfile du
dépôt, lancer la commande qu'il donne. Quand tout va bien, libérer la place : `docker image rm evoly-app:precedente`
et `rm -r ~/site-precedent`.

### Après le déploiement du lot 7

Le lot 7 du passage à Mollie (`docs/MOLLIE.md`) retire l'ancien prestataire de paiement, Stripe, du code et de la base
(migration `20261119100000_mollie_retrait_stripe`, appliquée par `ops/deploy.sh`). Ensuite, une seule fois :

1. Retirer du `.env` du serveur les variables `STRIPE_*` et `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, qui ne servent plus.
2. Réinstaller la crontab, en tant qu'evoly : `crontab ops/crontab` (la tâche `webhooks` n'existe plus).
3. Healthchecks.io : supprimer la sonde « webhooks » (relance des webhooks), qui ne recevra plus rien.
4. Si le compte Stripe existe encore : supprimer ses deux destinations de webhooks
   (`/api/webhooks/stripe/connect` et `/api/webhooks/stripe/platform`), dont les adresses n'existent plus.
5. GitHub, Settings › Secrets and variables › Actions : supprimer les secrets `E2E_STRIPE_PUBLISHABLE_KEY`,
   `E2E_STRIPE_ACCOUNT` et `E2E_STRIPE_SECRET_KEY`.

## 10. Sauvegardes et restauration

- Chaque nuit à 3 h 15 (UTC), `ops/backup.sh` envoie une sauvegarde complète de la base (et des images si elles sont sur le serveur) vers le bucket privé : 30 jours dans R2 (règle de cycle de vie du bucket), 3 jours sur le serveur.
- Restaurer : `ops/restore.sh evoly-AAAAMMJJ-HHMMSS.dump` (fichier du serveur, sinon téléchargé depuis R2 ; confirmation demandée).
- **Tester une restauration** au moins une fois par trimestre, sur une copie : une sauvegarde jamais restaurée n'est pas une sauvegarde.

## 11. Surveillance et journaux

- Journaux : `ops/logs.sh` suit tout en direct (app, Caddy, base, tâches planifiées, sauvegardes) ; `ops/logs.sh app`, `caddy` ou `db` pour un seul service, `ops/logs.sh taches`, `ops/logs.sh sauvegardes`, et `ops/logs.sh erreurs 24h` pour les seules erreurs d'une période. Taille limitée par Docker (20 Mo × 5 par conteneur, `/etc/docker/daemon.json`).
- État : `docker compose ps` ; journaux de l'app : `docker compose logs -f app` ; de Caddy : `docker compose logs -f caddy`.
- Tâches planifiées et sauvegardes : `journalctl -t evoly-cron`, `journalctl -t evoly-backup`.
- Santé : `https://app.evoly.me/api/health` répond `{"status":"ok"}` (vérifie aussi la base). Le faire surveiller par un service externe (alerte si la page ne répond plus).

## 12. Sécurité

- Seuls les ports 22, 80 et 443 sont ouverts ; PostgreSQL n'est jamais exposé, l'app n'écoute que sur le serveur lui-même (`127.0.0.1:3000`).
- `.env` n'est lisible que par `evoly` et n'est jamais versionné ; l'image ne contient aucun secret.
- Mises à jour de sécurité du système automatiques ; reconstruire l'image régulièrement (`ops/deploy.sh`) pour les correctifs de Node.js et des paquets.
- Double authentification obligatoire pour toute l'équipe Evoly, recommandée aux propriétaires d'organisation.

## 13. Vérifications après déploiement

- `GET https://app.evoly.me/api/health` répond `{"status":"ok"}`.
- Inscription, confirmation de l'e-mail, création d'une organisation, liaison d'un compte Mollie (mode test d'abord, avec un deuxième compte Mollie) jusqu'à l'état « Prêt ».
- Événement payant publié, achat par carte de test sur la page de paiement de Mollie, retour sur la page des billets, e-mail avec PDF et fichier d'agenda, scan du billet sur `scanner.evoly.me`.
- Remboursement depuis le détail de la commande, puis webhook reçu (statut « Remboursé »).
- Essai Pro sans carte, puis abonnement pendant l'essai : vérification de 0,02 € sur la page de Mollie, remboursée, et e-mail annonçant le premier prélèvement. Depuis Free : abonnement payé sur la page de Mollie, retour sur la page Abonnement, webhook reçu (offre Pro active), facture envoyée.
- Domaine personnalisé de test : CNAME, vérification, certificat émis, page servie.
- Campagne de test à soi-même, puis statistiques de délivrabilité remontées par Resend.
- Tâches planifiées : chaque adresse répond 200 avec le secret, 401 sans.
- Site vitrine, depuis un poste qui a le dépôt : `python3 -I apps/web/tools/redirections.py https://evoly.me` ne
  trouve aucun défaut (chaque page du plan du site en 200, chaque ancienne adresse connue des moteurs en un seul saut
  permanent, une page inconnue en 404).
- Création rapide : `https://app.evoly.me/api/start/config` répond avec `Access-Control-Allow-Origin: https://evoly.me`
  à une demande venue de `https://evoly.me` ; `https://app.evoly.me/start` mène à `https://evoly.me/start/`.

## 14. Logo dans les boîtes de réception (BIMI, Apple)

- **Prérequis : DMARC en mode strict.** Un seul enregistrement `_dmarc.evoly.me` : d'abord `v=DMARC1; p=none; rua=mailto:dmarc@evoly.me; pct=100` pendant une à deux semaines (rapports : tous les envois légitimes, Resend et la messagerie OVH, doivent passer), puis `v=DMARC1; p=quarantine; rua=mailto:dmarc@evoly.me; pct=100`.
- **BIMI** : logo SVG Tiny PS publié par le site vitrine (`https://evoly.me/bimi-evoly.svg`, fichier `apps/web/static/bimi-evoly.svg`) et enregistrement `default._bimi.evoly.me` TXT `v=BIMI1; l=https://evoly.me/bimi-evoly.svg; a=;`. Sans certificat, seuls certains services (Yahoo, AOL) peuvent l'afficher, pour les gros expéditeurs.
- **Apple Mail et iCloud** : Branded Mail d'Apple Business Connect, gratuit, sans marque déposée : entreprise vérifiée par Apple, domaine vérifié par un enregistrement TXT (sous 14 jours), logo carré (PNG 1024 × 1024), DMARC en mode strict.
- **Gmail** : certificat obligatoire, CMC (logo utilisé depuis 12 mois, sans marque déposée) ou VMC (marque déposée, coche bleue), à ajouter dans `a=` de l'enregistrement BIMI.

## 15. Plan de salle d’après une photo (facultatif)

- Créer une clé sur console.anthropic.com, avec une limite de dépense mensuelle (une analyse coûte quelques centimes ; 20 au plus par organisation et par jour).
- Ajouter `ANTHROPIC_API_KEY="…"` au `.env` du serveur, puis `ops/deploy.sh`. Sans clé, la carte « D’après une photo » indique que la fonction n’est pas activée.
- L’image est envoyée à Anthropic pour l’analyse puis oubliée ; Anthropic figure parmi les sous-traitants de la politique de confidentialité. Si des organisateurs utilisent déjà Evoly, les prévenir 30 jours avant d’activer la fonction (accord de sous-traitance, article 4).

## Connexion avec Google

Les boutons « Continuer avec Google » de l'app et d'evoly.me/start, et l'invite Google One Tap d'evoly.me/start,
n'apparaissent que si `AUTH_GOOGLE_ID` et `AUTH_GOOGLE_SECRET` sont définis. Console Google Cloud, « API et services »
› « Identifiants », client OAuth « Application Web » d'Evoly :

- URI de redirection autorisé : `https://app.evoly.me/api/auth/callback/google` (la connexion revient toujours à
  l'app, même partie d'evoly.me/start) ;
- origine JavaScript autorisée : `https://evoly.me`, pour One Tap, qui s'affiche dans la page du site. Sans elle,
  l'invite ne paraît pas (les boutons marchent quand même). Google prévient qu'un changement prend de 5 minutes à
  quelques heures.

## Connexion avec Apple

Le bouton « Continuer avec Apple » n'apparaît que si `AUTH_APPLE_ID` et `AUTH_APPLE_SECRET` sont définis. Compte Apple Developer de l'équipe (le même que pour Apple Wallet), dans Certificates, Identifiers & Profiles.

1. **App ID** : Identifiers → App IDs, créer (ou reprendre) `me.evoly.app` et cocher « Sign in with Apple » (« Enable as a primary App ID »).
2. **Services ID** : Identifiers → Services IDs, créer `me.evoly.app.signin` : c'est `AUTH_APPLE_ID`. Cocher « Sign in with Apple », puis « Configure » : App ID principal `me.evoly.app`, domaine `app.evoly.me`, URL de retour `https://app.evoly.me/api/auth/callback/apple` ; « Done », « Continue », « Save ».
3. **Clé** : Keys, créer une clé « Sign in with Apple » rattachée à `me.evoly.app`, noter son Key ID et télécharger `AuthKey_<Key ID>.p8` (téléchargeable une seule fois). La ranger dans le gestionnaire de mots de passe, jamais sur le serveur ni dans le dépôt.
4. **Secret** : Apple n'accepte pas de mot de passe fixe, mais un jeton signé avec cette clé, valable 6 mois au plus. Sur un poste de confiance :

   ```
   node ops/apple-client-secret.mjs --team-id <Team ID> --key-id <Key ID> \
     --services-id me.evoly.app.signin --key AuthKey_<Key ID>.p8 --copier
   ```

   Le script demande d'abord à Apple s'il reconnaît ce secret, puis met les deux lignes du `.env` dans le presse-papiers
   du Mac, sans les afficher, et donne leur date d'expiration (180 jours). Sans `--copier`, il affiche
   `AUTH_APPLE_SECRET=…`.

5. **Serveur** : dans `/opt/evoly`, `sed -i '/^AUTH_APPLE_/d' .env && echo >> .env && cat >> .env`, coller les deux lignes
   (`AUTH_APPLE_ID=me.evoly.app.signin` et `AUTH_APPLE_SECRET=<jeton>`), Entrée, Ctrl + D, puis `ops/deploy.sh`. Apple renvoie la connexion par un formulaire envoyé depuis `https://appleid.apple.com` : l'app ajoute cette origine à ses origines de confiance dès que `AUTH_APPLE_ID` est défini (sinon la connexion échoue au retour).
6. **Adresses masquées** (« Masquer mon adresse e-mail ») : Apple ne relaie vers ces adresses (`…@privaterelay.appleid.com`) que les e-mails des domaines déclarés. Dans Services → « Sign in with Apple for Email Communication » → « Configure », déclarer les domaines `evoly.me` et `send.evoly.me` (l'expéditeur technique de Resend, celui qu'Apple compare au SPF) et l'adresse d'expédition `no-reply@evoly.me` (`EMAIL_FROM_DOMAIN`) ; les deux SPF sont déjà en place. Sans cela, les e-mails d'Evoly (vérification de l'adresse, mot de passe oublié, billets) n'arrivent pas à ces utilisateurs.
7. **Renouvellement** : générer un nouveau secret avant la date affichée (rappel dans `docs/A_FAIRE.md`), le mettre dans `.env`, puis `ops/deploy.sh`. Un secret expiré fait échouer toute connexion avec Apple (`invalid_client`) ; les autres connexions ne sont pas touchées.

## Prospection (back-office)

Les lots d'e-mails de prospection rédigés par Claude se collent dans `/admin/prospection` (compte d'équipe Evoly, niveau administrateur). Ils partent un à un par les boîtes de prospection, jamais par Resend ni depuis evoly.me.

1. **Boîtes d'envoi** : `/admin/prospection/boites`. Pour chaque boîte : nom affiché, adresse, serveur d'envoi (chez LWS, `mail.<domaine>`, port 465), identifiant, mot de passe (chiffré en base), plafond par jour et date de début. « Tester la connexion » vérifie les réglages sans rien envoyer.
2. **Capacité** : chaque boîte monte en charge toute seule, 15 e-mails par jour la première semaine, 25 la deuxième, puis son plafond ; on retire ce qu'elle a déjà envoyé ou programmé dans la journée. Le total de toutes les boîtes s'affiche en haut de `/admin/prospection` : c'est le nombre d'e-mails à demander à Claude.
3. **Envoi** : coller le lot répartit les e-mails au hasard entre les boîtes selon leur place, et chaque boîte envoie à son rythme (2 à 5 minutes entre deux e-mails, `PROSPECTION_DELAY_SECONDS`). Ce qui dépasse la capacité du jour attend : un bouton l'envoie le lendemain.
4. **Tâche planifiée** : `prospection`, chaque minute (crontab).

La page Prospects garde le statut et les notes de chaque organisation ; une organisation marquée « Exclu » ou « Pas intéressé » n'est plus jamais contactée.

## Accès complet à la base (pgAdmin)

pgAdmin est servi sur `https://app.<domaine>/pgadmin` (lien « Base de données » du back-office, pour les administrateurs). Trois verrous successifs (RG-ADM-01) : Caddy demande d'abord à l'app si le visiteur est un administrateur Evoly connecté avec sa double authentification (sinon : connexion, double authentification, ou « introuvable ») ; puis la connexion propre de pgAdmin ; puis le mot de passe de la base. Le conteneur pgAdmin n'est jamais exposé directement.

1. Dans `.env` : `PGADMIN_EMAIL` (l'e-mail de connexion à pgAdmin) et `PGADMIN_PASSWORD` (généré par `ops/new-env.sh` sur un nouveau serveur ; sinon, un mot de passe fort : `openssl rand -hex 24`).
2. `ops/deploy.sh` : il démarre pgAdmin et, quand le Caddyfile a changé, le vérifie (`caddy validate`) avant de recréer Caddy ; un Caddyfile refusé laisse l'ancien en service, avec le détail de l'erreur. À la main : `docker compose up -d pgadmin`, puis `docker compose up -d --no-deps --force-recreate caddy` (le Caddyfile est monté comme un fichier : après un `git pull`, un simple `caddy reload` relirait l'ancien).
3. Se connecter au back-office (`/admin`) avec un compte administrateur, ouvrir « Base de données », se connecter à pgAdmin. Le serveur « Evoly (production) » est déjà déclaré : saisir une fois le mot de passe de la base (`POSTGRES_PASSWORD` de `.env`), qu'on peut faire retenir par pgAdmin.

Prudence : c'est un accès complet, en écriture. Pour explorer sans risque, voir la section suivante.

Les sauvegardes nocturnes (section 10) restent le filet de sécurité : avant une modification importante à la main, lancer `ops/backup.sh`.

## Lire la base depuis un poste (lecture seule)

Pour répondre à une question sur les organisations, les événements ou les ventes sans ouvrir pgAdmin (RG-ADM-06). Une clé SSH ne sait faire que cela : poser une question SQL et recevoir la réponse. Aucun port n'est ouvert, aucun mot de passe n'existe.

1. Sur le poste, une clé réservée : `ssh-keygen -t ed25519 -f ~/.ssh/evoly_lecture -N "" -C evoly-lecture`.
2. Sur le serveur, avec l'utilisateur `evoly`, dans `/opt/evoly`, avec la clé publique (`evoly_lecture.pub`) entre guillemets :

   ```
   ops/lecture.sh ouvrir "ssh-ed25519 AAAA… evoly-lecture"
   ```

   Le compte `evoly_lecture` est créé dans la base, la clé ajoutée à `~/.ssh/authorized_keys`, et un essai dit combien d'organisations sont lues.

3. Depuis le poste : `ssh -i ~/.ssh/evoly_lecture -o IdentitiesOnly=yes evoly@<serveur> <<< 'select count(*) from "Event"'`. La réponse arrive en CSV.

- **Fermer** : `ops/lecture.sh fermer` retire les clés de lecture et le compte de la base, sans toucher aux autres clés.
- **Ce qui reste caché** : les secrets et ce qui désigne un acheteur, listés dans `packages/db/prisma/sql/lecture.sql`. `select *` est donc refusé sur une table qui en contient : nommer les colonnes. Celles qui se lisent : `select table_name, column_name from information_schema.column_privileges`.
- **Après une migration**, `ops/deploy.sh` refait les droits ; une colonne nouvelle reste fermée jusque-là. `ops/restore.sh` les refait aussi.
- **Limites** : 20 secondes par question, trois questions à la fois. Pas de question longue pendant une mise à jour : une migration l'attendrait.
- **Journal** : `journalctl -t evoly-lecture` montre tout ce qui a été demandé.
- **Données personnelles** : les noms et les adresses des comptes organisateurs se lisent. Un assistant qui pose les questions les reçoit : son fournisseur figure parmi les sous-traitants de la politique de confidentialité, et rien n'est recopié ailleurs.
