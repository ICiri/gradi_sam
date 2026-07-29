import { headers } from "next/headers";

import { requestContextFromHeaders, writeAuditLog } from "@/lib/audit";

/**
 * Audit trail for provider actions. Delegates to the auth workstream's
 * writeAuditLog (append only, never throws into the caller).
 */

export type ProviderAuditEvent =
  | "equipment.created"
  | "equipment.updated"
  | "equipment.activated"
  | "equipment.deactivated"
  | "equipment.removed"
  | "reservation.confirmed"
  | "reservation.rejected";

export async function writeProviderAudit(entry: {
  actorUserId: string;
  eventType: ProviderAuditEvent;
  entityType: "equipment" | "reservation";
  entityId: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  await writeAuditLog({
    actorUserId: entry.actorUserId,
    eventType: entry.eventType,
    entityType: entry.entityType,
    entityId: entry.entityId,
    meta: entry.meta ?? null,
    context: requestContextFromHeaders(await headers()),
  });
}
