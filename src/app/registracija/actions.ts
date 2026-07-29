"use server";

import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { APIError } from "better-auth/api";

import { db } from "@/db";
import { providers, user as userTable, userConsents } from "@/db/schema";
import { auth } from "@/lib/auth";
import {
  customerRegistrationSchema,
  providerRegistrationSchema,
} from "@/lib/auth-schemas";
import { clientIpFromHeaders } from "@/lib/auth-utils";
import { requestContextFromHeaders, writeAuditLog } from "@/lib/audit";
import { buildConsentRows, type ConsentChoices } from "@/lib/consents";
import {
  AUTH_ACTION_LIMITS,
  consumeRateLimit,
  rateLimitMessageHr,
} from "@/lib/rate-limit";

/**
 * Registration orchestration. One server action per flow so the role is set
 * on the server (never from the client payload), and so consents plus the
 * audit row are written in the same request as the sign up.
 */

export type RegistrationResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

/** Where the link in the verification e-mail lands. */
const VERIFY_CALLBACK_URL = "/potvrda-emaila";

function verifyScreen(email: string): string {
  return `/registracija/provjeri-email?email=${encodeURIComponent(email)}`;
}

function messageFromApiError(error: unknown): string {
  if (error instanceof APIError) {
    const code = (error.body as { code?: string } | undefined)?.code;
    if (code === "PASSWORD_TOO_SHORT") {
      return "Lozinka mora imati najmanje 8 znakova.";
    }
    if (code === "USER_ALREADY_EXISTS" || code === "USER_EMAIL_ALREADY_EXISTS") {
      // Should not happen (sign up is enumeration safe) but stays honest.
      return "Račun s ovom e-poštom već postoji. Pokušajte prijavu ili promjenu lozinke.";
    }
    if (code === "INVALID_EMAIL") return "Unesi ispravnu e-poštu.";
  }
  console.error("[registracija] sign up nije uspio", error);
  return "Registracija trenutno nije moguća. Pokušajte ponovno za nekoliko minuta.";
}

type SignUpOutcome =
  | { created: true; userId: string }
  | { created: false }
  | { failed: string };

/** Server actions bypass better-auth's own limiter, so cap signups here. */
function signUpRateLimit(requestHeaders: Headers): string | null {
  const ip = clientIpFromHeaders(requestHeaders) ?? "unknown";
  const limit = consumeRateLimit(`sign-up:${ip}`, AUTH_ACTION_LIMITS.signUp);
  return limit.allowed ? null : rateLimitMessageHr(limit.retryAfterSeconds);
}

/**
 * Creates the auth user. better-auth answers duplicate e-mails with a
 * synthetic user (no database row) so registration cannot be used to probe
 * which addresses exist. We detect that by checking whether the row is really
 * there and, if not, skip every follow up write while still showing the
 * neutral "check your e-mail" screen.
 */
async function createAuthUser(input: {
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  requestHeaders: Headers;
}): Promise<SignUpOutcome> {
  let signedUpId: string;
  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: input.name,
        email: input.email,
        password: input.password,
        phone: input.phone,
        address: input.address,
        callbackURL: VERIFY_CALLBACK_URL,
      },
      headers: input.requestHeaders,
    });
    signedUpId = result.user.id;
  } catch (error) {
    return { failed: messageFromApiError(error) };
  }

  const rows = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(eq(userTable.id, signedUpId))
    .limit(1);

  if (!rows[0]) return { created: false };
  return { created: true, userId: rows[0].id };
}

export async function registerCustomerAction(
  input: unknown,
): Promise<RegistrationResult> {
  const parsed = customerRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Provjerite unesene podatke i pokušajte ponovno." };
  }
  const values = parsed.data;
  const requestHeaders = await headers();
  const context = requestContextFromHeaders(requestHeaders);

  const throttled = signUpRateLimit(requestHeaders);
  if (throttled) return { ok: false, error: throttled };

  const outcome = await createAuthUser({
    name: values.name,
    email: values.email,
    password: values.password,
    phone: values.phone,
    address: values.address,
    requestHeaders,
  });
  if ("failed" in outcome) return { ok: false, error: outcome.failed };
  if (!outcome.created) return { ok: true, redirectTo: verifyScreen(values.email) };

  // Role stays "customer", the column default. Nothing from the form touches it.
  try {
    await db
      .insert(userConsents)
      .values(
        buildConsentRows(values.consents as ConsentChoices, {
          userId: outcome.userId,
          ipAddress: context.ipAddress,
        }),
      );
  } catch (error) {
    console.error("[registracija] zapis privola nije uspio", error);
    return {
      ok: false,
      error:
        "Račun je otvoren, ali privole nisu zapisane. Provjerite ih na stranici Moj račun nakon prijave.",
    };
  }

  await writeAuditLog({
    actorUserId: outcome.userId,
    eventType: "user.registered",
    entityType: "user",
    entityId: outcome.userId,
    meta: { role: "customer", flow: "korisnik" },
    context,
  });

  return { ok: true, redirectTo: verifyScreen(values.email) };
}

export async function registerProviderAction(
  input: unknown,
): Promise<RegistrationResult> {
  const parsed = providerRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Provjerite unesene podatke i pokušajte ponovno." };
  }
  const values = parsed.data;
  const requestHeaders = await headers();
  const context = requestContextFromHeaders(requestHeaders);

  const throttled = signUpRateLimit(requestHeaders);
  if (throttled) return { ok: false, error: throttled };

  const outcome = await createAuthUser({
    name: values.name,
    email: values.email,
    password: values.password,
    phone: values.phone,
    address: values.address,
    requestHeaders,
  });
  if ("failed" in outcome) return { ok: false, error: outcome.failed };
  if (!outcome.created) return { ok: true, redirectTo: verifyScreen(values.email) };

  const userId = outcome.userId;

  try {
    await db.transaction(async (tx) => {
      // Role is set here, on the server, after the account exists.
      await tx
        .update(userTable)
        .set({ role: "provider", updatedAt: new Date() })
        .where(eq(userTable.id, userId));

      await tx.insert(providers).values({
        userId,
        companyName: values.companyName,
        oib: values.oib,
        description: values.description,
        pickupAddress: values.pickupAddress,
      });

      await tx.insert(userConsents).values(
        buildConsentRows(values.consents as ConsentChoices, {
          userId,
          ipAddress: context.ipAddress,
        }),
      );
    });
  } catch (error) {
    console.error("[registracija] profil najmodavca nije zapisan", error);
    return {
      ok: false,
      error:
        "Račun je otvoren, ali podaci o najmodavcu nisu zapisani. Prijavite se i javite nam se, dovršit ćemo profil.",
    };
  }

  await writeAuditLog({
    actorUserId: userId,
    eventType: "user.registered",
    entityType: "user",
    entityId: userId,
    meta: { role: "provider", flow: "najmodavac", companyName: values.companyName },
    context,
  });

  return { ok: true, redirectTo: verifyScreen(values.email) };
}

/** Resend the verification e-mail from the "check your inbox" screen. */
export async function resendVerificationAction(
  email: unknown,
): Promise<{ ok: boolean; message: string }> {
  if (typeof email !== "string" || email.trim().length === 0) {
    return { ok: false, message: "Unesite e-poštu s kojom ste se registrirali." };
  }
  const requestHeaders = await headers();
  const ip = clientIpFromHeaders(requestHeaders) ?? "unknown";
  const limit = consumeRateLimit(
    `verification-resend:${ip}`,
    AUTH_ACTION_LIMITS.verificationResend,
  );
  if (!limit.allowed) {
    return { ok: false, message: rateLimitMessageHr(limit.retryAfterSeconds) };
  }

  try {
    await auth.api.sendVerificationEmail({
      body: { email: email.trim().toLowerCase(), callbackURL: VERIFY_CALLBACK_URL },
      headers: requestHeaders,
    });
  } catch (error) {
    console.error("[registracija] ponovno slanje potvrde nije uspjelo", error);
    return {
      ok: false,
      message: "Slanje trenutno nije moguće. Pokušajte ponovno za nekoliko minuta.",
    };
  }
  return {
    ok: true,
    message: "Poslali smo novu poruku za potvrdu, provjerite e-poštu.",
  };
}
