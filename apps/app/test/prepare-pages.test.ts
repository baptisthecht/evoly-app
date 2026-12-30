import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pageToPrepare, PREPARED_SECONDS } from "../src/lib/preparePages";

const APP = path.join(__dirname, "../src/app");
const HERE = "https://app.evoly.me/o/mon-asso/events";

/** Une adresse d'exemple par fichier de route : les dossiers entre parenthèses n'y sont pas, un paramètre vaut « x1 ». */
const address = (file: string) => example(file) || "/";
const example = (file: string) =>
  `/${path.dirname(file)}`
    .replace(/\/\([^/]+\)/g, "")
    .replace(/^\/site\/\[sub\]/, "")
    .replace(/^\/o\/\[orgSlug\]/, "/o/mon-asso")
    .replace(/\[\.\.\.[^\]]+\]/g, "x1/photo.jpg")
    .replace(/\[[^\]]+\]/g, "x1");

const files = (name: string) =>
  (readdirSync(APP, { recursive: true }) as string[]).filter(
    (f) => path.basename(f) === name,
  );

describe("pages préparées avant le clic (PreparePages)", () => {
  it("ne demande jamais une route : export, fichier, redirection, lien à usage unique", () => {
    const routes = files("route.ts").filter((f) =>
      /export (?:async function|const) GET\b|export \{[^}]*\bGET\b/.test(
        readFileSync(path.join(APP, f), "utf8"),
      ),
    );
    expect(routes.length).toBeGreaterThan(30);
    expect(
      routes.map(address).filter((a) => pageToPrepare({ href: a }, HERE)),
    ).toEqual([]);
  });

  it("ne demande jamais une page ouverte par le lien d'un e-mail, qui agit en s'ouvrant", () => {
    for (const a of [
      "/invitations/x1",
      "/rappel/x1",
      "/verify-email?token=x1",
      "/arret-rappels/x1",
    ])
      expect(pageToPrepare({ href: a }, HERE), a).toBeNull();
  });

  it("prépare les pages de l'espace, de la billetterie et de l'administration", () => {
    // « @header », « @sidebar »… : des morceaux de la page affichée, sans adresse à eux
    const refused = files("page.tsx")
      .filter((f) => !f.includes("@"))
      .map(address)
      .filter((a) => !pageToPrepare({ href: a }, HERE));
    // seules exceptions : les liens des e-mails, la page où l'on est, l'écran des entrées, le module d'un autre site…
    expect(
      refused
        .filter(
          (a) =>
            !/^\/(?:invitations|rappel|verify-email|arret-rappels|scanner|integre)(?:\/|$)/.test(
              a,
            ) && a !== "/o/mon-asso/events",
        )
        .sort(),
      // … et les pages qui écrivent en s'affichant : les approcher de la souris ne doit rien changer
    ).toEqual([
      "/billets/x1",
      "/boutique/commande/x1",
      "/compte/securite",
      "/o/mon-asso/events/x1/emails",
      "/o/mon-asso/events/x1/seating",
      "/o/mon-asso/settings/payments",
      "/onboarding",
    ]);
  });

  it("ouvrir une autre organisation attend le clic (RG-AUTH-07)", () => {
    expect(pageToPrepare({ href: "/o/autre" }, HERE)).toBeNull();
    expect(
      pageToPrepare({ href: "/o/mon-asso" }, "https://app.evoly.me/onboarding"),
    ).toBeNull();
    expect(
      pageToPrepare({ href: "/o/mon-asso/orders?tab=blocked" }, HERE),
    ).toBe("/o/mon-asso/orders?tab=blocked");
  });

  it("laisse les autres sites, les nouveaux onglets, les téléchargements et les ancres", () => {
    const at = "https://mon-asso.evoly.me/concert";
    for (const link of [
      { href: "https://evoly.me/start/" },
      { href: "mailto:x1@example.test" },
      { href: "http://[" },
      { href: "/billets", target: "_blank" },
      { href: "/billets", download: true },
      { href: "#lieu" },
    ])
      expect(pageToPrepare(link, at), link.href).toBeNull();
    expect(pageToPrepare({ href: "/billets", target: "_self" }, at)).toBe(
      "/billets",
    );
    expect(pageToPrepare({ href: "https://mon-asso.evoly.me/" }, at)).toBe("/");
  });

  it("n'est gardée que trente secondes, pas les cinq minutes de Next.js", () => {
    const config = readFileSync(
      path.join(__dirname, "../next.config.ts"),
      "utf8",
    );
    expect(PREPARED_SECONDS).toBe(30);
    expect(config).toContain("staleTimes: { static: PREPARED_SECONDS }");
  });
});
