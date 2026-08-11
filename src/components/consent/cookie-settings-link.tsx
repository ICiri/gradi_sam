"use client";

import { Settings } from "lucide-react";

import { openCookieSettings } from "@/lib/cookie-consent";

/**
 * "Postavke kolačića" link for the footer. Reopens the banner that the root
 * layout mounts. Falls back to nothing visible if the banner is absent, so it
 * is safe to place anywhere.
 */
export default function CookieSettingsLink({
  className = "",
  withIcon = false,
  label = "Postavke kolačića",
}: {
  className?: string;
  withIcon?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className={
        className ||
        "inline-flex items-center gap-1.5 text-sm text-neutral-400 transition hover:text-white"
      }
    >
      {withIcon ? <Settings className="size-4" aria-hidden /> : null}
      {label}
    </button>
  );
}
