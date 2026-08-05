"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import {
  applyTheme,
  automaticTheme,
  DARK_THEME_QUERY,
  isTheme,
  MOBILE_THEME_QUERY,
  THEME_STORAGE_KEY,
  type Theme,
} from "./theme";

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const mobile = window.matchMedia(MOBILE_THEME_QUERY);
    const dark = window.matchMedia(DARK_THEME_QUERY);

    const applyAutomaticTheme = () => {
      if (storedTheme()) return;
      const next = automaticTheme();
      applyTheme(next);
      setTheme(next);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next = isTheme(event.newValue) ? event.newValue : automaticTheme();
      applyTheme(next);
      setTheme(next);
    };

    const initial = document.documentElement.dataset.theme;
    const resolved = isTheme(initial) ? initial : storedTheme() ?? automaticTheme();
    applyTheme(resolved);
    const frame = window.requestAnimationFrame(() => setTheme(resolved));

    mobile.addEventListener("change", applyAutomaticTheme);
    dark.addEventListener("change", applyAutomaticTheme);
    window.addEventListener("storage", onStorage);
    return () => {
      window.cancelAnimationFrame(frame);
      mobile.removeEventListener("change", applyAutomaticTheme);
      dark.removeEventListener("change", applyAutomaticTheme);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The theme still applies for this page when storage is unavailable.
    }
    applyTheme(next);
    setTheme(next);
  };

  const nextLabel = theme === "dark" ? "Uključi svijetlu temu" : "Uključi tamnu temu";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme ? nextLabel : "Promijeni temu"}
      title={theme ? nextLabel : "Promijeni temu"}
      className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-panel-soft text-foreground transition hover:border-brand/60 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
    >
      {theme === "dark" ? (
        <Sun className="size-4.5" aria-hidden />
      ) : theme === "light" ? (
        <Moon className="size-4.5" aria-hidden />
      ) : (
        <SunMoon className="size-4.5" aria-hidden />
      )}
    </button>
  );
}
