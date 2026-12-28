import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotifyOpener } from "@/components/public/NotifyOpener";

const TICKETS = "/billets/jeton";
const order = { tickets: 2, amountMinor: 4_630, currency: "EUR" };
const post = vi.fn();
const at = (path: string) => window.history.replaceState(null, "", path);
const here = () => window.location.pathname + window.location.search;

describe("la page d'origine apprend une commande payée (RG-EMB-07)", () => {
  beforeEach(() => {
    vi.stubGlobal("opener", { postMessage: post });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    post.mockClear();
    at("/");
  });

  it("au retour de Mollie : prévenue une fois, sans donnée personnelle ; l'adresse redevient celle des billets", () => {
    at(`${TICKETS}?retour=paiement`);
    const { rerender } = render(<NotifyOpener paid {...order} />);
    expect(post).toHaveBeenCalledExactlyOnceWith(
      { type: "evoly:order_completed", ...order },
      "*",
    );
    expect(here()).toBe(TICKETS);
    rerender(<NotifyOpener paid {...order} tickets={3} />);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("paiement encore en cours de confirmation : l'annonce attend que la commande soit payée", () => {
    at(`${TICKETS}?retour=paiement`);
    const { rerender } = render(
      <NotifyOpener paid={false} {...order} tickets={0} />,
    );
    expect(post).not.toHaveBeenCalled();
    expect(here()).toBe(`${TICKETS}?retour=paiement`);
    rerender(<NotifyOpener paid {...order} />);
    expect(post).toHaveBeenCalledExactlyOnceWith(
      { type: "evoly:order_completed", ...order },
      "*",
    );
  });

  it("page rouverte plus tard, depuis l'e-mail : rien", () => {
    at(TICKETS);
    render(<NotifyOpener paid {...order} />);
    expect(post).not.toHaveBeenCalled();
  });
});
