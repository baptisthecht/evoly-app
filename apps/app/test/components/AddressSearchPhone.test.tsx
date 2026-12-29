import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddressSearch } from "@/components/places/AddressSearch";
import { Fr } from "./intl";

// La liste des lieux au téléphone (RG-EVT-18). Les gestes et les mesures sont ceux relevés dans Safari sur iPhone : le
// clavier qui se ferme n'envoie qu'un « blur » sans autre champ ; un toucher sur une zone vide, « pointerdown » et
// « pointerup » sans clic ; la page qu'on fait défiler du doigt, « pointerdown » et « pointercancel ».

const lieu = (id: string, name: string) => ({
  id,
  kind: "venue",
  name,
  addressLine1: "Rue Duquesnoy 14",
  postalCode: "1000",
  city: "Bruxelles",
  country: "BE",
  detail: "Rue Duquesnoy 14, 1000 Bruxelles",
  lat: 50.84,
  lon: 4.35,
});
const places = [lieu("1", "La Madeleine"), lieu("2", "Le Zénith")];
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ places })));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const draw = (props: { defaultValue?: string } = {}) => {
  const onSelect = vi.fn();
  const { unmount } = render(
    <Fr>
      <AddressSearch id="lieu" onSelect={onSelect} {...props} />
      <p>À côté</p>
      <input aria-label="Ville" />
    </Fr>,
  );
  const box = screen.getByRole("combobox") as HTMLInputElement;
  act(() => box.focus());
  return { box, onSelect, unmount, beside: screen.getByText("À côté") };
};
const wait = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const type = async (box: HTMLElement, value: string, ms = 300) => {
  fireEvent.change(box, { target: { value } });
  await wait(ms);
};
const list = () => screen.queryByRole("listbox");
const finger = { pointerId: 1, pointerType: "touch", clientX: 100 };

describe("liste des lieux au téléphone (RG-EVT-18)", () => {
  it("le clavier qui se ferme ne ferme pas la liste, et une réponse arrivée juste après s'affiche", async () => {
    const { box } = draw();
    await type(box, "Madeleine", 100);
    act(() => box.blur());
    await wait(400);
    expect(screen.getAllByRole("option")).toHaveLength(2);
    // la liste ouverte, puis le clavier fermé
    act(() => box.focus());
    act(() => box.blur());
    await wait(400);
    expect(list()).toBeTruthy();
    expect(box.getAttribute("aria-expanded")).toBe("true");
  });

  it("faire défiler la page garde la liste ; un toucher à côté la ferme ; retoucher le champ la ramène, sans chercher de nouveau", async () => {
    const { box, beside } = draw();
    await type(box, "Madeleine");
    fireEvent.pointerDown(beside, { ...finger, clientY: 500 });
    fireEvent.pointerCancel(beside, { ...finger, clientY: 480 });
    expect(list()).toBeTruthy();
    // un doigt qui a glissé n'est pas un toucher
    fireEvent.pointerDown(beside, { ...finger, clientY: 500 });
    fireEvent.pointerUp(beside, { ...finger, clientY: 460 });
    expect(list()).toBeTruthy();
    fireEvent.pointerDown(beside, { ...finger, clientY: 500 });
    fireEvent.pointerUp(beside, { ...finger, clientY: 502 });
    expect(list()).toBeNull();

    fireEvent.click(box);
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // de même au clavier, après Échap
    fireEvent.keyDown(box, { key: "Escape" });
    expect(list()).toBeNull();
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(list()).toBeTruthy();
  });

  it("un autre champ prend le focus : la liste se ferme, et la recherche en cours est abandonnée ; retoucher le champ la relance", async () => {
    const { box } = draw();
    await type(box, "Madeleine");
    act(() => screen.getByLabelText("Ville").focus());
    expect(list()).toBeNull();

    act(() => box.focus());
    await type(box, "Zénith", 100);
    act(() => screen.getByLabelText("Ville").focus());
    await wait(400);
    expect(list()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(box);
    await wait(300);
    expect(list()).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("le lieu choisi, la liste ne se rouvre ni toute seule, ni au toucher du champ, jusqu'à une nouvelle saisie", async () => {
    const { box, onSelect } = draw();
    await type(box, "Madeleine");
    fireEvent.mouseDown(screen.getByRole("option", { name: /Le Zénith/ }));
    expect(onSelect).toHaveBeenCalledWith(places[1]);
    expect(box.value).toBe("Le Zénith");
    await wait(400);
    expect(list()).toBeNull();
    fireEvent.click(box);
    await wait(400);
    expect(list()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await type(box, "Le Zénith de");
    expect(list()).toBeTruthy();
  });

  it("un lieu déjà enregistré : toucher le champ ne lance aucune recherche", async () => {
    const { box } = draw({ defaultValue: "La Madeleine" });
    fireEvent.click(box);
    await wait(400);
    expect(list()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("la liste reste dans la partie visible de l'écran (RG-EVT-18)", () => {
  // un écran de téléphone : la page défile de `scrolled`, le champ est à `field` du haut de la page et la liste 54 px plus
  // bas ; `visible` est la hauteur de la partie visible, clavier compris ou non, et `screen`, celle de l'écran d'un Android
  const phone = ({
    field = 269,
    height = 290,
    visible = 408,
    scrolled = 90,
    page = 900,
    coarse = true,
    reduced = false,
    screen = 0,
  }) => {
    vi.stubGlobal("CSS", {
      supports: (name: string) => !screen && name === "-webkit-touch-callout",
    });
    vi.stubGlobal("innerHeight", screen);
    // sur iPhone, c'est la partie visible qui bouge dans la page (offsetTop) : un rectangle en part déjà
    const view = new (class extends EventTarget {
      height = visible;
      get pageTop() {
        return window.scrollY;
      }
      get offsetTop() {
        return screen ? 0 : window.scrollY;
      }
    })();
    vi.stubGlobal("visualViewport", view);
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("coarse") ? coarse : reduced,
      addEventListener() {},
      removeEventListener() {},
    }));
    vi.stubGlobal("scrollY", scrolled);
    const scrollTo = vi.fn(({ top }: { top: number }) =>
      vi.stubGlobal("scrollY", top),
    );
    vi.stubGlobal("scrollTo", scrollTo);
    vi.spyOn(
      document.documentElement,
      "scrollHeight",
      "get",
    ).mockImplementation(() =>
      Math.max(
        page,
        ...[
          ...document.querySelectorAll<HTMLElement>(
            "body > [style*='absolute']",
          ),
        ].map((el) => parseFloat(el.style.top) + 1),
      ),
    );
    const natural = (el: Element) =>
      el.querySelector(":scope > [role=listbox]") ? height : 48;
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
      function (this: HTMLElement) {
        return natural(this);
      },
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const at =
          this === document.body
            ? 0
            : natural(this) === height
              ? field + 54
              : field;
        const h = this === document.body ? page : natural(this);
        return new DOMRect(0, at - window.scrollY, 350, h);
      },
    );
    return { view, scrollTo };
  };
  afterEach(() => vi.restoreAllMocks());
  const shown = () => list()!.parentElement!;
  const spacer = () =>
    document.querySelector<HTMLElement>("body > [style*='absolute']");

  it("la fin de la liste sous le clavier : la page défile une fois, le champ vient en haut, et la liste entière se voit", async () => {
    // mesuré : la page défilée de 90, 408 px visibles, le champ à 269, le bas de la liste à 613
    const { scrollTo } = phone({});
    const { box } = draw();
    await type(box, "Madeleine");
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 261, behavior: "smooth" });
    expect(shown().style.maxHeight).toBe("");
    // une lettre de plus : la liste tient déjà, la page ne bouge plus
    await type(box, "Madeleine B");
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("animations réduites : la page va droit au champ, sans glisser", async () => {
    const { scrollTo } = phone({ reduced: true });
    await type(draw().box, "Madeleine");
    expect(scrollTo).toHaveBeenCalledWith({ top: 261, behavior: "instant" });
  });

  it("la liste tient déjà, ou c'est un ordinateur : rien ne bouge", async () => {
    const first = phone({ visible: 690 });
    const { box } = draw();
    await type(box, "Madeleine");
    expect(first.scrollTo).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    const second = phone({ coarse: false });
    await type(box, "Madeleine B");
    expect(second.scrollTo).not.toHaveBeenCalled();
  });

  it("le clavier s'ouvre sur la liste rouverte : la page défile ; les barres du navigateur, qui rentrent et sortent, ne la bougent pas", async () => {
    const { view, scrollTo } = phone({ visible: 690, scrolled: 0 });
    const { box } = draw();
    await type(box, "Madeleine");
    const resize = async (height: number) => {
      view.height = height;
      view.dispatchEvent(new Event("resize"));
      await wait(150);
    };
    await resize(620);
    await resize(690);
    expect(scrollTo).not.toHaveBeenCalled();
    await resize(384);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 261, behavior: "smooth" });
    // le clavier fermé, la liste tient toujours : aucun second saut
    await resize(690);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("un écran très court : la liste défile en elle-même et ne dépasse pas ; une page courte reçoit la place qui manque, rendue ensuite", async () => {
    const { box } = (phone({ visible: 220, page: 400 }), draw());
    await type(box, "Madeleine");
    // 220 px visibles, moins le champ et les deux espaces de 8 px
    expect(shown().style.maxHeight).toBe("150px");
    expect(spacer()?.style.top).toBe(`${261 + 220 - 1}px`);
    fireEvent.keyDown(box, { key: "Escape" });
    expect(spacer()).toBeTruthy(); // encore à l'écran : l'enlever ferait sauter la page
    vi.stubGlobal("scrollY", 0);
    fireEvent.scroll(window);
    expect(spacer()).toBeNull();
  });

  it("sur Android, le clavier cache le bas de l'écran sans raccourcir la page : elle reçoit de quoi défiler", async () => {
    const { scrollTo } = phone({
      scrolled: 0,
      page: 839,
      screen: 839,
      visible: 540,
    });
    const { box } = draw();
    await type(box, "Madeleine");
    expect(scrollTo).toHaveBeenCalledWith({ top: 261, behavior: "smooth" });
    expect(spacer()?.style.top).toBe(`${261 + 839 - 1}px`);
    expect(shown().style.maxHeight).toBe("");
    // la liste fermée, clavier encore ouvert : la place enlevée ferait sauter la page
    fireEvent.keyDown(box, { key: "Escape" });
    expect(spacer()).toBeTruthy();
  });

  it("la place ajoutée ne reste jamais : ni sur une page plus courte que l'écran, ni une fois la page quittée", async () => {
    const { box, unmount } = (phone({ scrolled: 0, page: 300 }), draw());
    await type(box, "Madeleine");
    expect(spacer()).toBeTruthy();
    fireEvent.keyDown(box, { key: "Escape" });
    vi.stubGlobal("scrollY", 0);
    fireEvent.scroll(window);
    expect(spacer()).toBeNull();
    fireEvent.click(box);
    expect(spacer()).toBeTruthy();
    unmount();
    expect(spacer()).toBeNull();
  });
});
