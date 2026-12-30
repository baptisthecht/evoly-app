"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type ReactNode,
  useActionState,
  useEffect,
  useReducer,
  useRef,
  useState,
  startTransition,
} from "react";
import { registerAutosave } from "@/components/events/autosave";
import {
  EventFields,
  type EventFieldValues,
  type PartnerVenueOption,
} from "@/components/events/EventFields";
import { FormError, showRefused, useFieldError } from "@/components/forms";
import { BarActions } from "@/components/shell/EventTabs";
import {
  ExampleNote,
  SavedNote,
  SettingsRow,
  SwitchRow,
} from "@/components/ui/Controls";
import { DateTimeField, stillPicking } from "@/components/ui/DateTimeField";
import { Field, Input, Select } from "@/components/ui/Field";
import { saveEventSettingsAction } from "../../actions";

export interface SettingsValues extends EventFieldValues {
  capacity: string;
  maxTicketsPerOrder: number;
  maxTicketsPerBuyer?: number | null;
  presaleMaxTicketsPerBuyer?: number | null;
  version?: string;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
  hasAccessCode?: boolean;
  refundPolicy: "NON_REFUNDABLE" | "UNTIL_DEADLINE" | "ON_REQUEST" | "ALWAYS";
  refundDeadlineLocal: string;
  /** RG-REF-09 : remboursement demandé par l'acheteur, intégral ou moins les frais. */
  refundFeeMode?: "FULL" | "MINUS_FEES";
  salesStartLocal: string;
  salesEndLocal: string;
  resaleEnabled: boolean;
  resaleCutoffHours: number;
  resaleWaitlistFirst: boolean;
  resaleWaitlistMinutes: number;
  showResaleSection: boolean;
}

/**
 * RG-EVT-10 : les versions enregistrées depuis cette page. Un autre onglet des réglages, ouvert avant la fin d'un
 * enregistrement, porte encore la version d'avant : ce n'est pas « un autre membre ».
 */
const ownVersions = new Set<string>();

/** RG-EVT-01 : sauvegarde automatique après une seconde sans modification, avec indicateur. */
export function SettingsForm({
  orgSlug,
  eventId,
  values,
  readOnly,
  venue,
  typeLimits = [],
  section,
  whenNote,
  whereNote,
}: {
  orgSlug: string;
  eventId: string;
  values: SettingsValues;
  venue?: PartnerVenueOption | null;
  readOnly: boolean;
  /** Limites par personne des tarifs, pour la phrase d'exemple des limites d'achat. */
  typeLimits?: { name: string; maxPerBuyer: number | null }[];
  /**
   * Partie des réglages montrée (Général, Lieu, Vente), la seule enregistrée ; les autres champs restent chargés, masqués,
   * pour les règles qui les croisent.
   */
  section?: "general" | "venue" | "sales";
  /** RG-EVT-05 : ce que les acheteurs apprendront d'une date ou d'un lieu changés (`ChangeNote`). */
  whenNote?: ReactNode;
  whereNote?: ReactNode;
}) {
  const t = useTranslations("eventSettings");
  const locale = useLocale();
  // limites d'achat : phrase d'exemple qui suit la saisie (commande, personne, tarifs, prévente)
  const [lim, setLim] = useState({
    order: String(values.maxTicketsPerOrder),
    buyer: values.maxTicketsPerBuyer ? String(values.maxTicketsPerBuyer) : "",
    presale: values.presaleMaxTicketsPerBuyer
      ? String(values.presaleMaxTicketsPerBuyer)
      : "",
  });
  const num = (v: string) =>
    /^\d+$/.test(v.trim()) && Number(v) > 0 ? Number(v) : null;
  const perType = typeLimits
    .filter((x) => x.maxPerBuyer)
    .map((x) => t("limitsPreviewType", { count: x.maxPerBuyer!, name: x.name }))
    .join(", ");
  const buyerLimit = num(lim.buyer);
  const orderLimit = num(lim.order) ?? values.maxTicketsPerOrder;
  const presaleLimit = num(lim.presale);
  // refonte A3 (maquette Réglages, Vente) : « Une même personne pourra acheter 10 billets au plus, en 2 commandes au moins. »
  const limitsPreview = [
    buyerLimit
      ? t("limitsExample", {
          buyer: buyerLimit,
          orders: Math.max(1, Math.ceil(buyerLimit / orderLimit)),
        })
      : t("limitsExampleNoBuyer", { order: orderLimit }),
    perType ? t("limitsPreviewTypesOnly", { list: perType }) : null,
    presaleLimit ? t("limitsPreviewPresale", { count: presaleLimit }) : null,
  ]
    .filter(Boolean)
    .join(" ");
  const tc = useTranslations("common");
  const save = async (
    before: Awaited<ReturnType<typeof saveEventSettingsAction>>,
    data: FormData,
  ) => {
    const r = await saveEventSettingsAction(orgSlug, eventId, before, data);
    if (r?.ok) ownVersions.add(r.data.version);
    return r;
  };
  const [state, action, pending] = useActionState(save, null);
  const error = useFieldError(state);
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dirty, setDirty] = useState(false);
  const [visibility, setVisibility] = useState<SettingsValues["visibility"]>(
    values.visibility,
  );
  const [refundPolicy, setRefundPolicy] = useState(values.refundPolicy);
  // l'interrupteur « Remboursement sur demande » : la dernière façon de rembourser choisie revient quand on le rallume
  const [refundMode, setRefundMode] = useState<
    Exclude<SettingsValues["refundPolicy"], "NON_REFUNDABLE">
  >(
    values.refundPolicy !== "NON_REFUNDABLE"
      ? values.refundPolicy
      : values.refundDeadlineLocal
        ? "UNTIL_DEADLINE"
        : "ON_REQUEST",
  );
  const [deadline, setDeadline] = useState(values.refundDeadlineLocal);
  const [refundFees, setRefundFees] = useState<"FULL" | "MINUS_FEES">(
    values.refundFeeMode ?? "FULL",
  );
  const [resaleMore, setResaleMore] = useState(false);
  // « jusqu'à 7 jours avant l'événement » : la date limite comptée en jours avant le début
  const daysBefore = (() => {
    if (!deadline || !values.startsAtLocal) return null;
    const ms =
      Date.parse(`${values.startsAtLocal.slice(0, 10)}T00:00Z`) -
      Date.parse(`${deadline.slice(0, 10)}T00:00Z`);
    return ms >= 0 ? Math.round(ms / 86_400_000) : null;
  })();
  const refundHint =
    refundMode === "UNTIL_DEADLINE" && daysBefore != null
      ? t("refundHintDays", { count: daysBefore })
      : t(`refundHint_${refundMode}`);
  const [resaleEnabled, setResaleEnabled] = useState(values.resaleEnabled);

  const content = (el: HTMLFormElement) => {
    const data = new FormData(el);
    const hours = data.get("resaleCutoffHours");
    if (hours !== null)
      data.set(
        "resaleCutoffMinutes",
        String(Math.round(Number(hours || 0) * 60)),
      );
    return data;
  };
  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  /** Une modification pas encore partie : elle attend sa seconde, ou que le calendrier de l'iPhone se ferme. */
  const unsent = useRef(false);
  const send = () => {
    stopTimer();
    unsent.current = false;
    if (!form.current) return;
    const data = content(form.current);
    startTransition(() => action(data));
    setDirty(false);
  };
  const schedule = (e: ChangeEvent<HTMLFormElement>) => {
    if (readOnly) return;
    setDirty(true);
    stopTimer();
    unsent.current = true;
    if (!stillPicking(e.target)) timer.current = setTimeout(send, 1000);
  };
  // « Publier » (RG-EVT-13) attend ici que la saisie soit enregistrée ; refusée, elle se montre et rien n'est publié
  const waiting = useRef<((accepted: boolean) => void)[]>([]);
  const [asked, ask] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (pending || unsent.current || !waiting.current.length) return;
    const accepted = state?.ok !== false;
    if (!accepted) showRefused(form.current);
    for (const done of waiting.current.splice(0)) done(accepted);
  }, [pending, state, asked]);
  useEffect(() => {
    const el = form.current;
    const leave = registerAutosave(() => {
      if (unsent.current) send();
      return new Promise((done) => {
        waiting.current.push(done);
        ask();
      });
    });
    // l'écran quitté, calendrier de l'iPhone encore ouvert : la date choisie part sans attendre qu'il se ferme
    const hidden = () => {
      if (document.hidden && unsent.current && !timer.current) send();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      leave();
      for (const done of waiting.current.splice(0)) done(false);
      // la page quittée moins d'une seconde après la dernière touche : enregistrée aussi, au lieu d'être perdue
      if (unsent.current && el) void save(null, content(el));
      stopTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const status = pending
    ? tc("saving")
    : dirty
      ? t("unsaved")
      : state?.ok
        ? tc("saved")
        : state && !state.ok
          ? t("notSaved")
          : "";
  // RG-EVT-10 : version suivie d'une sauvegarde à l'autre ; avertissement si un autre membre a enregistré entre-temps
  const version = state?.ok ? state.data.version : values.version;
  const concurrent =
    state?.ok && state.data.concurrent && !ownVersions.has(state.data.before);
  const saved = !pending && !dirty && !(state && !state.ok);
  return (
    <>
      {/* refonte A3 (maquette Réglages) : l'état d'enregistrement à droite des onglets en boutons, « Enregistré » en vert */}
      {section ? (
        <BarActions>
          {saved ? (
            <SavedNote id="save-status">{status || tc("saved")}</SavedNote>
          ) : (
            <span
              id="save-status"
              role="status"
              className="text-sm text-ink-muted"
            >
              {status}
            </span>
          )}
        </BarActions>
      ) : null}
      <form
        ref={form}
        onChange={schedule}
        onBlur={() => {
          // le calendrier de l'iPhone s'est fermé : la date choisie s'enregistre
          if (unsent.current && !timer.current)
            timer.current = setTimeout(send, 1000);
        }}
        onSubmit={(e) => e.preventDefault()}
        className={section ? "-mt-[18px] grid" : "grid gap-10"}
        noValidate
        aria-describedby="save-status"
      >
        <input type="hidden" name="version" value={version ?? ""} />
        {section ? (
          <input type="hidden" name="section" value={section} />
        ) : null}
        {concurrent ? (
          <p
            role="alert"
            className="rounded-[var(--r-md)] bg-warning-soft px-3 py-2.5 text-sm font-medium text-warning"
          >
            {t("concurrentEdit")}
          </p>
        ) : null}
        {section ? null : (
          <p id="save-status" role="status" className="text-sm text-ink-muted">
            {status || t("autosave")}
          </p>
        )}
        <FormError state={state} />
        {/* comme les Paramètres de l'organisation : la dernière rangée visible de l'onglet (les autres sont masquées,
            pas retirées, pour l'enregistrement automatique) n'a pas de filet dessous */}
        <fieldset
          disabled={readOnly}
          className="grid [&>*:not(:has(~:not([hidden])))]:border-b-0"
        >
          <EventFields
            values={values}
            error={error}
            venue={venue}
            show={{
              essentials: !section || section === "general",
              location: !section || section === "venue",
            }}
            whenNote={whenNote}
            whereNote={whereNote}
          />

          {/* absents de la maquette Vente : la jauge commune et la visibilité de la page, avec l'essentiel (onglet Général) */}
          <SettingsRow
            fieldset
            hidden={!!section && section !== "general"}
            title={t("audienceTitle")}
            description={t("audienceDesc")}
          >
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
              <Field
                label={t("capacity")}
                htmlFor="capacity"
                error={error("capacity")}
              >
                <Input
                  id="capacity"
                  name="capacity"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  defaultValue={values.capacity}
                  placeholder={t("capacityEmpty")}
                />
              </Field>
              <Field label={t("visibility")} htmlFor="visibility">
                <Select
                  id="visibility"
                  name="visibility"
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(
                      e.target.value as SettingsValues["visibility"],
                    )
                  }
                >
                  <option value="PUBLIC">{t("visibility_PUBLIC")}</option>
                  <option value="UNLISTED">{t("visibility_UNLISTED")}</option>
                  <option value="PRIVATE">{t("visibility_PRIVATE")}</option>
                </Select>
              </Field>
            </div>
            {visibility === "PRIVATE" ? (
              <Field
                label={t("accessCode")}
                htmlFor="accessCode"
                hint={
                  values.hasAccessCode
                    ? t("accessCodeKeep")
                    : t("accessCodeHint")
                }
                error={error("accessCode")}
              >
                <Input
                  id="accessCode"
                  name="accessCode"
                  autoComplete="off"
                  className="font-mono uppercase"
                  maxLength={32}
                  placeholder={values.hasAccessCode ? "••••••" : "GALA2026"}
                />
              </Field>
            ) : null}
          </SettingsRow>
          <div hidden={!!section && section !== "sales"}>
            <SettingsRow title={t("sectionSales")} description={t("salesDesc")}>
              {/* vides, les dates affichent la valeur réellement appliquée (« Au début de l'événement ») : en gris
                  secondaire (7,4:1), pas dans la couleur pâle d'un texte indicatif */}
              <div className="grid gap-4 [--placeholder:var(--ink-muted)] sm:grid-cols-2 sm:gap-x-6">
                <Field
                  label={t("salesStart")}
                  htmlFor="salesStartLocal"
                  error={error("salesStartLocal")}
                >
                  <DateTimeField
                    id="salesStartLocal"
                    name="salesStartLocal"
                    locale={locale}
                    defaultValue={values.salesStartLocal}
                    placeholder={t("salesStartEmpty")}
                  />
                </Field>
                <Field
                  label={t("salesEnd")}
                  htmlFor="salesEndLocal"
                  error={error("salesEndLocal")}
                >
                  <DateTimeField
                    id="salesEndLocal"
                    name="salesEndLocal"
                    locale={locale}
                    defaultValue={values.salesEndLocal}
                    placeholder={t("salesEndEmpty")}
                  />
                </Field>
              </div>
            </SettingsRow>

            <SettingsRow title={t("limitsTitle")} description={t("limitsDesc")}>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
                <Field
                  label={t("maxTicketsPerOrder")}
                  htmlFor="maxTicketsPerOrder"
                  error={error("maxTicketsPerOrder")}
                >
                  <Suffixed suffix={t("ticketsSuffix")}>
                    <Input
                      id="maxTicketsPerOrder"
                      name="maxTicketsPerOrder"
                      type="number"
                      min={1}
                      max={50}
                      defaultValue={values.maxTicketsPerOrder}
                      onChange={(e) =>
                        setLim((l) => ({ ...l, order: e.target.value }))
                      }
                    />
                  </Suffixed>
                </Field>
                <Field
                  label={t("maxTicketsPerBuyer")}
                  htmlFor="maxTicketsPerBuyer"
                  error={error("maxTicketsPerBuyer")}
                >
                  <Suffixed suffix={t("ticketsSuffix")}>
                    <Input
                      id="maxTicketsPerBuyer"
                      name="maxTicketsPerBuyer"
                      type="number"
                      min={1}
                      max={200}
                      defaultValue={values.maxTicketsPerBuyer ?? ""}
                      placeholder={t("noLimit")}
                      onChange={(e) =>
                        setLim((l) => ({ ...l, buyer: e.target.value }))
                      }
                    />
                  </Suffixed>
                </Field>
              </div>
              {/* absent de la maquette : la limite propre à la prévente, quand elle existe */}
              {values.presaleMaxTicketsPerBuyer || lim.presale ? (
                <Field
                  label={t("presaleMaxTicketsPerBuyer")}
                  htmlFor="presaleMaxTicketsPerBuyer"
                  hint={t("presaleMaxTicketsPerBuyerHint")}
                  error={error("presaleMaxTicketsPerBuyer")}
                >
                  <Input
                    id="presaleMaxTicketsPerBuyer"
                    name="presaleMaxTicketsPerBuyer"
                    type="number"
                    min={1}
                    max={200}
                    defaultValue={values.presaleMaxTicketsPerBuyer ?? ""}
                    onChange={(e) =>
                      setLim((l) => ({ ...l, presale: e.target.value }))
                    }
                  />
                </Field>
              ) : (
                <input
                  type="hidden"
                  name="presaleMaxTicketsPerBuyer"
                  value=""
                />
              )}
              <ExampleNote>
                <span role="status" aria-live="polite">
                  {limitsPreview}
                </span>
              </ExampleNote>
            </SettingsRow>

            <SettingsRow
              title={t("sectionRefunds")}
              description={t("refundsDesc")}
            >
              <SwitchRow
                label={t("refundSwitch")}
                hint={refundHint}
                checked={refundPolicy !== "NON_REFUNDABLE"}
                onChange={(e) =>
                  setRefundPolicy(
                    e.target.checked ? refundMode : "NON_REFUNDABLE",
                  )
                }
              />
              <input type="hidden" name="refundPolicy" value={refundPolicy} />
              {refundPolicy !== "UNTIL_DEADLINE" ? (
                <input
                  type="hidden"
                  name="refundDeadlineLocal"
                  value={deadline}
                />
              ) : null}
              {refundPolicy !== "NON_REFUNDABLE" ? (
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
                  <Field label={t("refundMode")} htmlFor="refundMode">
                    <Select
                      id="refundMode"
                      value={refundMode}
                      onChange={(e) => {
                        const v = e.target.value as typeof refundMode;
                        setRefundMode(v);
                        setRefundPolicy(v);
                      }}
                    >
                      {(
                        ["ON_REQUEST", "UNTIL_DEADLINE", "ALWAYS"] as const
                      ).map((p) => (
                        <option key={p} value={p}>
                          {t(`refund_${p}`)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {refundPolicy === "UNTIL_DEADLINE" ? (
                    <Field
                      label={t("refundDeadline")}
                      htmlFor="refundDeadlineLocal"
                      error={error("refundDeadlineLocal")}
                    >
                      <DateTimeField
                        id="refundDeadlineLocal"
                        name="refundDeadlineLocal"
                        locale={locale}
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                      />
                    </Field>
                  ) : null}
                </div>
              ) : null}
              {/* RG-REF-09 : ce que récupère l'acheteur qui demande un remboursement ; affiché avant l'achat (RG-REF-11) */}
              {refundPolicy !== "NON_REFUNDABLE" ? (
                <Field
                  label={t("refundFees")}
                  htmlFor="refundFeeMode"
                  hint={`${t(`refundFeesHint_${refundFees}`)} ${t("refundFeesAlways")}`}
                >
                  <Select
                    id="refundFeeMode"
                    name="refundFeeMode"
                    value={refundFees}
                    onChange={(e) =>
                      setRefundFees(e.target.value as typeof refundFees)
                    }
                  >
                    {(["FULL", "MINUS_FEES"] as const).map((m) => (
                      <option key={m} value={m}>
                        {t(`refundFees_${m}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <input type="hidden" name="refundFeeMode" value={refundFees} />
              )}
              <SwitchRow
                name="resaleEnabled"
                label={t("resaleSwitch")}
                hint={
                  <>
                    {t("resaleSwitchHint")}
                    {/* les délais et la liste d'attente (absents de la maquette) : repliés, un clic les montre */}
                    {resaleEnabled && !resaleMore ? (
                      <>
                        {", "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setResaleMore(true);
                          }}
                          className="underline underline-offset-[3px] hover:text-ink"
                        >
                          {t("resaleMore").toLowerCase()}
                        </button>
                      </>
                    ) : null}
                  </>
                }
                checked={resaleEnabled}
                onChange={(e) => setResaleEnabled(e.target.checked)}
              />
              <input
                type="hidden"
                name="resaleCutoffMinutes"
                value={values.resaleCutoffHours * 60}
              />
              {resaleEnabled && resaleMore ? (
                <div className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
                    <Field
                      label={t("resaleCutoff")}
                      htmlFor="resaleCutoffHours"
                      hint={t("resaleCutoffHint")}
                    >
                      <Input
                        id="resaleCutoffHours"
                        name="resaleCutoffHours"
                        type="number"
                        min={0}
                        max={168}
                        step={0.5}
                        defaultValue={values.resaleCutoffHours}
                      />
                    </Field>
                    <Field
                      label={t("resaleWaitlistMinutes")}
                      htmlFor="resaleWaitlistMinutes"
                      hint={t("resaleWaitlistHint")}
                    >
                      <Input
                        id="resaleWaitlistMinutes"
                        name="resaleWaitlistMinutes"
                        type="number"
                        min={5}
                        max={10080}
                        step={5}
                        defaultValue={values.resaleWaitlistMinutes}
                      />
                    </Field>
                  </div>
                  <SwitchRow
                    name="showResaleSection"
                    label={t("showResaleSection")}
                    defaultChecked={values.showResaleSection}
                  />
                  <SwitchRow
                    name="resaleWaitlistFirst"
                    label={t("resaleWaitlistFirst")}
                    defaultChecked={values.resaleWaitlistFirst}
                  />
                </div>
              ) : (
                // revente désactivée : ses réglages restent envoyés tels quels. Sans le délai, la validation refusait tout
                // l'enregistrement (jauge, dates, remboursements compris), et la priorité à la liste d'attente était effacée
                <>
                  <input
                    type="hidden"
                    name="showResaleSection"
                    value={values.showResaleSection ? "on" : ""}
                  />
                  <input
                    type="hidden"
                    name="resaleWaitlistFirst"
                    value={values.resaleWaitlistFirst ? "on" : ""}
                  />
                  <input
                    type="hidden"
                    name="resaleWaitlistMinutes"
                    value={values.resaleWaitlistMinutes}
                  />
                </>
              )}
            </SettingsRow>
          </div>
        </fieldset>
      </form>
    </>
  );
}

/** Champ avec son unité à droite (« billets »), comme la maquette (« .suf »). */
function Suffixed({
  suffix,
  children,
}: {
  suffix: string;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-[13px] -translate-y-1/2 text-[length:var(--field-text)] text-ink-muted"
      >
        {suffix}
      </span>
    </div>
  );
}
