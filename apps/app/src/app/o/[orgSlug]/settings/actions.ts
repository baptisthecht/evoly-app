"use server";

import { LOCALES } from "@evoly/i18n";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  formToObject,
  LICENCE_ERRORS,
  onField,
  runOrgAction,
  type ActionState,
} from "@/server/guard";
import { disconnectMollie } from "@/server/mollieConnect";
import { saveFeatured } from "@/server/orgPage";
import {
  deleteOrganization,
  setRefundFeeDefault,
  updateOrganizationSettings,
} from "@/server/organization";

const optional = (max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.string().trim().max(max).nullable(),
  );

const settingsSchema = z.object({
  name: z.string().trim().min(2, { message: "validation.textLength" }).max(80),
  legalName: optional(160),
  licenceNumbers: optional(300).optional(), // montré en France seulement : absent, il garde sa valeur
  type: z.enum(["INDIVIDUAL", "ASSOCIATION", "COMPANY", "PUBLIC_BODY"]),
  description: optional(500),
  contactEmail: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.email({ message: "validation.email" }).max(200).nullable(),
  ),
  phone: optional(40),
  website: optional(300),
  country: z.string().length(2),
  currency: z.string().length(3),
  locale: z.enum(LOCALES),
  timezone: z.string().min(1).max(60),
  addressLine1: optional(160),
  addressLine2: optional(160),
  postalCode: optional(16),
  city: optional(80),
  vatNumber: optional(20),
  vatRegistered: z.preprocess(
    (v) => v === "on" || v === "true" || v === true,
    z.boolean(),
  ),
});

/** US-ORG-01 : paramètres de l'organisation. */
export async function saveSettingsAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: settingsSchema, permission: "ORG_SETTINGS_EDIT" },
    async (d, ctx) => {
      await updateOrganizationSettings(ctx, d);
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}`, "layout");
  return onField(r, "licenceNumbers", LICENCE_ERRORS);
}

/** RG-ORG-06 : suppression par le propriétaire, confirmée deux fois (case cochée, nom saisi). */
export async function deleteOrganizationAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const schema = z.object({
    understood: z.literal("on", { message: "validation.required" }),
    confirmation: z
      .string()
      .trim()
      .min(1, { message: "validation.required" })
      .max(120),
  });
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, write: false },
    async (d, ctx) => {
      await deleteOrganization(ctx, d.confirmation);
      return null;
    },
  );
  if (r?.ok) redirect("/");
  return r;
}

/** Vitrine : événement mis en avant (aucun, le prochain, ou un événement public à venir choisi). */
export async function saveFeaturedAction(
  orgSlug: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState<{ mode: string; eventId: string | null }>> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(formData),
    {
      schema: z.object({
        mode: z.enum(["NONE", "NEXT", "CHOSEN"]),
        eventId: z.string().max(40).optional(),
      }),
      permission: "ORG_SETTINGS_EDIT",
    },
    (d, ctx) => saveFeatured(ctx, d),
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/settings`);
  return r;
}

/** Paramètres, Paiements : remboursement par défaut des nouveaux événements (RG-REF-09). */
export async function refundDefaultAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: z.object({ refundFeeMode: z.enum(["FULL", "MINUS_FEES"]) }),
      permission: "PAYMENTS_MANAGE",
    },
    async (d, ctx) => {
      await setRefundFeeDefault(ctx, d.refundFeeMode);
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/settings/payments`);
  return r;
}

/** Déconnecter le compte Mollie (docs/MOLLIE.md) : autorisation révoquée chez Mollie, plus de vente payante. */
export async function disconnectMollieAction(
  orgSlug: string,
  _: ActionState,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "PAYMENTS_MANAGE" },
    async (_d, ctx) => {
      await disconnectMollie(ctx);
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/settings/payments`);
  return r;
}
