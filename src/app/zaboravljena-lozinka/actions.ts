"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";

import { auth } from "@/lib/auth";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/auth-schemas";
import { clientIpFromHeaders } from "@/lib/auth-utils";
import {
  AUTH_ACTION_LIMITS,
  consumeRateLimit,
  rateLimitMessageHr,
} from "@/lib/rate-limit";

export type ForgotPasswordResult = { ok: boolean; message: string };

/** Where the link in the reset e-mail sends the user. */
const RESET_REDIRECT_TO = "/zaboravljena-lozinka/nova";

/**
 * Always answers the same way, whether the address exists or not, so the form
 * cannot be used to check which e-mails are registered.
 */
export async function requestPasswordResetAction(
  input: unknown,
): Promise<ForgotPasswordResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Unesi ispravnu e-poštu." };
  }

  const requestHeaders = await headers();
  const ip = clientIpFromHeaders(requestHeaders) ?? "unknown";
  const limit = consumeRateLimit(
    `password-reset:${ip}`,
    AUTH_ACTION_LIMITS.passwordResetRequest,
  );
  if (!limit.allowed) {
    return { ok: false, message: rateLimitMessageHr(limit.retryAfterSeconds) };
  }

  try {
    await auth.api.requestPasswordReset({
      body: { email: parsed.data.email, redirectTo: RESET_REDIRECT_TO },
      headers: requestHeaders,
    });
  } catch (error) {
    console.error("[lozinka] zahtjev za promjenu nije uspio", error);
  }

  return {
    ok: true,
    message:
      "Ako postoji račun s tom e-poštom, poslali smo poruku s linkom za novu lozinku. Link vrijedi 60 minuta.",
  };
}

export type ResetPasswordResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

export async function resetPasswordAction(
  input: unknown,
): Promise<ResetPasswordResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message;
    return { ok: false, error: first ?? "Provjerite unesenu lozinku." };
  }

  try {
    await auth.api.resetPassword({
      body: { newPassword: parsed.data.password, token: parsed.data.token },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      const code = (error.body as { code?: string } | undefined)?.code;
      if (code === "INVALID_TOKEN") {
        return {
          ok: false,
          error:
            "Link za promjenu lozinke nije više valjan. Zatražite novi na stranici Zaboravljena lozinka.",
        };
      }
      if (code === "PASSWORD_TOO_SHORT") {
        return { ok: false, error: "Lozinka mora imati najmanje 8 znakova." };
      }
    }
    console.error("[lozinka] promjena nije uspjela", error);
    return {
      ok: false,
      error: "Promjena lozinke trenutno nije moguća. Pokušajte ponovno kasnije.",
    };
  }

  return { ok: true, redirectTo: "/prijava?lozinka=promijenjena" };
}
