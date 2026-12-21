import "server-only";
import { toLocale } from "@evoly/i18n";
import type { Locale } from "@evoly/i18n";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { env } from "./env";
import { withSocialLocale } from "./socialLocale";
import { captureFunnelEvent } from "@/server/productAnalytics";
import { trustedOriginsFor } from "./authOrigins";
import { hashPassword, verifyPassword } from "./password";
import { sendEmail } from "@/server/email/send";
import { resetPasswordEmail, verifyEmailEmail } from "@/server/email/templates";

const e = env();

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

export const auth = betterAuth({
  baseURL: e.BETTER_AUTH_URL,
  secret: e.BETTER_AUTH_SECRET,
  // connexion avec Apple : son retour arrive par un formulaire envoyé depuis appleid.apple.com
  trustedOrigins: trustedOriginsFor(e),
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
      await sendEmail({
        to: user.email,
        ...resetPasswordEmail({ url, locale: localeOf(user) }),
        template: "account.reset_password",
        category: "TRANSACTIONAL",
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
      await sendEmail({
        to: user.email,
        ...verifyEmailEmail({ url, locale: localeOf(user) }),
        template: "account.verify_email",
        category: "TRANSACTIONAL",
      });
    },
  },
  socialProviders,
  databaseHooks: {
    user: {
      create: {
        // inscription par Google ou Apple : la langue de l'interface, pas le
        // français par défaut (e-mails dans la langue de l'organisateur)
        before: async (user, ctx) => ({ data: withSocialLocale(user, ctx) }),
        // parcours (docs/TRACKING.md) : inscription par e-mail, Google ou Apple ; l'adresse d'un compte Google ou
        // Apple est déjà vérifiée
        after: async (user, ctx) => {
          const method = ctx?.path?.startsWith("/callback")
            ? ctx.path.split("/")[2] || "social"
            : "email";
          captureFunnelEvent("sign_up", user.id, { method });
          if (user.emailVerified)
            captureFunnelEvent("email_verified", user.id, { method });
        },
      },
    },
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
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
