"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { TriangleAlert, X } from "lucide-react";

import { requestAccountDeletionAction } from "@/app/racun/actions";
import { inputClass } from "@/components/auth/form-parts";

/**
 * Erasure request with an explicit confirmation step. Explains honestly that
 * some records stay for as long as the law requires and the rest gets
 * anonymised.
 */
export default function DeleteAccountDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDeletion() {
    setBusy(true);
    setError(null);
    const result = await requestAccountDeletionAction({ reason });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
    router.push(result.redirectTo);
    router.refresh();
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50">
        <TriangleAlert className="size-4" aria-hidden />
        Zahtjev za brisanje računa
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-navy-900/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-[0_24px_70px_-24px_rgba(8,18,32,0.6)]">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-extrabold text-navy-900">
              Zaista želite zatvoriti račun?
            </Dialog.Title>
            <Dialog.Close
              aria-label="Zatvori"
              className="rounded-lg p-1 text-muted transition hover:bg-surface hover:text-navy-900"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>

          <Dialog.Description className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
            <span className="block">
              Zahtjev zapisujemo, odmah vas odjavljujemo i račun označavamo kao
              deaktiviran, pa se više nećete moći prijaviti.
            </span>
            <span className="block">
              Dio podataka moramo zadržati koliko zakon nalaže: podaci s izdanih računa i
              evidencija najma čuvaju se prema poreznim i računovodstvenim propisima.
              Ostalo anonimiziramo, a evidencija privola ostaje kao dokaz danih privola,
              bez podataka koji vas identificiraju.
            </span>
            <span className="block">
              Ako imate aktivnu rezervaciju, prvo je dovršite ili otkažite s najmodavcem.
            </span>
          </Dialog.Description>

          <div className="mt-4 space-y-1.5">
            <label htmlFor="delete-reason" className="block text-sm font-semibold text-navy-900">
              Razlog, neobavezno
            </label>
            <textarea
              id="delete-reason"
              rows={3}
              className={inputClass}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Pomaže nam da poboljšamo platformu."
            />
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Dialog.Close className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700">
              Odustani
            </Dialog.Close>
            <button
              type="button"
              onClick={confirmDeletion}
              disabled={busy}
              className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? "Šaljemo zahtjev..." : "Potvrdi zahtjev za brisanje"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
