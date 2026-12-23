import { createHash } from "node:crypto";

/** Empreinte courte d'une adresse : reconnaître son lien de confirmation sans l'écrire dans l'URL (RG-AUTH-15). */
export const addressTag = (email: string) =>
  createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("base64url")
    .slice(0, 16);
