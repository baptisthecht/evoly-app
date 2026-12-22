"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { auth, loginCodeRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeNext } from "@/lib/safeRedirect";
import { zodFields, type ActionState } from "@/server/guard";
import { hit } from "@/server/rateLimit";
import { clientIp } from "@/server/requestInfo";

// RG-AUTH-12 : connexion de l'app par un code reçu par e-mail (le code lui-même : RG-AUTH-09)

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "validation.email" }));
const sendSchema = z.object({ email });
const checkSchema = z.object({
  email,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
});

const WINDOW = 15 * 60;

/**
 * Envoi du code : l'e-mail ne part que vers une adresse qui a un compte (la connexion n'en crée jamais), mais la
 * réponse est la même pour toutes et ne les attend pas (RG-AUTH-06) : la recherche du compte, le code et l'e-mail
 * viennent après la réponse, si bien qu'une adresse qui a un compte ne répond pas plus lentement qu'une autre. Le code
 * est gardé pour toute adresse (auth.ts) : la vérification passe par les mêmes états pour toutes. L'e-mail part dans
 * la langue de l'interface (en-têtes de la page : son cookie de langue, sinon celle du navigateur).
 */
export async function sendLoginCodeAction(
  _: ActionState<{ email: string }>,
  form: FormData,
): Promise<ActionState<{ email: string }>> {
  const parsed = sendSchema.safeParse({ email: form.get("email") ?? "" });
  if (!parsed.success)
    return {
      ok: false,
      error: "INVALID_INPUT",
      fields: zodFields(parsed.error),
    };
  // 5 demandes par quart d'heure et par IP, comme le parcours ; 5 e-mails au plus vers une même adresse (RG-AUTH-09)
  if ((await hit(`login-code:ip:${await clientIp()}`, WINDOW)) > 5)
    return { ok: false, error: "TOO_MANY_ATTEMPTS" };
  const to = parsed.data.email;
  const asked = new Headers(await headers());
  after(async () => {
    try {
      await loginCodeRequest.run(true, () =>
        auth.api.sendVerificationOTP({
          body: { email: to, type: "sign-in" },
          headers: asked,
        }),
      );
    } catch (e) {
      if (!(e instanceof APIError))
        console.error("code de connexion non envoyé", e);
    }
  });
  return { ok: true, data: { email: to } };
}

/**
 * Connexion par le code : une nouvelle session, sans la double authentification (marquée par session : la page suivante
 * l'exige, comme après le mot de passe, US-AUTH-06) ; retour vers `next`, filtré comme pour le mot de passe.
 */
export async function verifyLoginCodeAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const parsed = checkSchema.safeParse({
    email: form.get("email") ?? "",
    code: form.get("code") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "INVALID_CODE" };
  if ((await hit(`login-code-check:ip:${await clientIp()}`, WINDOW)) > 10)
    return { ok: false, error: "TOO_MANY_ATTEMPTS" };
  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  // sans compte, le code est vérifié sans connecter personne, avec les mêmes états (code expiré, essais épuisés) :
  // la réponse ne dit pas si l'adresse a un compte (RG-AUTH-06). Même juste, il « ne correspond pas » : jamais de
  // compte créé depuis la connexion, même avec un code demandé ailleurs (le parcours de création, lui, en crée un)
  try {
    if (user)
      await auth.api.signInEmailOTP({
        body: { email: parsed.data.email, otp: parsed.data.code },
        headers: await headers(),
      });
    else
      await auth.api.checkVerificationOTP({
        body: {
          email: parsed.data.email,
          type: "sign-in",
          otp: parsed.data.code,
        },
      });
  } catch (e) {
    if (!(e instanceof APIError) || Number(e.statusCode ?? 500) >= 500) throw e;
    const code = (e.body as { code?: string } | undefined)?.code;
    return {
      ok: false,
      error:
        code === "OTP_EXPIRED"
          ? "CODE_EXPIRED"
          : code === "TOO_MANY_ATTEMPTS"
            ? "CODE_TOO_MANY_ATTEMPTS"
            : "INVALID_CODE",
    };
  }
  if (!user) return { ok: false, error: "INVALID_CODE" };
  await db.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  redirect(safeNext(form.get("next")) ?? "/");
}
