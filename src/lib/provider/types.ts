/**
 * Result shapes shared between the provider server actions and the client
 * components that call them. Kept free of "use server" and of db imports so
 * client components can import them.
 */

export type ProviderActionResult = { ok: true } | { ok: false; error: string };

export type ProviderRedirectResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

export type ToggleActiveResult =
  | { ok: true; isActive: boolean }
  | { ok: false; error: string };

export type ReservationDecision = "confirmed" | "rejected";
