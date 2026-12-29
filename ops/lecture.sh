#!/usr/bin/env bash
# Lire la base de production depuis un poste, sans pouvoir y écrire (docs/DEPLOIEMENT.md, « Lire la base depuis un poste »).
# Sur le serveur, avec l'utilisateur evoly, dans /opt/evoly :
#   ops/lecture.sh ouvrir "ssh-ed25519 AAAA… nom"   ouvre l'accès à cette clé
#   ops/lecture.sh fermer                           le ferme : les clés de lecture et le compte de la base
#   ops/lecture.sh droits                           refait les droits, s'il est ouvert (ops/deploy.sh, ops/restore.sh)
# Sans mot, c'est ce que fait la clé, et rien d'autre : une question SQL sur l'entrée standard, sa réponse en CSV.
# La protection vient de PostgreSQL, pas de ce script : le compte evoly_lecture n'a que des droits de lecture, sans les secrets ni
# ce qui désigne un acheteur (packages/db/prisma/sql/lecture.sql).
set -euo pipefail
cd "$(dirname "$0")/.."
compte=evoly_lecture
cles="$HOME/.ssh/authorized_keys"
base() { docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 -d evoly -U evoly "$@"; }
ouvert() { [ "$(base -tAc "select count(*) from pg_roles where rolname = '$compte'" </dev/null)" = 1 ]; }

case "${1:-}" in
  "")
    sql=$(head -c 20001)
    if [ -z "$sql" ]; then echo "Une question SQL est attendue sur l'entrée standard." >&2; exit 2; fi
    if [ "${#sql}" -gt 20000 ]; then echo "Question trop longue : 20 000 caractères au plus." >&2; exit 2; fi
    logger -t evoly-lecture -- "${sql:0:2000}" || true # chaque question reste au journal : journalctl -t evoly-lecture
    # un commentaire d'abord : psql n'y lit alors aucune de ses propres commandes (« \! », « \c »), tout part tel quel à la base
    docker compose exec -T db timeout -k 5 30 psql -X -q -v ON_ERROR_STOP=1 -d evoly -U "$compte" --csv -c "/* lecture */ $sql" </dev/null
    ;;
  droits)
    if ouvert; then base < packages/db/prisma/sql/lecture.sql; fi
    ;;
  ouvrir)
    cle="${2:-}"
    if ! [[ "$cle" =~ ^ssh-ed25519\ AAAA[A-Za-z0-9+/]{64}(\ [A-Za-z0-9._@-]+)?$ ]]; then
      echo "Une clé publique est attendue, entre guillemets : ops/lecture.sh ouvrir \"ssh-ed25519 AAAA… nom\"" >&2
      exit 2
    fi
    base < packages/db/prisma/sql/lecture.sql
    ligne="restrict,command=\"$PWD/ops/lecture.sh\" $cle"
    mkdir -p "$HOME/.ssh" && touch "$cles" && chmod 700 "$HOME/.ssh" && chmod 600 "$cles"
    if ! grep -qxF "$ligne" "$cles"; then
      if [ -n "$(tail -c 1 "$cles")" ]; then echo >> "$cles"; fi
      echo "$ligne" >> "$cles"
    fi
    echo "Essai : $(ops/lecture.sh <<< 'select count(*) from "Organization"' | tail -n 1) organisations lues."
    echo "Accès ouvert, en lecture seule. Pour le fermer : ops/lecture.sh fermer"
    ;;
  fermer)
    if [ -f "$cles" ]; then
      # code 1 : plus aucune ligne, ce n'est pas une erreur ; toute autre arrête ici, sans toucher au fichier des clés
      (umask 077; grep -vF "command=\"$PWD/ops/lecture.sh\"" "$cles" > "$cles.nouveau" || [ $? -eq 1 ])
      mv "$cles.nouveau" "$cles"
    fi
    if ouvert; then base -c "DROP OWNED BY $compte" -c "DROP ROLE $compte"; fi
    echo "Accès fermé."
    ;;
  *)
    sed -n '3,7s/^# \{0,1\}//p' "$0" >&2
    exit 2
    ;;
esac
