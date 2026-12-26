import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Field, Input } from "@/components/ui/Field";
import type { ActionState } from "@/server/guard";
import fr from "../../../../packages/i18n/messages/fr.json";
import { Fr } from "./intl";

const form = (
  <Fr>
    <form>
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  </Fr>
);

describe("bouton d'envoi des formulaires (SubmitButton)", () => {
  it("inactif dans la page du serveur, actif une fois la page active", () => {
    // l'attribut, pas les classes « disabled:… »
    const html = renderToString(form);
    expect(/<button[^>]*\sdisabled=""/.test(html)).toBe(true);
    // en attente : il garde son dessin (globals.css), sans passer du gris à l'encre à chaque chargement
    expect(/<button[^>]*\sdata-attente=/.test(html)).toBe(true);
    render(form);
    expect(
      (screen.getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(
      screen
        .getByRole("button", { name: "Enregistrer" })
        .hasAttribute("data-attente"),
    ).toBe(false);
  });

  it("pendant un envoi : inactif et gris, sans la marque de l'attente", () => {
    render(
      <Fr>
        <SubmitButton pending>Enregistrer</SubmitButton>
      </Fr>,
    );
    const b = screen.getByRole("button") as HTMLButtonElement;
    expect([b.disabled, b.hasAttribute("data-attente")]).toEqual([true, false]);
  });
});

describe("envoi refusé : il se voit toujours (useActionForm)", () => {
  afterEach(() => vi.restoreAllMocks());
  const answers = vi.fn<() => Promise<ActionState>>();
  function Long() {
    const { state, formProps } = useActionForm<ActionState>(answers, null);
    const error = useFieldError(state);
    return (
      <form {...formProps}>
        <FormError state={state} />
        <Field label="Titre" htmlFor="title" error={error("title")}>
          <Input id="title" name="title" aria-invalid={!!error("title")} />
        </Field>
        <SubmitButton>Créer</SubmitButton>
      </form>
    );
  }
  const place = (top: number) =>
    vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockReturnValue({ top, bottom: top + 50 } as DOMRect);
  const send = () =>
    act(
      async () =>
        void fireEvent.click(screen.getByRole("button", { name: "Créer" })),
    );
  const long = () =>
    render(
      <Fr>
        <Long />
      </Fr>,
    );

  it("le champ en erreur, sorti de l'écran, revient et prend le focus ; déjà visible, la page ne bouge pas", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    answers.mockResolvedValue({
      ok: false,
      error: "INVALID_INPUT",
      fields: { title: "validation.eventTitle" },
    });
    // au téléphone, le bouton est à la fin d'un long formulaire : le titre est à 800 px au-dessus de l'écran
    place(-813);
    long();
    await send();
    expect(screen.getByText(fr.validation.eventTitle)).toBeTruthy();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById("title"));
    expect(document.activeElement?.id).toBe("title");
    place(200);
    await send();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe("title");
  });

  it("un refus sans champ : le message revient à l'écran ; accepté, rien ne bouge", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    place(-300);
    answers.mockResolvedValue({ ok: false, error: "READ_ONLY" });
    long();
    await send();
    expect(scroll.mock.contexts[0]).toBe(screen.getByRole("alert"));
    answers.mockResolvedValue({ ok: true, data: null });
    await send();
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});
