import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  BrandForm,
  type BrandValues,
} from "@/app/o/[orgSlug]/brand/BrandClient";
import { Fr } from "./intl";

const actions = vi.hoisted(() => ({
  addDomainAction: vi.fn(),
  changeSubdomainAction: vi.fn(),
  checkSubdomainAction: vi.fn(),
  domainCommandAction: vi.fn(),
  saveAppearanceAction: vi.fn(),
  saveBrandAction: vi.fn(),
}));
vi.mock("@/app/o/[orgSlug]/brand/actions", () => actions);
const messages = fr as unknown as Record<string, Record<string, string>>;
const t = messages.brand!;
const ta = messages.appearance!;
const values = (over: Partial<BrandValues> = {}): BrandValues => ({
  faviconUrl: "",
  emailFromName: "Club",
  emailReplyTo: "",
  hideEvolyBranding: false,
  socials: {
    website: "",
    instagram: "",
    facebook: "",
    tiktok: "",
    linkedin: "",
    youtube: "",
  },
  ...over,
});
beforeEach(() => {
  for (const f of Object.values(actions)) {
    f.mockReset();
    f.mockResolvedValue({ ok: true, data: null });
  }
});
afterEach(() => vi.unstubAllGlobals());
const draw = (v = values(), canHide = true) =>
  render(
    <Fr>
      <BrandForm
        orgSlug="club"
        values={v}
        organizationName="Club"
        canHide={canHide}
      />
    </Fr>,
  );

describe("marque, onglet « Page de l'organisation » (US-BRD-01)", () => {
  it("retrait de la mention Evoly : proposé seulement si l'offre l'autorise", () => {
    const a = draw(values(), false);
    expect(
      screen.queryByRole("switch", { name: t.hideEvolyBranding }),
    ).toBeNull();
    a.unmount();
    draw(values(), true);
    expect(
      screen.getByRole("switch", { name: t.hideEvolyBranding }),
    ).toBeTruthy();
  });

  it("enregistrement : icône, réseaux, e-mails et retrait envoyés, puis confirmés", async () => {
    draw(values({ faviconUrl: "https://cdn.evoly.me/orgs/o1/favicon.png" }));
    fireEvent.change(screen.getByLabelText(t.social_instagram!), {
      target: { value: "https://instagram.com/club" },
    });
    fireEvent.change(screen.getByLabelText(t.emailReplyTo!), {
      target: { value: "bonjour@club.be" },
    });
    fireEvent.click(screen.getByRole("switch", { name: t.hideEvolyBranding }));
    await act(
      async () =>
        void fireEvent.submit(
          screen.getByRole("button", { name: ta.save }).closest("form")!,
        ),
    );
    await waitFor(() => expect(actions.saveBrandAction).toHaveBeenCalled());
    const data = actions.saveBrandAction.mock.calls[0]!.at(-1) as FormData;
    expect([
      data.get("faviconUrl"),
      data.get("social_instagram"),
      data.get("emailFromName"),
      data.get("emailReplyTo"),
      data.get("hideEvolyBranding"),
      // l'Apparence a son propre formulaire : rien d'elle ne part d'ici
      data.get("primaryColor"),
    ]).toEqual([
      "https://cdn.evoly.me/orgs/o1/favicon.png",
      "https://instagram.com/club",
      "Club",
      "bonjour@club.be",
      "on",
      null,
    ]);
    expect(await screen.findByText(ta.saved!)).toBeTruthy();
  });

  it("icône retirée ; un import refusé est expliqué", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "AUTRE" }))),
    );
    const { container } = draw(
      values({ faviconUrl: "https://cdn.evoly.me/orgs/o1/favicon.png" }),
    );
    fireEvent.click(screen.getByRole("button", { name: ta.remove }));
    expect(
      container.querySelector(
        'img[src="https://cdn.evoly.me/orgs/o1/favicon.png"]',
      ),
    ).toBeNull();
    await act(
      async () =>
        void fireEvent.change(container.querySelector('input[type="file"]')!, {
          target: {
            files: [new File(["x"], "favicon.png", { type: "image/png" })],
          },
        }),
    );
    expect(await screen.findByText(t.upload_UNKNOWN!)).toBeTruthy();
  });
});
