"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import type { ActionState } from "@/server/guard";
import { deviceLabel } from "@/server/passkeys/deviceLabel";
import { removePasskey } from "@/server/passkeys/passkeys";
import { requireUser } from "@/server/session";

const removeSchema = z.object({ id: z.string().min(1).max(200) });

/**
 * RG-AUTH-13 : retirer une clé d'accès du compte, depuis Compte > Sécurité, après la double authentification de qui
 * l'a activée (`requireUser`). Une clé déjà retirée, ou d'un autre compte, ne change rien : la réponse est la même.
 * L'e-mail de sécurité dit de quel appareil la clé a été retirée.
 */
export async function removePasskeyAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const s = await requireUser();
  const parsed = removeSchema.safeParse({ id: form.get("id") ?? "" });
  if (!parsed.success) return { ok: false, error: "INVALID_INPUT" };
  await removePasskey(
    s.user.id,
    parsed.data.id,
    deviceLabel((await headers()).get("user-agent")),
  );
  revalidatePath("/compte/securite");
  return { ok: true, data: null };
}
