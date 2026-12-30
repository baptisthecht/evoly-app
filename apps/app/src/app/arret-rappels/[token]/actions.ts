"use server";

import { redirect } from "next/navigation";
import { stopDraftReminders } from "@/server/draftReminders";

/** « Ne plus recevoir de rappels », depuis le lien de l'e-mail, sans connexion (RG-EVT-19). */
export async function stopDraftRemindersAction(token: string) {
  const t = token.slice(0, 64);
  await stopDraftReminders(t);
  redirect(`/arret-rappels/${encodeURIComponent(t)}`);
}
