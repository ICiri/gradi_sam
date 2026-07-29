"use client";

import type { UseFormRegisterReturn } from "react-hook-form";

import { LegalLink } from "@/components/auth/form-parts";
import {
  CONSENT_TEXT_VERSION,
  REGISTRATION_CONSENTS,
  type ConsentType,
} from "@/lib/consents";

/**
 * GDPR consents on the registration forms. Nothing is pre-checked, required
 * ones are marked and block the submit, optional ones say plainly what they
 * mean.
 */
export default function ConsentCheckboxes({
  registerCheckbox,
  errorFor,
}: {
  registerCheckbox: (type: ConsentType) => UseFormRegisterReturn;
  errorFor: (type: ConsentType) => string | undefined;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-navy-900">Privole</legend>
      <p className="text-xs text-muted">
        Prve dvije privole su obavezne za otvaranje računa. Ostale su neobavezne i možete
        ih promijeniti kad želite na stranici Moj račun. Verzija tekstova:{" "}
        {CONSENT_TEXT_VERSION}.
      </p>

      {REGISTRATION_CONSENTS.map((consent) => {
        const error = errorFor(consent.type);
        const id = `consent-${consent.type}`;
        return (
          <div
            key={consent.type}
            className="rounded-xl border border-neutral-200 bg-surface/60 p-3.5"
          >
            <div className="flex gap-3">
              <input
                id={id}
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 rounded border-neutral-400 accent-brand"
                aria-describedby={`${id}-opis`}
                aria-invalid={error ? true : undefined}
                {...registerCheckbox(consent.type)}
              />
              <div className="space-y-1">
                <label htmlFor={id} className="block text-sm font-semibold text-navy-900">
                  {consent.label}
                  {consent.required ? (
                    <span className="ml-1 text-xs font-bold uppercase text-brand">
                      obavezno
                    </span>
                  ) : null}
                </label>
                <p id={`${id}-opis`} className="text-xs leading-relaxed text-muted">
                  {consent.description}
                  {consent.link ? (
                    <>
                      {" "}
                      <LegalLink href={consent.link.href}>{consent.link.label}</LegalLink>
                    </>
                  ) : null}
                </p>
                {error ? (
                  <p role="alert" className="text-xs font-semibold text-red-600">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </fieldset>
  );
}
