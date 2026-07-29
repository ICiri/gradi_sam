"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";

import { ACCOUNT_DEACTIVATED_CODE, auth } from "@/lib/auth";
import { loginSchema } from "@/lib/auth-schemas";
import { clientIpFromHeaders, sanitizeRedirect } from "@/lib/auth-utils";
import { requestContextFromHeaders, writeAuditLog } from "@/lib/audit";
import {
  AUTH_ACTION_LIMITS,
  consumeRateLimit,
  rateLimitMessageHr,
} from "@/lib/rate-limit";

export type LoginResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string; unverifiedEmail?: string };

export async function loginAction(input: unknown): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Unesite e-poštu i lozinku." };
  }
  const { email, password } = parsed.data;
  const redirectTo = sanitizeRedirect(parsed.data.redirect, "/");
  const requestHeaders = await headers();

  // Server actions bypass better-auth's own limiter, so brute force gets
  // stopped here. Limited per IP and per e-mail so one noisy client cannot lock
  // out an unrelated account.
  const ip = clientIpFromHeaders(requestHeaders) ?? "unknown";
  for (const key of [`login-ip:${ip}`, `login-email:${email.toLowerCase()}`]) {
    const limit = consumeRateLimit(key, AUTH_ACTION_LIMITS.login);
    if (!limit.allowed) {
      return { ok: false, error: rateLimitMessageHr(limit.retryAfterSeconds) };
    }
  }

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: requestHeaders,
    });
  } catch (error) {
    if (error instanceof APIError) {
      const code = (error.body as { code?: string } | undefined)?.code;

      // Soft deleted account: the session hook refuses to create a session.
      if (code === ACCOUNT_DEACTIVATED_CODE) {
        await writeAuditLog({
          actorUserId: null,
          eventType: "user.login.blocked_deactivated",
          entityType: "user",
          meta: { email },
          context: requestContextFromHeaders(requestHeaders),
        });
        return {
          ok: false,
          error:
            "Račun je deaktiviran. Ako je to greška, javite nam se na privatnost@rentbuild.local.",
        };
      }

      if (code === "EMAIL_NOT_VERIFIED") {
        return {
          ok: false,
          error:
            "E-pošta još nije potvrđena. Provjerite poruku koju smo poslali ili zatražite novu.",
          unverifiedEmail: email,
        };
      }

      if (code === "INVALID_EMAIL_OR_PASSWORD" || error.status === "UNAUTHORIZED") {
        return { ok: false, error: "E-pošta ili lozinka nisu ispravni." };
      }
    }

    console.error("[prijava] prijava nije uspjela", error);
    return {
      ok: false,
      error: "Prijava trenutno nije moguća. Pokušajte ponovno za nekoliko minuta.",
    };
  }

  return { ok: true, redirectTo };
}
