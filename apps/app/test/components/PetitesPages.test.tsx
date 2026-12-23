import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { LinkForm } from "@/app/mon-espace/LinkForm";
import { CadreSimple } from "@/components/connexion/CadreSimple";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({ requestLinkAction: vi.fn() }));
vi.mock("@/app/mon-espace/actions", () => actions);
const t = fr.participant;

describe("petites pages ouvertes depuis un e-mail", () => {
  it("le cadre : le logo à gauche, l'action à droite, la colonne", () => {
    render(
      <CadreSimple droite={<button type="button">Se déconnecter</button>}>
        <h1>Mes billets</h1>
      </CadreSimple>,
    );
    const haut = screen.getByRole("banner");
    expect(screen.getByRole("img", { name: "Evoly" })).toBeTruthy();
    expect(haut.textContent).toContain("Se déconnecter");
    expect(screen.getByRole("main").contains(screen.getByRole("heading"))).toBe(
      true,
    );
  });

  it("le cadre large d'une liste", () => {
    render(
      <CadreSimple large>
        <p>Liste</p>
      </CadreSimple>,
    );
    expect(screen.getByRole("main").className).toContain("42.5rem");
  });

  it("Mes billets : l'adresse, le bouton actif une fois la page prête, puis le message d'envoi", async () => {
    actions.requestLinkAction.mockResolvedValueOnce(true);
    render(
      <Fr>
        <LinkForm />
      </Fr>,
    );
    const champ = screen.getByLabelText(t.email);
    expect(champ.getAttribute("type")).toBe("email");
    const bouton = screen.getByRole("button", { name: t.send });
    await waitFor(() =>
      expect((bouton as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.change(champ, { target: { value: "lea@exemple.be" } });
    await act(async () => void fireEvent.submit(bouton.closest("form")!));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(t.sent),
    );
    expect(actions.requestLinkAction).toHaveBeenCalledOnce();
  });
});
