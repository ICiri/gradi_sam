/**
 * Slugs are generated once, when the machine is created, and are never
 * regenerated on rename so public URLs stay stable.
 */

const DIACRITICS: Record<string, string> = {
  č: "c",
  ć: "c",
  ž: "z",
  š: "s",
  đ: "d",
  Č: "c",
  Ć: "c",
  Ž: "z",
  Š: "s",
  Đ: "d",
};

export function slugifyEquipmentName(name: string): string {
  const mapped = name.replace(/[čćžšđČĆŽŠĐ]/g, (char) => DIACRITICS[char] ?? char);
  return mapped
    .normalize("NFD")
    // strip the combining diacritical marks left by NFD (e.g. "é" -> "e")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
}

/** Fallback so a name made only of punctuation still yields a usable slug. */
export function equipmentSlugBase(name: string): string {
  const slug = slugifyEquipmentName(name);
  return slug === "" ? "stroj" : slug;
}

/** Short suffix appended on collision. */
export function slugSuffix(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 5);
}
