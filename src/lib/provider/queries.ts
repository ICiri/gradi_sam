import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";

import { db } from "@/db";
import {
  equipment,
  equipmentCategories,
  equipmentImages,
  reservations,
  user as userTable,
} from "@/db/schema";

/**
 * Reads for the provider area. Every query is scoped by providerId.
 */

export type ProviderEquipmentRow = {
  id: string;
  name: string;
  slug: string;
  categoryName: string;
  pricingUnit: "hour" | "day";
  priceCents: number;
  depositCents: number;
  locationName: string | null;
  isActive: boolean;
  imageUrl: string | null;
  imageAlt: string | null;
  /** Confirmed rentals that have not started yet. */
  upcomingConfirmed: number;
  /** Unfinished hold/pending/confirmed rentals, which block removal. */
  blockingReservations: number;
};

export type ProviderEquipmentDraft = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string;
  pricingUnit: "hour" | "day";
  priceCents: number;
  depositCents: number;
  locationName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  imageUrl: string | null;
};

export type ProviderRequestRow = {
  id: string;
  status: "hold" | "pending" | "confirmed" | "cancelled" | "completed" | "rejected";
  startAt: Date;
  endAt: Date;
  createdAt: Date;
  pricingUnitSnapshot: "hour" | "day";
  quantity: number;
  totalCents: number;
  depositCentsSnapshot: number;
  note: string | null;
  equipmentName: string;
  equipmentSlug: string;
  /** Data minimization: the name is the only customer field the provider sees. */
  customerName: string;
};

export async function listProviderEquipment(
  providerId: string,
): Promise<ProviderEquipmentRow[]> {
  const rows = await db
    .select({
      id: equipment.id,
      name: equipment.name,
      slug: equipment.slug,
      categoryName: equipmentCategories.name,
      pricingUnit: equipment.pricingUnit,
      priceCents: equipment.priceCents,
      depositCents: equipment.depositCents,
      locationName: equipment.locationName,
      isActive: equipment.isActive,
    })
    .from(equipment)
    .innerJoin(equipmentCategories, eq(equipmentCategories.id, equipment.categoryId))
    .where(and(eq(equipment.providerId, providerId), isNull(equipment.deletedAt)))
    .orderBy(desc(equipment.createdAt), asc(equipment.name));

  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.id);

  const images = await db
    .select({
      equipmentId: equipmentImages.equipmentId,
      url: equipmentImages.url,
      altText: equipmentImages.altText,
    })
    .from(equipmentImages)
    .where(inArray(equipmentImages.equipmentId, ids))
    .orderBy(asc(equipmentImages.sortOrder), asc(equipmentImages.id));

  const firstImage = new Map<string, { url: string; altText: string | null }>();
  for (const image of images) {
    if (!firstImage.has(image.equipmentId)) firstImage.set(image.equipmentId, image);
  }

  const now = new Date();
  const openReservations = await db
    .select({
      equipmentId: reservations.equipmentId,
      status: reservations.status,
      startAt: reservations.startAt,
    })
    .from(reservations)
    .where(
      and(
        inArray(reservations.equipmentId, ids),
        inArray(reservations.status, ["hold", "pending", "confirmed"]),
        gt(reservations.endAt, now),
      ),
    );

  const blocking = new Map<string, number>();
  const upcoming = new Map<string, number>();
  for (const row of openReservations) {
    blocking.set(row.equipmentId, (blocking.get(row.equipmentId) ?? 0) + 1);
    if (row.status === "confirmed" && row.startAt.getTime() > now.getTime()) {
      upcoming.set(row.equipmentId, (upcoming.get(row.equipmentId) ?? 0) + 1);
    }
  }

  return rows.map((row) => {
    const image = firstImage.get(row.id);
    return {
      ...row,
      imageUrl: image?.url ?? null,
      imageAlt: image?.altText ?? null,
      upcomingConfirmed: upcoming.get(row.id) ?? 0,
      blockingReservations: blocking.get(row.id) ?? 0,
    };
  });
}

/** Row behind the edit form. Returns null when it is not this provider's. */
export async function getProviderEquipmentDraft(
  equipmentId: string,
  providerId: string,
): Promise<ProviderEquipmentDraft | null> {
  const [row] = await db
    .select({
      id: equipment.id,
      name: equipment.name,
      slug: equipment.slug,
      description: equipment.description,
      categoryId: equipment.categoryId,
      pricingUnit: equipment.pricingUnit,
      priceCents: equipment.priceCents,
      depositCents: equipment.depositCents,
      locationName: equipment.locationName,
      address: equipment.address,
      latitude: equipment.latitude,
      longitude: equipment.longitude,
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

  if (!row) return null;

  const [image] = await db
    .select({ url: equipmentImages.url })
    .from(equipmentImages)
    .where(eq(equipmentImages.equipmentId, row.id))
    .orderBy(asc(equipmentImages.sortOrder), asc(equipmentImages.id))
    .limit(1);

  return { ...row, imageUrl: image?.url ?? null };
}

const requestColumns = {
  id: reservations.id,
  status: reservations.status,
  startAt: reservations.startAt,
  endAt: reservations.endAt,
  createdAt: reservations.createdAt,
  pricingUnitSnapshot: reservations.pricingUnitSnapshot,
  quantity: reservations.quantity,
  totalCents: reservations.totalCents,
  depositCentsSnapshot: reservations.depositCentsSnapshot,
  note: reservations.note,
  equipmentName: equipment.name,
  equipmentSlug: equipment.slug,
  customerName: userTable.name,
};

export async function listProviderRequests(providerId: string): Promise<{
  pending: ProviderRequestRow[];
  upcoming: ProviderRequestRow[];
}> {
  const [pending, upcoming] = await Promise.all([
    db
      .select(requestColumns)
      .from(reservations)
      .innerJoin(equipment, eq(equipment.id, reservations.equipmentId))
      .innerJoin(userTable, eq(userTable.id, reservations.customerId))
      .where(and(eq(equipment.providerId, providerId), eq(reservations.status, "pending")))
      .orderBy(asc(reservations.createdAt)),
    db
      .select(requestColumns)
      .from(reservations)
      .innerJoin(equipment, eq(equipment.id, reservations.equipmentId))
      .innerJoin(userTable, eq(userTable.id, reservations.customerId))
      .where(
        and(
          eq(equipment.providerId, providerId),
          eq(reservations.status, "confirmed"),
          gt(reservations.startAt, new Date()),
        ),
      )
      .orderBy(asc(reservations.startAt)),
  ]);

  return { pending, upcoming };
}
