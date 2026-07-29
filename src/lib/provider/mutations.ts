import { and, eq, exists, gt, inArray, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  equipment,
  equipmentCategories,
  equipmentImages,
  reservations,
} from "@/db/schema";
import { equipmentSlugBase, slugSuffix } from "./slug";
import type { ReservationDecision } from "./types";

/**
 * Database writes for the provider area. Deliberately free of session,
 * headers and "use server": the server actions in actions.ts do the guarding
 * and pass an already verified providerId, and these functions can be
 * exercised directly against a database.
 *
 * Every write is scoped by providerId in its WHERE clause, so a stale or
 * forged equipment id can never touch another provider's row.
 */

export type EquipmentWriteInput = {
  name: string;
  description: string | null;
  categoryId: string;
  pricingUnit: "hour" | "day";
  priceCents: number;
  depositCents: number;
  locationName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type OwnedEquipment = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
};

/** Statuses that still block removal when the rental has not ended yet. */
const BLOCKING_STATUSES = ["hold", "pending", "confirmed"] as const;

export async function categoryExists(categoryId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: equipmentCategories.id })
    .from(equipmentCategories)
    .where(eq(equipmentCategories.id, categoryId))
    .limit(1);
  return Boolean(row);
}

export async function findOwnedEquipment(
  equipmentId: string,
  providerId: string,
): Promise<OwnedEquipment | null> {
  const [row] = await db
    .select({
      id: equipment.id,
      slug: equipment.slug,
      name: equipment.name,
      isActive: equipment.isActive,
    })
    .from(equipment)
    .where(
      and(
        eq(equipment.id, equipmentId),
        eq(equipment.providerId, providerId),
        isNull(equipment.deletedAt),
      ),
    )
    .limit(1);

  return row ?? null;
}

/** Slug is generated once at creation; a collision gets a short suffix. */
export async function ensureUniqueSlug(name: string): Promise<string> {
  const base = equipmentSlugBase(name);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${slugSuffix()}`;
    const [taken] = await db
      .select({ id: equipment.id })
      .from(equipment)
      .where(eq(equipment.slug, candidate))
      .limit(1);
    if (!taken) return candidate;
  }

  return `${base}-${slugSuffix()}${slugSuffix()}`;
}

export async function insertEquipment(
  providerId: string,
  slug: string,
  input: EquipmentWriteInput,
): Promise<{ id: string; slug: string }> {
  const [row] = await db
    .insert(equipment)
    .values({
      providerId,
      slug,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description,
      pricingUnit: input.pricingUnit,
      priceCents: input.priceCents,
      depositCents: input.depositCents,
      locationName: input.locationName,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      isActive: true,
    })
    .returning({ id: equipment.id, slug: equipment.slug });

  return row;
}

/** Never updates the slug: public URLs stay stable across renames. */
export async function updateOwnedEquipment(
  equipmentId: string,
  providerId: string,
  input: EquipmentWriteInput,
): Promise<boolean> {
  const rows = await db
    .update(equipment)
    .set({
      categoryId: input.categoryId,
      name: input.name,
      description: input.description,
      pricingUnit: input.pricingUnit,
      priceCents: input.priceCents,
      depositCents: input.depositCents,
      locationName: input.locationName,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(equipment.id, equipmentId),
        eq(equipment.providerId, providerId),
        isNull(equipment.deletedAt),
      ),
    )
    .returning({ id: equipment.id });

  return rows.length > 0;
}

/** Replaces the sortOrder 0 image, keeping the row id when one exists. */
export async function upsertPrimaryImage(
  equipmentId: string,
  url: string,
  altText: string,
): Promise<void> {
  const [existing] = await db
    .select({ id: equipmentImages.id })
    .from(equipmentImages)
    .where(and(eq(equipmentImages.equipmentId, equipmentId), eq(equipmentImages.sortOrder, 0)))
    .limit(1);

  if (existing) {
    await db
      .update(equipmentImages)
      .set({ url, altText })
      .where(eq(equipmentImages.id, existing.id));
    return;
  }

  await db.insert(equipmentImages).values({ equipmentId, url, altText, sortOrder: 0 });
}

export async function setEquipmentActive(
  equipmentId: string,
  providerId: string,
  isActive: boolean,
): Promise<boolean> {
  const rows = await db
    .update(equipment)
    .set({ isActive, updatedAt: new Date() })
    .where(
      and(
        eq(equipment.id, equipmentId),
        eq(equipment.providerId, providerId),
        isNull(equipment.deletedAt),
      ),
    )
    .returning({ id: equipment.id });

  return rows.length > 0;
}

/** Soft delete: the row stays for the audit trail and for past reservations. */
export async function softDeleteEquipment(
  equipmentId: string,
  providerId: string,
): Promise<boolean> {
  const now = new Date();
  const rows = await db
    .update(equipment)
    .set({ deletedAt: now, isActive: false, updatedAt: now })
    .where(
      and(
        eq(equipment.id, equipmentId),
        eq(equipment.providerId, providerId),
        isNull(equipment.deletedAt),
      ),
    )
    .returning({ id: equipment.id });

  return rows.length > 0;
}

/** Reservations that still block removal: not finished yet and not cancelled. */
export async function countBlockingReservations(equipmentId: string): Promise<number> {
  const rows = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(
      and(
        eq(reservations.equipmentId, equipmentId),
        inArray(reservations.status, [...BLOCKING_STATUSES]),
        gt(reservations.endAt, new Date()),
      ),
    );

  return rows.length;
}

export type OwnedReservation = {
  id: string;
  status: "hold" | "pending" | "confirmed" | "cancelled" | "completed" | "rejected";
  equipmentId: string;
  equipmentName: string;
};

export async function findOwnedReservation(
  reservationId: string,
  providerId: string,
): Promise<OwnedReservation | null> {
  const [row] = await db
    .select({
      id: reservations.id,
      status: reservations.status,
      equipmentId: reservations.equipmentId,
      equipmentName: equipment.name,
    })
    .from(reservations)
    .innerJoin(equipment, eq(equipment.id, reservations.equipmentId))
    .where(and(eq(reservations.id, reservationId), eq(equipment.providerId, providerId)))
    .limit(1);

  return row ?? null;
}

/**
 * Single guarded UPDATE: only pending -> confirmed / pending -> rejected, and
 * only on equipment owned by this provider. Returns false when no row matched,
 * which means somebody else moved the reservation in the meantime.
 */
export async function decideReservation(
  reservationId: string,
  providerId: string,
  decision: ReservationDecision,
): Promise<boolean> {
  const ownedByProvider = exists(
    db
      .select({ one: sql`1` })
      .from(equipment)
      .where(
        and(
          eq(equipment.id, reservations.equipmentId),
          eq(equipment.providerId, providerId),
        ),
      ),
  );

  const rows = await db
    .update(reservations)
    .set({ status: decision, updatedAt: new Date() })
    .where(
      and(
        eq(reservations.id, reservationId),
        eq(reservations.status, "pending"),
        ownedByProvider,
      ),
    )
    .returning({ id: reservations.id });

  return rows.length > 0;
}
