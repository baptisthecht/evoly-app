import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";
import { appearancePreviewAction } from "@/app/o/[orgSlug]/brand/actions";
import type { ActionState } from "@/server/guard";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  AppearanceEditor,
  type AppearanceGroup,
  type AppearanceValues,
  type EventImages,
  normalizeColors,
} from "@/app/o/[orgSlug]/brand/AppearanceEditor";
import { Fr } from "./intl";

vi.mock("@/app/o/[orgSlug]/brand/actions", () => ({
  addDomainAction: vi.fn(),
  appearancePreviewAction: vi.fn(async () => ({
    ok: true,
    data: { kind: "ticket", src: "data:image/svg+xml;base64,PHN2Zy8+" },
  })),
  changeSubdomainAction: vi.fn(),
  checkSubdomainAction: vi.fn(),
  domainCommandAction: vi.fn(),
  saveAppearanceAction: vi.fn(),
  saveBrandAction: vi.fn(),
}));

const messages = fr as unknown as Record<string, Record<string, string>>;
const t = messages.appearance!;
const tb = messages.brand!;
const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (s, [k, v]) => s.replace(`{${k}}`, String(v)),
    text,
  );

const empty: AppearanceValues = {
  layout: "",
  colorStyle: "",
  primaryColor: "",
  accentColor: "",
  backgroundColor: "",
  radius: "",
  headingFont: "",
  bodyFont: "",
  pageSections: null,
  buttonLabel: "",
};
const preview = {
  title: "Bal folk",
  orgName: "Club",
  when: "Mardi 5 janvier 2027, 20:00",
  place: "Salle des fêtes",
  tiers: [{ name: "Normal", price: "18,00 €" }],
  total: "36,00 €",
  coverImageUrl: null,
  posterImageUrl: null,
  photos: 3,
  faq: 0,
};
const following: Record<AppearanceGroup, boolean> = {
  layout: false,
  fonts: false,
  colors: false,
  shapes: false,
  sections: false,
  button: false,
};
const noImages: EventImages = {
  coverImageUrl: null,
  posterImageUrl: null,
  galleryImageUrls: [],
  pageBackground: null,
};

let action: Mock<(state: ActionState, form: FormData) => Promise<ActionState>>;
beforeEach(() => {
  action = vi.fn(async () => ({ ok: true, data: null }));
});
afterEach(() => vi.unstubAllGlobals());

const brand = (initial: Partial<AppearanceValues> = {}, fonts = []) =>
  render(
    <Fr>
      <AppearanceEditor
        mode="brand"
        orgSlug="club"
        initial={{ ...empty, ...initial }}
        identity={{ displayName: "", logoUrl: "", organizationName: "Club" }}
        fonts={fonts}
        preview={preview}
        publicUrl="https://club.evoly.me"
        action={action}
      />
    </Fr>,
  );
const event = (
  initial: Partial<AppearanceValues> = {},
  own = following,
  images = noImages,
) =>
  render(
    <Fr>
      <AppearanceEditor
        mode="event"
        orgSlug="club"
        eventId="ev1"
        initial={{ ...empty, ...initial }}
        brand={{ ...empty, colorStyle: "cobalt", buttonLabel: "Réserver" }}
        own={own}
        images={images}
        fonts={[]}
        preview={preview}
        publicUrl="https://club.evoly.me/bal"
        action={action}
      />
    </Fr>,
  );
const submit = async () => {
  await act(
    async () =>
      void fireEvent.submit(
        screen.getByRole("button", { name: t.save }).closest("form")!,
      ),
  );
  await waitFor(() => expect(action).toHaveBeenCalled());
  return action.mock.calls.at(-1)!.at(-1) as FormData;
};
const upload = async (input: Element, name = "image.png") =>
  act(
    async () =>
      void fireEvent.change(input, {
        target: { files: [new File(["x"], name, { type: "image/png" })] },
      }),
  );
/** Réponse de la route d'import selon le type de fichier envoyé et le rang de l'envoi. */
const stubUpload = (reply: (kind: string, n: number) => unknown) => {
  let n = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const kind = (init?.body as FormData).get("kind") as string;
      return new Response(JSON.stringify(reply(kind, ++n)));
    }),
  );
};

// l'éditeur entier se dessine à chaque test : plus lent que 5 s avec la couverture et les autres fichiers en parallèle
vi.setConfig({ testTimeout: 20_000 });

describe("Apparence, réglages d'avant les styles prêts (RG-BRD-07)", () => {
  it("sans style : le style Evoly, la couleur des boutons écrite (le rendu reste le même)", () => {
    expect(normalizeColors({ ...empty, primaryColor: "#1B4D8C" })).toEqual({
      ...empty,
      colorStyle: "evoly",
      primaryColor: "#1B4D8C",
      accentColor: "#1B4D8C",
    });
    expect(
      normalizeColors({
        ...empty,
        primaryColor: "#1B4D8C",
        accentColor: "#FF6A00",
      }).accentColor,
    ).toBe("#FF6A00");
    const night = { ...empty, colorStyle: "night" };
    expect(normalizeColors(night)).toBe(night);
  });
});

describe("Apparence de la marque (RG-BRD-04)", () => {
  it("style, disposition, forme et bouton : la barre d'enregistrement, Annuler, puis tout envoyé", async () => {
    brand({ primaryColor: "#1B4D8C" });
    expect(screen.queryByText(t.unsaved!)).toBeNull();
    expect(
      screen
        .getByRole("button", { name: t.style_evoly })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: t.style_night }));
    expect(screen.getByText(t.unsaved!)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: t.cancel }));
    expect(screen.queryByText(t.unsaved!)).toBeNull();
    expect(
      screen
        .getByRole("button", { name: t.style_evoly })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: t.style_night }));
    fireEvent.click(screen.getByRole("radio", { name: t.layout_banner }));
    fireEvent.click(screen.getByRole("radio", { name: t.shape_square }));
    fireEvent.change(screen.getByLabelText(t.buttonLabel!), {
      target: { value: "Réserver" },
    });
    expect(
      screen.getByText(fill(t.buttonCount!, { n: 8, max: 24 })),
    ).toBeTruthy();
    const data = await submit();
    expect([
      data.get("colorStyle"),
      data.get("primaryColor"),
      data.get("accentColor"),
      data.get("layout"),
      data.get("radius"),
      data.get("buttonLabel"),
    ]).toEqual(["night", "", "", "banner", "square", "Réserver"]);
    expect(JSON.parse(data.get("pageSections") as string)).toHaveLength(5);
    expect(await screen.findByText(t.saved!)).toBeTruthy();
  });

  it("couleurs : saisie hexadécimale, nuancier, vide pour « Automatique »", async () => {
    brand({ colorStyle: "evoly" });
    const buttons = screen.getByLabelText(t.colorButtons!) as HTMLInputElement;
    fireEvent.change(buttons, { target: { value: "#ff6a00" } });
    fireEvent.change(buttons, { target: { value: "#ff6" } });
    expect(buttons.value).toBe("#ff6");
    fireEvent.change(
      screen.getByLabelText(fill(t.swatch!, { name: t.colorHeader! })),
      { target: { value: "#1b4d8c" } },
    );
    fireEvent.change(screen.getByLabelText(t.colorBackground!), {
      target: { value: "" },
    });
    const data = await submit();
    expect([
      data.get("accentColor"),
      data.get("primaryColor"),
      data.get("backgroundColor"),
    ]).toEqual(["#FF6A00", "#1B4D8C", ""]);
  });

  it("sections : flèches, glisser et interrupteur ; l'ordre part en JSON", async () => {
    brand();
    fireEvent.click(
      screen.getByRole("button", {
        name: fill(t.moveDown!, { name: t.section_about! }),
      }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: fill(t.moveUp!, { name: t.section_photos! }),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(
      screen.getByRole("switch", {
        name: fill(t.show!, { name: t.section_organizer! }),
      }),
    );
    // la foire aux questions glissée tout en haut
    const row = (name: string) => screen.getByText(name).closest("li")!;
    fireEvent.dragStart(row(t.section_faq!));
    fireEvent.dragOver(row(t.section_photos!));
    fireEvent.drop(row(t.section_photos!));
    const data = await submit();
    const sections = JSON.parse(data.get("pageSections") as string) as {
      key: string;
      visible: boolean;
    }[];
    expect(sections.map((s) => s.key)).toEqual([
      "faq",
      "photos",
      "about",
      "venue",
      "organizer",
    ]);
    expect(sections.find((s) => s.key === "organizer")!.visible).toBe(true);
    expect(screen.getByText("3 photos")).toBeTruthy();
  });

  it("logo importé, affiché puis retiré ; un import refusé est expliqué", async () => {
    let reply: unknown = { url: "https://cdn.evoly.me/orgs/o1/logo.png" };
    stubUpload(() => reply);
    const { container } = brand();
    const input = container.querySelector('[data-testid="logo-input"]')!;
    await upload(input);
    await waitFor(() =>
      expect(screen.getByAltText(tb.logoAlt!).getAttribute("src")).toBe(
        "https://cdn.evoly.me/orgs/o1/logo.png",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: t.remove }));
    expect(screen.queryByAltText(tb.logoAlt!)).toBeNull();
    reply = { error: "QUELQUE_CHOSE" };
    await upload(input);
    expect(await screen.findByText(tb.upload_UNKNOWN!)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(tb.displayName!), {
      target: { value: "Club des Fêtes" },
    });
    const data = await submit();
    expect([data.get("logoUrl"), data.get("displayName")]).toEqual([
      "",
      "Club des Fêtes",
    ]);
  });

  it("police importée : ajoutée à la liste et choisie pour les titres", async () => {
    stubUpload(() => ({ id: "f1", name: "Ma police", key: "custom:f1" }));
    const { container } = brand({ headingFont: "merriweather" });
    // une police d'avant reste choisie, sous son nom
    expect(
      screen.getByRole("combobox", { name: t.headingFont }).textContent,
    ).toContain("Merriweather");
    const fonts = container.querySelectorAll('input[type="file"]');
    await upload(fonts[fonts.length - 1]!, "ma-police.woff2");
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: t.headingFont }).textContent,
      ).toContain("Ma police"),
    );
    const data = await submit();
    expect(data.get("headingFont")).toBe("custom:f1");
  });
});

describe("Apparence d'un événement (RG-BRD-04)", () => {
  it("chaque groupe suit la marque ; le changer, puis revenir à la marque", async () => {
    event();
    expect(screen.getAllByText(t.likeBrand!)).toHaveLength(6);
    const label = screen.getByLabelText(t.buttonLabel!) as HTMLInputElement;
    expect(label.value).toBe("Réserver");
    // sans affiche, la disposition « Affiche » ne se choisit pas encore
    expect(screen.getByText(t.posterFirst!)).toBeTruthy();
    fireEvent.change(label, { target: { value: "Je viens" } });
    expect(screen.getByText(t.changedHere!)).toBeTruthy();
    expect(screen.getByText(t.previewPending!)).toBeTruthy();
    const data = await submit();
    expect([
      data.get("buttonLabel"),
      data.get("colorStyle"),
      data.get("layout"),
      data.get("pageSections"),
    ]).toEqual(["Je viens", "", "", ""]);
    fireEvent.click(screen.getByRole("button", { name: t.backToBrand }));
    expect(
      (screen.getByLabelText(t.buttonLabel!) as HTMLInputElement).value,
    ).toBe("Réserver");
    expect(screen.getAllByText(t.likeBrand!)).toHaveLength(6);
  });

  it("un groupe qui quitte la marque part de ses valeurs ; le choix d'Evoly s'écrit", async () => {
    event();
    fireEvent.click(screen.getByRole("radio", { name: t.shape_medium }));
    let data = await submit();
    // les couleurs suivent toujours la marque : rien n'est envoyé pour elles
    expect([data.get("radius"), data.get("colorStyle")]).toEqual([
      "medium",
      "",
    ]);
    // « Arrondi », la forme d'Evoly : écrite, sinon l'événement suivrait la marque
    fireEvent.click(screen.getByRole("radio", { name: t.shape_round }));
    data = await submit();
    expect(data.get("radius")).toBe("evoly");
    // les polices quittent la marque : celle d'Evoly (vide pour la marque) s'écrit pour le texte
    fireEvent.click(screen.getByRole("combobox", { name: t.headingFont }));
    fireEvent.click(screen.getByRole("option", { name: "Young Serif" }));
    data = await submit();
    expect([data.get("headingFont"), data.get("bodyFont")]).toEqual([
      "young-serif",
      "stack-sans",
    ]);
  });

  it("images : photo, affiche, photos en plus et fond derrière la page", async () => {
    stubUpload((kind, n) => ({
      url: `https://cdn.evoly.me/events/ev1/${kind}-${n}.jpg`,
    }));
    const { container } = event({}, { ...following, layout: true });
    const files = () => container.querySelectorAll('input[type="file"]');
    await upload(files()[0]!);
    await upload(files()[1]!);
    await waitFor(() => expect(screen.queryByText(t.posterFirst!)).toBeNull());
    fireEvent.click(screen.getByRole("radio", { name: t.layout_poster }));
    await upload(files()[2]!);
    expect(
      screen.getByText(fill(t.galleryCount!, { count: 1, max: 12 })),
    ).toBeTruthy();
    await upload(files()[2]!, "deux.png");
    fireEvent.click(screen.getByRole("radio", { name: t.background_photo }));
    let data = await submit();
    expect([
      data.get("coverImageUrl"),
      data.get("posterImageUrl"),
      data.get("layout"),
      data.get("pageBackground"),
    ]).toEqual([
      "https://cdn.evoly.me/events/ev1/cover-1.jpg",
      "https://cdn.evoly.me/events/ev1/poster-2.jpg",
      "poster",
      "photo",
    ]);
    // une photo en plus retirée ; l'affiche retirée : la disposition revient à l'en-tête de couleur
    fireEvent.click(
      screen.getByRole("button", { name: fill(t.galleryRemove!, { n: 1 }) }),
    );
    const removes = screen.getAllByRole("button", { name: t.remove });
    fireEvent.click(removes[1]!);
    expect(
      (screen.getByRole("radio", { name: t.layout_color }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    data = await submit();
    expect([data.get("posterImageUrl"), data.get("layout")]).toEqual(["", ""]);
    // la deuxième photo en plus reste, seule
    expect(JSON.parse(data.get("galleryImageUrls") as string)).toEqual([
      "https://cdn.evoly.me/events/ev1/gallery-4.jpg",
    ]);
  });
});

describe("Apparence, l'aperçu : la page, l'e-mail, le billet ou le pass (maquette, « Aperçu »)", () => {
  it("le choix de l'aperçu n'est pas envoyé ; l'e-mail, le billet et le pass suivent les réglages pas encore enregistrés", async () => {
    const { container } = event(
      { primaryColor: "#1B4D8C" },
      { ...following, colors: true },
    );
    const page = screen.getByRole("radio", { name: t.view_page });
    expect((page as HTMLInputElement).checked).toBe(true);
    expect(container.querySelector("[data-preview]")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: t.view_ticket }));
    expect(container.querySelector("[data-preview=ticket]")).toBeTruthy();
    await waitFor(() =>
      expect(vi.mocked(appearancePreviewAction)).toHaveBeenCalledWith(
        "club",
        expect.objectContaining({
          kind: "ticket",
          mode: "event",
          eventId: "ev1",
          look: expect.objectContaining({ primaryColor: "#1B4D8C" }),
          coverImageUrl: null,
        }),
      ),
    );
    await waitFor(() =>
      expect(container.querySelector("[data-preview=ticket] img")).toBeTruthy(),
    );
    // le choix de l'aperçu ne part pas avec les réglages
    const form = page.closest("form")!;
    expect(new FormData(form).get("ap-preview-view")).toBeNull();
    expect(new FormData(form).get("primaryColor")).toBe("#1B4D8C");
    fireEvent.click(screen.getByRole("radio", { name: t.view_page }));
    expect(container.querySelector("[data-preview]")).toBeNull();
  });

  it("la marque : son nom et son logo pas encore enregistrés, l'exemple de l'aperçu sans événement", async () => {
    brand({ primaryColor: "#C2185B" });
    fireEvent.click(screen.getByRole("radio", { name: t.view_email }));
    await waitFor(() =>
      expect(vi.mocked(appearancePreviewAction)).toHaveBeenLastCalledWith(
        "club",
        expect.objectContaining({
          kind: "email",
          mode: "brand",
          eventId: null,
          displayName: null,
          logoUrl: null,
          look: expect.objectContaining({ primaryColor: "#C2185B" }),
        }),
      ),
    );
  });
});
