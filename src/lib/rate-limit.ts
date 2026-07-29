/**
 * Rate limiting for the auth server actions.
 *
 * better-auth has its own limiter, but it only runs inside auth.handler, so it
 * covers the /api/auth/* HTTP endpoints. Our forms call auth.api.* directly from
 * server actions, which never touch that handler, so those paths get this small
 * in memory limiter instead. Same idea, same units (seconds), Croatian message.
 *
 * In memory means per server process: good enough for a single Node instance,
 * replace the store with Redis or the database before scaling out.
 */

export type RateLimitRule = {
  /** Window length in seconds. */
  windowSeconds: number;
  /** Allowed attempts per window. */
  max: number;
};

export type RateLimitEntry = { count: number; resetAtMs: number };

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/** Limits for the flows that run as server actions. */
export const AUTH_ACTION_LIMITS = {
  login: { windowSeconds: 60, max: 8 },
  signUp: { windowSeconds: 300, max: 6 },
  passwordResetRequest: { windowSeconds: 300, max: 4 },
  passwordChange: { windowSeconds: 300, max: 6 },
  verificationResend: { windowSeconds: 300, max: 4 },
  dataExport: { windowSeconds: 300, max: 5 },
} as const satisfies Record<string, RateLimitRule>;

/**
 * Pure decision step: counts the attempt in the given store and says whether it
 * is allowed. Exported separately so the window logic can be unit tested
 * without touching module state.
 */
export function decideRateLimit(
  store: Map<string, RateLimitEntry>,
  key: string,
  rule: RateLimitRule,
  nowMs: number,
): RateLimitDecision {
  const entry = store.get(key);

  if (!entry || nowMs >= entry.resetAtMs) {
    store.set(key, { count: 1, resetAtMs: nowMs + rule.windowSeconds * 1000 });
    return { allowed: true, remaining: Math.max(0, rule.max - 1), retryAfterSeconds: 0 };
  }

  if (entry.count < rule.max) {
    entry.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, rule.max - entry.count),
      retryAfterSeconds: 0,
    };
  }

  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAtMs - nowMs) / 1000)),
  };
}

/** Drops entries whose window has passed so the map cannot grow forever. */
export function pruneRateLimits(
  store: Map<string, RateLimitEntry>,
  nowMs: number,
): void {
  for (const [key, entry] of store) {
    if (nowMs >= entry.resetAtMs) store.delete(key);
  }
}

const globalForRateLimit = globalThis as unknown as {
  rentbuildRateLimit?: Map<string, RateLimitEntry>;
};

const store: Map<string, RateLimitEntry> =
  globalForRateLimit.rentbuildRateLimit ?? new Map<string, RateLimitEntry>();
globalForRateLimit.rentbuildRateLimit = store;

let lastPruneMs = 0;

export function consumeRateLimit(
  key: string,
  rule: RateLimitRule,
  nowMs: number = Date.now(),
): RateLimitDecision {
  // Cheap housekeeping, at most once a minute.
  if (nowMs - lastPruneMs > 60_000) {
    pruneRateLimits(store, nowMs);
    lastPruneMs = nowMs;
  }
  return decideRateLimit(store, key, rule, nowMs);
}

/** Test helper, also handy after a hot reload. */
export function resetRateLimits(): void {
  store.clear();
  lastPruneMs = 0;
}

/** Croatian plural of a time unit: 1 sekundu, 2 sekunde, 5 sekundi. */
export function croatianPlural(
  count: number,
  forms: { one: string; few: string; many: string },
): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms.one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms.few;
  return forms.many;
}

export function formatRetryAfterHr(seconds: number): string {
  const safe = Math.max(1, Math.ceil(seconds));
  if (safe < 60) {
    return `${safe} ${croatianPlural(safe, {
      one: "sekundu",
      few: "sekunde",
      many: "sekundi",
    })}`;
  }
  const minutes = Math.ceil(safe / 60);
  return `${minutes} ${croatianPlural(minutes, {
    one: "minutu",
    few: "minute",
    many: "minuta",
  })}`;
}

export function rateLimitMessageHr(retryAfterSeconds: number): string {
  return `Previše pokušaja. Pokušajte ponovno za ${formatRetryAfterHr(retryAfterSeconds)}.`;
}
