"use server";

import { db } from "@/lib/db";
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
import {
  createEvent,
  deleteDraft,
  duplicateEvent,
  pauseSales,
  publishEvent,
  publishOrSave,
  updateEventSettings,
} from "@/server/events";
import { createPromo, deletePromo, setPromoActive } from "@/server/promos";
import {
  createOption,
  setOptionsRefundAfterStart,
  setOptionActive,
  updateOption,
} from "@/server/options";
import {
  createAmbassador,
  removeAmbassadorPromo,
  setAmbassadorActive,
  setAmbassadorPromo,
} from "@/server/ambassadors";
import { deleteImportBatch } from "@/server/externalImport";
import {
  createDistributor,
  createPrecreatedCodes,
  releaseUnsold,
  setAllocation,
  setDistributorSeats,
} from "@/server/distributors";
import { addEmbedOrigin, removeEmbedOrigin } from "@/server/embed";
import { saveTableSettings } from "@/server/tables";
import { cancelListingByOrganizer } from "@/server/resale";
import { cancelEvent } from "@/server/refunds";
import {
  previewMarketingAutomation,
  saveMarketingAutomation,
  setReminderEnabled,
} from "@/server/automations";
import {
  previewEventEmailBlock,
  saveEventEmailBlock,
} from "@/server/eventEmailBlocks";
import { createPreviewToken, revokePreviewToken } from "@/server/publication";
import {
  generatePresaleCodes,
  savePresaleStart,
  setPresaleCodeActive,
} from "@/server/presale";
import { moveQuestion, removeQuestion, saveQuestion } from "@/server/questions";
import {
  sendComplimentaryTickets,
  type ComplimentaryResult,
} from "@/server/complimentary";
import {
  applySeatingTemplate,
  deleteRow,
  saveCategory,
  setSeatChoice,
  setSeatingMode,
  toggleSeatBlocked,
} from "@/server/seating";
import {
  deleteSeatingBlock,
  moveTicketSeat,
  saveSeatingBlock,
  setBlockView,
  updateSeat,
  updateSeatingCategory,
} from "@/server/seatingEditor";
import { planFromPhoto } from "@/server/seatingPhoto";
import { applyPlan, type StoredPlan } from "@/server/seating";
import {
  applySeatingLayout,
  deleteSeatingLayout,
  listSeatingLayouts,
  saveSeatingLayout,
  type SeatingLayoutItem,
} from "@/server/seatingLayouts";
import { SEATING_TEMPLATES, CoreError } from "@evoly/core";
import { NUMBERING, blockSchema, rowLabels, sInt } from "@/lib/seatingSchemas";
import { parseRecipients } from "@evoly/core";
import {
  createScannerLink,
  personalScannerLink,
  revokeScannerLink,
  scannerUrl,
} from "@/server/scanner";
import {
  createTicketType,
  deleteTicketType,
  moveTicketType,
  saveTiers,
  setTicketTypeStatus,
  updateTicketType,
} from "@/server/tickets";

const text = (max: number, message = "validation.textLength") =>
  z.string().trim().max(max, { message });
const optionalText = (max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.string().trim().max(max, { message: "validation.textLength" }).nullable(),
  );
const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, { message: "validation.datetime" });
const optionalLocalDate = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  localDate.nullable(),
);
const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : Number(v)),
    z
      .number({ message: "validation.number" })
      .int({ message: "validation.number" })
      .min(min, { message: "validation.number" })
      .max(max, { message: "validation.number" })
      .nullable(),
  );
const int = (min: number, max: number) =>
  z.preprocess(
    (v) => Number(v),
    z
      .number({ message: "validation.number" })
      .int({ message: "validation.number" })
      .min(min, { message: "validation.number" })
      .max(max, { message: "validation.number" }),
  );
const checkbox = z.preprocess(
  (v) => v === "on" || v === "true" || v === true,
  z.boolean(),
);
const price = z
  .string()
  .trim()
  .min(1, { message: "validation.required" })
  .max(12);

const essentials = {
  title: text(120).min(2, { message: "validation.eventTitle" }),
  summary: optionalText(280),
  startsAtLocal: localDate,
  endsAtLocal: optionalLocalDate,
  timezone: z.string().min(1),
  locationType: z.enum(["PHYSICAL", "ONLINE", "HYBRID"]),
  locationName: optionalText(120),
  addressLine1: optionalText(160),
  postalCode: optionalText(16),
  city: optionalText(80),
  country: optionalText(2),
  onlineUrl: optionalText(500),
  atVenue: z
    .literal("on")
    .optional()
    .transform((v) => v === "on"), // section 9.32
};

const createSchema = z.object({
  ...essentials,
  ticketName: text(60).min(1, { message: "validation.required" }),
  ticketPrice: price,
  ticketQuantity: optionalInt(1, 1_000_000),
});

const settingsSchema = z.object({
  ...essentials,
  producerLicence: optionalText(300).optional(), // montré en France seulement : absent, il garde sa valeur
  capacity: optionalInt(1, 1_000_000),
  maxTicketsPerOrder: int(1, 50),
  maxTicketsPerBuyer: z
    .preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.number().int().min(1).max(200).nullable(),
    )
    .optional(),
  presaleMaxTicketsPerBuyer: z
    .preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.number().int().min(1).max(200).nullable(),
    )
    .optional(),
  version: z.string().max(40).optional(),
  visibility: z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]),
  accessCode: z
    .preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.string().trim().max(40).nullable(),
    )
    .optional(),
  refundPolicy: z.enum([
    "NON_REFUNDABLE",
    "UNTIL_DEADLINE",
    "ON_REQUEST",
    "ALWAYS",
  ]),
  refundDeadlineLocal: optionalLocalDate,
  refundFeeMode: z.enum(["FULL", "MINUS_FEES"]).optional(),
  salesStartLocal: optionalLocalDate,
  salesEndLocal: optionalLocalDate,
  resaleEnabled: checkbox,
  resaleCutoffMinutes: int(0, 10_080),
  resaleWaitlistFirst: checkbox,
  resaleWaitlistMinutes: int(5, 10_080),
  showResaleSection: checkbox,
  section: z.enum(["general", "venue", "sales"]).optional(),
  startTimePending: checkbox, // la page montre encore « Heure à choisir » (RG-ONB-06)
});

const ticketSchema = z.object({
  name: text(60).min(1, { message: "validation.required" }),
  description: optionalText(200),
  price,
  quantity: optionalInt(1, 1_000_000),
  minPerOrder: int(1, 50),
  maxPerOrder: int(1, 50),
  maxPerBuyer: z
    .preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.number().int().min(1).max(1000).nullable(),
    )
    .optional(),
  salesStartLocal: optionalLocalDate,
  salesEndLocal: optionalLocalDate,
  visibility: z.enum(["VISIBLE", "HIDDEN", "CODE_ONLY"]),
  isNominative: checkbox,
  requireHolderEmail: checkbox,
  resaleAllowed: checkbox,
});

const tiersSchema = z
  .array(
    z.object({
      id: z.string().nullish(),
      name: text(40).min(1, { message: "validation.required" }),
      price,
      startsAtLocal: optionalLocalDate,
      endsAtLocal: optionalLocalDate,
      quantityLimit: optionalInt(1, 1_000_000),
    }),
  )
  .max(10);

const eventPath = (orgSlug: string, eventId: string) =>
  `/o/${orgSlug}/events/${eventId}`;

export async function createEventAction(
  orgSlug: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: createSchema, permission: "EVENTS_CREATE" },
    (d, ctx) =>
      createEvent(ctx, d, {
        name: d.ticketName,
        price: d.ticketPrice,
        quantity: d.ticketQuantity,
      }),
  );
  if (result?.ok) redirect(eventPath(orgSlug, result.data.id));
  return result;
}

export async function saveEventSettingsAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<
  ActionState<{
    savedAt: string;
    version: string;
    /** La version que cet enregistrement a remplacée. */
    before: string;
    concurrent: boolean;
  }>
> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: settingsSchema, permission: "EVENTS_EDIT" },
    async (d, ctx) => {
      const updated = await updateEventSettings(ctx, eventId, d);
      return {
        savedAt: new Date().toISOString(),
        version: updated.updatedAt.toISOString(),
        before: updated.before.toISOString(),
        concurrent: updated.concurrent,
      };
    },
  );
  if (result?.ok) revalidatePath(eventPath(orgSlug, eventId), "layout");
  return onField(result, "producerLicence", LICENCE_ERRORS);
}

type EventCommand = "publish" | "pause" | "resume" | "duplicate" | "delete";

export async function eventCommandAction(
  orgSlug: string,
  eventId: string,
  command: EventCommand,
  _: ActionState,
): Promise<ActionState> {
  const permission =
    command === "duplicate"
      ? "EVENTS_CREATE"
      : command === "delete"
        ? "EVENTS_DELETE"
        : "EVENTS_PUBLISH";
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission },
    async (_d, ctx) => {
      if (command === "publish" || command === "resume")
        await publishEvent(ctx, eventId);
      if (command === "pause") await pauseSales(ctx, eventId);
      if (command === "duplicate")
        return (await duplicateEvent(ctx, eventId)).id;
      if (command === "delete") await deleteDraft(ctx, eventId);
      return eventId;
    },
  );
  if (!result?.ok) return result;
  if (command === "duplicate")
    redirect(eventPath(orgSlug, String(result.data)));
  if (command === "delete") redirect(`/o/${orgSlug}/events`);
  revalidatePath(eventPath(orgSlug, eventId), "layout");
  // publié depuis n'importe quelle page (RG-EVT-13) : la vue d'ensemble, où sont ses prochaines étapes (RG-EVT-15)
  if (command === "publish") redirect(eventPath(orgSlug, eventId));
  return result;
}

export async function saveTicketTypeAction(
  orgSlug: string,
  eventId: string,
  ticketTypeId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState<{ id: string }>> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: ticketSchema, permission: "TICKETS_MANAGE" },
    async (d, ctx) => {
      const tt = ticketTypeId
        ? await updateTicketType(ctx, eventId, ticketTypeId, d)
        : await createTicketType(ctx, eventId, d);
      return { id: tt.id };
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/tickets`);
  return result;
}

type TicketCommand =
  "delete" | "pause" | "activate" | "archive" | "up" | "down";

export async function ticketCommandAction(
  orgSlug: string,
  eventId: string,
  ticketTypeId: string,
  command: TicketCommand,
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "TICKETS_MANAGE" },
    async (_d, ctx) => {
      if (command === "delete")
        await deleteTicketType(ctx, eventId, ticketTypeId);
      if (command === "pause")
        await setTicketTypeStatus(ctx, eventId, ticketTypeId, "PAUSED");
      if (command === "activate")
        await setTicketTypeStatus(ctx, eventId, ticketTypeId, "ACTIVE");
      if (command === "archive")
        await setTicketTypeStatus(ctx, eventId, ticketTypeId, "ARCHIVED");
      if (command === "up" || command === "down")
        await moveTicketType(ctx, eventId, ticketTypeId, command);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/tickets`);
  return result;
}

export async function saveTiersAction(
  orgSlug: string,
  eventId: string,
  ticketTypeId: string,
  tiers: unknown,
): Promise<
  ActionState<{ issues: Array<{ kind: string; from: string; to: string }> }>
> {
  const result = await runOrgAction(
    orgSlug,
    tiers,
    {
      schema: tiersSchema,
      permission: "TICKETS_MANAGE",
      feature: "DYNAMIC_PRICING",
    },
    async (d, ctx) => {
      const { issues } = await saveTiers(ctx, eventId, ticketTypeId, d);
      return {
        issues: issues.map((i) => ({
          kind: i.kind,
          from: i.from.toISOString(),
          to: i.to.toISOString(),
        })),
      };
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/tickets`);
  return result;
}

const promoSchema = z.object({
  code: optionalText(32),
  discountType: z.enum(["PERCENT", "AMOUNT", "FREE"]),
  percent: optionalText(6),
  amount: optionalText(12),
  ticketTypeIds: z.preprocess(
    (v) => (Array.isArray(v) ? v : v ? [v] : []),
    z.array(z.string().max(40)).max(50),
  ),
  maxUses: optionalInt(1, 1_000_000),
  maxUsesPerEmail: optionalInt(1, 1000),
  raisesLimitTo: optionalInt(1, 500),
  startsAtLocal: optionalLocalDate,
  expiresAtLocal: optionalLocalDate,
  unlocksHidden: checkbox,
});

export async function createPromoAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState<{ code: string }>> {
  const data = {
    ...formToObject(form),
    ticketTypeIds: form.getAll("ticketTypeIds").map(String),
  };
  const result = await runOrgAction(
    orgSlug,
    data,
    { schema: promoSchema, permission: "PROMO_MANAGE", feature: "PROMO_CODES" },
    async (d, ctx) => ({
      code: (await createPromo(ctx, eventId, d)).code,
    }),
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/promo`);
  return result;
}

export async function promoCommandAction(
  orgSlug: string,
  eventId: string,
  promoId: string,
  command: "activate" | "deactivate" | "delete",
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "PROMO_MANAGE" },
    async (_d, ctx) => {
      if (command === "delete") await deletePromo(ctx, eventId, promoId);
      else await setPromoActive(ctx, eventId, promoId, command === "activate");
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/promo`);
  return result;
}

const scannerLinkSchema = z.object({
  label: text(60).min(1, { message: "validation.required" }),
  duration: z.enum(["EVENT_DAY", "24H", "48H", "CUSTOM"]),
  expiresAtLocal: optionalLocalDate,
  allowManualSearch: checkbox,
  checkOnly: checkbox,
  canSell: checkbox,
});

/** US-SCN-01 : lien bénévole, sans compte. */
export async function createScannerLinkAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState<{ id: string }>> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema: scannerLinkSchema, permission: "CHECKIN_MANAGE" },
    async (d, ctx) => ({
      id: (await createScannerLink(ctx, eventId, d)).id,
    }),
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/entries`);
  return result;
}

/** US-SCN-05 : révocation immédiate d'un lien. */
export async function revokeScannerLinkAction(
  orgSlug: string,
  eventId: string,
  linkId: string,
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "CHECKIN_MANAGE" },
    async (_d, ctx) => {
      await revokeScannerLink(ctx, eventId, linkId);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/entries`);
  return result;
}

/** US-SCN-06 : un membre autorisé ouvre le scanner avec son compte (lien personnel). */
export async function openScannerAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "CHECKIN_SCAN" },
    async (_d, ctx) => (await personalScannerLink(ctx, eventId)).id,
  );
  if (result?.ok) redirect(scannerUrl(String(result.data)));
  return result;
}

/** RG-RSL-09 : l'organisateur retire une annonce précise. */
export async function cancelListingAction(
  orgSlug: string,
  eventId: string,
  listingId: string,
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "RESALE_MANAGE" },
    async (_d, ctx) => {
      await cancelListingByOrganizer(
        ctx.organization.id,
        eventId,
        listingId,
        ctx.user.id,
      );
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/resale`);
  return result;
}

/** RG-REF-07 : annulation avec motif et saisie du titre (double confirmation). */
export async function cancelEventAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState<{ orders: number }>> {
  const schema = z.object({
    reason: text(500).min(3, { message: "validation.textLength" }),
    confirmation: text(120).min(1, { message: "validation.required" }),
  });
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, permission: "EVENTS_CANCEL" },
    async (d, ctx) => ({
      orders: (await cancelEvent(ctx, eventId, d.reason, d.confirmation))
        .orders,
    }),
  );
  if (result?.ok) revalidatePath(eventPath(orgSlug, eventId), "layout");
  return result;
}

/** US-MKT-01 : activer ou couper un rappel automatique de l'événement (Pro). */
export async function reminderAction(
  orgSlug: string,
  eventId: string,
  type: "REMINDER_J7" | "REMINDER_J1" | "REMINDER_J0",
  enabled: boolean,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    { type, enabled },
    {
      schema: z.object({
        type: z.enum(["REMINDER_J7", "REMINDER_J1", "REMINDER_J0"]),
        enabled: z.boolean(),
      }),
      permission: "MARKETING_MANAGE",
      feature: "EMAIL_MARKETING",
    },
    async (d, ctx) => {
      await setReminderEnabled(ctx, eventId, d.type, d.enabled);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/settings`);
  return result;
}

/** US-MKT-02 et dernières places : activation, objet et message (Pro). */
export async function marketingAutomationAction(
  orgSlug: string,
  eventId: string,
  type: "POST_EVENT" | "LAST_TICKETS",
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const schema = z.object({
    enabled: z.preprocess((v) => v === "on", z.boolean()),
    subject: text(150).min(2, { message: "validation.textLength" }),
    content: z.string().transform((v, c) => {
      try {
        return JSON.parse(v) as unknown;
      } catch {
        c.addIssue({ code: "custom", message: "validation.textLength" });
        return z.NEVER;
      }
    }),
  });
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, permission: "MARKETING_MANAGE", feature: "EMAIL_MARKETING" },
    async (d, ctx) => {
      await saveMarketingAutomation(ctx, eventId, type, d);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/settings`);
  return result;
}

/**
 * Aperçu d'un e-mail automatique de l'événement tel qu'il partira (l'événement dans l'en-tête, « Réserver ma place » ou
 * l'événement suivant), sans rien enregistrer.
 */
export async function previewMarketingAutomationAction(
  orgSlug: string,
  eventId: string,
  type: "POST_EVENT" | "LAST_TICKETS",
  input: unknown,
): Promise<ActionState<{ html: string; subject: string; warnings: string[] }>> {
  const d = (input ?? {}) as { subject?: unknown; content?: unknown };
  return runOrgAction(
    orgSlug,
    { type, subject: d.subject, content: d.content },
    {
      schema: z.object({
        type: z.enum(["POST_EVENT", "LAST_TICKETS"]),
        subject: z.string().max(150),
        content: z.any(),
      }),
      permission: "MARKETING_MANAGE",
      feature: "EMAIL_MARKETING",
      write: false,
    },
    async (v, ctx) => previewMarketingAutomation(ctx, eventId, v.type, v),
  );
}

/** US-QST-01 : création ou modification d'une question à l'achat. */
export async function saveQuestionAction(
  orgSlug: string,
  eventId: string,
  questionId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const data = {
    ...formToObject(form),
    ticketTypeIds: form.getAll("ticketTypeIds").map(String),
    required: form.get("required") === "on",
  };
  const schema = z.object({
    label: text(200),
    helpText: text(300).optional(),
    type: z.string().max(20),
    options: text(3000).optional(),
    required: z.boolean(),
    scope: z.enum(["ORDER", "TICKET"]),
    ticketTypeIds: z.array(z.string().max(40)).max(50),
  });
  const result = await runOrgAction(
    orgSlug,
    data,
    { schema, permission: "TICKETS_MANAGE" },
    async (d, ctx) => {
      await saveQuestion(ctx, eventId, questionId, d);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/tickets`);
  return result;
}

export async function questionCommandAction(
  orgSlug: string,
  eventId: string,
  questionId: string,
  command: "up" | "down" | "remove",
): Promise<ActionState<{ outcome: string }>> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "TICKETS_MANAGE" },
    async (_d, ctx) => {
      if (command === "remove")
        return { outcome: await removeQuestion(ctx, eventId, questionId) };
      await moveQuestion(ctx, eventId, questionId, command === "up" ? -1 : 1);
      return { outcome: "MOVED" };
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/tickets`);
  return result;
}

/** US-ORD-03 : billets offerts à une liste d'adresses. */
export async function complimentaryAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<
  ActionState<{
    results: ComplimentaryResult[];
    invalid: Array<{ line: number; value: string }>;
    tooMany: boolean;
  }>
> {
  const parsed = parseRecipients(
    String(form.get("recipients") ?? "").slice(0, 60_000),
  );
  const schema = z.object({
    ticketTypeId: z.string().min(1).max(40),
    quantityEach: z.coerce.number().int().min(1).max(10),
  });
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, permission: "ORDERS_MANAGE" },
    async (d, ctx) => {
      if (parsed.recipients.length === 0)
        return { results: [], invalid: parsed.errors, tooMany: parsed.tooMany };
      return {
        results: await sendComplimentaryTickets(ctx, eventId, {
          ticketTypeId: d.ticketTypeId,
          quantityEach: d.quantityEach,
          recipients: parsed.recipients,
        }),
        invalid: parsed.errors,
        tooMany: parsed.tooMany,
      };
    },
  );
  if (result?.ok) revalidatePath(eventPath(orgSlug, eventId), "layout");
  return result;
}

// -- plan de salle (section 9.9, Pro) --
const SEATING = {
  permission: "TICKETS_MANAGE",
  feature: "SEATING_MAPS",
} as const;
const seatingDone = (orgSlug: string, eventId: string) => {
  revalidatePath(`${eventPath(orgSlug, eventId)}/seating`);
  revalidatePath(`${eventPath(orgSlug, eventId)}/tickets`);
};

export async function seatingCommandAction(
  orgSlug: string,
  eventId: string,
  command:
    | { kind: "seat"; id: string }
    | { kind: "row"; id: string }
    | { kind: "mode"; assigned: boolean }
    | { kind: "choice"; allow: boolean },
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), ...SEATING },
    async (_d, ctx) => {
      if (command.kind === "seat")
        await toggleSeatBlocked(ctx, eventId, command.id);
      else if (command.kind === "row")
        await deleteRow(ctx, eventId, command.id);
      else if (command.kind === "choice")
        await setSeatChoice(ctx, eventId, command.allow);
      else await setSeatingMode(ctx, eventId, command.assigned);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

// -- éditeur visuel du plan de salle --
export async function seatingTemplateAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState> {
  const schema = z.object({
    template: z.enum(SEATING_TEMPLATES),
    options: z
      .object({
        rows: sInt(1, 100),
        seatsFirst: sInt(1, 200),
        seatsLast: sInt(1, 200),
        balconyRows: sInt(0, 30),
        centerAisle: z.boolean(),
        numbering: NUMBERING,
        rowLabels,
        categories: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        tables: sInt(1, 200),
        seatsPerTable: sInt(1, 30),
      })
      .partial(),
  });
  const r = await runOrgAction(
    orgSlug,
    input,
    { schema, ...SEATING },
    async (d, ctx) => {
      await applySeatingTemplate(ctx, eventId, d.template, d.options);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingBlockAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState<{ id: string }>> {
  const r = await runOrgAction(
    orgSlug,
    input,
    { schema: blockSchema, ...SEATING },
    async (d, ctx) => ({ id: await saveSeatingBlock(ctx, eventId, d) }),
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingBlockDeleteAction(
  orgSlug: string,
  eventId: string,
  blockId: string,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { blockId },
    { schema: z.object({ blockId: z.string().min(1).max(40) }), ...SEATING },
    async (d, ctx) => {
      await deleteSeatingBlock(ctx, eventId, d.blockId);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingSeatAction(
  orgSlug: string,
  eventId: string,
  seatId: string,
  patch: unknown,
): Promise<ActionState> {
  const schema = z.object({
    seatId: z.string().min(1).max(40),
    patch: z
      .object({
        label: z.string().trim().min(1).max(12),
        blocked: z.boolean(),
        accessible: z.boolean(),
        note: z.string().trim().max(80).nullable(),
      })
      .partial(),
  });
  const r = await runOrgAction(
    orgSlug,
    { seatId, patch },
    { schema, ...SEATING },
    async (d, ctx) => {
      await updateSeat(ctx, eventId, d.seatId, d.patch);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingCategoryUpdateAction(
  orgSlug: string,
  eventId: string,
  categoryId: string,
  input: unknown,
): Promise<ActionState> {
  const schema = z.object({
    categoryId: z.string().min(1).max(40),
    input: z.object({
      name: text(40).min(1, { message: "validation.textLength" }),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      ticketTypeIds: z.array(z.string().max(40)).max(50),
    }),
  });
  const r = await runOrgAction(
    orgSlug,
    { categoryId, input },
    { schema, ...SEATING },
    async (d, ctx) => {
      await updateSeatingCategory(ctx, eventId, d.categoryId, d.input);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingCategoryAddAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState> {
  const schema = z.object({
    name: text(40).min(1, { message: "validation.textLength" }),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  });
  const r = await runOrgAction(
    orgSlug,
    input,
    { schema, ...SEATING },
    async (d, ctx) => {
      await saveCategory(ctx, eventId, { ...d, ticketTypeId: null });
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingMoveAction(
  orgSlug: string,
  eventId: string,
  fromSeatId: string,
  toSeatId: string,
): Promise<ActionState> {
  const schema = z.object({
    fromSeatId: z.string().min(1).max(40),
    toSeatId: z.string().min(1).max(40),
  });
  const r = await runOrgAction(
    orgSlug,
    { fromSeatId, toSeatId },
    { schema, ...SEATING },
    async (d, ctx) => {
      await moveTicketSeat(ctx, eventId, d.fromSeatId, d.toSeatId);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingLayoutSaveAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState<{ id: string }>> {
  const schema = z.object({
    name: text(60).min(1, { message: "validation.textLength" }),
    city: z.string().trim().max(60).nullable(),
    shared: z.boolean(),
  });
  return runOrgAction(
    orgSlug,
    input,
    { schema, ...SEATING },
    async (d, ctx) => ({ id: await saveSeatingLayout(ctx, eventId, d) }),
  );
}

export async function seatingLayoutApplyAction(
  orgSlug: string,
  eventId: string,
  layoutId: string,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { layoutId },
    { schema: z.object({ layoutId: z.string().min(1).max(40) }), ...SEATING },
    async (d, ctx) => {
      await applySeatingLayout(ctx, eventId, d.layoutId);
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingLayoutDeleteAction(
  orgSlug: string,
  layoutId: string,
): Promise<ActionState> {
  return runOrgAction(
    orgSlug,
    { layoutId },
    { schema: z.object({ layoutId: z.string().min(1).max(40) }), ...SEATING },
    async (d, ctx) => {
      await deleteSeatingLayout(ctx, d.layoutId);
      return null;
    },
  );
}

export async function seatingLayoutSearchAction(
  orgSlug: string,
  query: string,
): Promise<ActionState<SeatingLayoutItem[]>> {
  return runOrgAction(
    orgSlug,
    { query },
    {
      schema: z.object({ query: z.string().max(60) }),
      ...SEATING,
      write: false,
    },
    async (d, ctx) => listSeatingLayouts(ctx, d.query),
  );
}

export async function seatingViewAction(
  orgSlug: string,
  eventId: string,
  blockId: string,
  form: FormData | null,
): Promise<ActionState<{ url: string | null }>> {
  const file = form?.get("photo");
  const bytes =
    file instanceof File && file.size > 0
      ? new Uint8Array(await file.arrayBuffer())
      : null;
  if (form && !bytes) return { ok: false, error: "UPLOAD_TYPE" };
  const r = await runOrgAction(
    orgSlug,
    { blockId },
    { schema: z.object({ blockId: z.string().min(1).max(40) }), ...SEATING },
    async (d, ctx) => ({
      url: await setBlockView(ctx, eventId, d.blockId, bytes),
    }),
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

export async function seatingPhotoAction(
  orgSlug: string,
  eventId: string,
  form: FormData,
): Promise<ActionState<StoredPlan>> {
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, error: "UPLOAD_TYPE" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  return runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), ...SEATING },
    async (_d, ctx) => planFromPhoto(ctx, eventId, bytes),
  );
}

export async function seatingPhotoApplyAction(
  orgSlug: string,
  eventId: string,
  plan: unknown,
): Promise<ActionState> {
  const schema = z.object({
    categories: z
      .array(
        z.object({
          key: z.string().max(10),
          name: z.string().trim().min(1).max(40),
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        }),
      )
      .min(1)
      .max(3),
    blocks: z.array(blockSchema).min(1).max(40),
    focus: z.object({
      x: z.number().min(-20000).max(20000),
      y: z.number().min(-20000).max(20000),
    }),
  });
  const r = await runOrgAction(
    orgSlug,
    plan,
    { schema, ...SEATING },
    async (d, ctx) => {
      await applyPlan(ctx, eventId, d as unknown as StoredPlan, "photo");
      return null;
    },
  );
  if (r?.ok) seatingDone(orgSlug, eventId);
  return r;
}

/** Bloc personnalisé des e-mails de billets ou de rappel d'un événement. */
const emailBlockSchema = z.object({
  kind: z.enum(["ticket", "reminder"]),
  content: z.any(),
});
export async function saveEventEmailBlockAction(
  orgSlug: string,
  eventId: string,
  kind: "ticket" | "reminder",
  content: unknown,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { kind, content },
    { schema: emailBlockSchema, permission: "EVENTS_EDIT" },
    async (d, ctx) => saveEventEmailBlock(ctx, eventId, d.kind, d.content),
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

export async function previewEventEmailBlockAction(
  orgSlug: string,
  eventId: string,
  kind: "ticket" | "reminder",
  input: unknown,
): Promise<ActionState<{ html: string; subject: string; warnings: string[] }>> {
  const content = (input as { content?: unknown } | null)?.content;
  return runOrgAction(
    orgSlug,
    { kind, content },
    { schema: emailBlockSchema, permission: "EVENTS_EDIT", write: false },
    async (d, ctx) => previewEventEmailBlock(ctx, eventId, d.kind, d.content),
  );
}

const publicationSchema = z.object({
  publishLocal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .nullable(),
  mode: z.enum(["HIDDEN", "TEASER"]),
  teaserText: z.string().max(160).nullable(),
});

/**
 * Page Publication (RG-PRG-01, RG-EVT-14) : réservée aux membres qui peuvent publier. Un brouillon publié ou programmé
 * mène à sa vue d'ensemble, où sont ses prochaines étapes (RG-EVT-15).
 */
export async function savePublicationAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    input,
    { schema: publicationSchema, permission: "EVENTS_PUBLISH" },
    async (d, ctx) => {
      return publishOrSave(ctx, eventId, d);
    },
  );
  if (r?.ok) revalidatePath(eventPath(orgSlug, eventId), "layout");
  if (r?.ok && r.data) redirect(eventPath(orgSlug, eventId));
  return r;
}

/** Lien d'aperçu secret (RG-PRG-03) : création ou désactivation. */
export async function previewLinkAction(
  orgSlug: string,
  eventId: string,
  enable: boolean,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { enable },
    { schema: z.object({ enable: z.boolean() }), permission: "EVENTS_PUBLISH" },
    async (d, ctx) => {
      if (d.enable) await createPreviewToken(ctx, eventId);
      else await revokePreviewToken(ctx, eventId);
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

const presaleGenerateSchema = z.object({
  quantity: z.number().int().min(1).max(5000),
  usesPerCode: z.number().int().min(1).max(100000),
  customCode: z.string().max(40).nullable(),
  label: z.string().max(60).nullable(),
});

/** Prévente privée (RG-PRV-01) : N codes utilisables X fois chacun. */
export async function generatePresaleCodesAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState<number>> {
  const r = await runOrgAction(
    orgSlug,
    input,
    {
      schema: presaleGenerateSchema,
      permission: "EVENTS_PUBLISH",
      feature: "PRESALE_CODES",
    },
    async (d, ctx) => generatePresaleCodes(ctx, eventId, d),
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

export async function setPresaleCodeActiveAction(
  orgSlug: string,
  eventId: string,
  codeId: string,
  active: boolean,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { codeId, active },
    {
      schema: z.object({ codeId: z.string().max(40), active: z.boolean() }),
      permission: "EVENTS_PUBLISH",
      feature: "PRESALE_CODES",
    },
    async (d, ctx) => {
      await setPresaleCodeActive(ctx, eventId, d.codeId, d.active);
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

export async function savePresaleStartAction(
  orgSlug: string,
  eventId: string,
  startsLocal: string | null,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { startsLocal },
    {
      schema: z.object({
        startsLocal: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
          .nullable(),
      }),
      permission: "EVENTS_PUBLISH",
      feature: "PRESALE_CODES",
    },
    async (d, ctx) => {
      await savePresaleStart(ctx, eventId, d.startsLocal);
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

/** RG-BUY-10 : protection anti-robots activée ou non pour un événement à forte demande. */
export async function saveBotProtectionAction(
  orgSlug: string,
  eventId: string,
  enabled: boolean,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    { enabled },
    {
      schema: z.object({ enabled: z.boolean() }),
      permission: "EVENTS_PUBLISH",
    },
    async (d, ctx) => {
      const res = await db.event.updateMany({
        where: {
          id: eventId,
          organizationId: ctx.organization.id,
          deletedAt: null,
        },
        data: { botProtection: d.enabled },
      });
      if (res.count === 0) throw new CoreError("NOT_FOUND");
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}/settings`);
  return r;
}

// Options et consommations prépayées (section 9.29, Pro)
const optionSchema = z
  .object({
    // absents du formulaire pour un produit de la boutique : ils viennent du produit
    name: optionalText(80),
    description: optionalText(300),
    price: optionalText(12),
    stock: optionalText(9),
    maxPerOrder: optionalText(3),
    standalone: optionalText(5), // case cochée : « on » (RG-OPT-03)
    productId: optionalText(40), // produit de la boutique repris (RG-SHOP-13)
  })
  .superRefine((d, issue) => {
    // option libre : nom et prix obligatoires ; produit de la boutique : ils viennent du produit
    if (d.productId) return;
    for (const k of ["name", "price"] as const)
      if (!d[k])
        issue.addIssue({
          code: "custom",
          path: [k],
          message: "validation.required",
        });
  });
const optionInput = (d: z.infer<typeof optionSchema>) => ({
  name: d.name ?? "",
  description: d.description ?? undefined,
  price: d.price ?? "",
  stock: d.stock ?? undefined,
  maxPerOrder: d.maxPerOrder ?? undefined,
  standalone: d.standalone === "on",
  productId: d.productId ?? null,
});

export async function createOptionAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: optionSchema,
      permission: "TICKETS_MANAGE",
      feature: "PREPAID_OPTIONS",
    },
    async (d, ctx) => {
      await createOption(ctx, eventId, optionInput(d));
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/options`);
  return result;
}

export async function updateOptionAction(
  orgSlug: string,
  eventId: string,
  optionId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: optionSchema,
      permission: "TICKETS_MANAGE",
      feature: "PREPAID_OPTIONS",
    },
    async (d, ctx) => {
      await updateOption(ctx, eventId, optionId, optionInput(d));
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/options`);
  return result;
}

export async function optionCommandAction(
  orgSlug: string,
  eventId: string,
  optionId: string,
  command: "activate" | "deactivate",
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "TICKETS_MANAGE" },
    async (_d, ctx) => {
      await setOptionActive(ctx, eventId, optionId, command === "activate");
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/options`);
  return result;
}

// Ambassadeurs (section 9.28, Pro)
const ambassadorSchema = z.object({
  name: text(80).min(1, { message: "validation.required" }),
  email: optionalText(200),
  goal: optionalText(6),
  reward: optionalText(200),
});

export async function createAmbassadorAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: ambassadorSchema,
      permission: "PROMO_MANAGE",
      feature: "AMBASSADORS",
    },
    async (d, ctx) => {
      await createAmbassador(ctx, eventId, {
        name: d.name,
        email: d.email ?? undefined,
        goal: d.goal ?? undefined,
        reward: d.reward ?? undefined,
      });
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/ambassadors`);
  return result;
}

const ambassadorPromoSchema = z.object({
  discountType: z.enum(["PERCENT", "AMOUNT"]),
  value: z.string().trim().min(1).max(12),
});

/** Réduction associée au code d'un ambassadeur (RG-AMB-01). */
export async function ambassadorPromoAction(
  orgSlug: string,
  eventId: string,
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: ambassadorPromoSchema,
      permission: "PROMO_MANAGE",
      feature: "AMBASSADORS",
    },
    async (d, ctx) => {
      await setAmbassadorPromo(
        ctx,
        eventId,
        id,
        d.discountType === "PERCENT"
          ? { discountType: "PERCENT", percent: d.value }
          : { discountType: "AMOUNT", amount: d.value },
      );
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/ambassadors`);
  return result;
}

export async function ambassadorCommandAction(
  orgSlug: string,
  eventId: string,
  id: string,
  command: "activate" | "deactivate" | "removePromo",
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "PROMO_MANAGE" },
    async (_d, ctx) => {
      if (command === "removePromo")
        await removeAmbassadorPromo(ctx, eventId, id);
      else await setAmbassadorActive(ctx, eventId, id, command === "activate");
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/ambassadors`);
  return result;
}

// Billetterie intégrable (section 9.26, Pro) : sites autorisés, communs à toute l'organisation
export async function addEmbedOriginAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: z.object({
        origin: text(200).min(1, { message: "validation.required" }),
      }),
      permission: "MARKETING_MANAGE",
      feature: "EMBED_WIDGET",
    },
    async (d, ctx) => {
      await addEmbedOrigin(ctx, d.origin);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/diffusion`);
  return result;
}

export async function removeEmbedOriginAction(
  orgSlug: string,
  eventId: string,
  origin: string,
  _: ActionState,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    {},
    { schema: z.object({}), permission: "MARKETING_MANAGE" },
    async (_d, ctx) => {
      await removeEmbedOrigin(ctx, origin);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/diffusion`);
  return result;
}

// Tables et forfaits (section 9.31, Pro)
export async function saveTablesAction(
  orgSlug: string,
  eventId: string,
  ticketTypeId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const included = [...form.entries()]
    .filter(([k]) => k.startsWith("include_"))
    .map(([k, v]) => ({ optionId: k.slice(8, 48), quantity: Number(v) }))
    .filter((i) => i.quantity > 0);
  const data = {
    groupSize: String(form.get("groupSize") ?? "1"),
    tableLabels: String(form.get("tableLabels") ?? ""),
  };
  const result = await runOrgAction(
    orgSlug,
    data,
    {
      schema: z.object({
        groupSize: text(3),
        tableLabels: z.string().max(12_000),
      }),
      permission: "TICKETS_MANAGE",
      feature: "SEATING_MAPS",
    },
    async (d, ctx) => {
      await saveTableSettings(ctx, eventId, ticketTypeId, {
        groupSize: Number(d.groupSize || 1),
        tableLabels: d.tableLabels.split(/\r?\n/),
        included,
      });
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/tables`);
  return result;
}

/** RG-OPT-07 : options remboursables après le début de l'événement (réglage, désactivé par défaut). */
export async function optionsRefundPolicyAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    { allowed: form.get("allowed") === "on" },
    {
      schema: z.object({ allowed: z.boolean() }),
      permission: "TICKETS_MANAGE",
      feature: "PREPAID_OPTIONS",
    },
    async (d, ctx) => {
      await setOptionsRefundAfterStart(ctx, eventId, d.allowed);
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/options`);
  return result;
}

// Réseaux de billetterie et contingents (docs/COMPATIBILITE_RESEAUX.md, Pro)
const distributorSchema = z.object({
  kind: z.string().trim().min(1).max(30),
  name: optionalText(60),
});

export async function createDistributorAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: distributorSchema,
      permission: "EVENTS_EDIT",
      feature: "DISTRIBUTION",
    },
    async (d, ctx) => {
      await createDistributor(ctx, { kind: d.kind, name: d.name });
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/distribution`);
  return result;
}

const allocationSchema = z.object({
  distributorId: z.string().trim().min(1).max(40),
  ticketTypeId: z.string().trim().min(1).max(40),
  quantity: z
    .string()
    .trim()
    .regex(/^\d{1,6}$/, { message: "validation.number" }),
});

export async function setAllocationAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    {
      schema: allocationSchema,
      permission: "EVENTS_EDIT",
      feature: "DISTRIBUTION",
    },
    async (d, ctx) => {
      await setAllocation(ctx, eventId, {
        distributorId: d.distributorId,
        ticketTypeId: d.ticketTypeId,
        quantity: Number(d.quantity),
      });
      return null;
    },
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/distribution`);
  return result;
}

export async function releaseUnsoldAction(
  orgSlug: string,
  eventId: string,
  distributorId: string,
  _: ActionState,
): Promise<ActionState<{ released: number }>> {
  const result = await runOrgAction(
    orgSlug,
    { distributorId },
    {
      schema: z.object({ distributorId: z.string().min(1).max(40) }),
      permission: "EVENTS_EDIT",
      feature: "DISTRIBUTION",
    },
    (d, ctx) => releaseUnsold(ctx, eventId, d.distributorId),
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/distribution`);
  return result;
}

/** Places du plan confiées à un réseau, ou rendues à la vente en ligne (seules des places libres se confient). */
export async function seatingDistributorAction(
  orgSlug: string,
  eventId: string,
  input: unknown,
): Promise<ActionState<{ changed: number }>> {
  const schema = z.object({
    distributorId: z.string().min(1).max(40),
    seatIds: z.array(z.string().min(1).max(40)).min(1).max(5000),
    assign: z.boolean(),
  });
  const r = await runOrgAction(
    orgSlug,
    input,
    { schema, permission: "EVENTS_EDIT", feature: "DISTRIBUTION" },
    (d, ctx) =>
      setDistributorSeats(ctx, eventId, {
        distributorId: d.distributorId,
        seatIds: d.seatIds,
        assign: d.assign,
      }),
  );
  if (r?.ok) {
    seatingDone(orgSlug, eventId);
    revalidatePath(`${eventPath(orgSlug, eventId)}/distribution`);
  }
  return r;
}

/** Codes créés à l'avance pour un réseau (BilletReduc…), pris sur son contingent. */
export async function createPrecreatedCodesAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState<{ created: number }>> {
  const schema = z.object({
    distributorId: z.string().trim().min(1).max(40),
    ticketTypeId: z.string().trim().min(1).max(40),
    count: z
      .string()
      .trim()
      .regex(/^\d{1,5}$/, { message: "validation.number" }),
  });
  const result = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, permission: "EVENTS_EDIT", feature: "DISTRIBUTION" },
    (d, ctx) =>
      createPrecreatedCodes(ctx, eventId, {
        distributorId: d.distributorId,
        ticketTypeId: d.ticketTypeId,
        count: Number(d.count),
      }),
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/distribution`);
  return result;
}

/** Supprime une vague d'import : billets pas encore entrés retirés, entrés gardés. */
export async function deleteImportBatchAction(
  orgSlug: string,
  eventId: string,
  batchId: string,
  _: ActionState,
): Promise<ActionState<{ deleted: number; keptEntered: number }>> {
  const result = await runOrgAction(
    orgSlug,
    { batchId },
    {
      schema: z.object({ batchId: z.string().min(1).max(60) }),
      permission: "EVENTS_EDIT",
      feature: "DISTRIBUTION",
    },
    (d, ctx) => deleteImportBatch(ctx, eventId, d.batchId),
  );
  if (result?.ok) revalidatePath(`${eventPath(orgSlug, eventId)}/distribution`);
  return result;
}
