import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrgMark } from "@/components/public/OrgMark";
import { Photo } from "@/components/public/Photo";

/** L'état d'une image du navigateur, que jsdom ne charge pas. */
const image = (state: { complete: boolean; decode?: () => Promise<void> }) => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
    state.complete,
  );
  HTMLImageElement.prototype.decode = state.decode as () => Promise<void>;
};
afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLImageElement.prototype as { decode?: unknown }).decode;
});

describe("photo qui ne se charge pas (pages publiques, RG-UI-03)", () => {
  it("chargée : la photo dans son cadre ; en échec : le repli, sans le cadre", () => {
    const { container } = render(
      <Photo
        src="/media/bal.webp"
        frame="cadre"
        className="photo"
        fallback={<span>Bal des lumières</span>}
      />,
    );
    const img = container.querySelector(".cadre > img.photo")!;
    expect(img.getAttribute("alt")).toBe("");
    fireEvent.error(img);
    expect(container.querySelector("img, .cadre")).toBeNull();
    expect(screen.getByText("Bal des lumières")).toBeTruthy();
  });

  it("en échec avant l'hydratation : lu sur l'image ; une autre photo reprend sa place", async () => {
    image({
      complete: true,
      decode: () => Promise.reject(new Error("absente")),
    });
    const { container, rerender } = render(<Photo src="/media/absente.webp" />);
    await act(async () => {});
    expect(container.innerHTML).toBe("");
    image({ complete: false });
    rerender(<Photo src="/media/bal.webp" />);
    expect(container.querySelector("img")!.getAttribute("src")).toBe(
      "/media/bal.webp",
    );
  });

  it("dessin sans dimensions, bien chargé : gardé", async () => {
    image({ complete: true, decode: () => Promise.resolve() });
    const { container } = render(<Photo src="/media/logo.svg" />);
    await act(async () => {});
    expect(container.querySelector("img")).toBeTruthy();
  });

  it("logo d'une organisation en échec : ses initiales", () => {
    const { container } = render(
      <OrgMark name="Les Nuits Mosanes" logoUrl="/media/logo.png" />,
    );
    expect(container.textContent).toBe("");
    fireEvent.error(container.querySelector("img")!);
    expect(container.textContent).toMatch(/^[A-Z]{1,3}$/);
  });
});
