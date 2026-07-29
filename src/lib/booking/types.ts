/**
 * Shapes shared between the server actions and the client booking UI.
 * Deliberately free of "use server" and of any db import so client components
 * can import it without pulling the server graph in.
 */

export type ReservationStatus =
  | "hold"
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed"
  | "rejected";

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  hold: "Privremeno",
  pending: "Na čekanju",
  confirmed: "Potvrđeno",
  cancelled: "Otkazano",
  completed: "Završeno",
  rejected: "Odbijeno",
};

export const STATUS_CLASSES: Record<ReservationStatus, string> = {
  hold: "bg-neutral-100 text-neutral-700",
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-neutral-200 text-neutral-600",
  completed: "bg-sky-100 text-sky-800",
  rejected: "bg-rose-100 text-rose-800",
};

export type CreateReservationInput = {
  equipmentId: string;
  /** Only used to build the login redirect back to the equipment page. */
  slug: string;
  /** ISO 8601 instant, start of the half open interval. */
  startAt: string;
  /** ISO 8601 instant, exclusive end. */
  endAt: string;
  note?: string;
};

export type CreateReservationResult =
  | { ok: true; reservationId: string }
  | { ok: false; error: "auth"; redirectTo: string }
  | { ok: false; error: "conflict"; message: string }
  | { ok: false; error: "validation"; message: string }
  /** An availability_rules violation: working hours, min or max duration. */
  | { ok: false; error: "rules"; message: string }
  | { ok: false; error: "unavailable"; message: string }
  | { ok: false; error: "server"; message: string };

export type CancelReservationResult =
  | { ok: true }
  | { ok: false; error: "auth"; redirectTo: string }
  | { ok: false; error: "not_found"; message: string }
  | { ok: false; error: "forbidden"; message: string }
  | { ok: false; error: "too_late"; message: string }
  | { ok: false; error: "server"; message: string };
