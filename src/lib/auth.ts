import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendResetPasswordEmail, sendVerificationEmail } from "@/lib/email";

/**
 * Error code returned when someone tries to sign in to a soft deleted
 * (deactivated) account. The login action maps it to a Croatian message.
 */
export const ACCOUNT_DEACTIVATED_CODE = "ACCOUNT_DEACTIVATED";

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");

export const auth = betterAuth({
  appName: "RentBuild",
  secret,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  // Extra origins allowed to call the auth endpoints (comma separated).
  // SECURITY: trustedOrigins also whitelists redirectTo/callbackURL targets,
  // so pin exact hosts on shared domains; a *.trycloudflare.com wildcard
  // would let any tunnel on the internet receive reset tokens. Wildcards are
  // acceptable only on domains we own, e.g. https://*.rentbuild.hr.
  trustedOrigins:
    process.env.EXTRA_TRUSTED_ORIGINS?.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean) ?? [],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    // Sessions of the affected user are dropped when the password is reset.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendResetPasswordEmail({ to: user.email, name: user.name, url });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail({ to: user.email, name: user.name, url });
    },
  },
  user: {
    additionalFields: {
      /**
       * SECURITY: role is never accepted from a client payload (input: false).
       * Registration flows set it server side: the customer form leaves the
       * default "customer", the provider form updates the row to "provider".
       * Nobody can sign up as "admin".
       */
      role: {
        type: "string",
        required: false,
        input: false,
        defaultValue: "customer",
        returned: true,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
      address: {
        type: "string",
        required: false,
        input: true,
      },
      /**
       * Soft delete marker. Read only for clients; getCurrentUser() treats a
       * user with deletedAt set as logged out.
       */
      deletedAt: {
        type: "date",
        required: false,
        input: false,
        returned: true,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  /**
   * Rate limiting for the /api/auth/* HTTP endpoints. Keyed by client IP plus
   * path, in memory storage (single process, fine until we scale out).
   *
   * NOTE: this only covers requests that go through auth.handler. Our own forms
   * call auth.api.* from server actions, which bypass the handler, so those are
   * limited separately in src/lib/rate-limit.ts.
   */
  rateLimit: {
    enabled: true,
    storage: "memory",
    // Global fallback for everything not listed below.
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 300, max: 6 },
      "/request-password-reset": { window: 300, max: 4 },
      // Legacy alias kept in better-auth, limited the same way.
      "/forget-password": { window: 300, max: 4 },
      "/reset-password": { window: 300, max: 6 },
      "/send-verification-email": { window: 300, max: 4 },
      "/change-password": { window: 300, max: 6 },
      "/change-email": { window: 300, max: 4 },
      "/delete-user": { window: 300, max: 4 },
      // Reading the session happens on nearly every page render.
      "/get-session": { window: 60, max: 240 },
    },
  },
  advanced: {
    cookiePrefix: "rentbuild",
    // httpOnly + sameSite lax + path "/" are the better-auth defaults for the
    // session cookie; secure is switched on automatically over https. No token
    // ever touches localStorage.
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const rows = await db
            .select({ deletedAt: schema.user.deletedAt })
            .from(schema.user)
            .where(eq(schema.user.id, session.userId))
            .limit(1);
          if (rows[0]?.deletedAt) {
            throw new APIError("FORBIDDEN", {
              code: ACCOUNT_DEACTIVATED_CODE,
              message: "Račun je deaktiviran",
            });
          }
        },
      },
    },
  },
  // nextCookies has to stay last so it can forward Set-Cookie into next/headers.
  plugins: [nextCookies()],
});

export type Auth = typeof auth;
