"use client";

import { useState } from "react";
import { Mail } from "lucide-react";

import { resendVerificationAction } from "@/app/registracija/actions";
import { FormError, FormNotice, inputClass } from "@/components/auth/form-parts";

/**
 * Resend the verification e-mail. Answers the same way for every address so it
 * cannot be used to check which e-mails are registered.
 */
export default function ResendVerification({ email = "" }: { email?: string }) {
  const [value, setValue] = useState(email);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setBusy(true);
    setNotice(null);
    setError(null);
    const result = await resendVerificationAction(value);
    setBusy(false);
    if (result.ok) setNotice(result.message);
    else setError(result.message);
  }

  return (
    <div className="space-y-3">
      <FormError message={error} />
      <FormNotice message={notice} />
      <div className="space-y-1.5">
        <label htmlFor="resend-email" className="block text-sm font-semibold text-navy-900">
          E-pošta
        </label>
        <input
          id="resend-email"
          type="email"
          className={inputClass}
          value={value}
          autoComplete="email"
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <button
        type="button"
        onClick={resend}
        disabled={busy || value.trim().length === 0}
        className="inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 disabled:opacity-60"
      >
        <Mail className="size-4" aria-hidden />
        {busy ? "Šaljemo..." : "Pošalji poruku ponovno"}
      </button>
    </div>
  );
}
