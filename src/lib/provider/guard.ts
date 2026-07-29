import { eq } from "drizzle-orm";

import { db } from "@/db";
import { providers } from "@/db/schema";
import { getCurrentUser, type SessionUser } from "@/lib/session";

/**
 * Access resolution for the provider area. Every page and every server action
 * goes through here: the session decides the role, and the providers row is
 * always looked up by userId (never taken from the client).
 */

export type ProviderRow = {
  id: string;
  companyName: string;
  pickupAddress: string | null;
};

export type ProviderAccess =
  | { state: "anonymous"; loginHref: string }
  | { state: "not_provider"; user: SessionUser }
  | { state: "missing_provider"; user: SessionUser }
  | { state: "ok"; user: SessionUser; provider: ProviderRow };

async function findProviderByUserId(userId: string): Promise<ProviderRow | null> {
  const [row] = await db
    .select({
      id: providers.id,
      companyName: providers.companyName,
      pickupAddress: providers.pickupAddress,
    })
    .from(providers)
    .where(eq(providers.userId, userId))
    .limit(1);

  return row ?? null;
}

/** For pages: the caller decides what to render (or redirect) per state. */
export async function resolveProviderAccess(currentPath: string): Promise<ProviderAccess> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      state: "anonymous",
      loginHref: `/prijava?redirect=${encodeURIComponent(currentPath)}`,
    };
  }
  if (user.role !== "provider") return { state: "not_provider", user };

  const provider = await findProviderByUserId(user.id);
  if (!provider) return { state: "missing_provider", user };

  return { state: "ok", user, provider };
}

/**
 * For server actions: no redirect throwing, just a machine readable outcome
 * the client component can show inline.
 */
export async function requireProviderForAction(): Promise<
  { ok: true; user: SessionUser; provider: ProviderRow } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Prijava je istekla. Osvježi stranicu i prijavi se ponovno." };
  }
  if (user.role !== "provider") {
    return { ok: false, error: "Ova radnja je dostupna samo najmodavcima." };
  }

  const provider = await findProviderByUserId(user.id);
  if (!provider) {
    return {
      ok: false,
      error: "Tvoj račun još nema profil najmodavca. Obrati se podršci.",
    };
  }

  return { ok: true, user, provider };
}
