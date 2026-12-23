import { createHash } from "node:crypto";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { ScannerApp } from "@/components/scanner/ScannerApp";
import { Fr } from "./intl";

// Les six résultats du scanner, tels que la maquette validée les écrit (23 décembre 2026) : un titre, ce qu'il faut
// savoir en une ligne, puis les précisions ; le viseur prend la couleur du résultat.

const camera: { onCode?: (code: string) => void; tone?: string } = {};
vi.mock("@/components/scanner/CameraScanner", () => ({
  CameraScanner: (p: { onCode: (code: string) => void; tone?: string }) => {
    camera.onCode = p.onCode;
    camera.tone = p.tone;
    return null;
  },
}));
const s = (fr as unknown as Record<string, Record<string, string>>).scanner!;
const NB = "\u00a0";
const hash = (code: string) =>
  createHash("sha256").update(`sel:${code}`).digest("hex");
const ticket = (
  id: string,
  shortCode: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  codeHash: hash(`CODE-${id}`),
  shortCode,
  holder: "Léa Martin",
  buyer: "Léa Martin",
  emailHash: "",
  typeName: "Fosse",
  status: "VALID",
  checkedInAt: null,
  voidReason: null,
  ...over,
});
const manifest = () => ({
  serverTime: new Date().toISOString(),
  salt: "sel",
  event: {
    title: "Bal folk des Rois",
    startsAt: new Date().toISOString(),
    timezone: "Europe/Brussels",
    place: null,
  },
  link: {
    label: "Entrée principale",
    allowManualSearch: true,
    checkOnly: false,
    canSell: false,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  },
  sale: null,
  tickets: [
    ticket("t1", "AAAAAA", { orderId: "o1" }),
    ticket("t4", "DDDDDD", { orderId: "o1", holder: "Tom Dubois" }),
    ticket("t2", "BBBBBB", {
      orderId: "o2",
      holder: "Thomas Renard",
      typeName: "Normal",
    }),
  ],
  options: {},
  passes: [],
  hasOptions: false,
});
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), {
    status,
    headers: { "content-type": "application/json" },
  });
const net = {
  online: true,
  scan: (_b: Record<string, unknown>): Response => json({}),
};
beforeEach(() => {
  localStorage.clear();
  net.online = true;
  camera.onCode = undefined;
  camera.tone = undefined;
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.spyOn(navigator, "onLine", "get").mockImplementation(() => net.online);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace(/^.*\/api\/scanner\/[^/]+/, "");
      const body = init?.body
        ? (JSON.parse(String(init.body)) as Record<string, unknown>)
        : {};
      if (path === "/manifest") return json(manifest());
      if (path === "/scan") return net.scan(body);
      if (path === "/sync")
        return json({
          results: (body.scans as Array<{ clientId: string }>).map((x) => ({
            clientId: x.clientId,
          })),
          redemptions: [],
        });
      return json({});
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const open = async () => {
  render(
    <Fr>
      <ScannerApp token="jeton" />
    </Fr>,
  );
  await screen.findByText("Bal folk des Rois");
};
const type = async (code: string) => {
  await act(async () => void (await vi.advanceTimersByTimeAsync(1_600))); // un scan à la fois
  const input = screen.getByPlaceholderText(s.shortCode!) as HTMLInputElement;
  fireEvent.change(input, { target: { value: code } });
  await act(async () => void fireEvent.submit(input.closest("form")!));
};
// getByText ramène les espaces insécables du texte affiché à des espaces simples : le texte cherché en a donc aussi
const card = () => screen.queryByTestId("scan-feedback");
const lines = () =>
  [...(card()?.querySelectorAll("p") ?? [])].map((p) => p.textContent);
const scanned = (over: Record<string, unknown>) => () =>
  json({
    ticket: null,
    firstScan: null,
    otherEvent: null,
    otherEventWhen: null,
    ...over,
  });

describe("scanner : les six résultats de la maquette", () => {
  it("en-tête : quitter le scanner, l'événement, la porte, les présents sur le total", async () => {
    await open();
    const quit = screen.getByRole("link", { name: s.quit });
    expect(quit.getAttribute("href")).toBe("/");
    expect(screen.getByText("Entrée principale")).toBeTruthy();
    expect(screen.getByText("sur 3")).toBeTruthy();
    expect(screen.getByText(s.aim!)).toBeTruthy(); // en attente : où placer le QR code
    expect(camera.tone).toBe("idle");
  });

  it("billet valide : le nom et le tarif, sa place dans la commande ; le viseur en vert, puis le scanner repart seul", async () => {
    net.scan = scanned({
      result: "VALID",
      ticket: {
        id: "t1",
        holder: "Léa Martin",
        typeName: "Fosse",
        status: "CHECKED_IN",
        checkedInAt: new Date().toISOString(),
        voidReason: null,
      },
    });
    await open();
    await type("AAAAAA");
    await screen.findByText(s.result_VALID!);
    expect(lines()).toEqual([
      "Billet valide",
      "Léa Martin · Fosse",
      "Billet 1 sur 2",
    ]);
    expect(card()?.getAttribute("role")).toBe("status");
    expect(camera.tone).toBe("ok");
    expect(screen.queryByText(s.aim!)).toBeNull();
    await act(async () => void (await vi.advanceTimersByTimeAsync(1_600)));
    expect(card()).toBeNull();
    expect(camera.tone).toBe("idle");
  });

  it("déjà scanné : l'heure et la porte du premier scan ; reste affiché ; « Voir le billet » le retrouve dans la recherche", async () => {
    const at = new Date("2026-12-23T19:42:00Z").toISOString();
    net.scan = scanned({
      result: "ALREADY_USED",
      ticket: {
        id: "t2",
        holder: "Thomas Renard",
        typeName: "Normal",
        status: "CHECKED_IN",
        checkedInAt: at,
        voidReason: null,
      },
      firstScan: { at, gate: "Entrée principale" },
    });
    await open();
    await type("BBBBBB");
    await screen.findByText(s.result_ALREADY_USED!);
    expect(lines()).toEqual([
      "Déjà scanné",
      "Thomas Renard · Normal",
      "Scanné à 20:42, Entrée principale",
    ]);
    expect(card()?.getAttribute("role")).toBe("alert");
    expect(camera.tone).toBe("warn");
    await act(async () => void (await vi.advanceTimersByTimeAsync(5_000)));
    expect(card()).not.toBeNull(); // un problème ne s'efface pas tout seul
    // les réglages de la soirée laissent la place au résultat : la barre du bas les recouvrait au téléphone
    expect(screen.queryByRole("group", { name: s.modeLabel })).toBeNull();
    expect(screen.queryByRole("group", { name: s.readerSwitch })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: s.seeTicket }));
    expect(card()).toBeNull();
    expect(
      (screen.getByPlaceholderText(s.searchLabel!) as HTMLInputElement).value,
    ).toBe("BBBBBB");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      [expect.stringContaining("Thomas Renard")],
    );
    fireEvent.click(screen.getByRole("button", { name: s.tab_scan }));
    expect(screen.getByPlaceholderText(s.shortCode!)).toBeTruthy();
    expect(screen.getByRole("group", { name: s.modeLabel })).toBeTruthy();
  });

  it("billet désactivé : la raison en une phrase, puis le nom ; refusé jusqu'à « Scanner le suivant »", async () => {
    net.scan = scanned({
      result: "VOID",
      ticket: {
        id: "t2",
        holder: "Thomas Renard",
        typeName: "Normal",
        status: "VOID",
        checkedInAt: null,
        voidReason: "RESOLD",
      },
    });
    await open();
    await type("BBBBBB");
    await screen.findByText(s.result_VOID!);
    expect(lines()).toEqual([
      "Billet désactivé",
      `Revendu${NB}: ce billet ne permet plus d’entrer.`,
      "Thomas Renard · Normal",
    ]);
    expect(camera.tone).toBe("ko");
    expect(screen.queryByRole("button", { name: s.seeTicket })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: s.next }));
    expect(card()).toBeNull();
    expect(camera.tone).toBe("idle");
  });

  it("billet désactivé sans raison connue : la phrase seule", async () => {
    net.scan = scanned({
      result: "VOID",
      ticket: {
        id: "t2",
        holder: "Thomas Renard",
        typeName: "Normal",
        status: "VOID",
        checkedInAt: null,
        voidReason: "OTHER",
      },
    });
    await open();
    await type("BBBBBB");
    await screen.findByText(s.result_VOID!);
    expect(lines()[1]).toBe("Ce billet ne permet plus d’entrer.");
  });

  it("autre événement : son titre et sa date, dans la langue de l'appareil", async () => {
    net.scan = scanned({
      result: "WRONG_EVENT",
      otherEvent: "Les Marées en concert",
      otherEventWhen: {
        startsAt: "2027-01-19T19:00:00.000Z",
        timezone: "Europe/Brussels",
      },
    });
    await open();
    await type("ZZZZZZ");
    await screen.findByText(s.result_WRONG_EVENT!);
    expect(lines()).toEqual([
      "Autre événement",
      `Ce billet est pour un autre événement${NB}: Les Marées en concert, mardi 19 janvier. Ne laissez pas entrer.`,
    ]);
    expect(camera.tone).toBe("ko");
  });

  it("billet inconnu : la phrase dit si c'est le QR code ou le code tapé", async () => {
    net.scan = scanned({ result: "INVALID" });
    await open();
    await act(async () => void camera.onCode?.("QR-INCONNU"));
    await screen.findByText(s.result_INVALID!);
    expect(lines()[1]).toBe(s.unknownQr);
    fireEvent.click(screen.getByRole("button", { name: s.next }));
    await type("ZZZZZZ");
    await screen.findByText(s.result_INVALID!);
    expect(lines()[1]).toBe(s.unknownCode);
  });

  it("sans réseau : l'avis le dit et compte les scans à envoyer ; un résultat hors ligne le précise", async () => {
    await open();
    net.online = false;
    await act(async () => void window.dispatchEvent(new Event("offline")));
    expect(
      screen.getByText(
        `Les scans continuent : ils seront envoyés au retour du réseau.`,
      ),
    ).toBeTruthy();
    await type("AAAAAA");
    await screen.findByText(s.result_VALID!);
    expect(lines()).toEqual([
      "Billet valide",
      "Léa Martin · Fosse",
      "Billet 1 sur 2",
      s.offlineScan,
    ]);
    expect(
      screen.getByText(
        `Les scans continuent : 1 sera envoyé au retour du réseau.`,
      ),
    ).toBeTruthy();
    await type("DDDDDD");
    await screen.findByText("Tom Dubois · Fosse");
    expect(lines()[2]).toBe("Billet 2 sur 2");
    expect(
      screen.getByText(
        `Les scans continuent : 2 seront envoyés au retour du réseau.`,
      ),
    ).toBeTruthy();
  });

  it("entrée sans QR code (RG-SCN-07) : « Confirmer » juste après un scan fait entrer, sans la pause des lectures", async () => {
    net.scan = scanned({ result: "INVALID" });
    await open();
    await type("ZZZZZZ");
    await screen.findByText(s.result_INVALID!);
    fireEvent.click(screen.getByRole("button", { name: s.next }));
    // moins d'une seconde et demie après le code tapé : la pause qui évite de relire un QR code ne compte pas ici
    fireEvent.click(screen.getByRole("button", { name: s.tab_search }));
    fireEvent.change(screen.getByPlaceholderText(s.searchLabel!), {
      target: { value: "BBBBBB" },
    });
    fireEvent.click(screen.getByRole("button", { name: s.checkInButton }));
    let sent: Record<string, unknown> | null = null;
    net.scan = (b) => {
      sent = b;
      return scanned({ result: "VALID" })();
    };
    await act(
      async () =>
        void fireEvent.click(screen.getByRole("button", { name: s.confirm })),
    );
    await screen.findByText(s.result_VALID!);
    expect(sent).toMatchObject({ ticketId: "t2", method: "LIST" });
  });

  it("vente et recherche fermées : aucun bouton en bas en attente ; « Chercher un nom » ouvre la recherche", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: s.tab_search }));
    expect(screen.getByPlaceholderText(s.searchLabel!)).toBeTruthy();
    expect(screen.queryByRole("button", { name: s.tab_search })).toBeNull();
    expect(screen.queryByRole("button", { name: s.tab_sell })).toBeNull();
  });
});
