import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  PasskeyPanel,
  type PasskeyRow,
} from "@/app/compte/securite/PasskeyPanel";
import { Fr } from "./intl";

// RG-AUTH-13 : les clés d'accès du compte dans Compte > Sécurité, chacune retirable après confirmation

const actions = vi.hoisted(() => ({ removePasskeyAction: vi.fn() }));
vi.mock("@/app/compte/securite/passkeyActions", () => actions);

const p = fr.passkeys;
// espaces insécables de la ponctuation française : comparés après la même normalisation des deux côtés
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const named = (s: string) => ({ name: (n: string) => norm(n) === norm(s) });
const fill = (s: string, vars: Record<string, string>) =>
  Object.entries(vars).reduce((x, [k, v]) => x.replace(`{${k}}`, v), s);

const KEYS: PasskeyRow[] = [
  { id: "k1", device: "iPhone · Safari", added: "22 décembre 2026" },
  { id: "k2", device: null, added: null },
];
beforeEach(() => {
  actions.removePasskeyAction.mockReset();
  actions.removePasskeyAction.mockResolvedValue({ ok: true, data: null });
});
const show = (keys = KEYS) =>
  render(
    <Fr>
      <PasskeyPanel keys={keys} />
    </Fr>,
  );
const removeButton = (device: string) =>
  screen.getByRole("button", named(fill(p.removeLabel, { device })));
const dialog = () => screen.getByRole("dialog", named(p.confirmTitle));

describe("Compte > Sécurité, les clés d'accès (RG-AUTH-13)", () => {
  it("la liste : l'appareil et la date d'ajout de chaque clé ; sans appareil connu, « Clé d'accès »", () => {
    show();
    const section = screen.getByRole("region", { name: p.title });
    expect(within(section).getByText(p.intro)).toBeTruthy();
    const [first, second] = within(section).getAllByRole("listitem");
    expect(first!.textContent).toContain("iPhone · Safari");
    expect(first!.textContent).toContain(
      fill(p.added, { date: "22 décembre 2026" }),
    );
    expect(second!.textContent).toContain(p.unknownDevice);
    expect(second!.textContent).not.toContain(fill(p.added, { date: "" }));
    // un bouton par clé, qui dit laquelle il retire
    expect(
      (removeButton("iPhone · Safari") as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(removeButton(p.unknownDevice).textContent).toBe(p.remove);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sans clé : la phrase de la liste vide", () => {
    show([]);
    expect(screen.getByText(p.empty)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("« Retirer » : une confirmation, qui nomme l'appareil ; « Annuler » ne retire rien", async () => {
    show();
    fireEvent.click(removeButton("iPhone · Safari"));
    expect(within(dialog()).getByText(p.confirmBody)).toBeTruthy();
    expect(within(dialog()).getByText("iPhone · Safari")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: fr.common.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(actions.removePasskeyAction).not.toHaveBeenCalled();
  });

  it("confirmé : la clé part, la fenêtre se ferme, l'annonce reçoit la sélection", async () => {
    show();
    fireEvent.click(removeButton(p.unknownDevice));
    expect(within(dialog()).getByText(p.unknownDevice)).toBeTruthy();
    await act(
      async () =>
        void fireEvent.click(screen.getByRole("button", { name: p.confirm })),
    );
    await waitFor(() =>
      expect(actions.removePasskeyAction).toHaveBeenCalledTimes(1),
    );
    const sent = actions.removePasskeyAction.mock.calls[0]!.at(-1) as FormData;
    expect(Object.fromEntries(sent.entries())).toEqual({ id: "k2" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const status = screen.getByRole("status");
    expect(status.textContent).toBe(p.removed);
    expect(document.activeElement).toBe(status);
  });

  it("fenêtre animée et serveur plus lent qu'elle : la ligne part aussitôt, l'annonce garde la sélection", async () => {
    // sans préférence pour moins de mouvement, la fenêtre glisse et, 260 ms après sa fermeture, rend la sélection à ce
    // qui l'a ouverte : le bouton « Retirer » de la ligne, s'il est encore là (la page du serveur pas encore revenue)
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: false,
      media: q,
      addEventListener() {},
      removeEventListener() {},
    }));
    try {
      show();
      // un clic donne la sélection au bouton (Chrome) : c'est à lui que la fenêtre la rendrait
      const opener = removeButton("iPhone · Safari");
      opener.focus();
      fireEvent.click(opener);
      const confirm = await within(dialog()).findByRole("button", {
        name: p.confirm,
      });
      await act(async () => void fireEvent.click(confirm));
      const status = await screen.findByRole("status");
      await waitFor(() => expect(document.activeElement).toBe(status));
      await act(() => new Promise((r) => setTimeout(r, 400)));
      expect(document.activeElement).toBe(status);
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
      expect(
        screen.queryByRole(
          "button",
          named(fill(p.removeLabel, { device: "iPhone · Safari" })),
        ),
      ).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("refusé par le serveur : la raison dans la fenêtre, qui reste ouverte", async () => {
    actions.removePasskeyAction.mockResolvedValue({
      ok: false,
      error: "generic",
    });
    show();
    fireEvent.click(removeButton("iPhone · Safari"));
    await act(
      async () =>
        void fireEvent.click(screen.getByRole("button", { name: p.confirm })),
    );
    expect((await within(dialog()).findByRole("alert")).textContent).toBe(
      fr.formErrors.generic,
    );
    expect(screen.queryByRole("status")).toBeNull();
  });
});
