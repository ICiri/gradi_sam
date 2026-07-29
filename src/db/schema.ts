import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  timestamp,
  doublePrecision,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const userRoleEnum = pgEnum("user_role", ["customer", "provider", "admin"]);
export const pricingUnitEnum = pgEnum("pricing_unit", ["hour", "day"]);
export const reservationStatusEnum = pgEnum("reservation_status", [
  "hold",
  "pending",
  "confirmed",
  "cancelled",
  "completed",
  "rejected",
]);
export const consentTypeEnum = pgEnum("consent_type", [
  "terms",
  "privacy",
  "newsletter",
  "marketing_email",
  "marketing_sms",
  "third_party",
  "analytics_cookies",
  "marketing_cookies",
]);
export const privacyRequestTypeEnum = pgEnum("privacy_request_type", [
  "access",
  "erasure",
  "export",
  "withdraw_consent",
]);
export const privacyRequestStatusEnum = pgEnum("privacy_request_status", [
  "pending",
  "in_progress",
  "completed",
  "rejected",
]);

// ---------------------------------------------------------------------------
// better-auth core tables. Column names follow the better-auth drizzle adapter
// conventions; the auth workstream may extend them via migrations but must not
// rename existing columns.
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  // RentBuild extensions
  role: userRoleEnum("role").notNull().default("customer"),
  phone: text("phone"),
  address: text("address"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------------------
// Consents and privacy (GDPR)
// ---------------------------------------------------------------------------

export const userConsents = pgTable(
  "user_consents",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    consentType: consentTypeEnum("consent_type").notNull(),
    textVersion: text("text_version").notNull(),
    accepted: boolean("accepted").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    ipAddress: text("ip_address"),
  },
  (t) => [index("user_consents_user_idx").on(t.userId)],
);

export const privacyRequests = pgTable("privacy_requests", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  requestType: privacyRequestTypeEnum("request_type").notNull(),
  status: privacyRequestStatusEnum("status").notNull().default("pending"),
  note: text("note"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// Marketplace
// ---------------------------------------------------------------------------

export const providers = pgTable("providers", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  companyName: text("company_name").notNull(),
  oib: text("oib"),
  description: text("description"),
  pickupAddress: text("pickup_address"),
  createdAt: createdAt(),
});

export const equipmentCategories = pgTable("equipment_categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  imageUrl: text("image_url"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const equipment = pgTable(
  "equipment",
  {
    id: id(),
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => equipmentCategories.id),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    pricingUnit: pricingUnitEnum("pricing_unit").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("EUR"),
    depositCents: integer("deposit_cents").notNull().default(0),
    locationName: text("location_name"),
    address: text("address"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    isActive: boolean("is_active").notNull().default(true),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("equipment_category_idx").on(t.categoryId),
    index("equipment_provider_idx").on(t.providerId),
  ],
);

export const equipmentImages = pgTable("equipment_images", {
  id: id(),
  equipmentId: text("equipment_id")
    .notNull()
    .references(() => equipment.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  altText: text("alt_text"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const availabilityRules = pgTable("availability_rules", {
  id: id(),
  equipmentId: text("equipment_id")
    .notNull()
    .references(() => equipment.id, { onDelete: "cascade" }),
  // 0 = Sunday .. 6 = Saturday; null = applies to all days
  weekday: integer("weekday"),
  // "HH:mm" local time (Europe/Zagreb); null = whole day available
  opensAt: text("opens_at"),
  closesAt: text("closes_at"),
  minDurationMinutes: integer("min_duration_minutes"),
  maxDurationMinutes: integer("max_duration_minutes"),
  bufferMinutes: integer("buffer_minutes").notNull().default(0),
});

export const reservations = pgTable(
  "reservations",
  {
    id: id(),
    equipmentId: text("equipment_id")
      .notNull()
      .references(() => equipment.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    // [startAt, endAt) half-open interval, stored as UTC instants
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    status: reservationStatusEnum("status").notNull().default("pending"),
    pricingUnitSnapshot: pricingUnitEnum("pricing_unit_snapshot").notNull(),
    unitPriceCentsSnapshot: integer("unit_price_cents_snapshot").notNull(),
    quantity: integer("quantity").notNull(),
    subtotalCents: integer("subtotal_cents").notNull(),
    depositCentsSnapshot: integer("deposit_cents_snapshot").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    index("reservations_customer_idx").on(t.customerId),
  ],
);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorUserId: text("actor_user_id").references(() => user.id),
  eventType: text("event_type").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  meta: jsonb("meta"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
});
