"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SubmitButton, useActionForm, useFieldError } from "@/components/forms";
import { Field, Input } from "@/components/ui/Field";
import { useHydrated } from "@/components/useHydrated";
import type { ActionState } from "@/server/guard";
import { sendLoginCodeAction, verifyLoginCodeAction } from "./codeActions";

/**
 * RG-AUTH-12 : connexion par un code reçu par e-mail. « Sans mot de passe ? Recevoir un code par e-mail », sous le
 * bouton du formulaire (maquette de l'application, `UIUX/appli-charte`) ; l'écran du code prend la place du formulaire
 * (gardé, caché : ce qui y est saisi reste), avec les mots du parcours de création (evoly.me/start). Le mot de passe
 * reste toujours possible.
 */

type Sent = ActionState<{ email: string }>;
type View =
  | { step: "email"; email: string; error: Sent }
  | { step: "code"; email: string };
type Opener = {
  sending: boolean;
  open: (email: string, from: HTMLElement) => void;
};

const OpenContext = createContext<Opener | null>(null);

// lien dans le texte : la forme des liens de la page (« Mot de passe oublié ? »), un bouton
const link =
  "cursor-pointer rounded-sm font-medium text-ink underline decoration-[var(--line-strong)] decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-default disabled:text-ink-muted disabled:no-underline aria-disabled:cursor-default";
const alert = "rounded-md bg-danger-soft px-4 py-3 text-sm text-danger";

const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+$/.test(v);

/** Le formulaire du mot de passe (et ce qui le suit), ou l'écran du code quand il est demandé. */
export function CodeSignIn({
  next,
  children,
}: {
  /** Page demandée avant la connexion (`?next=`), filtrée par le serveur. */
  next: string | null;
  /** Le formulaire du mot de passe, avec `CodeSignInLink` sous son bouton, puis les boutons Google et Apple. */
  children: ReactNode;
}) {
  const [view, setView] = useState<View | null>(null);
  const [sending, setSending] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const open = async (email: string, from: HTMLElement) => {
    opener.current = from;
    if (!looksLikeEmail(email))
      return setView({ step: "email", email, error: null });
    // adresse déjà saisie : le code part tout de suite
    setSending(true);
    const form = new FormData();
    form.set("email", email);
    let sent: Sent = null;
    try {
      sent = await sendLoginCodeAction(null, form);
    } catch {
      sent = { ok: false, error: "generic" };
    }
    setSending(false);
    setView(
      sent?.ok
        ? { step: "code", email: sent.data.email }
        : { step: "email", email, error: sent },
    );
  };
  const back = () => {
    setView(null);
    // retour au formulaire : le focus revient sur le lien qui a ouvert l'écran du code
    requestAnimationFrame(() => opener.current?.focus());
  };
  return (
    <OpenContext.Provider value={{ sending, open }}>
      <div className={view ? "hidden" : "contents"}>{children}</div>
      {view?.step === "email" && (
        <EmailStep
          email={view.email}
          error={view.error}
          onSent={(email) => setView({ step: "code", email })}
          onBack={back}
        />
      )}
      {view?.step === "code" && (
        <CodeStep
          key={view.email}
          email={view.email}
          next={next}
          onChangeEmail={() =>
            setView({ step: "email", email: view.email, error: null })
          }
          onBack={back}
        />
      )}
    </OpenContext.Provider>
  );
}

/** « Sans mot de passe ? Recevoir un code par e-mail » : sous le bouton « Se connecter », dans le formulaire. */
export function CodeSignInLink() {
  const t = useTranslations("loginCode");
  const opener = useContext(OpenContext);
  const ready = useHydrated(); // inactif tant que la page n'est pas active
  return (
    // 16 px sous le bouton, comme la maquette
    <p className="text-center text-sm text-ink-muted">
      {t("ask")}{" "}
      <button
        type="button"
        className={link}
        disabled={!ready || !opener}
        aria-disabled={opener?.sending || undefined}
        aria-busy={opener?.sending || undefined}
        onClick={(e) => {
          if (!opener || opener.sending) return;
          const field = e.currentTarget.form?.elements.namedItem("email");
          opener.open(
            field instanceof HTMLInputElement ? field.value.trim() : "",
            e.currentTarget,
          );
        }}
      >
        {opener?.sending ? t("sending") : t("askLink")}
      </button>
    </p>
  );
}

/** Erreur d'un envoi ou d'une vérification, en haut du formulaire comme celles du mot de passe. */
function CodeError({ state }: { state: ActionState<unknown> }) {
  const t = useTranslations("loginCode");
  const a = useTranslations("auth");
  const f = useTranslations("formErrors");
  if (!state || state.ok || state.error === "INVALID_INPUT") return null;
  const text =
    state.error === "INVALID_CODE"
      ? t("invalidCode")
      : state.error === "CODE_EXPIRED"
        ? t("expired")
        : state.error === "CODE_TOO_MANY_ATTEMPTS"
          ? t("tooManyCodeAttempts")
          : state.error === "TOO_MANY_ATTEMPTS"
            ? a("tooManyAttempts")
            : f("generic");
  return (
    <p role="alert" className={alert}>
      {text}
    </p>
  );
}

function BackToPassword({ onBack }: { onBack: () => void }) {
  const t = useTranslations("loginCode");
  return (
    <p className="text-center text-sm">
      <button type="button" className={link} onClick={onBack}>
        {t("usePassword")}
      </button>
    </p>
  );
}

/** L'adresse, quand elle manque ou qu'elle est à corriger. */
function EmailStep({
  email,
  error,
  onSent,
  onBack,
}: {
  email: string;
  error: Sent;
  onSent: (email: string) => void;
  onBack: () => void;
}) {
  const t = useTranslations("loginCode");
  const a = useTranslations("auth");
  const field = useRef<HTMLInputElement>(null);
  const { state, pending, formProps } = useActionForm(
    async (prev: Sent, form: FormData): Promise<Sent> => {
      const sent = await sendLoginCodeAction(prev, form);
      if (sent?.ok) onSent(sent.data.email);
      else field.current?.focus();
      return sent;
    },
    error,
  );
  const fieldError = useFieldError(state);
  useEffect(() => field.current?.focus(), []);
  return (
    <form {...formProps} className="grid gap-5" noValidate>
      <p className="text-ink-muted">{t("intro")}</p>
      <CodeError state={state} />
      <Field
        label={a("email")}
        htmlFor="code-email"
        error={fieldError("email")}
      >
        <Input
          ref={field}
          id="code-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          defaultValue={email}
          required
          invalid={!!fieldError("email")}
        />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t("sending")}>
        {t("send")}
      </SubmitButton>
      <BackToPassword onBack={onBack} />
    </form>
  );
}

const RESEND_AFTER = 30; // secondes, comme le parcours

/** Le code : six chiffres, envoyés d'eux-mêmes une fois tapés ; renvoi possible après 30 secondes. */
function CodeStep({
  email,
  next,
  onChangeEmail,
  onBack,
}: {
  email: string;
  next: string | null;
  onChangeEmail: () => void;
  onBack: () => void;
}) {
  const t = useTranslations("loginCode");
  const a = useTranslations("auth");
  const f = useTranslations("formErrors");
  const form = useRef<HTMLFormElement>(null);
  const code = useRef<HTMLInputElement>(null);
  const [wait, setWait] = useState(RESEND_AFTER);
  const [resent, setResent] = useState<Sent>(null);
  const { state, pending, formProps } = useActionForm(
    async (prev: ActionState, data: FormData): Promise<ActionState> => {
      const r = await verifyLoginCodeAction(prev, data);
      // code refusé : sélectionné, pour le retaper d'un coup
      code.current?.focus();
      code.current?.select();
      return r;
    },
    null,
  );
  useEffect(() => code.current?.focus(), []);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const resend = async () => {
    setWait(RESEND_AFTER);
    setResent(null);
    const data = new FormData();
    data.set("email", email);
    try {
      setResent(await sendLoginCodeAction(null, data));
    } catch {
      setResent({ ok: false, error: "generic" });
    }
  };
  return (
    <form ref={form} {...formProps} className="grid gap-5" noValidate>
      <div className="grid gap-2">
        <h2 className="font-display text-lg font-medium tracking-[-0.005em] text-ink">
          {t("title")}
        </h2>
        <p className="text-ink-muted">
          {t.rich("sentTo", {
            email,
            b: (chunks) => (
              // ph-no-capture : l'adresse n'apparaît jamais dans une session enregistrée (docs/TRACKING.md)
              <b className="ph-no-capture font-medium [overflow-wrap:anywhere] text-ink">
                {chunks}
              </b>
            ),
          })}{" "}
          <button type="button" className={link} onClick={onChangeEmail}>
            {t("changeEmail")}
          </button>
        </p>
      </div>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next ?? ""} />
      <CodeError state={state} />
      <Field label={t("codeLabel")} htmlFor="login-code" hint={t("codeHint")}>
        <Input
          ref={code}
          id="login-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          onChange={(e) => {
            const input = e.currentTarget;
            input.value = input.value.replace(/\D/g, "").slice(0, 6);
            if (input.value.length === 6 && !pending)
              form.current?.requestSubmit();
          }}
        />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t("verifying")}>
        {a("login")}
      </SubmitButton>
      <div className="-mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <button
          type="button"
          className={link}
          disabled={wait > 0}
          onClick={resend}
        >
          {wait > 0 ? t("resendIn", { seconds: wait }) : t("resend")}
        </button>
        <button type="button" className={link} onClick={onBack}>
          {t("usePassword")}
        </button>
      </div>
      {/* toujours dans la page, pour que son message soit annoncé quand il arrive ; vide, hors du flux */}
      <p role="status" className="-mt-2 text-sm text-ink-muted empty:absolute">
        {!resent
          ? null
          : resent.ok
            ? t("resent")
            : resent.error === "TOO_MANY_ATTEMPTS"
              ? a("tooManyAttempts")
              : f("generic")}
      </p>
    </form>
  );
}
