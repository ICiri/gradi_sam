"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Loader2, TriangleAlert, X } from "lucide-react";

import {
  confirmReservationAction,
  rejectReservationAction,
} from "@/lib/provider/actions";
import { dangerButtonClass, primaryButtonClass, secondaryButtonClass } from "./form-parts";

/**
 * Potvrdi runs straight away; Odbij asks for confirmation first, because it is
 * not reversible for the customer. Both surface the "changed in the meantime"
 * message coming from the guarded UPDATE.
 */
export default function ReservationDecision({
  reservationId,
  equipmentName,
  rangeLabel,
  customerName,
}: {
  reservationId: string;
  equipmentName: string;
  rangeLabel: string;
  customerName: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const run = (
    action: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>,
    onDone?: () => void,
  ) => {
    setError(null);
    startTransition(async () => {
      const result = await action(reservationId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone?.();
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => run(confirmReservationAction)}
          disabled={isPending}
          className={primaryButtonClass}
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Check className="size-4" aria-hidden />
          )}
          Potvrdi
        </button>

        <Dialog.Root
          open={rejectOpen}
          onOpenChange={(next) => {
            setRejectOpen(next);
            if (!next) setError(null);
          }}
        >
          <Dialog.Trigger
            className={`${secondaryButtonClass} border-rose-200 text-rose-700 hover:border-rose-400 hover:bg-rose-50`}
          >
            <X className="size-4" aria-hidden />
            Odbij
          </Dialog.Trigger>

          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-navy-900/50" />
            <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl focus:outline-none">
              <Dialog.Title className="text-lg font-bold text-navy-900">
                Odbiti zahtjev?
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted">
                {equipmentName}, {rangeLabel}. Termin se oslobađa, a {customerName} vidi
                da je zahtjev odbijen.
              </Dialog.Description>

              {error ? (
                <p className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {error}
                </p>
              ) : null}

              <div className="mt-6 flex justify-end gap-2">
                <Dialog.Close className={secondaryButtonClass}>Zadrži zahtjev</Dialog.Close>
                <button
                  type="button"
                  onClick={() => run(rejectReservationAction, () => setRejectOpen(false))}
                  disabled={isPending}
                  className={dangerButtonClass}
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : null}
                  Odbij zahtjev
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {error && !rejectOpen ? (
        <p role="alert" className="text-xs font-semibold text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
