import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { SHARE_VERSION } from "@/app/(auth)/shareVersion";
import { socialArrival } from "@/lib/socialArrival";
import { proxy } from "@/proxy";

const SITE = "https://evoly.me";
const arrive = (
  adresse: string,
  headers: Record<string, string> = {},
  signedIn = false,
) =>
  socialArrival({
    url: new URL(adresse, "https://app.evoly.me"),
    headers: new Headers({ "accept-language": "fr-BE,fr;q=0.9", ...headers }),
    signedIn,
    siteUrl: SITE,
  });
const facebook = { referer: "https://lm.facebook.com/" };

describe("lien de l'application partagé sur un réseau social (RG-AUTH-14)", () => {
  it("sans session, l'entrée et la connexion mènent au site, la provenance notée", () => {
    const attendu =
      "https://evoly.me/?utm_source=facebook&utm_medium=social&utm_campaign=lien-connexion";
    expect(arrive("/login", facebook)).toBe(attendu);
    expect(arrive("/", { referer: "https://www.facebook.com/" })).toBe(attendu);
    // l'application de Facebook ne donne pas toujours la provenance : son lien porte « fbclid », qui ne suit pas
    expect(arrive("/login?fbclid=IwAR0abc")).toBe(attendu);
    expect(arrive("/login", { referer: "https://l.instagram.com/" })).toContain(
      "utm_source=instagram",
    );
    expect(arrive("/login", { referer: "https://t.co/abc" })).toContain(
      "utm_source=x&",
    );
  });

  it("dans la langue du visiteur, avec les paramètres de campagne du lien quand il en a", () => {
    expect(
      arrive("/login", { ...facebook, "accept-language": "nl-BE" }),
    ).toMatch(/^https:\/\/evoly\.me\/nl\/\?utm_source=facebook/);
    expect(
      arrive("/login?utm_source=affiche&utm_campaign=noel&x=1", facebook),
    ).toBe("https://evoly.me/?utm_source=affiche&utm_campaign=noel");
  });

  it("la connexion reste la connexion : session, page demandée, lien d'un e-mail, parrainage, site, moteur, autre page", () => {
    expect(arrive("/login", facebook, true)).toBeNull();
    for (const p of [
      "next=%2Fo%2Fclub",
      "reset=1",
      "verified=1",
      "error=access_denied",
      "ref=ab12",
      "offre=noel",
      "lieu=AB12",
      "plan=pro",
    ])
      expect(arrive(`/login?${p}`, facebook)).toBeNull();
    // « Se connecter » du site, arrivé lui-même de Facebook : jamais renvoyé au site
    expect(
      arrive("/login?fbclid=IwAR0abc", { referer: "https://evoly.me/" }),
    ).toBeNull();
    expect(
      arrive("/login", { referer: "https://club.evoly.me/bal" }),
    ).toBeNull();
    expect(arrive("/login", { referer: "https://www.google.com/" })).toBeNull();
    expect(
      arrive("/login", { referer: "https://notfacebook.com/" }),
    ).toBeNull();
    expect(arrive("/login", { referer: "pas une adresse" })).toBeNull();
    expect(arrive("/login")).toBeNull();
    expect(arrive("/register", facebook)).toBeNull();
    expect(arrive("/o/club", facebook)).toBeNull();
  });

  const demander = (adresse: string, headers: Record<string, string>) =>
    proxy(
      new NextRequest(`http://localhost:3001${adresse}`, {
        headers: { host: "localhost:3001", ...headers },
      }),
    );
  it("la réponse du serveur : une redirection jamais gardée, et la page demandée dans les autres cas", async () => {
    const res = await demander("/login", facebook);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toMatch(
      /^http:\/\/localhost:3000\/\?utm_source=facebook/,
    );
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect((await demander("/login", {})).headers.get("location")).toBeNull();
    // un organisateur déjà connecté garde son entrée
    expect(
      (
        await demander("/login", {
          ...facebook,
          cookie: "evoly.session_token=abc.def",
        })
      ).headers.get("location"),
    ).toBeNull();
    // la page d'un organisateur n'est pas l'application
    expect(
      (
        await demander("/login", { ...facebook, host: "club.localhost:3001" })
      ).headers.get("location"),
    ).toBeNull();
  });

  it("l'aperçu du lien : la promesse et l'image du site, dans les 7 langues", () => {
    const racine = path.resolve(__dirname, "../../..");
    const empreinte = createHash("sha256");
    // l'ordre de apps/web/tools/og.mjs, qui écrit l'empreinte
    for (const l of ["fr", "en", "nl", "de", "es", "it", "pt"]) {
      const { auth } = JSON.parse(
        readFileSync(
          path.join(racine, `packages/i18n/messages/${l}.json`),
          "utf8",
        ),
      ) as { auth: Record<string, string> };
      expect(auth.shareTitle).toMatch(/100|free|gratis/);
      expect(auth.shareDescription).toContain(l === "en" ? "2 minutes" : "2");
      // la même image que le site : une nouvelle image du site se copie aussi dans l'application
      const image = readFileSync(
        path.join(racine, `apps/app/public/partage/${l}.jpg`),
      );
      expect(
        image.equals(
          readFileSync(path.join(racine, `apps/web/static/og/${l}.jpg`)),
        ),
      ).toBe(true);
      empreinte.update(image);
    }
    // une image changée a une nouvelle adresse : les réseaux gardent la précédente par adresse
    expect(empreinte.digest("hex").slice(0, 10)).toBe(SHARE_VERSION);
  });
});
