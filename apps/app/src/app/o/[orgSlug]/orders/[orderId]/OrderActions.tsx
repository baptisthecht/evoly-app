"use client";

import { formatMoney, type Locale } from "@evoly/i18n";
import { useLocale, useTranslations } from "next-intl";
import {
  type CSSProperties,
  type ReactNode,
  useActionState,
  useEffect,
  useState,
} from "react";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Button, buttonClass } from "@/components/ui/Button";
import {
  Field,
  FIELD_CONTROL_CLASS,
  Input,
  Select,
} from "@/components/ui/Field";
import { Picto } from "@/components/ui/Picto";
import {
  correctEmailAction,
  decideRefundAction,
  holderAction,
  refundOptionsAction,
  refundTicketsAction,
  resendTicketsAction,
  revertCheckInAction,
} from "../actions";

export function ResendTickets({
  orgSlug,
  orderId,
}: {
  orgSlug: string;
  orderId: string;
}) {
  const t = useTranslations("ordersAdmin");
  const [state, action] = useActionState(
    resendTicketsAction.bind(null, orgSlug, orderId),
    null,
  );
  return (
    <form action={action} className="grid justify-items-end gap-2">
      <SubmitButton variant="secondary" size="md">
        <Picto name="i-mail" className="size-5" />
        {t("resend")}
      </SubmitButton>
      {state?.ok ? (
        <p className="text-sm text-success" role="status">
          {t("resent")}
        </p>
      ) : (
        <FormError state={state} />
      )}
    </form>
  );
}

export function CorrectEmail({
  orgSlug,
  orderId,
  email,
}: {
  orgSlug: string;
  orderId: string;
  email: string;
}) {
  const t = useTranslations("ordersAdmin");
  const [open, setOpen] = useState(false);
  const { state, pending, formProps } = useActionForm(
    correctEmailAction.bind(null, orgSlug, orderId),
    null,
  );
  const error = useFieldError(state);
  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        {t("correctEmail")}
      </Button>
    );
  return (
    <form {...formProps} className="grid gap-3" noValidate>
      <FormError state={state} />
      <Field
        label={t("newEmail")}
        htmlFor="new-email"
        hint={t("newEmailHint")}
        error={error("email")}
      >
        <Input
          id="new-email"
          name="email"
          type="email"
          defaultValue={email}
          required
        />
      </Field>
      {state?.ok ? (
        <p className="text-sm text-success" role="status">
          {t("emailCorrected")}
        </p>
      ) : null}
      <div className="flex gap-2">
        <SubmitButton pending={pending} className="w-full sm:w-auto">
          {t("saveEmail")}
        </SubmitButton>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

export function HolderForm({
  orgSlug,
  orderId,
  ticketId,
  code,
  firstName,
  lastName,
}: {
  orgSlug: string;
  orderId: string;
  ticketId: string;
  /** Le code du billet, pour nommer le bouton aux lecteurs d'écran (maquette : « Modifier le titulaire du billet … »). */
  code?: string;
  firstName: string;
  lastName: string;
}) {
  const t = useTranslations("ordersAdmin");
  const [open, setOpen] = useState(false);
  const { state, pending, formProps } = useActionForm(
    holderAction.bind(null, orgSlug, orderId, ticketId),
    null,
  );
  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={
          code
            ? t(firstName ? "editHolderOf" : "addHolderOf", { code })
            : undefined
        }
        onClick={() => setOpen(true)}
      >
        {firstName ? t("editHolder") : t("addHolder")}
      </Button>
    );
  return (
    <form
      {...formProps}
      className="grid w-full gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
    >
      <Input
        name="firstName"
        defaultValue={firstName}
        placeholder={t("firstName")}
        aria-label={t("firstName")}
      />
      <Input
        name="lastName"
        defaultValue={lastName}
        placeholder={t("lastName")}
        aria-label={t("lastName")}
      />
      <SubmitButton pending={pending} className="w-full sm:w-auto">
        {t("save")}
      </SubmitButton>
      <FormError state={state} />
    </form>
  );
}

/**
 * US-REF-03 et RG-REF-05 : choix des billets, mention des frais non restitués avant validation. RG-REF-12 : sur une
 * commande gratuite, des billets à annuler, sans montant ni frais.
 */
export function RefundTickets({
  orgSlug,
  orderId,
  tickets,
  currency,
  title,
  free = false,
  optionsWithLastTicketsMinor = 0,
}: {
  orgSlug: string;
  orderId: string;
  /** Le titre de la partie (« 2 billets ») : le bouton se place à sa droite, le formulaire ouvert dessous. */
  title?: ReactNode;
  tickets: Array<{
    id: string;
    label: string;
    faceValueMinor: number;
    scanned: boolean;
  }>;
  currency: string;
  /** Commande gratuite : rien n'a été payé. */
  free?: boolean;
  /** Options non retirées, remboursées avec les derniers billets (RG-OPT-07). */
  optionsWithLastTicketsMinor?: number;
}) {
  const t = useTranslations("ordersAdmin");
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [picked, setSelected] = useState<string[]>([]);
  // la fiche se relit après chaque remboursement : un billet déjà parti ne compte plus dans le choix
  const selected = picked.filter((id) => tickets.some((tk) => tk.id === id));
  const { state, pending, formProps } = useActionForm(
    refundTicketsAction.bind(null, orgSlug, orderId),
    null,
  );
  // « Rembourser » de la barre de sélection des commandes : la fiche s'ouvre sur le remboursement (#rembourser)
  useEffect(() => {
    if (window.location.hash === "#rembourser") setOpen(true);
  }, []);
  const total =
    tickets
      .filter((tk) => selected.includes(tk.id))
      .reduce((n, tk) => n + tk.faceValueMinor, 0) +
    (selected.length === tickets.length ? optionsWithLastTicketsMinor : 0);
  // maquette « Léa Martin » : le titre à gauche, « Rembourser des billets » à droite, sur une ligne
  const head = (button: ReactNode) =>
    title ? (
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        {title}
        {button}
      </div>
    ) : (
      button
    );
  if (tickets.length === 0) return title ?? null;
  if (!open)
    return head(
      <Button
        id="rembourser"
        type="button"
        variant="secondary"
        className="justify-self-start"
        onClick={() => setOpen(true)}
      >
        {t(free ? "freeCancel" : "refund")}
      </Button>,
    );
  return (
    <>
      {head(null)}
      <form
        id="rembourser"
        {...formProps}
        onSubmit={(e) =>
          window.confirm(
            free
              ? t("freeCancelConfirm", { count: selected.length })
              : t("confirmRefund", {
                  amount: formatMoney(total, currency, locale),
                }),
          )
            ? formProps.onSubmit(e)
            : e.preventDefault()
        }
        // nouvelle charte : le formulaire ouvert dans un encart gris (« .inset »), sans cadre ; l'avertissement des frais
        // une seule fois, avec sa pastille
        className="evoly-corner grid max-w-[40rem] gap-5 rounded-[var(--r-xl)] bg-surface-sunken p-6"
      >
        <FormError state={state} />
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-[0.9375rem] font-medium">
            {t(free ? "freeCancelWhich" : "refundWhich")}
          </legend>
          {tickets.map((tk) => (
            <label
              key={tk.id}
              className="flex items-center gap-3 text-[0.9375rem]"
            >
              <input
                type="checkbox"
                name="ticketIds"
                value={tk.id}
                checked={selected.includes(tk.id)}
                onChange={(e) =>
                  setSelected((s) =>
                    e.target.checked
                      ? [...s, tk.id]
                      : s.filter((x) => x !== tk.id),
                  )
                }
              />
              {/* une seule ligne de texte, qui passe à la ligne entre deux mentions, jamais dans « déjà entré » */}
              <span className="min-w-0">
                {tk.label} ·{" "}
                {tk.faceValueMinor === 0
                  ? t("free")
                  : formatMoney(tk.faceValueMinor, currency, locale)}
                {tk.scanned ? (
                  <>
                    {" "}
                    <span className="whitespace-nowrap text-ink-soft">
                      · {t("scanned")}
                    </span>
                  </>
                ) : null}
              </span>
            </label>
          ))}
        </fieldset>
        <Field label={t("reason")} htmlFor="refund-reason">
          <Select id="refund-reason" name="reason" defaultValue="OTHER">
            {(["OTHER", "BUYER_REQUEST", "DUPLICATE", "FRAUD"] as const).map(
              (r) => (
                <option key={r} value={r}>
                  {t(`reason_${r}`)}
                </option>
              ),
            )}
          </Select>
        </Field>
        <Field
          label={t("messageToBuyer")}
          htmlFor="refund-message"
          optional={t("optional")}
        >
          <Input id="refund-message" name="message" maxLength={500} />
        </Field>
        {free ? null : (
          <p className="flex items-start gap-3 text-[0.875rem] text-ink-soft">
            <span
              className="mt-px shrink-0"
              style={{ "--state-c": "var(--warning)" } as CSSProperties}
            >
              <Picto name="s-warn" className="size-5" />
            </span>
            {t("feesNotReturned")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {/* sans billet coché, rien à envoyer : le bouton attend, et dit quoi faire */}
          <SubmitButton
            pending={pending}
            variant="primary"
            disabled={selected.length === 0}
          >
            {!selected.length
              ? t("refundPick")
              : free
                ? t("freeCancelSubmit", { count: selected.length })
                : t("refundAmount", {
                    amount: formatMoney(total, currency, locale),
                  })}
          </SubmitButton>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => setOpen(false)}
          >
            {/* « Annuler » à côté d'« Annuler 1 billet » voudrait dire deux choses */}
            {t(free ? "freeClose" : "cancel")}
          </Button>
        </div>
      </form>
    </>
  );
}

export function RefundDecision({
  orgSlug,
  orderId,
  refundId,
  mode,
  free = false,
}: {
  orgSlug: string;
  orderId: string;
  refundId: string;
  mode: "pending" | "failed";
  /** Commande gratuite : une annulation à accepter ou à refuser (RG-REF-12). */
  free?: boolean;
}) {
  const t = useTranslations("ordersAdmin");
  const [approveState, approve] = useActionState(
    decideRefundAction.bind(null, orgSlug, orderId, refundId, "approve"),
    null,
  );
  const [rejectState, reject] = useActionState(
    decideRefundAction.bind(null, orgSlug, orderId, refundId, "reject"),
    null,
  );
  const [retryState, retry] = useActionState(
    decideRefundAction.bind(null, orgSlug, orderId, refundId, "retry"),
    null,
  );
  if (mode === "failed")
    return (
      <form action={retry} className="grid gap-2">
        <SubmitButton variant="dark" className="w-full sm:w-auto">
          {t("retry")}
        </SubmitButton>
        <FormError state={retryState} />
      </form>
    );
  return (
    <form className="grid gap-3">
      <Field
        label={t("responseMessage")}
        htmlFor={`resp-${refundId}`}
        optional={t("optional")}
      >
        <Input id={`resp-${refundId}`} name="message" maxLength={500} />
      </Field>
      {free ? null : (
        <p className="text-[0.875rem] text-ink-soft">{t("feesNotReturned")}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <button formAction={approve} className={buttonClass("primary")}>
          {t(free ? "freeApprove" : "approve")}
        </button>
        <button formAction={reject} className={buttonClass("secondary")}>
          {t("reject")}
        </button>
      </div>
      <FormError state={approveState ?? rejectState} />
    </form>
  );
}

/** RG-SCN-02 : annuler une entrée scannée par erreur (motif obligatoire, journalisé). */
export function RevertCheckIn({
  orgSlug,
  orderId,
  ticketId,
}: {
  orgSlug: string;
  orderId: string;
  ticketId: string;
}) {
  const t = useTranslations("ordersAdmin");
  const [open, setOpen] = useState(false);
  const { state, pending, formProps } = useActionForm(
    revertCheckInAction.bind(null, orgSlug, orderId, ticketId),
    null,
  );
  const error = useFieldError(state);
  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        {t("revertCheckIn")}
      </Button>
    );
  return (
    <form
      {...formProps}
      className="grid w-full gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
      noValidate
    >
      <Field
        label={t("revertReason")}
        htmlFor={`revert-${ticketId}`}
        error={error("note")}
      >
        <Input
          id={`revert-${ticketId}`}
          name="note"
          maxLength={300}
          placeholder={t("revertPlaceholder")}
        />
      </Field>
      <div className="flex items-end">
        <SubmitButton
          pending={pending}
          variant="dark"
          className="w-full sm:w-auto"
        >
          {t("revertSubmit")}
        </SubmitButton>
      </div>
      <div className="sm:col-span-2">
        <FormError state={state} />
      </div>
    </form>
  );
}

/** RG-OPT-07 : rembourser des options non retirées, par quantité ; la commission d'Evoly n'est pas rendue. */
export function RefundOptions({
  orgSlug,
  orderId,
  options,
  currency,
  closed,
}: {
  orgSlug: string;
  orderId: string;
  options: Array<{
    id: string;
    name: string;
    left: number;
    unitPriceMinor: number;
  }>;
  currency: string;
  closed: boolean;
}) {
  const t = useTranslations("ordersAdmin");
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const { state, pending, formProps } = useActionForm(
    refundOptionsAction.bind(null, orgSlug, orderId),
    null,
  );
  const refundable = options.filter((o) => o.left > 0);
  const total = refundable.reduce(
    (n, o) => n + (qty[o.id] ?? 0) * o.unitPriceMinor,
    0,
  );
  if (refundable.length === 0) return null;
  if (closed)
    return (
      <p className="text-[0.9375rem] text-ink-soft">
        {t("optionsRefundClosed")}
      </p>
    );
  if (!open)
    return (
      <Button
        type="button"
        variant="secondary"
        className="justify-self-start"
        onClick={() => setOpen(true)}
      >
        {t("optionsRefund")}
      </Button>
    );
  return (
    <form
      {...formProps}
      onSubmit={(e) =>
        window.confirm(
          t("confirmRefund", { amount: formatMoney(total, currency, locale) }),
        )
          ? formProps.onSubmit(e)
          : e.preventDefault()
      }
      // comme le remboursement des billets : un encart gris, sans cadre
      className="evoly-corner grid max-w-[40rem] gap-5 rounded-[var(--r-xl)] bg-surface-sunken p-6"
    >
      <FormError state={state} />
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-[0.9375rem] font-medium">
          {t("optionsRefundWhich")}
        </legend>
        <p className="mb-1 text-[0.875rem] text-ink-soft">
          {t("feesNotReturned")}
        </p>
        {refundable.map((o) => (
          <label
            key={o.id}
            className="flex flex-wrap items-center gap-3 text-[0.9375rem]"
          >
            <input
              type="number"
              name={`q_${o.id}`}
              min={0}
              max={o.left}
              value={qty[o.id] ?? 0}
              onChange={(e) =>
                setQty((s) => ({
                  ...s,
                  [o.id]: Math.max(
                    0,
                    Math.min(o.left, Math.trunc(Number(e.target.value) || 0)),
                  ),
                }))
              }
              aria-label={t("optionsQuantity", { name: o.name })}
              className={`${FIELD_CONTROL_CLASS} w-20 tabular-nums`}
            />
            {o.name} · {formatMoney(o.unitPriceMinor, currency, locale)} ·{" "}
            {t("optionsLeft", { left: o.left })}
          </label>
        ))}
      </fieldset>
      <div>
        <SubmitButton pending={pending}>
          {t("optionsRefundSubmit", {
            amount: formatMoney(total, currency, locale),
          })}
        </SubmitButton>
      </div>
      {state?.ok ? (
        <p role="status" className="text-[0.9375rem] font-medium">
          {t("optionsRefundDone")}
        </p>
      ) : null}
    </form>
  );
}
