import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { AppearanceMedia } from "@/app/o/[orgSlug]/brand/AppearanceMedia";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({
  addDomainAction: vi.fn(),
  appearancePreviewAction: vi.fn(),
  changeSubdomainAction: vi.fn(),
  checkSubdomainAction: vi.fn(),
  domainCommandAction: vi.fn(),
  saveAppearanceAction: vi.fn(),
  saveBrandAction: vi.fn(),
}));
vi.mock("@/app/o/[orgSlug]/brand/actions", () => actions);
const t = (fr as unknown as Record<string, Record<string, string>>).appearance!;

const input = {
  mode: "event" as const,
  eventId: "evt1",
  look: {
    layout: "banner",
    colorStyle: null,
    primaryColor: "#1B4D8C",
    accentColor: null,
    backgroundColor: null,
    radius: null,
    headingFont: null,
  },
  coverImageUrl: null,
  posterImageUrl: null,
};

const draw = (kind: "email" | "ticket" | "wallet") =>
  render(
    <Fr>
      <AppearanceMedia kind={kind} orgSlug="club" input={input} />
    </Fr>,
  );

afterEach(() => vi.clearAllMocks());

describe("aperçus de l'Apparence : l'e-mail, le billet et le pass avec les réglages pas encore enregistrés (RG-BRD-04)", () => {
  it("l'e-mail de commande dans la messagerie : objet, expéditeur, adresse de réponse, pièces jointes, puis l'e-mail envoyé, isolé", async () => {
    actions.appearancePreviewAction.mockResolvedValue({
      ok: true,
      data: {
        kind: "email",
        html: "<p>Bonjour Léa</p>",
        subject: "Vos billets pour Bal folk",
        fromName: "Les Nuits Mosanes",
        replyTo: "billetterie@club.be",
        mark: {
          initials: "NM",
          color: "#1B4D8C",
          ink: "#FFFFFF",
          logoUrl: null,
        },
        attachments: ["billets-EVO-KQW8-M2PA.pdf", "bal-folk.ics"],
        time: "21:14",
      },
    });
    const { container } = draw("email");
    expect(screen.getByText(t.previewPreparing!)).toBeTruthy();
    expect(await screen.findByText("Vos billets pour Bal folk")).toBeTruthy();
    expect(actions.appearancePreviewAction).toHaveBeenCalledWith("club", {
      ...input,
      kind: "email",
    });
    expect(screen.getByText("Les Nuits Mosanes")).toBeTruthy();
    expect(
      // le texte de la page, espaces insécables comprises, comme Testing Library le lit
      screen.getByText(
        t
          .mailReplyTo!.replace("{email}", "billetterie@club.be")
          .replace(/\u00a0/g, " "),
      ),
    ).toBeTruthy();
    expect(screen.getByText("billets-EVO-KQW8-M2PA.pdf")).toBeTruthy();
    const mark = screen.getByText("NM");
    expect(mark.style.backgroundColor).toBe("rgb(27, 77, 140)");
    const frame = container.querySelector("iframe")!;
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.getAttribute("srcdoc")).toBe("<p>Bonjour Léa</p>");
    expect(frame.title).toBe(t.emailFrame);
  });

  it("le logo de la marque à la place des initiales ; sans adresse de réponse, rien en dessous du nom", async () => {
    actions.appearancePreviewAction.mockResolvedValue({
      ok: true,
      data: {
        kind: "email",
        html: "",
        subject: "Vos billets",
        fromName: "Club",
        replyTo: null,
        mark: {
          initials: "C",
          color: null,
          ink: null,
          logoUrl: "/files/orgs/o1/logo.png",
        },
        attachments: [],
        time: "21:14",
      },
    });
    const { container } = draw("email");
    await screen.findByText("Vos billets");
    expect(container.querySelector("img")!.getAttribute("src")).toBe(
      "/files/orgs/o1/logo.png",
    );
    expect(screen.queryByText("C")).toBeNull();
    expect(screen.queryByText(/billetterie@/)).toBeNull();
  });

  it("le billet PDF : la page faite par le serveur, en image", async () => {
    actions.appearancePreviewAction.mockResolvedValue({
      ok: true,
      data: { kind: "ticket", src: "data:image/svg+xml;base64,PHN2Zy8+" },
    });
    const { container } = draw("ticket");
    await waitFor(() =>
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "data:image/svg+xml;base64,PHN2Zy8+",
      ),
    );
    expect(
      container
        .querySelector("[data-preview=ticket]")!
        .getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("le pass Apple : ses couleurs, ses images, ses champs (le dernier d'une rangée à droite) et son QR code", async () => {
    actions.appearancePreviewAction.mockResolvedValue({
      ok: true,
      data: {
        kind: "wallet",
        colors: {
          background: "rgb(26, 42, 102)",
          foreground: "rgb(255, 255, 255)",
          label: "rgb(200, 210, 230)",
        },
        logoText: "Les Nuits Mosanes",
        images: {
          logo: "data:image/png;base64,bG9nbw==",
          thumbnail: "data:image/png;base64,dGh1bWI=",
          background: "data:image/png;base64,Zm9uZA==",
        },
        header: [{ key: "date", label: "Date", value: "5 janv." }],
        primary: [{ key: "event", value: "Bal folk des Rois" }],
        secondary: [
          { key: "time", label: "Heure", value: "20:00" },
          {
            key: "venue",
            label: "Lieu",
            value: "Wépion",
            textAlignment: "PKTextAlignmentRight",
          },
        ],
        auxiliary: [],
        qr: { d: "M0 0h1v1h-1z", size: 25 },
        altText: "KQW8 M2PA",
      },
    });
    const { container } = draw("wallet");
    expect(await screen.findByText("Bal folk des Rois")).toBeTruthy();
    expect(screen.getByText("Les Nuits Mosanes")).toBeTruthy();
    expect(screen.getByText("5 janv.")).toBeTruthy();
    expect(screen.getByText("KQW8 M2PA")).toBeTruthy();
    const label = screen.getByText("Heure");
    expect(label.style.color).toBe("rgb(200, 210, 230)");
    expect(screen.getByText("Wépion").parentElement!.className).toContain(
      "text-right",
    );
    expect(screen.getByText("20:00").parentElement!.className).not.toContain(
      "text-right",
    );
    const srcs = [...container.querySelectorAll("img")].map((i) =>
      i.getAttribute("src"),
    );
    expect(srcs).toEqual([
      "data:image/png;base64,Zm9uZA==",
      "data:image/png;base64,bG9nbw==",
      "data:image/png;base64,dGh1bWI=",
    ]);
    expect(container.querySelector("svg")!.getAttribute("viewBox")).toBe(
      "-2 -2 29 29",
    );
    expect(container.querySelector("path")!.getAttribute("d")).toBe(
      "M0 0h1v1h-1z",
    );
  });

  it("un aperçu qui ne se prépare pas le dit, sans rien casser", async () => {
    actions.appearancePreviewAction.mockResolvedValue({
      ok: false,
      error: "INVALID_INPUT",
    });
    draw("ticket");
    expect(await screen.findByText(t.previewFailed!)).toBeTruthy();
    actions.appearancePreviewAction.mockRejectedValue(new Error("réseau"));
    draw("wallet");
    await waitFor(() =>
      expect(screen.getAllByText(t.previewFailed!)).toHaveLength(2),
    );
  });
});
