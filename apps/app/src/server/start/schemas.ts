import { z } from "zod";

/** Les valeurs du parcours de création (evoly.me/start), validées avant les règles du serveur. */
export const hourSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const centsSchema = z.number().int().min(0).max(10_000_000);
export const placeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  addressLine1: z.string().trim().max(160).optional(),
  postalCode: z.string().trim().max(16).optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().length(2).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
});

export const creationSchema = z.object({
  titre: z.string().trim().min(2).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  heure: hourSchema.nullable(),
  lieu: placeSchema.nullable(),
  prixCentimes: centsSchema.nullable(),
  organisationId: z.string().max(40).nullable().optional(),
  // une aide, jamais une raison de refuser la création : illisible, il est ignoré
  fuseau: z.string().max(64).optional().catch(undefined),
});

export const detailsSchema = z
  .object({
    organisation: z.string().trim().min(2).max(80).optional(),
    heure: hourSchema.optional(),
    lieu: placeSchema.optional(),
    prixCentimes: centsSchema.optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined));
