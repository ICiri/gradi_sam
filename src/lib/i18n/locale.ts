import type { PublicLocale } from "./public-messages";

export const PUBLIC_LOCALE_COOKIE = "rentequip-locale";
export const PUBLIC_LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

const CROATIAN_FAMILY = new Set(["hr", "bs", "sr", "sl", "mk"]);

export function isPublicLocale(value: string | null | undefined): value is PublicLocale {
  return value === "hr" || value === "en";
}

export function localeFromAcceptLanguage(value: string | null | undefined): PublicLocale {
  if (!value) return "en";

  const candidates = value
    .split(",")
    .map((part, index) => {
      const [tag, ...parameters] = part.trim().split(";");
      const qualityParameter = parameters.find((parameter) => parameter.trim().startsWith("q="));
      const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
      return {
        language: tag.toLowerCase().split("-")[0],
        quality: Number.isFinite(quality) ? quality : 0,
        index,
      };
    })
    .filter((candidate) => candidate.language && candidate.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  const preferred = candidates[0]?.language;
  return preferred && CROATIAN_FAMILY.has(preferred) ? "hr" : "en";
}

export function resolvePublicLocale(
  stored: string | null | undefined,
  acceptLanguage: string | null | undefined,
): PublicLocale {
  return isPublicLocale(stored) ? stored : localeFromAcceptLanguage(acceptLanguage);
}
