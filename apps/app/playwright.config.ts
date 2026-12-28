import { defineConfig } from "@playwright/test";

/**
 * Tests de parcours complets (CDC 14.1). Prérequis : app démarrée sur une base de test,
 * EMAIL_OUTBOX_DIR défini (les e-mails y sont écrits au lieu d'être envoyés).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  // le site vitrine (apps/web) : la création rapide evoly.me/start, servie à l'adresse NEXT_PUBLIC_SITE_URL des
  // parcours (http://localhost:3000), comme evoly.me devant app.evoly.me ; l'app est démarrée avant (ops/e2e.sh, CI)
  webServer: {
    command: "python3 ../web/tools/site-des-parcours.py",
    url: "http://127.0.0.1:3000/start/",
    reuseExistingServer: false,
    timeout: 60_000,
  },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001",
    // un organisateur français (docs/DECISIONS.md, « La France d'abord ») : la langue et le fuseau de l'appareil, qui
    // donne le pays de l'organisation (RG-ONB-09), le même sur un Mac et dans l'intégration continue
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    // les domaines en .test (domaines personnalisés des tests) pointent vers le serveur local
    launchOptions: {
      ...(process.env.E2E_CHROMIUM_PATH
        ? { executablePath: process.env.E2E_CHROMIUM_PATH }
        : {}),
      args: ["--host-resolver-rules=MAP *.test 127.0.0.1"],
    },
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
