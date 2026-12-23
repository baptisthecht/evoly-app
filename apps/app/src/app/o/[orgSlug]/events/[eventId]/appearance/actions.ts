"use server";

import type { PageSection } from "@evoly/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { saveEventImages, saveEventTheme } from "@/server/brand";
import { formToObject, runOrgAction, type ActionState } from "@/server/guard";

const optional = (max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.string().trim().max(max).nullable(),
  );
/** Une valeur envoyée en JSON par l'éditeur ; vide : aucune. */
const json = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => {
    if (v === "" || v == null) return null;
    try {
      return JSON.parse(String(v));
    } catch {
      return "invalide";
    }
  }, schema.nullable());

/**
 * L'Apparence d'un événement (RG-BRD-04) : un groupe qui suit la marque arrive vide, un groupe changé avec toutes ses
 * valeurs ; les images sont celles de l'événement.
 */
const schema = z.object({
  layout: optional(10),
  colorStyle: optional(10),
  primaryColor: optional(9),
  accentColor: optional(9),
  backgroundColor: optional(9),
  radius: optional(10),
  headingFont: optional(60),
  bodyFont: optional(60),
  buttonLabel: optional(40),
  pageSections: json(
    z
      .array(z.object({ key: z.string().max(20), visible: z.boolean() }))
      .max(10),
  ),
  pageBackground: optional(10),
  coverImageUrl: optional(500),
  posterImageUrl: optional(500),
  galleryImageUrls: json(z.array(z.string().max(500)).max(12)),
});

export async function saveEventAppearanceAction(
  orgSlug: string,
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const r = await runOrgAction(
    orgSlug,
    formToObject(form),
    { schema, permission: "EVENTS_EDIT", feature: "BRANDING" },
    async (d, ctx) => {
      const {
        coverImageUrl,
        posterImageUrl,
        galleryImageUrls,
        pageSections,
        ...theme
      } = d;
      // les images d'abord : la disposition « Affiche » demande une affiche
      await saveEventImages(ctx, eventId, {
        coverImageUrl,
        posterImageUrl,
        galleryImageUrls: galleryImageUrls ?? [],
      });
      await saveEventTheme(ctx, eventId, {
        ...theme,
        pageSections: pageSections as PageSection[] | null,
        useOrganization: false,
      });
      return null;
    },
  );
  if (r?.ok) revalidatePath(`/o/${orgSlug}/events/${eventId}`, "layout");
  return r;
}
