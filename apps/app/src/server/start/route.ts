import "server-only";
import { CoreError } from "@evoly/core";
import type { z } from "zod";
import { foreignOrigin, json, localeOfStart } from "./http";
import { startUser, type StartUser } from "./session";

const STATUS: Record<string, number> = {
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  RATE_LIMITED: 429,
};

/**
 * Appel du parcours qui change quelque chose (RG-AUTH-10) : depuis le site ou l'app seulement, compte connecté, corps
 * en JSON validé. Un refus des règles revient avec son code, que la page traduit.
 */
export async function startPost<T>(
  request: Request,
  schema: z.ZodType<T>,
  run: (user: StartUser, input: T, locale: string) => Promise<unknown>,
): Promise<Response> {
  if (foreignOrigin(request))
    return json(request, { error: "INVALID_ORIGIN" }, 403);
  const who = await startUser(request);
  if (!who.ok) return json(request, { error: who.error }, 401);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(request, { error: "INVALID_INPUT" }, 400);
  try {
    return json(
      request,
      await run(who.user, parsed.data, localeOfStart(request.headers)),
    );
  } catch (err) {
    if (err instanceof CoreError)
      return json(request, { error: err.code }, STATUS[err.code] ?? 409);
    throw err;
  }
}

/** Lecture du parcours (RG-AUTH-10) : depuis le site ou l'app seulement, compte connecté ; rien n'y change. */
export async function startGet(
  request: Request,
  run: (user: StartUser) => Promise<unknown>,
): Promise<Response> {
  if (foreignOrigin(request))
    return json(request, { error: "INVALID_ORIGIN" }, 403);
  const who = await startUser(request);
  if (!who.ok) return json(request, { error: who.error }, 401);
  try {
    return json(request, await run(who.user));
  } catch (err) {
    if (err instanceof CoreError)
      return json(request, { error: err.code }, STATUS[err.code] ?? 409);
    throw err;
  }
}
