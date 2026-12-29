#!/usr/bin/env bash
# Le site répond-il aussi vite pendant une mise à jour ? À lancer depuis un poste, jamais depuis le serveur :
#   ops/mesure.sh 20    20 minutes, à partir de trois minutes avant la mise à jour ; Ctrl-C donne le bilan plus tôt
# Une page par seconde vers l'application, le site et Cloudflare, le témoin, chacun sur une connexion gardée ouverte, et un
# nouveau visiteur toutes les 15 secondes vers le site et Cloudflare. Jamais une connexion neuve par seconde : la ligne du
# poste finit par en perdre, vers n'importe quel site, et Evoly a l'air en panne alors qu'il répond (docs/DEPLOIEMENT.md,
# « Mesurer le site pendant une mise à jour »).
set -euo pipefail
export LC_ALL=C
minutes="${1:-20}"
releve="$(mktemp -t evoly-mesure.XXXXXX)"

# nom, adresse, pages par minute, options de curl ; une ligne par page : minute, nom, code, durée en secondes. curl l'écrit
# dans la sortie des erreurs, la seule qu'il n'attende pas de remplir : chaque page porte sa vraie minute
sonde() {
  curl -4 -s --rate "$3/m" --connect-timeout 4 -m 10 -A mesure -o /dev/null "${@:4}" \
    -w '%{stderr}%{http_code} %{time_total}\n' "$2?n=[1-$((minutes * $3))]" 2>&1 |
    while read -r page; do echo "$(date +%H:%M) $1 $page" >> "$releve"; done
}

trap 'for p in $(jobs -p); do pkill -P "$p" curl || true; done' INT TERM
site=https://evoly.me/robots.txt temoin=https://www.cloudflare.com/cdn-cgi/trace
{
  sonde application https://app.evoly.me/api/health 60 &
  sonde site "$site" 60 &
  sonde Cloudflare "$temoin" 60 &
  sonde site-nouveau "$site" 4 --http1.1 -H 'Connection: close' &
  sonde Cloudflare-nouveau "$temoin" 4 --http1.1 -H 'Connection: close' &
} 2>/dev/null
wait || wait

{ cat "$releve"; sed 's/^[0-9:]*/total/' "$releve"; } | sort -k1,1 -k2,2 -k4,4n | awk '
  $1 != m { h[++k] = m = $1 }
  { c = $1 SUBSEP $2; t[c]++; if ($3 ~ /^[234]/) d[c, ++n[c]] = $4 * 1000 }
  END {
    split("application site Cloudflare site-nouveau Cloudflare-nouveau", s, " ")
    printf "%-7s", "heure"; for (j = 1; j <= 5; j++) printf "%-23s", s[j]; print ""
    for (i = 1; i <= k; i++) {
      printf "%-7s", h[i]
      for (j = 1; j <= 5; j++) {
        c = h[i] SUBSEP s[j]; v = t[c] ? n[c] + 0 "/" t[c] : ""
        if (n[c]) v = v sprintf(" %d ms (%d)", d[c, int((n[c] + 1) / 2)], d[c, n[c]])
        printf "%-23s", v
      }
      print ""
    }
  }'
echo "Pages reçues sur demandées, durée de la moitié des pages (de la plus lente). « nouveau » : une connexion neuve à chaque page."
echo "Si Cloudflare ralentit ou échoue aussi, c'est la ligne du poste. Relevé complet : $releve"
