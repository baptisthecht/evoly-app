#!/usr/bin/env bash
# Un seul certificat pour toutes les adresses d'organisateur, *.evoly.me (RG-DOM-03), au lieu d'un par adresse.
# À lancer une fois, en tant qu'evoly, depuis /opt/evoly, avec un jeton OVH (docs/DEPLOIEMENT.md, « Un seul certificat pour
# toutes les adresses ») : ses trois clés sont demandées, puis gardées dans .env. Le site en ligne n'est touché qu'à la
# troisième étape :
#   1. essai au bac à sable de Let's Encrypt : prouve que les clés et le DNS marchent, sans rien consommer ;
#   2. le vrai certificat, obtenu par un second Caddy, à côté de celui qui sert ;
#   3. Caddy passe dessus (une ou deux secondes) ; s'il ne le présente pas, retour à un certificat par adresse.
# usage : ops/certificat.sh            mettre en place (peut être relancé)
#         ops/certificat.sh etat       ce que Caddy présente, et jusqu'à quand ; en échec à moins de 10 jours de la fin
#         ops/certificat.sh retirer    revenir à un certificat par adresse
set -euo pipefail
cd "$(dirname "$0")/.."

reglage() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"' \r" || true; }
poser() { # poser NOM valeur : dans .env, à la place de l'ancienne valeur ou à la fin
  if grep -q "^$1=" .env; then sed -i "s/^$1=.*/$1=\"$2\"/" .env
  else [ -z "$(tail -c1 .env)" ] || echo >> .env; echo "$1=\"$2\"" >> .env; fi
}
domaine="$(reglage NEXT_PUBLIC_BASE_DOMAIN)"
[ -n "$domaine" ] || { echo "NEXT_PUBLIC_BASE_DOMAIN manque dans .env"; exit 2; }
nom=evoly-certificat
marge=$((10 * 86400)) # Caddy renouvelle 30 jours avant la fin : à 10 jours, le renouvellement est en panne

# ce que Caddy présente pour une adresse que personne n'utilise : seul le certificat commun peut la couvrir
etat() {
  local pem
  pem="$(openssl s_client -connect "${CERTIFICAT_HOTE:-127.0.0.1:443}" -servername "controle-$RANDOM.$domaine" </dev/null 2>/dev/null | openssl x509 2>/dev/null)" || pem=""
  if ! openssl x509 -noout -ext subjectAltName <<<"$pem" 2>/dev/null | grep -qF "DNS:*.$domaine"; then echo "Certificat commun : absent"; return 1; fi
  echo "Certificat commun *.$domaine : jusqu'au $(date -d "$(openssl x509 -noout -enddate <<<"$pem" | cut -d= -f2)" +%d/%m/%Y)"
  if ! openssl x509 -noout -checkend "$marge" <<<"$pem" >/dev/null; then echo "Il expire dans moins de 10 jours : renouvellement en panne"; return 1; fi
}

demander_cles() { # celles qui manquent dans .env ; ce qui est collé ne s'affiche pas
  local cle valeur
  for cle in OVH_APPLICATION_KEY OVH_APPLICATION_SECRET OVH_CONSUMER_KEY; do
    [ -z "$(reglage "$cle")" ] || continue
    [ -t 0 ] || { echo "$cle manque dans .env (docs/DEPLOIEMENT.md, « Un seul certificat pour toutes les adresses »)"; exit 2; }
    read -rsp "$cle, à coller puis Entrée (rien ne s'affiche) : " valeur; echo
    [[ "$valeur" =~ ^[A-Za-z0-9]{16,64}$ ]] || { echo "Ce n'est pas une clé d'OVH (16 ou 32 lettres et chiffres). Relancer."; exit 2; }
    poser "$cle" "$valeur"
  done
}

appliquer() {
  docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || return 1
  docker compose up -d --no-deps caddy >/dev/null 2>&1
}

obtenir() { # obtenir [options de docker compose run] : le second Caddy, jusqu'au certificat ou au premier échec
  local sortie echec=""
  docker rm -f "$nom" >/dev/null 2>&1 || true
  sortie="$(docker compose run -d --no-deps --name "$nom" "$@" \
    -v "$PWD/ops/caddy/obtenir.caddyfile:/etc/caddy/Caddyfile:ro" caddy 2>&1)" || { echo "$sortie"; return 1; }
  for _ in $(seq 1 "${CERTIFICAT_ATTENTE:-90}"); do
    if docker exec "$nom" sh -c "cat /data/caddy/certificates/*/wildcard_.$domaine/*.crt" 2>/dev/null | openssl x509 -noout -checkend "$marge" >/dev/null 2>&1; then
      docker rm -f "$nom" >/dev/null
      return 0
    fi
    echec="$(docker logs "$nom" 2>&1 | grep -m1 -E '"msg":"will retry"|^Error' || true)"
    { [ -z "$echec" ] && [ "$(docker inspect -f '{{.State.Running}}' "$nom" 2>/dev/null)" = true ]; } || break
    sleep 5
  done
  docker rm -f "$nom" >/dev/null 2>&1 || true
  echo "Pas obtenu : $(sed -E 's/.*"error":"//; s/ \(order=.*//; s/","attempt".*//; s/\\"/"/g' <<<"${echec:-aucune réponse à temps}" | cut -c1-400)"
  if grep -qE 'OVH[^ ]* API error \(status code 40[0-9]\)' <<<"$echec"; then
    for cle in OVH_APPLICATION_KEY OVH_APPLICATION_SECRET OVH_CONSUMER_KEY; do poser "$cle" ""; done
    echo "OVH refuse ce jeton : ses clés sont retirées de .env. Relancer, elles seront redemandées."
  fi
  echo "Rien n'a changé en ligne."
  return 1
}

case "${1:-}" in
  etat) etat; exit $? ;;
  retirer)
    poser CADDY_ADRESSES ""
    appliquer
    echo "Retour à un certificat par adresse, demandé à la première visite."
    exit 0 ;;
  "") ;;
  *) echo "usage : ops/certificat.sh [etat | retirer]"; exit 2 ;;
esac

demander_cles
echo "1/3 Essai au bac à sable de Let's Encrypt (quelques minutes au plus)"
effacer_essai() { docker volume rm evoly-certificat-essai >/dev/null 2>&1 || true; }
effacer_essai
obtenir -v evoly-certificat-essai:/data -e AUTORITE=https://acme-staging-v02.api.letsencrypt.org/directory || { effacer_essai; exit 1; }
effacer_essai

echo "2/3 Le vrai certificat"
obtenir || exit 1

echo "3/3 Caddy passe dessus"
poser CADDY_ADRESSES commun
appliquer || { poser CADDY_ADRESSES ""; echo "Configuration refusée : rien n'a changé en ligne."; exit 1; }
for _ in $(seq 1 12); do
  if etat >/dev/null 2>&1 && curl -fsS -o /dev/null --max-time 10 --resolve "app.$domaine:443:127.0.0.1" "https://app.$domaine/api/health"; then
    etat
    echo "En place : les nouvelles adresses n'attendent plus de certificat."
    exit 0
  fi
  sleep 5
done
poser CADDY_ADRESSES ""
appliquer || true
echo "Caddy ne présente pas le certificat commun : retour à un certificat par adresse. Voir docker compose logs --tail 50 caddy"
exit 1
