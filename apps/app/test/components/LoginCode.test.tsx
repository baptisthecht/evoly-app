import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { CodeSignIn, CodeSignInLink } from "@/app/(auth)/login/CodeSignIn";
import { Fr } from "./intl";

// RG-AUTH-12 : la connexion de l'app par un code reçu par e-mail, sous le bouton « Se connecter » ; le mot de passe reste
// toujours possible, et ce qui a été tapé dans son formulaire est gardé

const actions = vi.hoisted(() => ({
  sendLoginCodeAction: vi.fn(),
  verifyLoginCodeAction: vi.fn(),
}));
vi.mock("@/app/(auth)/login/codeActions", () => actions);

const t = fr.loginCode;
const a = fr.auth;
const EMAIL = "orga@exemple.be";
// espaces insécables de la ponctuation française : comparés après la même normalisation des deux côtés
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const text = (s: string) => (content: string) => norm(content) === norm(s);
const fill = (s: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce((x, [k, v]) => x.replace(`{${k}}`, String(v)), s);
const named = (s: string) => ({ name: (n: string) => norm(n) === norm(s) });

beforeEach(() => {
  for (const f of Object.values(actions)) f.mockReset();
  actions.sendLoginCodeAction.mockImplementation(
    async (_: unknown, form: FormData) => ({
      ok: true,
      data: { email: String(form.get("email")) },
    }),
  );
});
afterEach(() => vi.useRealTimers());

/** La page de connexion : le formulaire du mot de passe, avec le lien sous son bouton. */
function loginPage(email = "", next: string | null = "/o/club") {
  return render(
    <Fr>
      <CodeSignIn next={next}>
        <form aria-label="Connexion par mot de passe">
          <label>
            {a.email}
            <input id="email" name="email" type="email" defaultValue={email} />
          </label>
          <CodeSignInLink />
        </form>
      </CodeSignIn>
    </Fr>,
  );
}
const link = () => screen.getByRole("button", { name: t.askLink });
const passwordForm = () =>
  screen.getByRole("form", { name: "Connexion par mot de passe" });
const byId = <T extends HTMLElement = HTMLInputElement>(id: string) =>
  document.getElementById(id) as T | null;
const sentEmail = (call: number) =>
  (actions.sendLoginCodeAction.mock.calls[call]!.at(-1) as FormData).get(
    "email",
  );

/** Jusqu'à l'écran du code, l'adresse déjà saisie dans le formulaire. */
async function toCodeStep(next: string | null = "/o/club") {
  loginPage(EMAIL, next);
  await act(async () => void fireEvent.click(link()));
  await waitFor(() => expect(byId("login-code")).not.toBeNull());
  return byId("login-code")!;
}
async function typeCode(value: string) {
  await act(
    async () =>
      void fireEvent.change(byId("login-code")!, { target: { value } }),
  );
}

describe("connexion par un code reçu par e-mail (RG-AUTH-12)", () => {
  it("sans adresse saisie : l'écran de l'adresse ; une adresse refusée y reste avec son erreur, acceptée : l'écran du code", async () => {
    loginPage();
    expect(screen.getByText(text(t.ask))).toBeTruthy();
    await act(async () => void fireEvent.click(link()));
    expect(actions.sendLoginCodeAction).not.toHaveBeenCalled();
    // le formulaire du mot de passe est gardé, caché
    expect(passwordForm().parentElement!.className).toBe("hidden");
    expect(screen.getByText(text(t.intro))).toBeTruthy();
    expect(document.activeElement).toBe(byId("code-email"));

    actions.sendLoginCodeAction.mockResolvedValueOnce({
      ok: false,
      error: "INVALID_INPUT",
      fields: { email: "validation.email" },
    });
    fireEvent.change(byId("code-email")!, {
      target: { value: "pas-une-adresse" },
    });
    await act(
      async () => void fireEvent.submit(byId("code-email")!.closest("form")!),
    );
    expect(
      (await screen.findByRole("alert")).textContent!.length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("alert").id).toBe("code-email-error"); // l'erreur du champ, pas un bandeau
    expect(sentEmail(0)).toBe("pas-une-adresse");
    expect(document.activeElement).toBe(byId("code-email"));

    fireEvent.change(byId("code-email")!, { target: { value: EMAIL } });
    await act(
      async () =>
        void fireEvent.click(screen.getByRole("button", { name: t.send })),
    );
    expect(await screen.findByText(t.title)).toBeTruthy();
    expect(screen.getByText(EMAIL).tagName).toBe("B");
    expect(document.activeElement).toBe(byId("login-code"));
  });

  it("adresse déjà saisie : le code part tout de suite ; pendant l'envoi, le lien l'annonce et ne renvoie rien", async () => {
    let done!: (v: unknown) => void;
    actions.sendLoginCodeAction.mockReturnValueOnce(
      new Promise((r) => (done = r)),
    );
    loginPage(`  ${EMAIL} `);
    await act(async () => void fireEvent.click(link()));
    const busy = screen.getByRole("button", { name: t.sending });
    expect(busy.getAttribute("aria-busy")).toBe("true");
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    await act(async () => void fireEvent.click(busy));
    expect(actions.sendLoginCodeAction).toHaveBeenCalledTimes(1);
    expect(sentEmail(0)).toBe(EMAIL);
    await act(async () => done({ ok: true, data: { email: EMAIL } }));
    expect(await screen.findByText(t.title)).toBeTruthy();
  });

  it("envoi refusé ou impossible : l'écran de l'adresse, avec la raison ; le mot de passe reste possible", async () => {
    actions.sendLoginCodeAction.mockResolvedValueOnce({
      ok: false,
      error: "TOO_MANY_ATTEMPTS",
    });
    loginPage(EMAIL);
    await act(async () => void fireEvent.click(link()));
    expect((await screen.findByRole("alert")).textContent).toBe(
      a.tooManyAttempts,
    );
    expect(byId("code-email")!.value).toBe(EMAIL);

    // retour au formulaire : intact, et la sélection revient sur le lien
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: t.usePassword }),
        ),
    );
    expect(passwordForm().parentElement!.className).toBe("contents");
    expect(byId("email")!.value).toBe(EMAIL);
    await waitFor(() => expect(document.activeElement).toBe(link()));

    actions.sendLoginCodeAction.mockRejectedValueOnce(new Error("réseau"));
    await act(async () => void fireEvent.click(link()));
    expect((await screen.findByRole("alert")).textContent).toBe(
      fr.formErrors.generic,
    );
  });

  it("le code : six chiffres envoyés d'eux-mêmes ; chaque refus expliqué, le code sélectionné pour le retaper", async () => {
    const code = await toCodeStep();
    await typeCode("12345");
    expect(actions.verifyLoginCodeAction).not.toHaveBeenCalled();
    const refusals: Array<[string, string | null]> = [
      ["INVALID_CODE", t.invalidCode],
      ["CODE_EXPIRED", t.expired],
      ["CODE_TOO_MANY_ATTEMPTS", t.tooManyCodeAttempts],
      ["TOO_MANY_ATTEMPTS", a.tooManyAttempts],
      ["SOMETHING_ELSE", fr.formErrors.generic],
      ["INVALID_INPUT", null],
    ];
    for (const [i, [error, shown]] of refusals.entries()) {
      actions.verifyLoginCodeAction.mockResolvedValueOnce({ ok: false, error });
      await typeCode("12 34-56a");
      await waitFor(() =>
        expect(actions.verifyLoginCodeAction).toHaveBeenCalledTimes(i + 1),
      );
      const sent = actions.verifyLoginCodeAction.mock.calls[i]!.at(
        -1,
      ) as FormData;
      expect(Object.fromEntries(sent.entries())).toEqual({
        email: EMAIL,
        next: "/o/club",
        code: "123456",
      });
      if (shown)
        await waitFor(() =>
          expect(screen.getByRole("alert").textContent).toBe(shown),
        );
      else await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
      expect(document.activeElement).toBe(code);
      expect([code.selectionStart, code.selectionEnd]).toEqual([0, 6]);
    }
    // le code tapé reste dans le champ, réduit à ses six chiffres
    expect(code.value).toBe("123456");
  });

  it("sans page demandée : le code part sans adresse de retour ; le bouton l'envoie aussi", async () => {
    actions.verifyLoginCodeAction.mockResolvedValue({
      ok: false,
      error: "INVALID_CODE",
    });
    await toCodeStep(null);
    fireEvent.change(byId("login-code")!, { target: { value: "654" } });
    await act(
      async () =>
        void fireEvent.click(screen.getByRole("button", { name: a.login })),
    );
    await waitFor(() =>
      expect(actions.verifyLoginCodeAction).toHaveBeenCalledTimes(1),
    );
    const sent = actions.verifyLoginCodeAction.mock.calls[0]!.at(
      -1,
    ) as FormData;
    expect(sent.get("next")).toBe("");
    expect(sent.get("code")).toBe("654");
  });

  it("renvoyer le code : possible après 30 secondes ; « Un nouveau code est parti. », ou la raison d'un refus", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await toCodeStep();
    const wait = (s: number) =>
      screen.getByRole("button", named(fill(t.resendIn, { seconds: s })));
    expect((wait(30) as HTMLButtonElement).disabled).toBe(true);
    const later = async () => {
      for (let s = 0; s < 30; s++)
        await act(async () => void vi.advanceTimersByTime(1000));
    };
    await later();
    const outcomes: Array<[() => void, string]> = [
      [() => undefined, t.resent],
      [
        () =>
          actions.sendLoginCodeAction.mockResolvedValueOnce({
            ok: false,
            error: "TOO_MANY_ATTEMPTS",
          }),
        a.tooManyAttempts,
      ],
      [
        () => actions.sendLoginCodeAction.mockRejectedValueOnce(new Error("x")),
        fr.formErrors.generic,
      ],
    ];
    for (const [i, [prepare, message]] of outcomes.entries()) {
      prepare();
      await act(
        async () =>
          void fireEvent.click(screen.getByRole("button", { name: t.resend })),
      );
      expect(sentEmail(i + 1)).toBe(EMAIL);
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe(message),
      );
      expect((wait(30) as HTMLButtonElement).disabled).toBe(true);
      await later();
    }
  });

  it("« Modifier l'adresse » : l'écran de l'adresse, prérempli ; « Se connecter avec le mot de passe » : le formulaire", async () => {
    await toCodeStep();
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: t.changeEmail }),
        ),
    );
    expect(byId("code-email")!.value).toBe(EMAIL);
    expect(screen.queryByRole("alert")).toBeNull();
    await act(
      async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: t.usePassword }),
        ),
    );
    expect(byId("code-email")).toBeNull();
    expect(passwordForm().parentElement!.className).toBe("contents");
  });

  it("le lien hors de la connexion par code : inactif", async () => {
    render(
      <Fr>
        <form>
          <CodeSignInLink />
        </form>
      </Fr>,
    );
    const button = link() as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await act(async () => void fireEvent.click(button));
    expect(actions.sendLoginCodeAction).not.toHaveBeenCalled();
  });
});
