import {
  DARK_THEME_QUERY,
  MOBILE_THEME_QUERY,
  THEME_STORAGE_KEY,
} from "./theme";

const bootstrap = `(() => {
  const root = document.documentElement;
  let stored = null;
  try { stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch {}
  const explicit = stored === "light" || stored === "dark" ? stored : null;
  const theme = explicit ?? (matchMedia(${JSON.stringify(MOBILE_THEME_QUERY)}).matches
    ? "dark"
    : matchMedia(${JSON.stringify(DARK_THEME_QUERY)}).matches ? "dark" : "light");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  let meta = document.querySelector('meta[name="theme-color"][data-rentequip-theme]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.dataset.rentequipTheme = "";
    document.head.append(meta);
  }
  meta.content = theme === "dark" ? "#081220" : "#f3f4f7";
})();`;

export default function ThemeBootstrap() {
  return <script dangerouslySetInnerHTML={{ __html: bootstrap }} />;
}
