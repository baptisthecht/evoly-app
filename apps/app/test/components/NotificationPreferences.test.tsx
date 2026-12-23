import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PreferencesForm } from "@/app/o/[orgSlug]/notifications/preferences/PreferencesForm";

const actions = vi.hoisted(() => ({ savePreferencesAction: vi.fn() }));
vi.mock("@/app/o/[orgSlug]/notifications/preferences/actions", () => actions);

const labels = {
  type: "Notification",
  inApp: "Dans l'app",
  email: "Par e-mail",
  noEmail: "Pas d'e-mail pour cette notification",
  save: "Enregistrer",
  saved: "Préférences enregistrées.",
};
const rows = [
  { type: "NEW_ORDER", label: "Nouvelle commande", inApp: true, email: null },
  {
    type: "REFUND_REQUESTED",
    label: "Remboursement demandé",
    inApp: true,
    email: true,
  },
];

beforeEach(() => {
  actions.savePreferencesAction.mockReset();
  actions.savePreferencesAction.mockResolvedValue(undefined);
});

describe("préférences de notification (nouvelle charte)", () => {
  it("type sans e-mail : un tiret en gris secondaire (7,4:1), lu « Pas d'e-mail pour cette notification »", () => {
    render(<PreferencesForm orgSlug="club" rows={rows} labels={labels} />);
    const row = screen.getByRole("row", { name: /Nouvelle commande/ });
    const dash = [...row.querySelectorAll("span")].find(
      (s) => s.textContent === "-",
    )!;
    expect(dash.getAttribute("aria-hidden")).toBe("true");
    expect(dash.className).toContain("text-ink-muted");
    expect(dash.className).not.toContain("text-ink-faint");
    expect(row.textContent).toContain(labels.noEmail);
  });

  it("une rangée par type ; décocher puis enregistrer envoie les types coupés, dans l'app et par e-mail", async () => {
    render(<PreferencesForm orgSlug="club" rows={rows} labels={labels} />);
    expect(screen.getAllByRole("row")).toHaveLength(3); // l'en-tête et deux types
    // pas d'e-mail pour ce type : pas de case
    expect(
      screen.queryByRole("checkbox", {
        name: "Nouvelle commande : Par e-mail",
      }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Nouvelle commande : Dans l'app" }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Remboursement demandé : Par e-mail",
      }),
    );
    const save = screen.getByRole("button", { name: "Enregistrer" });
    expect((save as HTMLButtonElement).disabled).toBe(false); // React prêt : le bouton est actif
    await act(async () => void fireEvent.submit(save.closest("form")!));
    await waitFor(() =>
      expect(actions.savePreferencesAction).toHaveBeenCalledWith(
        "club",
        ["NEW_ORDER"],
        ["REFUND_REQUESTED"],
      ),
    );
    expect(await screen.findByText(labels.saved)).toBeTruthy();
  });
});
