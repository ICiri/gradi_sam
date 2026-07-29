import { and, eq, gt, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  account,
  auditLogs,
  privacyRequests,
  providers,
  reservations,
  session,
  user,
  userConsents,
  verification,
} from "@/db/schema";

export type AnonymizeResult = {
  userId: string;
  outcome: "anonymized" | "skipped_active_reservations";
};

export type AnonymizeOptions = {
  /**
   * Days between soft delete (user.deletedAt) and anonymization. The grace
   * window exists so mistaken deletions can be reversed and so open disputes
   * can be resolved while the account is already deactivated.
   */
  graceDays?: number;
  now?: Date;
};

/**
 * Right-to-erasure processor. Finds soft-deleted users whose grace period has
 * expired and anonymizes them in place:
 *
 * - user row: name/email replaced with neutral placeholders, phone/address/
 *   image cleared, anonymizedAt stamped (email keeps a unique per-user value
 *   because of the unique index)
 * - credentials wiped: sessions, accounts (password hash), verifications
 * - consent history KEPT as legal record, but ip addresses cleared
 * - audit logs KEPT, but ip/user agent cleared for this actor
 * - provider profile: oib and description cleared
 * - reservations KEPT (business/tax record) under the pseudonymous user id
 * - matching erasure privacy_requests marked completed
 *
 * Users with reservations that are still active (hold/pending/confirmed and
 * not yet finished) are skipped and reported; they are retried on the next
 * run after the reservation ends.
 */
export async function anonymizeEligibleUsers(
  db: Db,
  { graceDays = 30, now = new Date() }: AnonymizeOptions = {},
): Promise<AnonymizeResult[]> {
  const cutoff = new Date(now.getTime() - graceDays * 24 * 60 * 60 * 1000);

  const candidates = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(
      and(
        isNotNull(user.deletedAt),
        isNull(user.anonymizedAt),
        lte(user.deletedAt, cutoff),
      ),
    );

  const results: AnonymizeResult[] = [];

  for (const candidate of candidates) {
    const active = await db
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.customerId, candidate.id),
          inArray(reservations.status, ["hold", "pending", "confirmed"]),
          gt(reservations.endAt, now),
        ),
      )
      .limit(1);

    if (active.length > 0) {
      results.push({
        userId: candidate.id,
        outcome: "skipped_active_reservations",
      });
      continue;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(user)
        .set({
          name: "Obrisani korisnik",
          email: `anonimiziran+${candidate.id}@rentbuild.invalid`,
          phone: null,
          address: null,
          image: null,
          anonymizedAt: now,
          updatedAt: now,
        })
        .where(eq(user.id, candidate.id));

      await tx.delete(session).where(eq(session.userId, candidate.id));
      await tx.delete(account).where(eq(account.userId, candidate.id));
      await tx
        .delete(verification)
        .where(eq(verification.identifier, candidate.email));

      await tx
        .update(userConsents)
        .set({ ipAddress: null })
        .where(eq(userConsents.userId, candidate.id));

      await tx
        .update(auditLogs)
        .set({ ipAddress: null, userAgent: null })
        .where(eq(auditLogs.actorUserId, candidate.id));

      await tx
        .update(providers)
        .set({ oib: null, description: null })
        .where(eq(providers.userId, candidate.id));

      await tx
        .update(privacyRequests)
        .set({ status: "completed", resolvedAt: now })
        .where(
          and(
            eq(privacyRequests.userId, candidate.id),
            eq(privacyRequests.requestType, "erasure"),
            inArray(privacyRequests.status, ["pending", "in_progress"]),
          ),
        );

      await tx.insert(auditLogs).values({
        actorUserId: null,
        eventType: "user.anonymized",
        entityType: "user",
        entityId: candidate.id,
        meta: sql`${JSON.stringify({ graceDays })}::jsonb`,
      });
    });

    results.push({ userId: candidate.id, outcome: "anonymized" });
  }

  return results;
}
