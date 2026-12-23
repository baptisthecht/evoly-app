import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { AlertForm } from "@/components/public/AlertForm";
import { LookupForm } from "@/components/public/LookupForm";
import { ResaleBuy } from "@/components/public/ResaleBuy";
import { Fr } from "./intl";

vi.mock("@/app/site/[sub]/[eventSlug]/actions", () => ({
  lookupTicketsAction: vi.fn(),
  reserveResaleAction: vi.fn(),
  subscribeAlertAction: vi.fn(),
}));
// le tunnel d'achat ne s'affiche qu'après la réservation : rien de lui n'est utile ici
vi.mock("@/components/public/CheckoutPanel", () => ({
  CheckoutPanel: () => null,
}));
const o = fr.orders as Record<string, string>;
const labels = {
  title: "Prévenez-moi",
  intro: "Un e-mail à l'ouverture",
  email: "Votre e-mail",
  submit: "Avertissez-moi", // sans apostrophe : comparée au HTML du serveur, où elle serait échappée
  consent: "Seulement pour cette alerte",
  done: "C'est noté",
  error: "Erreur",
  invalid: "Adresse invalide",
  limited: "Trop de tentatives",
};
// le bouton d'envoi tel que le serveur l'écrit dans la page, avant que React la rende active
const serverButton = (html: string, text: string) =>
  new RegExp(`<button[^>]*\\sdisabled=""[^>]*>${text}</button>`).test(html); // l'attribut, pas les classes « disabled:… »

describe("formulaires publics avant que la page soit active (garde d'envoi, 16 novembre 2026)", () => {
  it("« Recevoir mes liens » et « M’avertir » : inactifs dans la page du serveur, actifs une fois la page active", () => {
    expect(
      serverButton(
        renderToString(
          <Fr>
            <LookupForm sub="club" />
          </Fr>,
        ),
        o.lookupSubmit!,
      ),
    ).toBe(true);
    expect(
      serverButton(
        renderToString(<AlertForm eventId="e1" labels={labels} />),
        labels.submit,
      ),
    ).toBe(true);
    render(
      <Fr>
        <LookupForm sub="club" />
      </Fr>,
    );
    expect(
      (
        screen.getByRole("button", {
          name: o.lookupSubmit,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("« Acheter cette place » d'une revente : inactif dans la page du serveur, actif une fois la page active (23 décembre 2026)", () => {
    const buy = (
      <Fr>
        <ResaleBuy
          linkCode="cabaret-AB12"
          label="Acheter cette place"
          organizationName="Club"
          requirePhone={false}
        />
      </Fr>
    );
    expect(serverButton(renderToString(buy), "Acheter cette place")).toBe(true);
    render(buy);
    expect(
      (
        screen.getByRole("button", {
          name: "Acheter cette place",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
});
