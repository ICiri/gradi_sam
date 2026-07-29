import { describe, expect, it } from "vitest";

import {
  consentAllows,
  COOKIE_CATEGORIES,
  COOKIE_CONSENT_NAME,
  COOKIE_CONSENT_VERSION,
  getCookieConsent,
  makeCookieConsent,
  parseCookieConsent,
  readRawCookie,
  serializeCookieConsent,
} from "@/lib/cookie-consent";

const stamp = "2026-07-30T10:00:00.000Z";

describe("makeCookieConsent", () => {
  it("always keeps necessary on and stamps the version", () => {
    const value = makeCookieConsent({ analytics: true }, stamp);
    expect(value).toEqual({
      version: COOKIE_CONSENT_VERSION,
      necessary: true,
      analytics: true,
      marketing: false,
      updatedAt: stamp,
    });
  });
});

describe("parseCookieConsent", () => {
  it("round trips a serialized value", () => {
    const value = makeCookieConsent({ analytics: true, marketing: true }, stamp);
    expect(parseCookieConsent(serializeCookieConsent(value))).toEqual(value);
  });

  it("accepts a percent encoded cookie value", () => {
    const value = makeCookieConsent({ marketing: true }, stamp);
    const encoded = encodeURIComponent(serializeCookieConsent(value));
    expect(parseCookieConsent(encoded)?.marketing).toBe(true);
  });

  it("returns null for missing or broken values", () => {
    expect(parseCookieConsent(null)).toBeNull();
    expect(parseCookieConsent("")).toBeNull();
    expect(parseCookieConsent("not json")).toBeNull();
    expect(parseCookieConsent("[1,2,3]")).toBeNull();
    expect(parseCookieConsent("null")).toBeNull();
  });

  it("returns null when the stored version is older, so the banner asks again", () => {
    const stale = JSON.stringify({
      version: "v0-2020-01",
      necessary: true,
      analytics: true,
      marketing: true,
      updatedAt: stamp,
    });
    expect(parseCookieConsent(stale)).toBeNull();
  });

  it("coerces anything non boolean to a refusal", () => {
    const weird = JSON.stringify({
      version: COOKIE_CONSENT_VERSION,
      analytics: "yes",
      marketing: 1,
      updatedAt: 5,
    });
    expect(parseCookieConsent(weird)).toEqual({
      version: COOKIE_CONSENT_VERSION,
      necessary: true,
      analytics: false,
      marketing: false,
      updatedAt: "",
    });
  });
});

describe("consentAllows", () => {
  it("always allows necessary cookies", () => {
    expect(consentAllows(null, "necessary")).toBe(true);
  });

  it("refuses optional categories without a stored choice", () => {
    expect(consentAllows(null, "analytics")).toBe(false);
    expect(consentAllows(null, "marketing")).toBe(false);
  });

  it("follows the stored choice", () => {
    const value = makeCookieConsent({ analytics: true }, stamp);
    expect(consentAllows(value, "analytics")).toBe(true);
    expect(consentAllows(value, "marketing")).toBe(false);
  });
});

describe("readRawCookie and getCookieConsent", () => {
  it("reads a named cookie out of a cookie header", () => {
    const header = `theme=dark; ${COOKIE_CONSENT_NAME}=${encodeURIComponent(
      serializeCookieConsent(makeCookieConsent({ analytics: true }, stamp)),
    )}; other=1`;
    expect(readRawCookie("theme", header)).toBe("dark");
    expect(readRawCookie("missing", header)).toBeNull();
    expect(getCookieConsent("analytics", header)).toBe(true);
    expect(getCookieConsent("marketing", header)).toBe(false);
    expect(getCookieConsent("necessary", header)).toBe(true);
  });

  it("gates optional categories when no cookie is present", () => {
    expect(getCookieConsent("analytics", "")).toBe(false);
    expect(getCookieConsent("necessary", "")).toBe(true);
  });
});

describe("COOKIE_CATEGORIES", () => {
  it("locks only the necessary category", () => {
    expect(COOKIE_CATEGORIES.filter((c) => c.locked).map((c) => c.category)).toEqual([
      "necessary",
    ]);
    expect(COOKIE_CATEGORIES).toHaveLength(3);
  });
});
