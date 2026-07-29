// CONTRACT: the auth workstream owns and implements this module.
// Other workstreams only import { getCurrentUser, SessionUser } from here.

import { headers } from "next/headers";

import { auth } from "@/lib/auth";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "provider" | "admin";
};

const ROLES = ["customer", "provider", "admin"] as const;

export function normalizeRole(role: unknown): SessionUser["role"] {
  return (ROLES as readonly string[]).includes(role as string)
    ? (role as SessionUser["role"])
    : "customer";
}

/**
 * Reads the better-auth session cookie and returns the signed in user.
 * Returns null when there is no session, or when the account has been soft
 * deleted (deletedAt set), which counts as logged out everywhere in the app.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
  } catch (error) {
    console.error("[session] getSession nije uspio", error);
    return null;
  }

  const user = session?.user;
  if (!user) return null;
  if (user.deletedAt) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: normalizeRole(user.role),
  };
}

/**
 * Same as getCurrentUser but also exposes profile fields the account page
 * needs. Kept separate so the shared contract above stays narrow.
 */
export async function getCurrentUserProfile(): Promise<
  | (SessionUser & {
      emailVerified: boolean;
      phone: string | null;
      address: string | null;
      createdAt: Date | null;
    })
  | null
> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
  } catch (error) {
    console.error("[session] getSession nije uspio", error);
    return null;
  }

  const user = session?.user;
  if (!user) return null;
  if (user.deletedAt) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: normalizeRole(user.role),
    emailVerified: Boolean(user.emailVerified),
    phone: user.phone ?? null,
    address: user.address ?? null,
    createdAt: user.createdAt ? new Date(user.createdAt) : null,
  };
}
