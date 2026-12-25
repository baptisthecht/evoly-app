import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { internalDevice } from "@evoly/core";
import { toLocale } from "@evoly/i18n";
import type { Locale } from "@evoly/i18n";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, oneTap } from "better-auth/plugins";
import { db } from "./db";
import { env } from "./env";
import { internalCookie } from "./internalDevice";
import { localeOfStart, signUpMethod, withSocialLocale } from "./socialLocale";
import { captureFunnelEvent } from "@/server/productAnalytics";
import { passkeyRelyingParty, trustedOriginsFor } from "./authOrigins";
import { hashPassword, verifyPassword } from "./password";
import { sendEmail } from "@/server/email/send";
import {
  resetPasswordEmail,
  signInCodeEmail,
  verifyEmailEmail,
} from "@/server/email/accountMails";
import { EVOLY_REPLY_TO } from "@/server/email/kit";
import { hit } from "@/server/rateLimit";
import { deviceLabel } from "@/server/passkeys/deviceLabel";
import { notifyPasskeyChange } from "@/server/passkeys/passkeys";

const e = env();

// RG-AUTH-11, US-AUTH-06 : ajouter une clé d'accès, c'est ajouter une façon durable de se connecter ; une session qui
// n'a pas encore passé la double authentification (le mot de passe seul, un code seul) ne le peut pas
const PASSKEY_REGISTRATION = new Set([
  "/passkey/generate-register-options",
  "/passkey/verify-registration",
]);

const socialProviders = {
  ...(e.AUTH_GOOGLE_ID && e.AUTH_GOOGLE_SECRET
    ? {
        google: {
          clientId: e.AUTH_GOOGLE_ID,
          clientSecret: e.AUTH_GOOGLE_SECRET,
        },
      }
    : {}),
  ...(e.AUTH_APPLE_ID && e.AUTH_APPLE_SECRET
    ? {
        apple: { clientId: e.AUTH_APPLE_ID, clientSecret: e.AUTH_APPLE_SECRET },
      }
    : {}),
};

const localeOf = (user: unknown): Locale =>
  toLocale((user as { locale?: string }).locale);

/**
 * Demandes de code de la page de connexion de l'app (RG-AUTH-12) : le code y est gardé pour toute adresse, pour qu'une
 * adresse sans compte passe par les mêmes réponses qu'une autre (code expiré, essais épuisés), mais l'e-mail ne part
 * que vers un compte. Marquées sur le serveur, jamais par un en-tête : un appel direct à la connexion pourrait le poser,
 * et le délai de sa réponse dirait alors si l'adresse a un compte (RG-AUTH-06). Le parcours de création, lui, envoie le
 * code à toute adresse.
 */
export const loginCodeRequest = new AsyncLocalStorage<true>();

export const auth = betterAuth({
  baseURL: e.BETTER_AUTH_URL,
  secret: e.BETTER_AUTH_SECRET,
  // connexion avec Apple : son retour arrive par un formulaire envoyé depuis appleid.apple.com ; le parcours de
  // création (evoly.me/start) appelle la connexion depuis le site vitrine
  trustedOrigins: trustedOriginsFor(e),
  // le code par e-mail ne sert qu'à se connecter (RG-AUTH-09) : ni mot de passe ni adresse changés par un code
  disabledPaths: [
    "/email-otp/verify-email",
    "/email-otp/check-verification-otp",
    "/email-otp/request-password-reset",
    "/forget-password/email-otp",
    "/email-otp/reset-password",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
    // RG-AUTH-13 : les clés d'accès se voient et se retirent dans Compte > Sécurité seulement (après la double
    // authentification, avec l'e-mail de sécurité), jamais par un appel direct ; Evoly ne les renomme pas
    "/passkey/list-user-passkeys",
    "/passkey/delete-passkey",
    "/passkey/update-passkey",
  ],
  database: prismaAdapter(db, { provider: "postgresql" }),
  advanced: { database: { generateId: false }, cookiePrefix: "evoly" },
  // RG-AUTH-03 : identifiants des jetons stockés hachés
  verification: { storeIdentifier: "hashed" },
  user: {
    additionalFields: {
      locale: {
        type: "string",
        required: false,
        defaultValue: "fr",
        input: true,
      },
      // RG-RGPD-07 : décidé par le serveur seul, jamais lu ni écrit par une page
      isTest: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
        returned: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    additionalFields: {
      activeOrganizationId: { type: "string", required: false, input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 60, // 1 heure
    revokeSessionsOnPasswordReset: true,
    password: { hash: hashPassword, verify: verifyPassword },
    sendResetPassword: async ({ user, url }) => {
      const locale = localeOf(user);
      await sendEmail({
        to: user.email,
        ...resetPasswordEmail({ url, locale }),
        template: "account.reset_password",
        category: "TRANSACTIONAL",
        replyTo: EVOLY_REPLY_TO,
        locale,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24, // 24 heures
    afterEmailVerification: async (user) =>
      captureFunnelEvent("email_verified", user.id, { method: "email" }),
    sendVerificationEmail: async ({ user, url }) => {
      const locale = localeOf(user);
      await sendEmail({
        to: user.email,
        ...verifyEmailEmail({ url, locale }),
        template: "account.verify_email",
        category: "TRANSACTIONAL",
        replyTo: EVOLY_REPLY_TO,
        locale,
      });
    },
  },
  socialProviders,
  databaseHooks: {
    user: {
      create: {
        // inscription par Google ou Apple : la langue de l'interface, pas le
        // français par défaut (e-mails dans la langue de l'organisateur)
        before: async (user, ctx) => ({
          data: {
            ...withSocialLocale(user, ctx),
            // RG-RGPD-07 : créé sur un appareil d'Evoly, c'est un compte de test
            isTest: internalDevice(
              (ctx?.headers ?? ctx?.request?.headers)?.get("cookie"),
            ),
          },
        }),
        // parcours (docs/TRACKING.md) : inscription par e-mail, Google, Apple, One Tap ou code ; l'adresse d'un compte
        // Google ou Apple, ou vérifiée par le code, l'est déjà
        after: async (user, ctx) => {
          const method = signUpMethod(ctx?.path, ctx?.params?.id);
          captureFunnelEvent("sign_up", user.id, { method });
          if (user.emailVerified)
            captureFunnelEvent("email_verified", user.id, { method });
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!PASSKEY_REGISTRATION.has(ctx.path)) return;
      const session = await getSessionFromCtx(ctx);
      if (!session) return; // le module refuse lui-même une demande sans session
      const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, twoFactorEnabled: true },
      });
      const { twoFactorSatisfied } = await import("@/server/twoFactor");
      if (user && !(await twoFactorSatisfied(user, session.session.id)))
        throw new APIError("FORBIDDEN", {
          code: "TWO_FACTOR_REQUIRED",
          message: "Double authentification requise",
        });
      // RG-AUTH-13 : la clé porte le nom de l'appareil de son ajout, lu par le serveur, jamais un nom envoyé par la page
      if (ctx.path === "/passkey/verify-registration")
        return {
          context: {
            body: {
              ...ctx.body,
              name:
                deviceLabel(
                  ctx.request?.headers.get("user-agent") ??
                    ctx.headers?.get("user-agent"),
                ) ?? "",
            },
          },
        };
    }),
    after: createAuthMiddleware(async (ctx) => {
      // RG-RGPD-07 : l'appareil où un compte de l'équipe Evoly se connecte n'est plus compté
      const signedIn = ctx.context.newSession?.user.id;
      if (
        signedIn &&
        (await db.user.count({
          where: { id: signedIn, platformRole: { not: "NONE" } },
        }))
      )
        ctx.setCookie(...internalCookie());
      // RG-AUTH-13 : un e-mail prévient de chaque clé ajoutée au compte, avec l'appareil d'où elle l'a été
      if (ctx.path !== "/passkey/verify-registration") return;
      const added: unknown = ctx.context.returned;
      if (
        !added ||
        typeof added !== "object" ||
        added instanceof Error ||
        !("userId" in added) ||
        typeof added.userId !== "string"
      )
        return;
      await notifyPasskeyChange(
        "added",
        added.userId,
        deviceLabel(
          ctx.request?.headers.get("user-agent") ??
            ctx.headers?.get("user-agent"),
        ),
      );
    }),
  },
  account: {
    accountLinking: { enabled: true, trustedProviders: ["google", "apple"] },
    // jetons fournis par Google ou Apple chiffrés avant enregistrement
    // (politique de confidentialité, section 3)
    encryptOAuthTokens: true,
  },
  // RG-AUTH-05 : limitation des tentatives, stockée en base (plusieurs instances)
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 15 * 60, max: 5 },
      "/sign-up/email": { window: 60 * 60, max: 10 },
      "/request-password-reset": { window: 60 * 60, max: 3 },
      "/send-verification-email": { window: 60 * 60, max: 3 },
      // RG-AUTH-09 : un code toutes les 30 secondes au plus côté page, 5 envois par quart d'heure côté serveur
      "/email-otp/send-verification-otp": { window: 15 * 60, max: 5 },
      "/sign-in/email-otp": { window: 15 * 60, max: 10 },
      "/one-tap/callback": { window: 60, max: 10 },
      // RG-AUTH-11 : connexion par une clé d'accès
      "/passkey/verify-authentication": { window: 15 * 60, max: 10 },
    },
  },
  plugins: [
    // US-AUTH-07, RG-AUTH-09 : connexion sans mot de passe (evoly.me/start), le code vérifie aussi l'adresse
    // le code est gardé chiffré (un code de 6 chiffres haché se retrouve en un instant) ; un renvoi redonne le même
    // code, si bien qu'une demande faite par un autre n'annule pas celui que la personne a reçu
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: "encrypted",
      resendStrategy: "reuse",
      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        if (type !== "sign-in") return;
        const asked = ctx?.request?.headers ?? ctx?.headers;
        if (
          loginCodeRequest.getStore() &&
          !(await db.user.findUnique({
            where: { email },
            select: { id: true },
          }))
        )
          return;
        // pas plus de 5 e-mails par quart d'heure vers une même adresse, d'où que viennent les demandes
        const key = createHash("sha256").update(email).digest("base64url");
        if ((await hit(`sign-in-code:${key}`, 15 * 60)) > 5) return;
        const locale = localeOfStart(asked);
        await sendEmail({
          to: email,
          ...signInCodeEmail({ code: otp, locale }),
          template: "account.sign_in_code",
          category: "TRANSACTIONAL",
          replyTo: EVOLY_REPLY_TO,
          locale,
        });
      },
    }),
    // US-AUTH-07, RG-AUTH-04 : Google One Tap sur la page du compte du parcours de création (un compte Google, vérifié
    // et relié comme par la redirection)
    oneTap(),
    // RG-AUTH-11 : clé d'accès (WebAuthn), proposée une fois après la publication sur evoly.me/start aux comptes créés
    // par un code ; une clé découvrable, pour que le navigateur la propose dans le champ de l'adresse
    passkey({
      rpName: "Evoly",
      ...passkeyRelyingParty(e),
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "preferred",
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
