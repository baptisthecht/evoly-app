#!/usr/bin/env bash
# Mise à jour d'Evoly sans coupure : la nouvelle version démarre à côté de l'ancienne et ne la remplace qu'une fois saine
# (contrôle de santé du Dockerfile). Pendant la bascule, Caddy réessaie au lieu d'afficher une erreur (ops/Caddyfile).
# Si la nouvelle version ne démarre pas, elle est abandonnée et l'ancienne reste en ligne.
# Règle : les migrations doivent rester compatibles avec la version en cours (ajouts de tables ou de colonnes ;
# pas de suppression ni de renommage dans le même déploiement), puisqu'elle sert encore pendant quelques secondes.
set -euo pipefail
cd "$(dirname "$0")/.."

# empreinte du Caddyfile avant la mise à jour : il est monté comme un fichier, et le conteneur de Caddy garde l'ancien après un
# « git pull » qui le remplace (nouvel inode) ; un simple rechargement relirait alors l'ancienne configuration
empreinte_caddy() { cat ops/Caddyfile ops/caddy/ovh.caddyfile 2>/dev/null | sha256sum | cut -d' ' -f1; }
caddy_avant=$(empreinte_caddy)
git pull --ff-only
python3 apps/web/build.py >/dev/null
python3 apps/web/legal.py >/dev/null
docker compose build app
# Caddy et son module d'OVH : construits une fois par version, l'étiquette de compose.yaml (deux ou trois minutes) ; reconstruits à
# chaque fois, ils changeraient d'empreinte et Caddy redémarrerait. Construction ratée : celui qui tourne reste en service
caddy_pret=oui
docker image inspect "$(sed -n 's/^ *image: \(evoly-caddy:\)/\1/p' compose.yaml)" >/dev/null 2>&1 || docker compose build caddy >/dev/null 2>&1 || caddy_pret=non
docker compose run --rm --no-deps -v "$PWD/packages/db/prisma:/app/packages/db/prisma:ro" app sh -c "cd /app/packages/db && npx prisma migrate deploy"
# les colonnes ajoutées par une migration, pour le compte de lecture s'il est ouvert (ops/lecture.sh) ; jamais de quoi arrêter une mise à jour
ops/lecture.sh droits || echo "Droits de lecture non refaits : l'accès garde les anciens. Détail : ops/lecture.sh droits"

healthy() { [ "$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}aucun{{end}}' "$1" 2>/dev/null)" = "healthy" ]; }

old=$(docker compose ps -q app | head -n 1)
if [ -z "$old" ]; then
  docker compose up -d
else
  # 1. la nouvelle version démarre à côté de l'ancienne, qui continue de servir
  docker compose up -d --no-deps --no-recreate --scale app=2 app
  new=$(docker compose ps -q app | grep -vx "$old" | head -n 1)
  for _ in $(seq 1 90); do
    healthy "$new" && break
    sleep 2
  done
  if ! healthy "$new"; then
    docker logs --tail 60 "$new" || true
    docker stop "$new" >/dev/null || true
    docker rm "$new" >/dev/null || true
    echo "La nouvelle version ne démarre pas : elle est abandonnée, l'ancienne reste en ligne (journal ci-dessus)."
    exit 1
  fi
  # 2. l'ancienne finit ses requêtes en cours puis s'arrête ; Caddy n'envoie plus qu'à la nouvelle
  sleep 3
  docker stop -t 30 "$old" >/dev/null
  docker rm "$old" >/dev/null
  docker compose up -d --no-deps --no-recreate --scale app=1 app
  # 3. services ajoutés depuis le dernier déploiement (pgAdmin…) : démarrés, sans toucher à ceux qui tournent déjà
  docker compose up -d --no-deps --no-recreate pgadmin || echo "pgAdmin ne démarre pas : vérifier PGADMIN_EMAIL et PGADMIN_PASSWORD dans .env"
  # 4. Caddy : recréé si le Caddyfile a changé (le conteneur ne verrait que l'ancien fichier, une ou deux secondes de coupure) ;
  #    sinon recréé seulement si sa configuration Docker a changé, puis rechargé à chaud
  if [ "$caddy_pret" = non ]; then
    echo "Caddy ne se construit pas : l'ancien reste en service. Détail : docker compose build caddy"
  elif [ "$(empreinte_caddy)" != "$caddy_avant" ]; then
    # le nouveau Caddyfile est d'abord vérifié : refusé, il mettrait tout le site hors ligne ; l'ancien reste alors en service
    if docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
      docker compose up -d --no-deps --force-recreate caddy
    else
      echo "Caddyfile refusé : l'ancien reste en service. Détail : docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile"
    fi
  else
    docker compose up -d --no-deps caddy
    docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || true
  fi
  # contrôle : Caddy doit lire exactement le Caddyfile du dépôt
  if [ "$(docker compose exec -T caddy sha256sum /etc/caddy/Caddyfile | cut -d' ' -f1)" != "$(sha256sum ops/Caddyfile | cut -d' ' -f1)" ]; then
    echo "Attention : Caddy ne lit pas le Caddyfile du dépôt. Lancer : docker compose up -d --no-deps --force-recreate caddy"
  fi
fi
docker image prune -f >/dev/null
for _ in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    echo "Déployé sans coupure : Evoly répond."
    exit 0
  fi
  sleep 2
done
echo "Evoly ne répond pas après le déploiement : docker compose logs app caddy"
exit 1
