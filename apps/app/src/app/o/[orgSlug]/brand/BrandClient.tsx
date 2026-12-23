"use client";

import { dominantColors } from "@evoly/core";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import {
  FormError,
  SubmitButton,
  useActionForm,
  useFieldError,
} from "@/components/forms";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge, Card } from "@/components/ui/Card";
import { SettingsRow, SwitchRow } from "@/components/ui/Controls";
import { Field, Input, Select } from "@/components/ui/Field";
import {
  addDomainAction,
  changeSubdomainAction,
  checkSubdomainAction,
  domainCommandAction,
  saveBrandAction,
} from "./actions";
import { SOCIAL_KEYS, type SocialKey } from "./socials";

/** Import d'une image vers la route d'import, renvoie son adresse publique. */
export async function uploadFile(
  orgSlug: string,
  file: File,
  kind:
    | "logo"
    | "favicon"
    | "cover"
    | "poster"
    | "gallery"
    | "font"
    | "campaign"
    | "product",
  targetId?: string,
): Promise<{
  url?: string;
  error?: string;
  /** Une police importée : son identifiant, son nom et sa clé (« custom:<id> »). */
  id?: string;
  name?: string;
  key?: string;
}> {
  const body = new FormData();
  body.set("file", file);
  body.set("kind", kind);
  // l'événement d'une couverture, le produit d'une photo de la boutique
  if (targetId)
    body.set(kind === "product" ? "productId" : "eventId", targetId);
  const res = await fetch(`/o/${orgSlug}/brand/upload`, {
    method: "POST",
    body,
  });
  return res.json();
}

/** Les couleurs dominantes d'une image (le logo), pour en proposer deux à l'organisateur. */
export async function colorsOf(url: string): Promise<string[]> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 96 / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return dominantColors(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
  );
}

export function SubdomainForm({
  orgSlug,
  current,
  baseDomain,
}: {
  orgSlug: string;
  current: string;
  baseDomain: string;
}) {
  const t = useTranslations("brand");
  const [value, setValue] = useState(current);
  const [check, setCheck] = useState<{ ok: boolean; reason?: string } | null>(
    null,
  );
  const { state, pending, formProps } = useActionForm(
    changeSubdomainAction.bind(null, orgSlug),
    null,
  );
  useEffect(() => {
    if (value === current) return setCheck(null);
    // une réponse qui ne correspond plus à la saisie est ignorée (comme pour l'adresse d'un événement)
    let live = true;
    const id = setTimeout(async () => {
      const r = await checkSubdomainAction(orgSlug, value);
      if (live) setCheck(r);
    }, 300);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [value, current, orgSlug]);
  return (
    <form {...formProps} className="grid gap-3" noValidate>
      <FormError state={state} />
      <div className="flex flex-wrap items-center gap-2">
        <Input
          name="subdomain"
          value={value}
          onChange={(e) => setValue(e.target.value.toLowerCase())}
          className="max-w-[16rem]"
          aria-label={t("subdomain")}
        />
        <span className="text-ink-muted">.{baseDomain}</span>
      </div>
      {check ? (
        <p className={`text-sm ${check.ok ? "text-success" : "text-danger"}`}>
          {check.ok ? t("available") : t(`unavailable_${check.reason}`)}
        </p>
      ) : null}
      {value !== current ? (
        <p className="text-sm text-ink-muted">
          {t("redirectNotice", { old: `${current}.${baseDomain}` })}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="text-sm text-success" role="status">
          {t("subdomainChanged")}
        </p>
      ) : null}
      <SubmitButton
        pending={pending}
        className="w-full sm:w-auto sm:justify-self-start"
      >
        {t("changeSubdomain")}
      </SubmitButton>
    </form>
  );
}

export interface BrandValues {
  faviconUrl: string;
  emailFromName: string;
  emailReplyTo: string;
  hideEvolyBranding: boolean;
  socials: Record<SocialKey, string>;
}

/**
 * Onglet « Page de l'organisation » : l'icône de l'onglet, les réseaux sociaux, le nom et l'adresse de réponse des
 * e-mails, la mention Evoly (US-BRD-01). L'Apparence a son propre éditeur ; chacun garde ce que l'autre a enregistré.
 */
export function BrandForm({
  orgSlug,
  values,
  organizationName,
  canHide,
  part = "page",
}: {
  orgSlug: string;
  values: BrandValues;
  organizationName: string;
  canHide: boolean;
  /** L'onglet : « Page de l'organisation » (icône, réseaux, mention Evoly) ou « E-mails » (expéditeur, réponse). */
  part?: "page" | "emails";
}) {
  const t = useTranslations("brand");
  const ta = useTranslations("appearance");
  const [v, setV] = useState<BrandValues>(values);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { state, pending, formProps } = useActionForm(
    saveBrandAction.bind(null, orgSlug),
    null,
  );
  const error = useFieldError(state);
  const set = (patch: Partial<BrandValues>) =>
    setV((x) => ({ ...x, ...patch }));
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setUploadError(null);
    const res = await uploadFile(orgSlug, file, "favicon");
    setBusy(false);
    if (!res.url)
      return setUploadError(
        t.has(`upload_${res.error}`)
          ? t(`upload_${res.error}`)
          : t("upload_UNKNOWN"),
      );
    set({ faviconUrl: res.url });
  };
  return (
    <form {...formProps} noValidate>
      <FormError state={state} />
      <input type="hidden" name="part" value={part} />
      <input type="hidden" name="faviconUrl" value={v.faviconUrl} />
      {part === "page" ? (
        <>
          <SettingsRow title={t("favicon")} description={ta("faviconText")}>
            <div className="flex items-center gap-4">
              <span className="grid size-12 flex-none place-items-center rounded-[var(--r-md)] bg-surface-sunken">
                {v.faviconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={v.faviconUrl}
                    alt=""
                    className="size-8 object-contain"
                  />
                ) : null}
              </span>
              <div className="flex flex-wrap gap-2">
                <label
                  className={buttonClass(
                    "secondary",
                    "sm",
                    "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]",
                  )}
                >
                  {busy
                    ? t("uploading")
                    : v.faviconUrl
                      ? ta("replace")
                      : t("uploadFavicon")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    onChange={(e) => upload(e.target.files?.[0])}
                  />
                </label>
                {v.faviconUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => set({ faviconUrl: "" })}
                  >
                    {ta("remove")}
                  </Button>
                ) : null}
              </div>
            </div>
            {uploadError ? (
              <p role="alert" className="text-sm text-danger">
                {uploadError}
              </p>
            ) : null}
          </SettingsRow>
          <SettingsRow title={t("socials")} description={t("socialsHint")}>
            <div className="grid gap-4 sm:grid-cols-2">
              {SOCIAL_KEYS.map((k) => (
                <Field key={k} label={t(`social_${k}`)} htmlFor={`social_${k}`}>
                  <Input
                    id={`social_${k}`}
                    name={`social_${k}`}
                    type="url"
                    inputMode="url"
                    value={v.socials[k]}
                    onChange={(e) =>
                      set({ socials: { ...v.socials, [k]: e.target.value } })
                    }
                    placeholder={
                      k === "website"
                        ? "https://"
                        : `https://${k === "youtube" ? "youtube.com" : `${k}.com`}/`
                    }
                    maxLength={300}
                  />
                </Field>
              ))}
            </div>
          </SettingsRow>
        </>
      ) : (
        <SettingsRow title={ta("emailsTitle")} description={ta("emailsText")}>
          <Field
            label={t("emailFromName")}
            htmlFor="emailFromName"
            hint={t("emailFromNameHint")}
          >
            <Input
              id="emailFromName"
              name="emailFromName"
              value={v.emailFromName}
              onChange={(e) => set({ emailFromName: e.target.value })}
              placeholder={organizationName}
              maxLength={80}
            />
          </Field>
          <Field
            label={t("emailReplyTo")}
            htmlFor="emailReplyTo"
            error={error("emailReplyTo")}
          >
            <Input
              id="emailReplyTo"
              name="emailReplyTo"
              type="email"
              value={v.emailReplyTo}
              onChange={(e) => set({ emailReplyTo: e.target.value })}
            />
          </Field>
        </SettingsRow>
      )}
      {part === "page" && canHide ? (
        <SettingsRow title={ta("mentionTitle")} description={t("poweredBy")}>
          <SwitchRow
            name="hideEvolyBranding"
            checked={v.hideEvolyBranding}
            onChange={(e) => set({ hideEvolyBranding: e.target.checked })}
            label={t("hideEvolyBranding")}
          />
        </SettingsRow>
      ) : null}
      <div className="flex flex-wrap items-center gap-4 pt-6">
        <SubmitButton pending={pending} className="w-full sm:w-auto">
          {ta("save")}
        </SubmitButton>
        {state?.ok ? (
          <p className="text-sm text-success" role="status">
            {ta("saved")}
          </p>
        ) : null}
      </div>
    </form>
  );
}

export function AddDomain({
  orgSlug,
  events,
}: {
  orgSlug: string;
  events: Array<{ id: string; title: string }>;
}) {
  const t = useTranslations("brand");
  const { state, pending, formProps } = useActionForm(
    addDomainAction.bind(null, orgSlug),
    null,
  );
  return (
    // refonte A3 : les deux champs côte à côte (« .two »), alignés en haut, le bouton dessous à sa taille
    <form {...formProps} className="grid gap-3.5" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("domain")} htmlFor="new-domain" hint={t("domainHint")}>
          <Input
            id="new-domain"
            name="domain"
            placeholder="billetterie.monsite.be"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
        <Field label={t("scope")} htmlFor="domain-target">
          <Select id="domain-target" name="target" defaultValue="ORGANIZATION">
            <option value="ORGANIZATION">{t("scopeOrganization")}</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {t("scopeEvent", { title: e.title })}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending}>{t("addDomain")}</SubmitButton>
    </form>
  );
}

export function DomainRow({
  orgSlug,
  d,
  planOk,
}: {
  orgSlug: string;
  d: {
    id: string;
    domain: string;
    status: string;
    dnsTarget: string;
    lastError: string | null;
    target: string;
    checksStopped: boolean;
  };
  planOk: boolean;
}) {
  const t = useTranslations("brand");
  const [verifyState, verify, verifying] = useActionState(
    domainCommandAction.bind(null, orgSlug, d.id, "verify"),
    null,
  );
  const [removeState, remove] = useActionState(
    domainCommandAction.bind(null, orgSlug, d.id, "remove"),
    null,
  );
  const status = !planOk ? "DISABLED" : d.status;
  const tone =
    status === "ACTIVE"
      ? "success"
      : status === "PENDING_DNS"
        ? "warning"
        : status === "ERROR"
          ? "danger"
          : "neutral";
  const errorCode = d.lastError?.split(":")[0];
  return (
    <Card className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono font-semibold">{d.domain}</p>
        <Badge tone={tone}>{t(`domain_${status}`)}</Badge>
        <span className="text-sm text-ink-muted">{d.target}</span>
      </div>
      {d.status !== "ACTIVE" ? (
        <div className="grid gap-2 rounded-md bg-surface-sunken p-3 text-sm">
          <p>{t("dnsInstructions")}</p>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 font-mono text-xs">
            <span className="font-sans font-bold">{t("dnsType")}</span>
            <span>CNAME</span>
            <span />
            <span className="font-sans font-bold">{t("dnsName")}</span>
            <span className="truncate">{d.domain}</span>
            <CopyButton value={d.domain} />
            <span className="font-sans font-bold">{t("dnsValue")}</span>
            <span className="truncate">{d.dnsTarget}</span>
            <CopyButton value={d.dnsTarget} />
          </div>
          {errorCode ? (
            <p className="text-danger">
              {t(`dnsError_${errorCode}`, {
                found: d.lastError?.split(":")[1] ?? "",
              })}
            </p>
          ) : null}
          {d.checksStopped ? (
            <p className="text-ink-muted">{t("checksStopped")}</p>
          ) : (
            <p className="text-ink-muted">{t("autoChecks")}</p>
          )}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {d.status !== "ACTIVE" ? (
          <form action={verify}>
            <Button type="submit" size="sm" variant="dark" disabled={verifying}>
              {t("verifyNow")}
            </Button>
          </form>
        ) : null}
        <form
          action={remove}
          onSubmit={(e) =>
            window.confirm(t("confirmRemove", { domain: d.domain }))
              ? undefined
              : e.preventDefault()
          }
        >
          <Button type="submit" size="sm" variant="ghost">
            {t("removeDomain")}
          </Button>
        </form>
      </div>
      <FormError state={verifyState ?? removeState} />
    </Card>
  );
}
