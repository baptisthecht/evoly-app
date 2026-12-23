import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  TicketCarousel,
  type TicketWallet,
} from "@/components/public/TicketCarousel";
import { HolderEditor } from "@/components/public/HolderEditor";
import { Fr } from "./intl";

vi.mock("@/app/site/[sub]/[eventSlug]/actions", () => ({
  updateHolderAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const o = fr.orders as Record<string, string>;
const of = (index: number, count: number) =>
  o
    .ticketOf!.replace("{index}", String(index))
    .replace("{count}", String(count));

const scrollTo = vi.fn();
beforeEach(() => {
  scrollTo.mockReset();
  HTMLElement.prototype.scrollTo = scrollTo as never;
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});
afterEach(() => vi.restoreAllMocks());

const links = (id: string): TicketWallet => ({
  apple: `/billets/j/wallet/${id}/apple`,
  google: `/billets/j/wallet/${id}/google`,
});

// jsdom ne place rien : chaque billet reçoit sa position dans la bande (400 px de large, 16 px entre deux billets)
const place = () =>
  document
    .querySelectorAll<HTMLElement>(".pub-tickets > ol > li")
    .forEach((li, i) =>
      Object.defineProperty(li, "offsetLeft", {
        configurable: true,
        get: () => i * 416,
      }),
    );

const draw = (
  wallet: TicketWallet[],
  badges = { apple: null as string | null, google: null as string | null },
) => {
  const r = render(
    <Fr>
      <TicketCarousel
        label={o.ticketsTitle!}
        wallet={wallet}
        badges={badges}
        actions={<a href="/billets/j/billets.pdf">{o.downloadPdf}</a>}
      >
        <ol>
          {wallet.map((_, i) => (
            <li key={i}>{of(i + 1, wallet.length)}</li>
          ))}
        </ol>
      </TicketCarousel>
    </Fr>,
  );
  place();
  return r;
};

describe("billets un par un (maquette « C'est réservé », US-POST-03)", () => {
  it("les flèches passent d'un billet à l'autre : compteur, bande déplacée, Wallet du billet affiché", async () => {
    draw([links("t1"), links("t2")]);
    const prev = screen.getByRole("button", {
      name: o.previousTicket,
    }) as HTMLButtonElement;
    const next = screen.getByRole("button", {
      name: o.nextTicket,
    }) as HTMLButtonElement;
    await waitFor(() => expect(next.disabled).toBe(false));
    expect(prev.disabled).toBe(true);
    expect(
      screen
        .getByRole("link", { name: o.addToAppleWallet })
        .getAttribute("href"),
    ).toBe("/billets/j/wallet/t1/apple");

    fireEvent.click(next);
    expect(scrollTo).toHaveBeenCalledWith({ left: 416, behavior: "smooth" });
    expect(screen.getByText(of(2, 2), { selector: "p" })).toBeTruthy();
    expect(next.disabled).toBe(true);
    expect(prev.disabled).toBe(false);
    expect(
      screen
        .getByRole("link", { name: o.addToAppleWallet })
        .getAttribute("href"),
    ).toBe("/billets/j/wallet/t2/apple");
    expect(
      screen
        .getByRole("link", { name: o.addToGoogleWallet })
        .getAttribute("href"),
    ).toBe("/billets/j/wallet/t2/google");

    fireEvent.click(prev);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
    expect(screen.getByText(of(1, 2), { selector: "p" })).toBeTruthy();
  });

  it("glisser la bande change le billet affiché ; mouvement réduit : sans animation", async () => {
    draw([links("t1"), null, links("t3")]);
    const band = screen.getByRole("region", { name: o.ticketsTitle });
    expect(band.getAttribute("tabindex")).toBe("0");
    Object.defineProperty(band, "scrollLeft", {
      configurable: true,
      value: 820,
    });
    fireEvent.scroll(band);
    expect(screen.getByText(of(3, 3), { selector: "p" })).toBeTruthy();
    Object.defineProperty(band, "scrollLeft", {
      configurable: true,
      value: 430,
    });
    fireEvent.scroll(band);
    // le deuxième billet (remboursé ou en revente) n'a pas de bouton Wallet
    expect(screen.getByText(of(2, 3), { selector: "p" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: o.addToAppleWallet })).toBeNull();

    window.matchMedia = ((q: string) => ({ matches: true, media: q })) as never;
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: o.nextTicket,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    fireEvent.click(screen.getByRole("button", { name: o.nextTicket }));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 832, behavior: "auto" });
  });

  it("un seul billet : ni flèches ni compteur ; les badges officiels remplacent les boutons Wallet ; les actions suivent", () => {
    draw([links("t1")], {
      apple: "/wallet/add-to-apple-wallet-fr.svg",
      google: "/wallet/add-to-google-wallet-fr.svg",
    });
    expect(screen.queryByRole("button", { name: o.nextTicket })).toBeNull();
    expect(
      screen.getByRole("img", { name: o.addToAppleWallet }).getAttribute("src"),
    ).toBe("/wallet/add-to-apple-wallet-fr.svg");
    expect(screen.getByRole("img", { name: o.addToGoogleWallet })).toBeTruthy();
    expect(screen.getByRole("link", { name: o.downloadPdf })).toBeTruthy();
  });

  it("sans Wallet configuré : aucune bande vide ne casse le compteur", () => {
    const { container } = draw([null, null]);
    expect(screen.queryByRole("link", { name: o.addToAppleWallet })).toBeNull();
    expect(container.textContent).toContain(of(1, 2));
  });
});

describe("titulaire sur le billet (RG-QST-02)", () => {
  it("la page affiche le nom elle-même : l'éditeur ne garde que son bouton", () => {
    render(
      <Fr>
        <HolderEditor
          token="j"
          ticketId="t1"
          firstName="Léa"
          lastName="Martin"
          showName={false}
        />
      </Fr>,
    );
    expect(screen.queryByText("Léa Martin")).toBeNull();
    expect(screen.getByRole("button", { name: o.changeHolder })).toBeTruthy();
  });
});
