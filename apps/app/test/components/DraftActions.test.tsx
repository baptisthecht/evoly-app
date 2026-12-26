import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { Fr } from "./intl";

// « Aperçu » et « Publier » d'un brouillon (RG-EVT-13), les mêmes sur toutes ses pages
const events = vi.hoisted(() => ({ eventCommandAction: vi.fn() }));
vi.mock("@/app/o/[orgSlug]/events/actions", () => events);
const { DraftActions } = await import("@/components/events/DraftActions");
const { registerAutosave } = await import("@/components/events/autosave");
const { TabBarRow } = await import("@/components/shell/TabBarRow");

const t = (fr as unknown as Record<string, Record<string, string>>).events!;
const errors = fr.formErrors as Record<string, string>;
const draw = (over: Partial<Parameters<typeof DraftActions>[0]> = {}) =>
  render(
    <Fr>
      <DraftActions
        orgSlug="club"
        eventId="e1"
        canPublish
        place="bar"
        {...over}
      />
    </Fr>,
  );
const publish = () => screen.getByRole("button", { name: t.command_publish });
beforeEach(() => {
  events.eventCommandAction.mockReset();
  events.eventCommandAction.mockResolvedValue({ ok: true, data: "e1" });
});

describe("« Aperçu » et « Publier » d'un brouillon (RG-EVT-13)", () => {
  it("les deux, partout ; « Publier » en premier sous « Avant de publier », « Aperçu » d'abord ailleurs", async () => {
    for (const place of ["page", "header", "band", "bar"] as const) {
      const r = draw({ place });
      const preview = screen.getByRole("link", { name: t.preview });
      expect(preview.getAttribute("href")).toBe("/o/club/events/e1/preview");
      const first =
        publish().compareDocumentPosition(preview) &
        Node.DOCUMENT_POSITION_FOLLOWING;
      expect([place, !!first]).toEqual([place, place === "page"]);
      r.unmount();
    }
    draw();
    fireEvent.click(publish());
    await waitFor(() => expect(events.eventCommandAction).toHaveBeenCalled());
    expect(
      (events.eventCommandAction.mock.calls[0] as unknown[]).slice(0, 3),
    ).toEqual(["club", "e1", "publish"]);
  });

  it("sur l'aperçu : « Personnaliser » à sa place ; sans le droit de publier : « Aperçu » seul", () => {
    const r = draw({ onPreview: true });
    expect(
      screen.getByRole("link", { name: t.customize }).getAttribute("href"),
    ).toBe("/o/club/events/e1/appearance");
    expect(screen.queryByRole("link", { name: t.preview })).toBeNull();
    r.unmount();
    draw({ canPublish: false });
    expect(screen.getByRole("link", { name: t.preview })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("refusé : ce qui manque, et le lien qui y mène ; au téléphone, le message est au-dessus des boutons", async () => {
    const where = {
      ORGANIZATION_NAME_MISSING: "/o/club/settings",
      NO_TICKET_TYPE: "/o/club/events/e1/tickets",
      TIME_MISSING: "/o/club/events/e1/settings#startsAtLocal",
      PLACE_MISSING: "/o/club/events/e1/settings/venue",
      IN_THE_PAST: "/o/club/events/e1/settings#startsAtLocal",
    };
    for (const [blocker, href] of Object.entries(where)) {
      const error = `PUBLISH_${blocker}`;
      events.eventCommandAction.mockResolvedValue({ ok: false, error });
      const r = draw();
      fireEvent.click(publish());
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(
        `${errors[error]} ${t[`checkFix_${blocker}`]}`,
      );
      expect(alert.querySelector("a")!.getAttribute("href")).toBe(href);
      expect(
        alert.compareDocumentPosition(publish()) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      r.unmount();
    }
    // un refus d'une autre nature : son message, sans lien ; inconnu, le message général
    for (const [error, text] of [
      ["READ_ONLY", errors.READ_ONLY],
      ["INCONNUE", errors.generic],
    ] as const) {
      events.eventCommandAction.mockResolvedValue({ ok: false, error });
      const r = draw({ place: "page" });
      fireEvent.click(publish());
      const alert = await screen.findByRole("alert");
      expect([alert.textContent!.trim(), alert.querySelector("a")]).toEqual([
        text,
        null,
      ]);
      r.unmount();
    }
  });

  it("refusé pour plusieurs détails : tous dits d'un coup, chacun avec son lien", async () => {
    events.eventCommandAction.mockResolvedValue({
      ok: false,
      error: "PUBLISH_ORGANIZATION_NAME_MISSING",
      details: ["ORGANIZATION_NAME_MISSING", "TIME_MISSING", "PLACE_MISSING"],
    });
    draw();
    fireEvent.click(publish());
    const alert = await screen.findByRole("alert");
    expect(alert.querySelector("p")!.textContent).toBe(t.publishMissing);
    expect(
      [...alert.querySelectorAll("li a")].map((a) => [
        a.textContent,
        a.getAttribute("href"),
      ]),
    ).toEqual([
      [t.checkFix_ORGANIZATION_NAME_MISSING, "/o/club/settings"],
      [t.checkFix_TIME_MISSING, "/o/club/events/e1/settings#startsAtLocal"],
      [t.checkFix_PLACE_MISSING, "/o/club/events/e1/settings/venue"],
    ]);
  });

  it("une saisie encore à enregistrer dans la page part d'abord ; refusée, rien n'est publié", async () => {
    let answer!: (accepted: boolean) => void;
    const save = vi.fn(
      () => new Promise<boolean>((done) => void (answer = done)),
    );
    const leave = registerAutosave(save);
    draw();
    fireEvent.click(publish());
    expect(save).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("button").getAttribute("aria-busy")).toBe("true"),
    );
    expect(events.eventCommandAction).not.toHaveBeenCalled();
    await act(async () => answer(false));
    expect(events.eventCommandAction).not.toHaveBeenCalled();
    expect((publish() as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(publish());
    await act(async () => answer(true));
    await waitFor(() =>
      expect(events.eventCommandAction).toHaveBeenCalledTimes(1),
    );
    leave();
    fireEvent.click(publish());
    await waitFor(() =>
      expect(events.eventCommandAction).toHaveBeenCalledTimes(2),
    );
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("au téléphone : sa rangée s'efface quand la page a sa propre barre d'enregistrement", () => {
    render(
      <TabBarRow>
        <p>rangée</p>
      </TabBarRow>,
    );
    const row = screen.getByText("rangée").parentElement!;
    expect(row.hasAttribute("data-tabbar-row")).toBe(true);
    expect(row.className).toContain("group-has-[[data-page-bar]]/shell:hidden");
  });
});
