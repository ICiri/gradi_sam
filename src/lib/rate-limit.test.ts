import { beforeEach, describe, expect, it } from "vitest";

import {
  AUTH_ACTION_LIMITS,
  consumeRateLimit,
  croatianPlural,
  decideRateLimit,
  formatRetryAfterHr,
  pruneRateLimits,
  rateLimitMessageHr,
  resetRateLimits,
  type RateLimitEntry,
} from "@/lib/rate-limit";

const rule = { windowSeconds: 60, max: 3 };
const t0 = 1_800_000_000_000; // fixed instant, no Date.now in tests

describe("decideRateLimit", () => {
  it("allows attempts up to max inside one window", () => {
    const store = new Map<string, RateLimitEntry>();
    expect(decideRateLimit(store, "k", rule, t0)).toMatchObject({
      allowed: true,
      remaining: 2,
    });
    expect(decideRateLimit(store, "k", rule, t0 + 1000)).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    expect(decideRateLimit(store, "k", rule, t0 + 2000)).toMatchObject({
      allowed: true,
      remaining: 0,
    });
  });

  it("blocks the attempt over max and reports the wait in seconds", () => {
    const store = new Map<string, RateLimitEntry>();
    for (let i = 0; i < 3; i += 1) decideRateLimit(store, "k", rule, t0);
    const blocked = decideRateLimit(store, "k", rule, t0 + 15_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(45);
  });

  it("never reports a wait below one second", () => {
    const store = new Map<string, RateLimitEntry>();
    for (let i = 0; i < 3; i += 1) decideRateLimit(store, "k", rule, t0);
    expect(decideRateLimit(store, "k", rule, t0 + 59_900).retryAfterSeconds).toBe(1);
  });

  it("starts a fresh window once the old one expires", () => {
    const store = new Map<string, RateLimitEntry>();
    for (let i = 0; i < 3; i += 1) decideRateLimit(store, "k", rule, t0);
    expect(decideRateLimit(store, "k", rule, t0 + 30_000).allowed).toBe(false);
    expect(decideRateLimit(store, "k", rule, t0 + 60_000).allowed).toBe(true);
    expect(decideRateLimit(store, "k", rule, t0 + 60_001).allowed).toBe(true);
  });

  it("counts each key separately", () => {
    const store = new Map<string, RateLimitEntry>();
    for (let i = 0; i < 3; i += 1) decideRateLimit(store, "ip:1", rule, t0);
    expect(decideRateLimit(store, "ip:1", rule, t0).allowed).toBe(false);
    expect(decideRateLimit(store, "ip:2", rule, t0).allowed).toBe(true);
  });
});

describe("pruneRateLimits", () => {
  it("drops expired entries only", () => {
    const store = new Map<string, RateLimitEntry>([
      ["old", { count: 3, resetAtMs: t0 }],
      ["fresh", { count: 1, resetAtMs: t0 + 30_000 }],
    ]);
    pruneRateLimits(store, t0 + 1);
    expect([...store.keys()]).toEqual(["fresh"]);
  });
});

describe("consumeRateLimit", () => {
  beforeEach(() => resetRateLimits());

  it("uses the shared store and honours the login limit", () => {
    const limit = AUTH_ACTION_LIMITS.login;
    for (let i = 0; i < limit.max; i += 1) {
      expect(consumeRateLimit("login-ip:203.0.113.7", limit, t0).allowed).toBe(true);
    }
    const blocked = consumeRateLimit("login-ip:203.0.113.7", limit, t0);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // A different key is unaffected.
    expect(consumeRateLimit("login-ip:198.51.100.4", limit, t0).allowed).toBe(true);
  });

  it("keeps signup stricter than login", () => {
    expect(AUTH_ACTION_LIMITS.signUp.windowSeconds).toBeGreaterThan(
      AUTH_ACTION_LIMITS.login.windowSeconds,
    );
    expect(AUTH_ACTION_LIMITS.passwordResetRequest.max).toBeLessThanOrEqual(
      AUTH_ACTION_LIMITS.login.max,
    );
  });
});

describe("Croatian wording", () => {
  it("declines seconds and minutes correctly", () => {
    expect(formatRetryAfterHr(1)).toBe("1 sekundu");
    expect(formatRetryAfterHr(3)).toBe("3 sekunde");
    expect(formatRetryAfterHr(11)).toBe("11 sekundi");
    expect(formatRetryAfterHr(21)).toBe("21 sekundu");
    expect(formatRetryAfterHr(45)).toBe("45 sekundi");
    expect(formatRetryAfterHr(60)).toBe("1 minutu");
    expect(formatRetryAfterHr(150)).toBe("3 minute");
    expect(formatRetryAfterHr(600)).toBe("10 minuta");
  });

  it("rounds a fractional wait up", () => {
    expect(formatRetryAfterHr(0.2)).toBe("1 sekundu");
    expect(formatRetryAfterHr(61)).toBe("2 minute");
  });

  it("builds the full message", () => {
    expect(rateLimitMessageHr(45)).toBe(
      "Previše pokušaja. Pokušajte ponovno za 45 sekundi.",
    );
  });

  it("handles the 12 to 14 exception", () => {
    expect(croatianPlural(12, { one: "a", few: "b", many: "c" })).toBe("c");
    expect(croatianPlural(22, { one: "a", few: "b", many: "c" })).toBe("b");
    expect(croatianPlural(101, { one: "a", few: "b", many: "c" })).toBe("a");
  });
});
