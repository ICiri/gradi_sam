import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { clientIpFromHeaders } from "@/lib/auth-utils";

/**
 * Append only audit trail. Used for registrations, consent changes and
 * privacy requests. Never throws into the caller: an audit write failing must
 * not roll back the user visible action, it is logged instead.
 */

export type AuditEvent =
  | "user.registered"
  | "user.login.blocked_deactivated"
  | "user.consent.updated"
  | "user.password_changed"
  | "user.data_exported"
  | "user.erasure_requested"
  | "user.anonymized"
  | "equipment.created"
  | "equipment.updated"
  | "equipment.activated"
  | "equipment.deactivated"
  | "equipment.removed"
  | "reservation.created"
  | "reservation.cancelled"
  | "reservation.confirmed"
  | "reservation.rejected";

export type RequestContext = {
  ipAddress: string | null;
  userAgent: string | null;
};

export function requestContextFromHeaders(headerList: Headers): RequestContext {
  return {
    ipAddress: clientIpFromHeaders(headerList),
    userAgent: headerList.get("user-agent"),
  };
}

export async function writeAuditLog(entry: {
  actorUserId: string | null;
  eventType: AuditEvent;
  entityType?: string | null;
  entityId?: string | null;
  meta?: Record<string, unknown> | null;
  context?: RequestContext;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: entry.actorUserId,
      eventType: entry.eventType,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      meta: entry.meta ?? null,
      ipAddress: entry.context?.ipAddress ?? null,
      userAgent: entry.context?.userAgent ?? null,
    });
  } catch (error) {
    console.error("[audit] zapis nije uspio", { eventType: entry.eventType, error });
  }
}
