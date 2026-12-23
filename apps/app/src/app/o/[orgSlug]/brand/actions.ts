"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { PageSection } from "@evoly/core";
import {
  type BrandInput,
  brandDetailsPatch,
  changeOrganizationSubdomain,
  saveBrand,
  SOCIAL_NETWORKS,
  setEventSubdomain,
  subdomainAvailable,
} from "@/server/brand";
import {
  addCustomDomain,
  removeCustomDomain,
  verifyCustomDomain,
} from "@/server/domains";
import {
  appearancePreview,
  type AppearancePreviewResult,
} from "@/server/appearancePreview";
import { formToObject, runOrgAction, type ActionState } from "@/server/guard";

const optional = (max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.string().trim().max(max).nullable(),
  );

/** Réglages de la page de l'organisation, de l'icône de l'onglet et des e-mails (onglet « Page de l'organisation »). */
const detailsSchema = z.object({
  faviconUrl: optional(500),
  emailFromName: optional(80),
  emailReplyTo: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.email({ message: "validation.email" }).max(200).nullable(),
  ),
  hideEvolyBranding: z.preprocess(
    (v) => v === "on" || v === "true" || v === true,
    z.boolean(),
  ),
  social_website: optional(300),
  social_instagram: optional(300),
  social_facebook: optional(300),
  social_tiktok: optional(300),
  social_linkedin: optional(300),
  social_youtube: optional(300),
});

/** Ordre et visibilité des sections, envoyés en JSON par l'éditeur ; vide : l'ordre par défaut. */
const sectionsField = z.preprocess(
  (v) => {
    if (v === "" || v == null) return null;
    try {
      return JSON.parse(String(v));
    } catch {
      return "invalide";
    }
  },
  z
    .array(z.object({ key: z.string().max(20), visible: z.boolean() }))
    .max(10)
    .nullable(),
);

/** L'Apparence (RG-BRD-04) : logo et nom, disposition, polices, couleurs, formes, sections, bouton d'achat. */
const appearanceSchema = z.object({
  displayName: optional(80),
  logoUrl: optional(500),
  layout: optional(10),
  colorStyle: optional(10),
  primaryColor: optional(9),
  accentColor: optional(9),
  backgroundColor: optional(9),
  radius: optional(10),
  // une police importée : « custom: » et son identifiant
  headingFont: optional(60),
  bodyFont: optional(60),
  buttonLabel: optional(40),
  pageSections: sectionsField,
});

/** La marque enregistrée, pour un formulaire qui n'en change qu'une partie : le reste est renvoyé tel quel. */
async function storedBrand(organizationId: string): Promise<BrandInput> {
  const b = await db.organizationBrand.findUnique({
    where: { organizationId },
  });
  return {
    displayName: b?.displayName,
    logoUrl: b?.logoUrl,
    faviconUrl: b?.faviconUrl,
    primaryColor: b?.primaryColor,
    accentColor: b?.accentColor,
    emailFromName: b?.emailFromName,
    emailReplyTo: b?.emailReplyTo,
    hideEvolyBranding: b?.hideEvolyBranding ?? false,
    backgroundColor: b?.backgroundColor,
    radius: b?.radius,
    headingFont: b?.headingFont,
    bodyFont: b?.bodyFont,
    buttonLabel: b?.buttonLabel,
    socialLinks: (b?.socialLinks ?? null) as BrandInput["socialLinks"],
  };
}

/**
 * Onglets « Page de l'organisation » (icône, réseaux, mention Evoly) et « E-mails » (nom d'expéditeur, adresse de
 * réponse) : chacun n'enregistre que ses réglages ; l'Apparence reste telle quelle.
 */
export async function saveBrandAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: detailsSchema, permission: "BRAND_EDIT", feature: "BRANDING" },
    async (d, ctx) => {
      const socialLinks = Object.fromEntries(
        SOCIAL_NETWORKS.map((k) => [k, d[`social_${k}`] ?? null]),
      );
      const part = form.get("part");
      await saveBrand(ctx, {
        ...(await storedBrand(ctx.organization.id)),
        ...brandDetailsPatch(
          part === "page" || part === "emails" ? part : null,
          { ...d, socialLinks },
        ),
      });
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/brand`);
  return r;
}

/** Onglet « Apparence » de la marque : les réglages de chaque événement qui ne les change pas (RG-BRD-04). */
export async function saveAppearanceAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: appearanceSchema, permission: "BRAND_EDIT", feature: "BRANDING" },
    async (d, ctx) => {
      await saveBrand(ctx, {
        ...(await storedBrand(ctx.organization.id)),
        ...d,
        pageSections: d.pageSections as PageSection[] | null,
      });
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/brand`);
  return r;
}

/** RG-SDM-01 : disponibilité vérifiée en direct. */
export async function checkSubdomainAction(
  orgSlug: string,
  value: string,
  eventId?: string,
): Promise<{ ok: boolean; reason?: string; value?: string }> {
  const org = await db.organization.findUnique({
    where: { slug: orgSlug },
    select: { id: true },
  });
  const r = await subdomainAvailable(
    value.slice(0, 60),
    eventId ? { eventId } : { organizationId: org?.id },
  );
  return r.ok ? { ok: true, value: r.value } : { ok: false, reason: r.reason };
}

export async function changeSubdomainAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState<{ slug: string }>> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: z.object({ subdomain: z.string().trim().min(1).max(60) }),
      permission: "ORG_SETTINGS_EDIT",
    },
    async (d, ctx) => {
      await changeOrganizationSubdomain(ctx, d.subdomain);
      return { slug: orgSlug };
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/brand`);
  return r;
}

export async function addDomainAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const schema = z.object({
    domain: z.string().trim().min(3).max(253),
    target: z.string().max(40),
  });
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, permission: "DOMAINS_MANAGE", feature: "CUSTOM_DOMAINS" },
    async (d, ctx) => {
      await addCustomDomain(
        ctx,
        d.domain,
        d.target === "ORGANIZATION" ? "ORGANIZATION" : "EVENT",
        d.target === "ORGANIZATION" ? null : d.target,
      );
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/brand`);
  return r;
}

export async function domainCommandAction(
  orgSlug: string,
  domainId: string,
  command: "verify" | "remove",
  _: ActionState,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "DOMAINS_MANAGE" },
    async (_d, ctx) => {
      if (command === "remove") await removeCustomDomain(ctx, domainId);
      else {
        const d = await db.customDomain.findFirst({
          where: { id: domainId, organizationId: ctx.organization.id },
          select: { id: true },
        });
        if (d) await verifyCustomDomain(d.id);
      }
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/brand`);
  return r;
}

export async function eventSubdomainAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: z.object({ subdomain: optional(60) }),
      permission: "EVENTS_EDIT",
      feature: "EVENT_SUBDOMAINS",
    },
    async (d, ctx) => {
      await setEventSubdomain(ctx, eventId, d.subdomain);
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

export async function eventCoverAction(
  orgSlug: string,
  eventId: string,
  url: string | null,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { url },
    {
      schema: z.object({ url: z.string().max(500).nullable() }),
      permission: "EVENTS_EDIT",
    },
    async (d, ctx) => {
      const own =
        d.url &&
        (d.url.includes("/files/events/") || d.url.includes("/events/"))
          ? d.url
          : null;
      await db.event.updateMany({
        where: { id: eventId, organizationId: ctx.organization.id },
        data: { coverImageUrl: own },
      });
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}`, "layout");
  return r;
}

const hexOrNull = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .nullable();
const settingOrNull = z.string().max(64).nullable();
const imageOrNull = z.string().max(600).nullable().optional();
const previewSchema = z.object({
  kind: z.enum(["email", "ticket", "wallet"]),
  mode: z.enum(["brand", "event"]),
  eventId: z.string().min(1).max(40).nullable(),
  look: z.object({
    layout: settingOrNull,
    colorStyle: settingOrNull,
    primaryColor: hexOrNull,
    accentColor: hexOrNull,
    backgroundColor: hexOrNull,
    radius: settingOrNull,
    headingFont: settingOrNull,
  }),
  displayName: z.string().max(80).nullable().optional(),
  logoUrl: imageOrNull,
  coverImageUrl: imageOrNull,
  posterImageUrl: imageOrNull,
});

/**
 * L'aperçu de l'Apparence (« Aperçu » : E-mail, Billet, Wallet) avec les réglages pas encore enregistrés : rien n'est
 * enregistré ni envoyé ; ouvert aux membres qui voient l'Apparence, lecture seule comprise.
 */
export async function appearancePreviewAction(
  orgSlug: string,
  input: unknown,
): Promise<ActionState<AppearancePreviewResult>> {
  return runOrgAction(
    orgSlug,
    input,
    { schema: previewSchema, write: false },
    (d, ctx) => appearancePreview(ctx, d),
  );
}
