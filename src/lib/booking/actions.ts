"use server";

/**
 * Server actions for the booking flow. Every failure mode is returned as data
 * (never thrown) so the client panel can show Croatian copy inline instead of
 * blowing up an error boundary.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, reservations } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";
import { CANCELLABLE_STATUSES } from "./availability";
import { notifyReservationCreated } from "./notifications";
import { QuoteError } from "./price";
import {
  BookingConflictError,
  BookingRuleError,
  BookingUnavailableError,
  createReservationTx,
} from "./reserve";
import type {
  CancelReservationResult,
  CreateReservationInput,
  CreateReservationResult,
} from "./types";

const createInputSchema = z.object({
  equipmentId: z.string().min(1).max(128),
  slug: z.string().min(1).max(200),
  startAt: z.iso.datetime({ offset: true }),
  endAt: z.iso.datetime({ offset: true }),
  note: z.string().max(500).optional(),
});

const idSchema = z.string().min(1).max(128);

function loginRedirect(target: string): string {
  return `/prijava?redirect=${target}`;
}

export async function createReservation(
  formInput: CreateReservationInput,
): Promise<CreateReservationResult> {
  const parsed = createInputSchema.safeParse(formInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: "validation",
      message: "Podaci o terminu nisu ispravni. Osvježi stranicu i pokušaj ponovno.",
    };
  }
  const input = parsed.data;

  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: "auth",
      redirectTo: loginRedirect(`/oprema/${encodeURIComponent(input.slug)}%23rezervacija`),
    };
  }

  try {
    const created = await createReservationTx(db, {
      equipmentId: input.equipmentId,
      customerId: user.id,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      note: input.note ?? null,
    });

    // The transaction has committed. A mail problem must never undo a booking,
    // so this is fire and forget with its own error logging.
    notifyReservationCreated(created.id);

    revalidatePath("/moje-rezervacije");
    revalidatePath(`/oprema/${input.slug}`);

    return { ok: true, reservationId: created.id };
  } catch (error) {
    if (error instanceof BookingConflictError) {
      // Carries its own message so a buffer conflict can explain itself.
      return { ok: false, error: "conflict", message: error.message };
    }
    if (error instanceof BookingRuleError) {
      return { ok: false, error: "rules", message: error.message };
    }
    if (error instanceof BookingUnavailableError) {
      return { ok: false, error: "unavailable", message: error.message };
    }
    if (error instanceof QuoteError) {
      return { ok: false, error: "validation", message: error.message };
    }
    console.error("createReservation failed", error);
    return {
      ok: false,
      error: "server",
      message: "Došlo je do greške pri rezervaciji. Pokušaj ponovno.",
    };
  }
}

export async function cancelReservation(id: string): Promise<CancelReservationResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    return { ok: false, error: "not_found", message: "Rezervacija nije pronađena." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "auth", redirectTo: loginRedirect("/moje-rezervacije") };
  }

  try {
    const outcome = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          id: reservations.id,
          customerId: reservations.customerId,
          status: reservations.status,
          startAt: reservations.startAt,
        })
        .from(reservations)
        .where(eq(reservations.id, parsedId.data))
        .limit(1);

      if (!row) return { kind: "not_found" as const };
      if (row.customerId !== user.id) return { kind: "forbidden" as const };
      if (!CANCELLABLE_STATUSES.includes(row.status as "pending" | "confirmed")) {
        return { kind: "not_cancellable" as const };
      }

      // Only future rentals may be cancelled by the customer. The comparison
      // runs in the database so the clock is the same one the constraint uses.
      const cancelled = await tx
        .update(reservations)
        .set({ status: "cancelled", cancelledAt: sql`now()`, updatedAt: sql`now()` })
        .where(
          and(
            eq(reservations.id, row.id),
            eq(reservations.customerId, user.id),
            inArray(reservations.status, [...CANCELLABLE_STATUSES]),
            sql`${reservations.startAt} > now()`,
          ),
        )
        .returning({ id: reservations.id });

      if (cancelled.length === 0) return { kind: "too_late" as const };

      await tx.insert(auditLogs).values({
        actorUserId: user.id,
        eventType: "reservation.cancelled",
        entityType: "reservation",
        entityId: row.id,
        meta: { by: "customer", previousStatus: row.status },
      });

      return { kind: "ok" as const };
    });

    switch (outcome.kind) {
      case "ok":
        revalidatePath("/moje-rezervacije");
        return { ok: true };
      case "not_found":
        return { ok: false, error: "not_found", message: "Rezervacija nije pronađena." };
      case "forbidden":
        return {
          ok: false,
          error: "forbidden",
          message: "Ova rezervacija ne pripada tvojem računu.",
        };
      case "not_cancellable":
        return {
          ok: false,
          error: "too_late",
          message: "Ovu rezervaciju više nije moguće otkazati.",
        };
      default:
        return {
          ok: false,
          error: "too_late",
          message: "Rezervacija je već počela ili je otkazana, pa je ne možemo otkazati.",
        };
    }
  } catch (error) {
    console.error("cancelReservation failed", error);
    return {
      ok: false,
      error: "server",
      message: "Došlo je do greške pri otkazivanju. Pokušaj ponovno.",
    };
  }
}
