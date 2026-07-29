import { describe, expect, it } from "vitest";

import {
  buildConsentChangeRow,
  buildConsentRows,
  CONSENT_TEXT_VERSION,
  isConsentAccepted,
  latestConsentState,
  OPTIONAL_CONSENT_TYPES,
  REGISTRATION_CONSENTS,
  REQUIRED_CONSENT_TYPES,
} from "@/lib/consents";

const now = new Date("2026-07-30T10:00:00.000Z");

describe("consent catalogue", () => {
  it("marks exactly terms and privacy as required", () => {
    expect(REQUIRED_CONSENT_TYPES).toEqual(["terms", "privacy"]);
    expect(OPTIONAL_CONSENT_TYPES).toEqual([
      "newsletter",
      "marketing_email",
      "third_party",
    ]);
  });

  it("gives every consent a label and a description", () => {
    for (const consent of REGISTRATION_CONSENTS) {
      expect(consent.label.length).toBeGreaterThan(5);
      expect(consent.description.length).toBeGreaterThan(20);
    }
  });

  it("links the two required consents to their legal pages", () => {
    expect(REGISTRATION_CONSENTS[0]?.link?.href).toBe("/uvjeti");
    expect(REGISTRATION_CONSENTS[1]?.link?.href).toBe("/privatnost");
  });
});

describe("buildConsentRows", () => {
  it("writes one row per shown consent, accepted exactly as chosen", () => {
    const rows = buildConsentRows(
      {
        terms: true,
        privacy: true,
        newsletter: true,
        marketing_email: false,
        third_party: false,
      },
      { userId: "user-1", ipAddress: "203.0.113.7", now },
    );

    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.consentType)).toEqual([
      "terms",
      "privacy",
      "newsletter",
      "marketing_email",
      "third_party",
    ]);
    expect(rows.map((r) => r.accepted)).toEqual([true, true, true, false, false]);
    for (const row of rows) {
      expect(row.userId).toBe("user-1");
      expect(row.textVersion).toBe(CONSENT_TEXT_VERSION);
      expect(row.ipAddress).toBe("203.0.113.7");
      expect(row.acceptedAt).toEqual(now);
      // A consent that was never given is not a withdrawal.
      expect(row.withdrawnAt).toBeNull();
    }
  });

  it("treats missing keys as declined instead of skipping them", () => {
    const rows = buildConsentRows({ terms: true, privacy: true }, { userId: "user-2", now });
    expect(rows).toHaveLength(5);
    expect(rows.filter((r) => r.accepted)).toHaveLength(2);
    expect(rows.every((r) => r.ipAddress === null)).toBe(true);
  });

  it("can be limited to a subset of consent types", () => {
    const rows = buildConsentRows(
      { newsletter: true },
      { userId: "user-3", types: ["newsletter"], now },
    );
    expect(rows).toEqual([
      {
        userId: "user-3",
        consentType: "newsletter",
        textVersion: CONSENT_TEXT_VERSION,
        accepted: true,
        acceptedAt: now,
        withdrawnAt: null,
        ipAddress: null,
      },
    ]);
  });
});

describe("buildConsentChangeRow", () => {
  it("stamps withdrawnAt when a consent is withdrawn", () => {
    const row = buildConsentChangeRow("newsletter", false, {
      userId: "user-1",
      ipAddress: "198.51.100.4",
      now,
    });
    expect(row.accepted).toBe(false);
    expect(row.withdrawnAt).toEqual(now);
    expect(row.acceptedAt).toEqual(now);
    expect(row.textVersion).toBe(CONSENT_TEXT_VERSION);
  });

  it("leaves withdrawnAt null when a consent is given again", () => {
    const row = buildConsentChangeRow("newsletter", true, { userId: "user-1", now });
    expect(row.accepted).toBe(true);
    expect(row.withdrawnAt).toBeNull();
  });
});

describe("latestConsentState", () => {
  it("lets the newest row win per consent type", () => {
    const state = latestConsentState([
      {
        consentType: "newsletter",
        accepted: false,
        acceptedAt: new Date("2026-07-20T09:00:00Z"),
      },
      {
        consentType: "newsletter",
        accepted: true,
        acceptedAt: new Date("2026-07-25T09:00:00Z"),
      },
      { consentType: "terms", accepted: true, acceptedAt: new Date("2026-07-20T09:00:00Z") },
    ]);

    expect(state.newsletter?.accepted).toBe(true);
    expect(state.newsletter?.at?.toISOString()).toBe("2026-07-25T09:00:00.000Z");
    expect(state.terms?.accepted).toBe(true);
    expect(state.marketing_email).toBeUndefined();
  });

  it("handles a withdrawal after an acceptance", () => {
    const state = latestConsentState([
      {
        consentType: "third_party",
        accepted: true,
        acceptedAt: "2026-07-01T08:00:00.000Z",
      },
      {
        consentType: "third_party",
        accepted: false,
        acceptedAt: "2026-07-29T08:00:00.000Z",
      },
    ]);
    expect(isConsentAccepted(state, "third_party")).toBe(false);
  });

  it("keeps the first of two rows with the same timestamp (query order)", () => {
    const stamp = new Date("2026-07-30T10:00:00.000Z");
    const state = latestConsentState([
      { consentType: "newsletter", accepted: true, acceptedAt: stamp },
      { consentType: "newsletter", accepted: false, acceptedAt: stamp },
    ]);
    expect(state.newsletter?.accepted).toBe(true);
  });

  it("returns an empty state for no rows", () => {
    expect(latestConsentState([])).toEqual({});
    expect(isConsentAccepted({}, "terms")).toBe(false);
  });
});
