import { headers } from "next/headers";

import { requestContextFromHeaders, writeAuditLog, type AuditEvent } from "@/lib/audit";

/**
 * Audit trail for provider actions. Delegates to the auth workstream's
 * writeAuditLog (append only, never throws into the caller).
 *
 * NOTE: src/lib/audit.ts types eventType as a closed union that currently
 * covers only the auth and privacy events, so the event name is cast once,
 * here, instead of in every call site. When that union is widened to include
 * the equipment and reservation events below, this cast can go away.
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
    eventType: entry.eventType as unknown as AuditEvent,
    entityType: entry.entityType,
    entityId: entry.entityId,
    meta: entry.meta ?? null,
    context: requestContextFromHeaders(await headers()),
  });
}
