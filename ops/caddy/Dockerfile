# Caddy avec le module DNS d'OVH : il prouve que evoly.me est à nous, d'où un seul certificat pour toutes les adresses
# d'organisateur (ops/certificat.sh, docs/DEPLOIEMENT.md). Versions fixées, à changer ensemble et après 14 jours
# (docs/MAINTENANCE.md), avec l'étiquette de compose.yaml. Construit sur le serveur par ops/deploy.sh.
FROM caddy:2.11.9-builder AS construction
RUN xcaddy build v2.11.9 --with github.com/caddy-dns/ovh@v1.1.1 && rm -rf /root/.cache /go/pkg

FROM caddy:2.11.9
COPY --from=construction /usr/bin/caddy /usr/bin/caddy
