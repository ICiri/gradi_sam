import { z } from "zod";

import { PRESET_URLS } from "./image-presets";

/**
 * Validation for the provider equipment form. Shared by the client
 * (react-hook-form resolver) and by the server action, which re-validates
 * everything it receives. Every field is a string or a small enum because
 * that is what an HTML form produces; the conversion to integer cents and to
 * numeric coordinates happens through the pure parsers below, on the server.
 */

const MONEY_PATTERN = /^\d{1,7}([.,]\d{1,2})?$/;
const COORDINATE_PATTERN = /^-?\d{1,3}([.,]\d{1,8})?$/;

/** "45" | "45,50" | "45.5" -> integer cents. null when unparseable. */
export function parseMoneyToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!MONEY_PATTERN.test(trimmed)) return null;
  const euros = Number.parseFloat(trimmed.replace(",", "."));
  if (!Number.isFinite(euros) || euros < 0) return null;
  return Math.round(euros * 100);
}

/** Optional decimal degrees. null when empty or unparseable. */
export function parseCoordinate(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "" || !COORDINATE_PATTERN.test(trimmed)) return null;
  const parsed = Number.parseFloat(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function isLatitude(value: string): boolean {
  const parsed = parseCoordinate(value);
  return parsed !== null && parsed >= -90 && parsed <= 90;
}

function isLongitude(value: string): boolean {
  const parsed = parseCoordinate(value);
  return parsed !== null && parsed >= -180 && parsed <= 180;
}

function isUsableImageUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^\/[^\s]*$/.test(trimmed) || /^https?:\/\/[^\s]+$/.test(trimmed);
}

export const equipmentFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Naziv mora imati najmanje 2 znaka.")
      .max(120, "Naziv može imati najviše 120 znakova."),
    description: z
      .string()
      .trim()
      .max(2000, "Opis može imati najviše 2000 znakova."),
    categoryId: z.string().trim().min(1, "Odaberi kategoriju."),
    pricingUnit: z.enum(["hour", "day"]),
    priceEur: z
      .string()
      .trim()
      .min(1, "Cijena je obavezno polje.")
      .refine(
        (value) => parseMoneyToCents(value) !== null,
        "Cijenu upiši u obliku 45 ili 45,50.",
      )
      .refine((value) => {
        const cents = parseMoneyToCents(value);
        return cents !== null && cents > 0;
      }, "Cijena mora biti veća od 0."),
    depositEur: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || parseMoneyToCents(value) !== null,
        "Polog upiši u obliku 200 ili 200,50.",
      ),
    locationName: z
      .string()
      .trim()
      .max(120, "Naziv lokacije može imati najviše 120 znakova."),
    address: z.string().trim().max(200, "Adresa može imati najviše 200 znakova."),
    latitude: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || isLatitude(value),
        "Zemljopisna širina mora biti broj između -90 i 90.",
      ),
    longitude: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || isLongitude(value),
        "Zemljopisna dužina mora biti broj između -180 i 180.",
      ),
    imageSource: z.enum(["preset", "url"]),
    imagePreset: z.string().trim(),
    imageUrl: z.string().trim(),
  })
  .refine(
    (values) => values.imageSource !== "preset" || PRESET_URLS.includes(values.imagePreset),
    { message: "Odaberi jednu od ponuđenih slika.", path: ["imagePreset"] },
  )
  .refine((values) => values.imageSource !== "url" || values.imageUrl.trim() !== "", {
    message: "Unesi adresu slike.",
    path: ["imageUrl"],
  })
  .refine(
    (values) =>
      values.imageSource !== "url" ||
      values.imageUrl.trim() === "" ||
      isUsableImageUrl(values.imageUrl),
    {
      message: "Adresa slike mora počinjati s / ili s http:// odnosno https://.",
      path: ["imageUrl"],
    },
  )
  .refine(
    (values) =>
      (values.latitude.trim() === "") === (values.longitude.trim() === ""),
    {
      message: "Unesi i širinu i dužinu ili ostavi oba polja prazna.",
      path: ["longitude"],
    },
  );

export type EquipmentFormValues = z.infer<typeof equipmentFormSchema>;

/** Resolved image url for the equipment_images row. */
export function resolveImageUrl(values: EquipmentFormValues): string {
  return values.imageSource === "preset"
    ? values.imagePreset
    : values.imageUrl.trim();
}

/** First validation message, for the single server error slot in the form. */
export function firstIssueMessage(
  error: z.ZodError<unknown>,
  fallback = "Provjeri unesene podatke.",
): string {
  return error.issues[0]?.message ?? fallback;
}
