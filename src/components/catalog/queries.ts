// Data access for the public catalog (landing, listing, detail).
// Owned by the catalog workstream. Server only: imported from server components.

import { cache } from "react";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  equipment,
  equipmentCategories,
  equipmentImages,
  providers,
} from "@/db/schema";
import { getBusyRangesForEquipment } from "@/lib/booking/availability";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  localDayKey,
  localDayStart,
} from "@/lib/booking/price";
import { loadRulesForEquipmentIds } from "@/lib/booking/rules";
import {
  equipmentMatchesDateRange,
  hasImmediateHourlyAvailability,
  singleCatalogDay,
  type CatalogDateRange,
} from "@/lib/catalog/date-availability";

export type PricingUnit = "hour" | "day";
export type EquipmentSort = "newest" | "price-asc" | "price-desc";

export type EquipmentFilters = {
  categorySlug?: string;
  pricingUnit?: PricingUnit;
  query?: string;
  location?: string;
  sort?: EquipmentSort;
  limit?: number;
  dateRange?: CatalogDateRange;
};

export type EquipmentListItem = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  pricingUnit: PricingUnit;
  priceCents: number;
  depositCents: number;
  locationName: string | null;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  imageAlt: string | null;
};

export type CategoryOption = {
  id: string;
  slug: string;
  name: string;
};

export type CategoryWithCount = CategoryOption & {
  imageUrl: string | null;
  equipmentCount: number;
};

export type EquipmentDetail = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  pricingUnit: PricingUnit;
  priceCents: number;
  depositCents: number;
  locationName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  categoryName: string;
  categorySlug: string;
  providerName: string;
  providerDescription: string | null;
  providerPickupAddress: string | null;
  images: { id: string; url: string; altText: string | null }[];
};

const DEFAULT_LIMIT = 60;

/** Escapes LIKE wildcards so user input cannot act as a pattern. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function buildConditions(filters: EquipmentFilters): (SQL | undefined)[] {
  const conditions: (SQL | undefined)[] = [
    eq(equipment.isActive, true),
    isNull(equipment.deletedAt),
  ];

  if (filters.categorySlug) {
    conditions.push(eq(equipmentCategories.slug, filters.categorySlug));
  }
  if (filters.pricingUnit) {
    conditions.push(eq(equipment.pricingUnit, filters.pricingUnit));
  }
  if (filters.query) {
    const pattern = `%${escapeLike(filters.query)}%`;
    conditions.push(
      or(ilike(equipment.name, pattern), ilike(equipment.description, pattern)),
    );
  }
  if (filters.location) {
    conditions.push(ilike(equipment.locationName, `%${escapeLike(filters.location)}%`));
  }

  return conditions;
}

function orderFor(sort: EquipmentSort | undefined): SQL[] {
  if (sort === "price-asc") return [asc(equipment.priceCents), asc(equipment.name)];
  if (sort === "price-desc") return [desc(equipment.priceCents), asc(equipment.name)];
  return [desc(equipment.createdAt), asc(equipment.name)];
}

/** First image (lowest sortOrder) per equipment id. */
async function firstImages(
  equipmentIds: string[],
): Promise<Map<string, { url: string; altText: string | null }>> {
  const byEquipment = new Map<string, { url: string; altText: string | null }>();
  if (equipmentIds.length === 0) return byEquipment;

  const rows = await db
    .select({
      equipmentId: equipmentImages.equipmentId,
      url: equipmentImages.url,
      altText: equipmentImages.altText,
    })
    .from(equipmentImages)
    .where(inArray(equipmentImages.equipmentId, equipmentIds))
    .orderBy(asc(equipmentImages.sortOrder), asc(equipmentImages.id));

  for (const row of rows) {
    if (!byEquipment.has(row.equipmentId)) {
      byEquipment.set(row.equipmentId, { url: row.url, altText: row.altText });
    }
  }
  return byEquipment;
}

type EquipmentRow = Omit<EquipmentListItem, "imageUrl" | "imageAlt">;

async function listEquipmentRows(filters: EquipmentFilters): Promise<EquipmentRow[]> {
  return db
    .select({
      id: equipment.id,
      slug: equipment.slug,
      name: equipment.name,
      description: equipment.description,
      pricingUnit: equipment.pricingUnit,
      priceCents: equipment.priceCents,
      depositCents: equipment.depositCents,
      locationName: equipment.locationName,
      categoryName: equipmentCategories.name,
      categorySlug: equipmentCategories.slug,
    })
    .from(equipment)
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .where(and(...buildConditions(filters)))
    .orderBy(...orderFor(filters.sort));
}

async function withFirstImages(rows: EquipmentRow[]): Promise<EquipmentListItem[]> {
  const images = await firstImages(rows.map((row) => row.id));
  return rows.map((row) => {
    const image = images.get(row.id);
    return {
      ...row,
      imageUrl: image?.url ?? null,
      imageAlt: image?.altText ?? null,
    };
  });
}

async function dateAvailableRows(
  rows: EquipmentRow[],
  dateRange: CatalogDateRange,
  now: Date,
): Promise<EquipmentRow[]> {
  const equipmentIds = rows.map((row) => row.id);
  const rulesByEquipment = await loadRulesForEquipmentIds(equipmentIds);
  const busyByEquipment = await getBusyRangesForEquipment(
    equipmentIds,
    dateRange.from,
    dateRange.to,
    db,
    rulesByEquipment,
  );

  return rows.filter((row) =>
    equipmentMatchesDateRange({
      pricingUnit: row.pricingUnit,
      rules: rulesByEquipment.get(row.id) ?? [],
      busy: busyByEquipment.get(row.id) ?? [],
      range: dateRange,
      now,
    }),
  );
}

export type EquipmentSearchResult = {
  items: EquipmentListItem[];
  total: number;
};

/** One consistent catalogue result: availability filtering happens before count and limit. */
export async function searchEquipment(
  filters: EquipmentFilters = {},
  now: Date = new Date(),
): Promise<EquipmentSearchResult> {
  const rows = await listEquipmentRows(filters);
  const availableRows = filters.dateRange
    ? await dateAvailableRows(rows, filters.dateRange, now)
    : rows;
  const total = availableRows.length;
  const limited = availableRows.slice(0, filters.limit ?? DEFAULT_LIMIT);
  return { items: await withFirstImages(limited), total };
}

export async function listEquipment(
  filters: EquipmentFilters = {},
): Promise<EquipmentListItem[]> {
  return (await searchEquipment(filters)).items;
}

export async function countEquipment(filters: EquipmentFilters = {}): Promise<number> {
  return (await searchEquipment(filters)).total;
}

/** Machines with a concrete near-term bookable window for the homepage hero. */
export async function listImmediatelyAvailableEquipment(
  limit: number = 5,
  now: Date = new Date(),
): Promise<EquipmentListItem[]> {
  const rows = await listEquipmentRows({ sort: "newest" });
  const equipmentIds = rows.map((row) => row.id);
  if (equipmentIds.length === 0) return [];

  const todayNumber = dayNumberFromKey(localDayKey(now));
  const tomorrowKey = dayKeyFromNumber(todayNumber + 1);
  const dayAfterTomorrow = dayKeyFromNumber(todayNumber + 3);
  const from = new Date(Math.min(now.getTime(), localDayStart(tomorrowKey).getTime()));
  const to = localDayStart(dayAfterTomorrow);
  const rulesByEquipment = await loadRulesForEquipmentIds(equipmentIds);
  const busyByEquipment = await getBusyRangesForEquipment(
    equipmentIds,
    from,
    to,
    db,
    rulesByEquipment,
  );
  const tomorrow = singleCatalogDay(tomorrowKey);

  const available = rows.filter((row) => {
    const rules = rulesByEquipment.get(row.id) ?? [];
    const busy = busyByEquipment.get(row.id) ?? [];
    if (row.pricingUnit === "hour") {
      return hasImmediateHourlyAvailability({ rules, busy, now, days: 2 });
    }
    return equipmentMatchesDateRange({
      pricingUnit: "day",
      rules,
      busy,
      range: tomorrow,
      now,
    });
  });

  return withFirstImages(available.slice(0, limit));
}

export async function listCategoryOptions(): Promise<CategoryOption[]> {
  return db
    .select({
      id: equipmentCategories.id,
      slug: equipmentCategories.slug,
      name: equipmentCategories.name,
    })
    .from(equipmentCategories)
    .orderBy(asc(equipmentCategories.sortOrder), asc(equipmentCategories.name));
}

/** Categories with the number of bookable machines, in one grouped query. */
export async function listCategoriesWithCounts(): Promise<CategoryWithCount[]> {
  return db
    .select({
      id: equipmentCategories.id,
      slug: equipmentCategories.slug,
      name: equipmentCategories.name,
      imageUrl: equipmentCategories.imageUrl,
      equipmentCount: count(equipment.id),
    })
    .from(equipmentCategories)
    .leftJoin(
      equipment,
      and(
        eq(equipment.categoryId, equipmentCategories.id),
        eq(equipment.isActive, true),
        isNull(equipment.deletedAt),
      ),
    )
    .groupBy(
      equipmentCategories.id,
      equipmentCategories.slug,
      equipmentCategories.name,
      equipmentCategories.imageUrl,
      equipmentCategories.sortOrder,
    )
    .orderBy(asc(equipmentCategories.sortOrder), asc(equipmentCategories.name));
}

/** Cached per request so generateMetadata and the page share one round trip. */
export const getEquipmentBySlug = cache(
  async (slug: string): Promise<EquipmentDetail | null> => {
    const [row] = await db
      .select({
        id: equipment.id,
        slug: equipment.slug,
        name: equipment.name,
        description: equipment.description,
        pricingUnit: equipment.pricingUnit,
        priceCents: equipment.priceCents,
        depositCents: equipment.depositCents,
        locationName: equipment.locationName,
        address: equipment.address,
        latitude: equipment.latitude,
        longitude: equipment.longitude,
        categoryName: equipmentCategories.name,
        categorySlug: equipmentCategories.slug,
        providerName: providers.companyName,
        providerDescription: providers.description,
        providerPickupAddress: providers.pickupAddress,
      })
      .from(equipment)
      .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
      .innerJoin(providers, eq(equipment.providerId, providers.id))
      .where(
        and(
          eq(equipment.slug, slug),
          eq(equipment.isActive, true),
          isNull(equipment.deletedAt),
        ),
      )
      .limit(1);

    if (!row) return null;

    const images = await db
      .select({
        id: equipmentImages.id,
        url: equipmentImages.url,
        altText: equipmentImages.altText,
      })
      .from(equipmentImages)
      .where(eq(equipmentImages.equipmentId, row.id))
      .orderBy(asc(equipmentImages.sortOrder), asc(equipmentImages.id));

    return { ...row, images };
  },
);
