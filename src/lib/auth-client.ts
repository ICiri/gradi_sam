"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

/**
 * Browser side auth client. Session state lives in the httpOnly cookie set by
 * the server, this client only reads it through /api/auth/get-session. No token
 * is ever stored in localStorage.
 *
 * Most flows in the app go through server actions (see src/app/prijava,
 * src/app/registracija, src/app/racun) so that consent and audit rows are
 * written in the same request. This client is here for components that need
 * reactive session state, for example useSession() in the header.
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? undefined,
  plugins: [inferAdditionalFields<typeof auth>()],
});

export const { useSession, signOut, getSession } = authClient;
export type ClientSession = typeof authClient.$Infer.Session;
