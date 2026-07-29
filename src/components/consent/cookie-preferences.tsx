"use client";

import { useState, useSyncExternalStore } from "react";

import {
  COOKIE_CATEGORIES,
  COOKIE_CONSENT_VERSION,
  getCookieConsentServerSnapshot,
  getCookieConsentSnapshot,
  makeCookieConsent,
  subscribeCookieConsent,
  writeCookieConsent,
  type CookieConsentValue,
} from "@/lib/cookie-consent";

export type CookieChoices = { analytics: boolean; marketing: boolean };

/**
 * The toggle list shared by the bottom banner and the /kolacici page.
 * The saved value is read straight from the cookie through a store, so there is
 * no stale copy in state and no hydration mismatch; only the unsaved draft
 * lives in React state.
 */
export default function CookiePreferences({
  onSaved,
  compact = false,
}: {
  onSaved?: (value: CookieConsentValue) => void;
  compact?: boolean;
}) {
  const saved = useSyncExternalStore(
    subscribeCookieConsent,
    getCookieConsentSnapshot,
    getCookieConsentServerSnapshot,
  );
  const [draft, setDraft] = useState<CookieChoices | null>(null);

  const choices: CookieChoices =
    draft ?? {
      analytics: saved?.analytics === true,
      marketing: saved?.marketing === true,
    };

  function persist(next: CookieChoices) {
    const value = makeCookieConsent(next, new Date().toISOString());
    writeCookieConsent(value);
    setDraft(null);
    onSaved?.(value);
  }

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <ul className="space-y-3">
        {COOKIE_CATEGORIES.map((category) => {
          const checked =
            category.category === "necessary"
              ? true
              : choices[category.category as keyof CookieChoices];
          const id = `cookie-${category.category}`;
          return (
            <li
              key={category.category}
              className="rounded-xl border border-neutral-200 bg-white p-3.5"
            >
              <div className="flex gap-3">
                <input
                  id={id}
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 rounded border-neutral-400 accent-brand disabled:opacity-70"
                  checked={checked}
                  disabled={category.locked}
                  aria-describedby={`${id}-opis`}
                  onChange={(event) =>
                    setDraft({
                      ...choices,
                      [category.category]: event.target.checked,
                    })
                  }
                />
                <div className="space-y-1">
                  <label htmlFor={id} className="block text-sm font-semibold text-navy-900">
                    {category.title}
                    {category.locked ? (
                      <span className="ml-2 text-xs font-bold uppercase text-muted">
                        uvijek uključeno
                      </span>
                    ) : null}
                  </label>
                  <p id={`${id}-opis`} className="text-xs leading-relaxed text-muted">
                    {category.description}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => persist({ analytics: true, marketing: true })}
          className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-navy-900 transition hover:bg-brand-bright"
        >
          Prihvati sve
        </button>
        <button
          type="button"
          onClick={() => persist({ analytics: false, marketing: false })}
          className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700"
        >
          Odbij opcionalne
        </button>
        <button
          type="button"
          onClick={() => persist(choices)}
          className="rounded-xl border border-navy-900 bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-700"
        >
          Spremi odabir
        </button>
      </div>

      <p className="text-xs text-muted">
        {saved
          ? `Vaš odabir je spremljen ${new Date(saved.updatedAt).toLocaleString("hr-HR")}. Verzija: ${saved.version}.`
          : `Odabir još nije spremljen. Verzija pravila: ${COOKIE_CONSENT_VERSION}.`}
      </p>
    </div>
  );
}
