"use server";

import { redirect } from "next/navigation";
import { cancelStartReminderByToken } from "@/server/start/reminder";

/** Annulation du rappel de la création rapide depuis le lien de l'e-mail, sans connexion (RG-ONB-07). */
export async function cancelStartReminderAction(token: string) {
  const t = token.slice(0, 64);
  await cancelStartReminderByToken(t);
  redirect(`/rappel/${encodeURIComponent(t)}?done=1`);
}
