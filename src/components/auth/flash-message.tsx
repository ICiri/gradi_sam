"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

import {
  clearFlashCookie,
  flashServerSnapshot,
  readFlashSnapshot,
  subscribeFlash,
} from "@/lib/flash";

/**
 * Shows a one shot message left behind by a server action (for example after an
 * account deletion request) and drops the cookie so it never appears twice.
 * Mount once in the root layout.
 */
export default function FlashMessage() {
  // usePathname keeps this component re-rendering on navigation, which is when a
  // new flash cookie can appear.
  const pathname = usePathname();
  const message = useSyncExternalStore(
    subscribeFlash,
    readFlashSnapshot,
    flashServerSnapshot,
  );
  const [dismissed, setDismissed] = useState<string | null>(null);

  // Deleting the cookie is an external system update, which is what effects are
  // for. No state is written here.
  useEffect(() => {
    if (message) clearFlashCookie();
  }, [message, pathname]);

  if (!message || dismissed === message) return null;

  return (
    <div className="mx-auto mt-4 w-full max-w-7xl px-4">
      <div
        role="status"
        className="flex items-start justify-between gap-4 rounded-2xl border border-brand/40 bg-brand/15 px-4 py-3 text-sm font-semibold text-navy-900"
      >
        <p>{message}</p>
        <button
          type="button"
          aria-label="Zatvori obavijest"
          onClick={() => setDismissed(message)}
          className="rounded-lg p-1 transition hover:bg-brand/30"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
