"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import { cancelReservation } from "@/lib/booking/actions";

export default function CancelReservationDialog({
  reservationId,
  equipmentName,
  rangeLabel,
}: {
  reservationId: string;
  equipmentName: string;
  rangeLabel: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const confirm = () => {
    setError(null);
    startTransition(async () => {
      const result = await cancelReservation(reservationId);
      if (result.ok) {
        setOpen(false);
        router.refresh();
        return;
      }
      if (result.error === "auth") {
        router.push(result.redirectTo);
        return;
      }
      setError(result.message);
    });
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <Dialog.Trigger className="rounded-xl border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800">
        Otkaži
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy-900/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl focus:outline-none">
          <Dialog.Title className="text-lg font-bold text-navy-900">
            Otkazati rezervaciju?
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">
            {equipmentName}, {rangeLabel}. Termin se odmah oslobađa za druge najmoprimce.
          </Dialog.Description>

          {error ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close className="rounded-xl border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50">
              Zadrži rezervaciju
            </Dialog.Close>
            <button
              type="button"
              onClick={confirm}
              disabled={isPending}
              className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Otkaži rezervaciju
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
