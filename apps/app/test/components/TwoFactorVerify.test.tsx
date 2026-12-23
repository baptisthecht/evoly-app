import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { VerifyForm } from "@/app/2fa/VerifyForm";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({ verifyAction: vi.fn() }));
vi.mock("@/app/2fa/actions", () => actions);
const auth = vi.hoisted(() => ({ logoutAction: vi.fn() }));
vi.mock("@/app/(auth)/actions", () => auth);

beforeEach(() => {
  actions.verifyAction.mockReset();
  auth.logoutAction.mockReset();
});

// US-AUTH-06 : la double authentification à la connexion
describe("double authentification à la connexion", () => {
  it("un code faux garde l'aide des codes de secours, la seule de l'écran", async () => {
    actions.verifyAction.mockResolvedValue("wrong");
    render(
      <Fr>
        <VerifyForm next="/" />
      </Fr>,
    );
    // l'aide sous le champ (le texte du fichier garde ses espaces insécables)
    expect(document.getElementById("tf-code-hint")!.textContent).toBe(
      fr.twoFactor.recoveryHint,
    );
    const code = document.getElementById("tf-code") as HTMLInputElement;
    fireEvent.change(code, { target: { value: "000000" } });
    await act(async () => void fireEvent.submit(code.closest("form")!));
    await waitFor(() =>
      expect(document.getElementById("tf-code-error")?.textContent).toBe(
        `${fr.twoFactor.wrong} ${fr.twoFactor.recoveryHint}`,
      ),
    );
    expect(code.getAttribute("aria-describedby")).toContain("tf-code-error");
  });

  it("une sortie : « Se déconnecter », active une fois la page prête", async () => {
    render(
      <Fr>
        <VerifyForm next="/" />
      </Fr>,
    );
    const out = screen.getByRole("button", { name: fr.nav.logout });
    expect((out as HTMLButtonElement).disabled).toBe(false);
    await act(async () => void fireEvent.submit(out.closest("form")!));
    expect(auth.logoutAction).toHaveBeenCalled();
  });
});
