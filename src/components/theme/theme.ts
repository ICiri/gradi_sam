export const THEME_STORAGE_KEY = "rentbuild-theme";
export const MOBILE_THEME_QUERY = "(max-width: 767px)";
export const DARK_THEME_QUERY = "(prefers-color-scheme: dark)";

export type Theme = "light" | "dark";

export function isTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "dark";
}

export function automaticTheme(): Theme {
  if (window.matchMedia(MOBILE_THEME_QUERY).matches) return "dark";
  return window.matchMedia(DARK_THEME_QUERY).matches ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"][data-rentequip-theme]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.dataset.rentequipTheme = "";
    document.head.append(meta);
  }
  meta.content = theme === "dark" ? "#081220" : "#f3f4f7";
}
