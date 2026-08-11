import { describe, expect, it } from "vitest";
import { localeFromAcceptLanguage, resolvePublicLocale } from "./locale";
import { publicMessages } from "./public-messages";

describe("public locale resolution", () => {
  it.each(["hr", "bs", "sr", "sl", "mk"])(
    "maps %s browser language to Croatian",
    (language) => {
      expect(localeFromAcceptLanguage(`${language}-${language.toUpperCase()}`)).toBe("hr");
    },
  );

  it("uses quality order and defaults other languages to English", () => {
    expect(localeFromAcceptLanguage("de-DE,de;q=0.9,hr;q=0.4")).toBe("en");
    expect(localeFromAcceptLanguage("de-DE;q=0.5,hr-HR;q=0.9")).toBe("hr");
    expect(localeFromAcceptLanguage(null)).toBe("en");
  });

  it("lets a valid cookie override the browser language", () => {
    expect(resolvePublicLocale("en", "hr-HR")).toBe("en");
    expect(resolvePublicLocale("hr", "en-US")).toBe("hr");
    expect(resolvePublicLocale("invalid", "hr-HR")).toBe("hr");
  });
});

describe("public message dictionaries", () => {
  it("contains matching public sections and localized availability tape copy", () => {
    expect(Object.keys(publicMessages.hr).sort()).toEqual(
      Object.keys(publicMessages.en).sort(),
    );
    expect(publicMessages.hr.carousel.available.toUpperCase()).toBe("DOSTUPNO ODMAH");
    expect(publicMessages.en.carousel.available.toUpperCase()).toBe("AVAILABLE NOW");
  });

  it("contains labels for every seeded category in both locales", () => {
    const slugs = [
      "bageri",
      "utovarivaci",
      "vilicari",
      "rovokopaci",
      "mjesalice",
      "agregati",
    ];

    for (const slug of slugs) {
      expect(publicMessages.hr.categories[slug]).toBeTruthy();
      expect(publicMessages.en.categories[slug]).toBeTruthy();
    }
  });
});
