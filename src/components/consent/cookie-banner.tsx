"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Cookie, X } from "lucide-react";

import CookiePreferences from "@/components/consent/cookie-preferences";
import {
  getCookieConsentServerSnapshot,
  getCookieConsentSnapshot,
  OPEN_COOKIE_SETTINGS_EVENT,
  subscribeCookieConsent,
} from "@/lib/cookie-consent";

/**
 * Fixed bottom cookie banner. Shows on the first visit and whenever the stored
 * choice was written under an older version. The footer link reopens it
 * through a window event, see CookieSettingsLink.
 *
 * The app loads no analytics or marketing scripts at all, so nothing here
 * switches a tracker on, it only records the choice. Gate future scripts with
 * getCookieConsent("analytics") from "@/lib/cookie-consent".
 */
export default function CookieBanner() {
  const saved = useSyncExternalStore(
    subscribeCookieConsent,
    getCookieConsentSnapshot,
    getCookieConsentServerSnapshot,
  );
  // Only set from user events: the footer link opens it, the buttons close it.
  const [forcedOpen, setForcedOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const reopen = useCallback(() => {
    setDismissed(false);
    setForcedOpen(true);
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
  }, [reopen]);

  const open = !dismissed && (forcedOpen || saved === null);
  if (!open) return null;

  function close() {
    setForcedOpen(false);
    setDismissed(true);
  }

  return (
    <div
      role="region"
      aria-label="Postavke kolačića"
      className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-4 sm:pb-4"
    >
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-border bg-panel p-5 shadow-[0_20px_60px_-20px_rgba(8,18,32,0.7)]">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-xl bg-brand/20 p-2 text-navy-900">
            <Cookie className="size-5" aria-hidden />
          </span>
          <div className="flex-1 space-y-2">
            <h2 className="text-base font-extrabold text-foreground">
              Kolačići na RentBuildu
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Nužne kolačiće koristimo za prijavu i sigurnost obrazaca. Analitičke i
              marketinške postavljamo samo uz vašu privolu, a trenutno ih uopće ne
              koristimo. Detalji su u{" "}
              <Link
                href="/kolacici"
                className="font-semibold text-foreground underline decoration-brand decoration-2 underline-offset-2"
              >
                Politici kolačića
              </Link>
              .
            </p>
          </div>
          <button
            type="button"
            aria-label="Zatvori banner bez promjene postavki"
            onClick={close}
            className="rounded-lg p-1 text-muted transition hover:bg-panel-soft hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="mt-4">
          <CookiePreferences compact onSaved={close} />
        </div>
      </div>
    </div>
  );
}
