import { describe, expect, it } from "vitest";
import { brandDetailsPatch } from "@/server/brand";

const d = {
  faviconUrl: "https://cdn.evoly.me/orgs/o1/favicon.png",
  emailFromName: "Club",
  emailReplyTo: "bonjour@club.be",
  hideEvolyBranding: false,
  socialLinks: { instagram: "https://instagram.com/club" },
};

describe("onglets de la marque : chacun n'enregistre que ses réglages (US-BRD-01)", () => {
  it("« E-mails » : le nom d'expéditeur et l'adresse de réponse, jamais la mention Evoly ni les réseaux", () => {
    expect(brandDetailsPatch("emails", d)).toEqual({
      emailFromName: "Club",
      emailReplyTo: "bonjour@club.be",
    });
  });

  it("« Page de l'organisation » : l'icône, les réseaux et la mention Evoly, jamais les e-mails", () => {
    expect(brandDetailsPatch("page", d)).toEqual({
      faviconUrl: d.faviconUrl,
      hideEvolyBranding: false,
      socialLinks: d.socialLinks,
    });
  });

  it("sans onglet (une page ouverte avant leur séparation) : tout, comme avant", () => {
    expect(brandDetailsPatch(null, d)).toEqual({
      faviconUrl: d.faviconUrl,
      hideEvolyBranding: false,
      socialLinks: d.socialLinks,
      emailFromName: "Club",
      emailReplyTo: "bonjour@club.be",
    });
  });
});
