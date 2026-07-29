-- Booking correctness lives in the database, not in application code.
-- The exclusion constraint makes overlapping active reservations impossible
-- even under concurrent inserts or application bugs.

CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_time_valid"
  CHECK ("end_at" > "start_at");
--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "equipment_id" WITH =,
    tstzrange("start_at", "end_at", '[)') WITH &&
  ) WHERE ("status" IN ('hold', 'pending', 'confirmed'));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reservations_equipment_start_idx"
  ON "reservations" ("equipment_id", "start_at");
