/**
 * MVP image picker: the six cutout PNGs that already ship in public/.
 * Safe to import from client components (no server graph).
 */

export type ImagePreset = { url: string; label: string };

export const IMAGE_PRESETS: ImagePreset[] = [
  { url: "/images/categories/excavator.png", label: "Bager" },
  { url: "/images/categories/skid-steer.png", label: "Utovarivač" },
  { url: "/images/categories/forklift.png", label: "Viličar" },
  { url: "/images/categories/backhoe-loader.png", label: "Rovokopač" },
  { url: "/images/categories/concrete-mixer.png", label: "Mješalica za beton" },
  { url: "/images/categories/generator.png", label: "Agregat" },
];

export const PRESET_URLS: string[] = IMAGE_PRESETS.map((preset) => preset.url);

export function isPresetUrl(url: string): boolean {
  return PRESET_URLS.includes(url);
}
