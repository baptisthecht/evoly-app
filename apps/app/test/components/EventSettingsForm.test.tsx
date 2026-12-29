import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  SettingsForm,
  type SettingsValues,
} from "@/app/o/[orgSlug]/events/[eventId]/settings/SettingsForm";
import { saveFirst } from "@/components/events/autosave";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({ saveEventSettingsAction: vi.fn() }));
vi.mock("@/app/o/[orgSlug]/events/actions", () => actions);
const t = (fr as unknown as Record<string, Record<string, string>>)
  .eventSettings!;
const values = (over: Partial<SettingsValues> = {}): SettingsValues => ({
  title: "Gala",
  summary: "",
  startsAtLocal: "2026-12-20T20:00",
  endsAtLocal: "",
  timezone: "Europe/Brussels",
  locationType: "PHYSICAL",
  locationName: "Salle",
  addressLine1: "Rue Haute 1",
  postalCode: "1000",
  city: "Bruxelles",
  country: "BE",
  onlineUrl: "",
  capacity: "200",
  maxTicketsPerOrder: 10,
  maxTicketsPerBuyer: null,
  version: "v1",
  visibility: "PUBLIC",
  refundPolicy: "NON_REFUNDABLE",
  refundDeadlineLocal: "",
  salesStartLocal: "",
  salesEndLocal: "",
  resaleEnabled: true,
  resaleCutoffHours: 2,
  resaleWaitlistFirst: true,
  resaleWaitlistMinutes: 45,
  showResaleSection: true,
  ...over,
});
beforeEach(() => {
  actions.saveEventSettingsAction.mockReset();
  actions.saveEventSettingsAction.mockResolvedValue({
    ok: true,
    data: { version: "v2", concurrent: false },
  });
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());
const draw = (v = values(), readOnly = false) =>
  render(
    <Fr>
      <SettingsForm
        orgSlug="club"
        eventId="e1"
        values={v}
        readOnly={readOnly}
      />
    </Fr>,
  );
const sent = async () => {
  await act(async () => void (await vi.advanceTimersByTimeAsync(1_050)));
  return actions.saveEventSettingsAction.mock.calls.at(-1)!.at(-1) as FormData;
};

describe("réglages d'un événement : enregistrement automatique (RG-EVT-01, RG-EVT-10)", () => {
  it("revente désactivée : ses réglages restent envoyés, l'enregistrement des autres réglages n'est jamais bloqué", async () => {
    draw(values({ resaleEnabled: false }));
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "250" },
    });
    const data = await sent();
    expect([
      data.get("capacity"),
      data.get("resaleWaitlistMinutes"),
      data.get("resaleWaitlistFirst"),
      data.get("showResaleSection"),
    ]).toEqual(["250", "45", "on", "on"]);
  });

  it("revente coupée en cours de route : la priorité à la liste d'attente et son délai ne sont pas effacés", async () => {
    draw();
    // refonte A3 : l'interrupteur « Revente entre acheteurs » (son explication fait partie de son nom)
    fireEvent.click(
      screen.getByRole("switch", { name: new RegExp(`^${t.resaleSwitch}`) }),
    );
    const data = await sent();
    expect([
      data.get("resaleEnabled"),
      data.get("resaleWaitlistFirst"),
      data.get("resaleWaitlistMinutes"),
    ]).toEqual([null, "on", "45"]);
  });

  it("délai de revente saisi en heures, envoyé en minutes", async () => {
    draw();
    // les délais et la liste d'attente sont repliés (refonte A3) : un clic les montre
    fireEvent.click(
      screen.getByRole("button", { name: t.resaleMore!.toLowerCase() }),
    );
    fireEvent.change(document.getElementById("resaleCutoffHours")!, {
      target: { value: "1.5" },
    });
    expect((await sent()).get("resaleCutoffMinutes")).toBe("90");
  });

  it("une seule sauvegarde une seconde après la dernière modification, avec la version suivie d'une sauvegarde à l'autre", async () => {
    draw();
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "210" },
    });
    await act(async () => void (await vi.advanceTimersByTimeAsync(500)));
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "220" },
    });
    expect(screen.getByText(t.unsaved!)).toBeTruthy();
    const first = await sent();
    expect(actions.saveEventSettingsAction).toHaveBeenCalledTimes(1);
    expect([first.get("capacity"), first.get("version")]).toEqual([
      "220",
      "v1",
    ]);
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "230" },
    });
    expect((await sent()).get("version")).toBe("v2"); // la version renvoyée par la sauvegarde précédente
  });

  it("autre membre passé entre-temps : avertissement ; refus : « non enregistré »", async () => {
    actions.saveEventSettingsAction
      .mockResolvedValueOnce({
        ok: true,
        data: { version: "v3", concurrent: true },
      })
      .mockResolvedValueOnce({ ok: false, error: "INVALID_INPUT", fields: {} });
    draw();
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "210" },
    });
    await sent();
    expect(screen.getByText(t.concurrentEdit!)).toBeTruthy();
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "211" },
    });
    await sent();
    expect(screen.getByText(t.notSaved!)).toBeTruthy();
  });

  it("champs selon les choix : code d'un événement privé, date limite de remboursement ; lecture seule : rien n'est envoyé", async () => {
    const a = draw();
    expect(document.getElementById("refundDeadlineLocal")).toBeNull();
    // refonte A3 : le remboursement s'allume d'un interrupteur, puis « Comment » propose la date limite
    fireEvent.click(
      screen.getByRole("switch", { name: new RegExp(`^${t.refundSwitch}`) }),
    );
    fireEvent.change(document.getElementById("refundMode")!, {
      target: { value: "UNTIL_DEADLINE" },
    });
    expect(document.getElementById("refundDeadlineLocal")).not.toBeNull();
    fireEvent.change(document.getElementById("visibility")!, {
      target: { value: "PRIVATE" },
    });
    expect(document.querySelector('[name="accessCode"]')).not.toBeNull();
    a.unmount();
    actions.saveEventSettingsAction.mockClear();
    draw(values(), true);
    fireEvent.change(document.getElementById("capacity")!, {
      target: { value: "999" },
    });
    await act(async () => void (await vi.advanceTimersByTimeAsync(1_500)));
    expect(actions.saveEventSettingsAction).not.toHaveBeenCalled();
  });
});

describe("« Publier » attend l'enregistrement automatique (RG-EVT-13)", () => {
  const type = (value: string) =>
    fireEvent.change(document.getElementById("title")!, { target: { value } });
  const calls = () => actions.saveEventSettingsAction.mock.calls;
  /** Demande l'enregistrement, laisse React le finir, et rend la réponse (null : toujours en attente). */
  const ask = async () => {
    let done: boolean | null = null;
    await act(async () => {
      void saveFirst().then((ok) => (done = ok));
    });
    return () => done;
  };

  it("ce qui vient d'être tapé s'enregistre tout de suite, une seule fois ; rien à enregistrer : aucune attente", async () => {
    draw();
    expect([(await ask())(), calls().length]).toEqual([true, 0]);
    type("Gala, grande salle");
    expect([(await ask())(), calls().length]).toEqual([true, 1]);
    expect((calls()[0]!.at(-1) as FormData).get("title")).toBe(
      "Gala, grande salle",
    );
    await act(async () => void (await vi.advanceTimersByTimeAsync(1_500)));
    expect(calls()).toHaveLength(1);
  });

  it("saisie refusée : faux, le champ revient à l'écran et prend le focus", async () => {
    actions.saveEventSettingsAction.mockResolvedValue({
      ok: false,
      error: "INVALID_INPUT",
      fields: { title: "validation.eventTitle" },
    });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      top: -800,
      bottom: -750,
    } as DOMRect);
    draw();
    type("");
    expect((await ask())()).toBe(false);
    expect(document.activeElement?.id).toBe("title");
    expect(scroll).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("page quittée moins d'une seconde après la dernière touche : enregistrée quand même, et « Publier » n'attend plus", async () => {
    const r = draw();
    type("Gala d'hiver");
    r.unmount();
    expect(calls()).toHaveLength(1);
    expect((calls()[0]!.at(-1) as FormData).get("title")).toBe("Gala d'hiver");
    expect(await saveFirst()).toBe(true);
    // quittée pendant l'attente : la réponse est non, rien ne reste bloqué
    let answer!: (r: unknown) => void;
    actions.saveEventSettingsAction.mockReturnValue(
      new Promise((ok) => (answer = ok)),
    );
    const again = draw();
    type("Gala d'été");
    const done = await ask();
    expect(done()).toBeNull();
    again.unmount();
    await act(async () => undefined);
    expect(done()).toBe(false);
    answer({ ok: true, data: {} });
  });
});

describe("date de fin choisie dans le calendrier de l'iPhone (RG-EVT-01)", () => {
  // relevé dans Safari sur iPhone : un champ vide reçoit « maintenant » 127 à 190 ms après le focus ; ensuite, une valeur
  // par toucher ; le calendrier fermé, seulement « blur » ; « Réinitialiser », « maintenant » puis vide
  const now = "2026-12-10T14:32";
  beforeEach(() => {
    vi.setSystemTime(new Date(`${now}:20`));
    vi.stubGlobal("CSS", {
      supports: (name: string) => name === "-webkit-touch-callout",
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const calls = () => actions.saveEventSettingsAction.mock.calls;
  const wait = (ms: number) =>
    act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const end = () => document.getElementById("endsAtLocal") as HTMLInputElement;
  const set = (value: string) => fireEvent.change(end(), { target: { value } });
  /** Le champ touché : son calendrier s'ouvre, et le téléphone y écrit « maintenant » s'il est vide. */
  const open = async () => {
    act(() => end().focus());
    await wait(150);
    if (!end().value) set(now);
  };
  const close = () => act(() => end().blur());

  it("ouvert puis fermé sans choisir : le champ redevient vide, rien ne s'enregistre", async () => {
    draw();
    await open();
    expect(end().value).toBe(now);
    await wait(3_000);
    close();
    await wait(3_000);
    expect(end().value).toBe("");
    expect(calls()).toHaveLength(0);
    expect(screen.queryByText(t.unsaved!)).toBeNull();
  });

  it("un autre réglage tapé juste avant s'enregistre pendant que le calendrier est ouvert, sans « maintenant »", async () => {
    draw();
    fireEvent.change(document.getElementById("title")!, {
      target: { value: "Gala d'hiver" },
    });
    await open();
    const data = await sent();
    expect([data.get("title"), data.get("endsAtLocal")]).toEqual([
      "Gala d'hiver",
      "",
    ]);
  });

  it("une date choisie en plusieurs touchers : un seul enregistrement, une fois le calendrier fermé", async () => {
    draw();
    await open();
    await wait(2_000);
    set("2026-12-21T14:32");
    await wait(4_000);
    set("2026-12-21T02:00");
    await wait(4_000);
    expect(calls()).toHaveLength(0);
    expect(screen.getByText(t.unsaved!)).toBeTruthy();
    close();
    expect((await sent()).get("endsAtLocal")).toBe("2026-12-21T02:00");
    expect(calls()).toHaveLength(1);
  });

  it("« Réinitialiser » : le champ finit vide, « maintenant » n'est jamais envoyé", async () => {
    draw(values({ endsAtLocal: "2026-12-21T02:00" }));
    await open();
    await wait(2_000);
    set(now);
    set("");
    close();
    expect((await sent()).get("endsAtLocal")).toBe("");
    expect(calls()).toHaveLength(1);
  });

  it("« Publier », l'écran ou la page quittés, calendrier encore ouvert : la date choisie est enregistrée", async () => {
    const r = draw();
    await open();
    await wait(2_000);
    set("2026-12-21T02:00");
    await act(async () => void saveFirst());
    expect((calls()[0]!.at(-1) as FormData).get("endsAtLocal")).toBe(
      "2026-12-21T02:00",
    );
    set("2026-12-21T03:00");
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await act(
      async () => void fireEvent(document, new Event("visibilitychange")),
    );
    expect((calls()[1]!.at(-1) as FormData).get("endsAtLocal")).toBe(
      "2026-12-21T03:00",
    );
    vi.restoreAllMocks();
    set("2026-12-21T04:00");
    r.unmount();
    expect((calls()[2]!.at(-1) as FormData).get("endsAtLocal")).toBe(
      "2026-12-21T04:00",
    );
  });

  it("sur un ordinateur ou un Android, rien ne change : la date choisie s'enregistre une seconde après, champ encore actif", async () => {
    vi.stubGlobal("CSS", { supports: () => false });
    draw();
    act(() => end().focus());
    await wait(150);
    set(now);
    expect((await sent()).get("endsAtLocal")).toBe(now);
  });
});

describe("limites d'achat : la phrase d'exemple suit la saisie", () => {
  it("commande, personne, tarifs et prévente", () => {
    render(
      <Fr>
        <SettingsForm
          orgSlug="club"
          eventId="e1"
          values={values({
            maxTicketsPerOrder: 6,
            // la limite propre à la prévente n'apparaît que si elle existe déjà (absente de la maquette)
            presaleMaxTicketsPerBuyer: 3,
          })}
          readOnly={false}
          typeLimits={[
            { name: "Fosse", maxPerBuyer: 2 },
            { name: "Balcon", maxPerBuyer: null },
          ]}
        />
      </Fr>,
    );
    // refonte A3 (maquette Réglages, Vente) : la phrase d'exemple sous les deux champs
    const sentence = () =>
      screen.getByText((c) => c.startsWith("Une ")).textContent;
    expect(sentence()).toBe(
      "Une commande contiendra 6 billets au plus, sans limite par personne. Par personne : 2 en Fosse. Pendant la prévente : 3 billets par personne.",
    );
    fireEvent.change(screen.getByLabelText(t.maxTicketsPerBuyer!), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText(t.presaleMaxTicketsPerBuyer!), {
      target: { value: "2" },
    });
    expect(sentence()).toBe(
      "Une même personne pourra acheter 4 billets au plus, en 1 commande au moins. Par personne : 2 en Fosse. Pendant la prévente : 2 billets par personne.",
    );
  });
});

describe("réglages en parties : chaque partie montre ses champs, les autres restent dans le formulaire", () => {
  type Part = "general" | "venue" | "sales";
  const page = (section: Part, over: Partial<SettingsValues> = {}) => (
    <Fr>
      <SettingsForm
        key={section}
        orgSlug="club"
        eventId="e1"
        values={values(over)}
        readOnly={false}
        section={section}
      />
    </Fr>
  );
  const part = (section: Part) => render(page(section));
  const set = (id: string, value: string) =>
    fireEvent.change(document.getElementById(id)!, { target: { value } });
  const shown = (el: HTMLElement) => !el.closest("[hidden]");

  it("Général : l'essentiel ; Lieu : le lieu ; Vente : la vente ; les champs masqués sont toujours envoyés", () => {
    const { unmount } = part("general");
    expect(shown(screen.getByLabelText(t.maxTicketsPerOrder!))).toBe(false);
    const form = screen.getByLabelText(t.maxTicketsPerOrder!).closest("form")!;
    expect(new FormData(form).get("maxTicketsPerOrder")).toBe(
      String(values().maxTicketsPerOrder),
    ); // masqué mais envoyé
    unmount();
    part("sales");
    expect(shown(screen.getByLabelText(t.maxTicketsPerOrder!))).toBe(true);
    const title = document.querySelector<HTMLInputElement>(
      'input[name="title"]',
    )!;
    expect([shown(title), title.closest("form") !== null]).toEqual([
      false,
      true,
    ]);
  });

  it("la partie ouverte est la seule enregistrée ; « Heure à choisir » n'est pas une heure donnée (RG-EVT-01, RG-ONB-06)", async () => {
    render(
      page("general", {
        startsAtLocal: "2027-01-08T00:00",
        startTimePending: true,
      }),
    );
    set("title", "Gala d'hiver");
    const first = await sent();
    set("startsAtLocal", "2027-01-08T20:00");
    const then = await sent();
    expect(
      [first, then].map((d) => [
        d.get("section"),
        d.get("startsAtLocal"),
        d.get("startTimePending"),
      ]),
    ).toEqual([
      ["general", "2027-01-08T00:00", "on"],
      ["general", "2027-01-08T20:00", null],
    ]);
  });

  it("un autre onglet ouvert juste après une saisie : elle part, et la page d'après ne croit pas à « un autre membre » (RG-EVT-10)", async () => {
    const answer = (before: string, version: string) =>
      actions.saveEventSettingsAction.mockResolvedValueOnce({
        ok: true,
        data: { before, version, concurrent: before !== "a1" },
      });
    answer("a1", "a2");
    answer("a2", "a3"); // « Lieu », ouvert avant la réponse, portait encore « a1 »
    answer("b1", "b2"); // un vrai autre membre
    const r = render(page("general", { version: "a1" }));
    set("title", "Gala d'hiver");
    r.rerender(page("venue", { version: "a1" }));
    set("locationName", "La Madeleine");
    expect((await sent()).get("section")).toBe("venue");
    expect(
      actions.saveEventSettingsAction.mock.calls.map((c) => {
        const d = c.at(-1) as FormData;
        return [d.get("section"), d.get("title")];
      }),
    ).toEqual([
      ["general", "Gala d'hiver"],
      ["venue", "Gala"], // l'ancien titre, que le serveur n'écrit pas
    ]);
    expect(screen.queryByText(t.concurrentEdit!)).toBeNull();
    set("locationName", "La Madeleine, grande salle");
    await sent();
    expect(screen.getByText(t.concurrentEdit!)).toBeTruthy();
  });

  it("Lieu : le lieu seul", () => {
    part("venue");
    const title = document.querySelector<HTMLInputElement>(
      'input[name="title"]',
    )!;
    const city = document.querySelector<HTMLInputElement>(
      'input[name="city"], input[name="locationName"]',
    )!;
    expect([
      shown(title),
      shown(city),
      shown(screen.getByLabelText(t.maxTicketsPerOrder!)),
    ]).toEqual([false, true, false]);
  });
});
