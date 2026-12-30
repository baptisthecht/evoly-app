import { buildCsp } from "./src/lib/csp";
import { PREPARED_SECONDS } from "./src/lib/preparePages";
import {
  POSTHOG_ASSETS,
  POSTHOG_INGEST,
  POSTHOG_RELAY,
} from "./src/lib/posthog";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Politique de contenu : scripts, cadres et connexions limités à l'app ; jamais intégrée dans un autre site.
// « unsafe-inline » reste nécessaire aux scripts de démarrage de Next.js (pas de nonce) ; en production seulement
// (le mode développement exige en plus « unsafe-eval »).
const csp = buildCsp();

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // caméra autorisée pour l'app elle-même : le scanner des entrées en a besoin ; le paiement se fait sur la page de Mollie
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=()",
  },
  // HTTPS obligatoire (ignoré par les navigateurs en HTTP, donc sans effet en développement)
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Content-Security-Policy", value: csp }]
    : []),
];

// PostHog (docs/TRACKING.md) : en production, Caddy relaie /relais (ops/Caddyfile) ; en développement, Next.js le fait,
// pour essayer avec une clé de projet (NEXT_PUBLIC_POSTHOG_KEY). Ses adresses finissent par « / » : pas de redirection.
const posthogRelay =
  process.env.NODE_ENV === "production"
    ? {}
    : {
        skipTrailingSlashRedirect: true,
        async rewrites() {
          return [
            {
              source: `${POSTHOG_RELAY}/static/:path*`,
              destination: `${POSTHOG_ASSETS}/static/:path*`,
            },
            {
              source: `${POSTHOG_RELAY}/array/:path*`,
              destination: `${POSTHOG_ASSETS}/array/:path*`,
            },
            {
              source: `${POSTHOG_RELAY}/:path*`,
              destination: `${POSTHOG_INGEST}/:path*`,
            },
          ];
        },
      };

// mesure de la couverture des parcours complets (E2E_COVERAGE=1) : cartes de correspondance vers les sources, jamais en production
const coverage = process.env.E2E_COVERAGE === "1";

const config: NextConfig = {
  reactStrictMode: true,
  ...(coverage ? { productionBrowserSourceMaps: true } : {}),
  experimental: {
    ...(coverage ? { serverSourceMaps: true } : {}),
    // une page préparée avant le clic (PreparePages) n'est gardée que 30 secondes, le minimum de Next.js, au lieu de cinq
    // minutes
    staleTimes: { static: PREPARED_SECONDS },
    // Next.js devine la page suivante d'après son adresse, sans savoir remplir nos emplacements en [...rest] (en-tête, barre latérale,
    // barre du bas) : un filtre ou un onglet demandait la page deux fois, et une page préparée pouvait ne jamais s'afficher
    optimisticRouting: false,
  },
  poweredByHeader: false,
  ...posthogRelay,
  transpilePackages: ["@evoly/core", "@evoly/db", "@evoly/i18n", "@evoly/ui"],
  serverExternalPackages: ["@node-rs/argon2"],
  async headers() {
    // module intégrable (section 9.26) : ni X-Frame-Options ni CSP fixes, l'intercepteur pose frame-ancestors avec les sites déclarés
    const embedHeaders = securityHeaders.filter(
      (h) => h.key !== "X-Frame-Options" && h.key !== "Content-Security-Policy",
    );
    return [
      { source: "/((?!integre/).*)", headers: securityHeaders },
      { source: "/integre/:path*", headers: embedHeaders },
    ];
  },
};

export default withNextIntl(config);
