"use client";

import { useState, useTransition } from "react";
import { CircleCheck } from "lucide-react";

import { updateConsentAction } from "@/app/racun/actions";
import { LegalLink } from "@/components/auth/form-parts";
import {
  REGISTRATION_CONSENTS,
  type ConsentType,
} from "@/lib/consents";

export type ConsentStateForUi = {
  type: ConsentType;
  accepted: boolean;
  at: string | null;
  textVersion?: string;
};

/**
 * Consent management on the account page. Every switch writes a NEW row in
 * user_consents, withdrawal writes accepted false with withdrawnAt set. Old
 * rows are never touched, the table is the proof of what was agreed and when.
 */
export default function ConsentManager({ initial }: { initial: ConsentStateForUi[] }) {
  const [states, setStates] = useState<ConsentStateForUi[]>(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingType, setPendingType] = useState<ConsentType | null>(null);
  const [, startTransition] = useTransition();

  function stateOf(type: ConsentType): ConsentStateForUi | undefined {
    return states.find((s) => s.type === type);
  }

  function toggle(type: ConsentType, accepted: boolean) {
    setPendingType(type);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await updateConsentAction({ type, accepted });
      setPendingType(null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setMessage(result.message);
      setStates((prev) => {
        const next = prev.filter((s) => s.type !== type);
        return [
          ...next,
          { type, accepted, at: new Date().toISOString(), textVersion: undefined },
        ];
      });
    });
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CircleCheck className="size-4" aria-hidden />
          {message}
        </p>
      ) : null}

      <ul className="space-y-3">
        {REGISTRATION_CONSENTS.map((consent) => {
          const current = stateOf(consent.type);
          const accepted = current?.accepted === true;
          const id = `racun-consent-${consent.type}`;
          return (
            <li
              key={consent.type}
              className="rounded-xl border border-neutral-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-semibold text-navy-900">
                    {consent.label}
                    {consent.required ? (
                      <span className="ml-2 text-xs font-bold uppercase text-brand">
                        obavezno
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    {consent.description}
                    {consent.link ? (
                      <>
                        {" "}
                        <LegalLink href={consent.link.href}>{consent.link.label}</LegalLink>
                      </>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted">
                    Trenutno stanje:{" "}
                    <span className="font-semibold text-navy-900">
                      {accepted ? "dano" : "nije dano"}
                    </span>
                    {current?.at
                      ? `, zabilježeno ${new Date(current.at).toLocaleString("hr-HR")}`
                      : ""}
                    {current?.textVersion ? `, verzija ${current.textVersion}` : ""}
                  </p>
                </div>

                {consent.required ? (
                  <span className="rounded-lg bg-surface px-3 py-1.5 text-xs font-semibold text-muted">
                    Nije moguće povući dok je račun aktivan
                  </span>
                ) : (
                  <label
                    htmlFor={id}
                    className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-900"
                  >
                    <input
                      id={id}
                      type="checkbox"
                      className="size-4 rounded border-neutral-400 accent-brand"
                      checked={accepted}
                      disabled={pendingType === consent.type}
                      onChange={(event) => toggle(consent.type, event.target.checked)}
                    />
                    {accepted ? "Dano" : "Uključi"}
                  </label>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-muted">
        Svaka promjena zapisuje se kao novi zapis u evidenciji privola, zajedno s
        vremenom i IP adresom. Stari zapisi se ne mijenjaju jer su dokaz o tome što je
        bilo dogovoreno.
      </p>
    </div>
  );
}
