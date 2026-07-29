"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, Trash2, TriangleAlert } from "lucide-react";

import { removeEquipmentAction } from "@/lib/provider/actions";
import { reservationCountLabel } from "@/lib/provider/plural";
import { dangerButtonClass, secondaryButtonClass } from "./form-parts";

/**
 * Soft delete with a confirm step. When the machine still has unfinished
 * reservations the dialog explains why removal is blocked instead of failing
 * silently; the server action re-checks the same rule.
 */
export default function RemoveEquipmentDialog({
  equipmentId,
  name,
  blockingReservations,
}: {
  equipmentId: string;
  name: string;
  blockingReservations: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const blocked = blockingReservations > 0;

  const confirm = () => {
    setError(null);
    startTransition(async () => {
      const result = await removeEquipmentAction(equipmentId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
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
      <Dialog.Trigger
        className={`${secondaryButtonClass} border-rose-200 text-rose-700 hover:border-rose-400 hover:bg-rose-50`}
      >
        <Trash2 className="size-4" aria-hidden />
        Ukloni
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy-900/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl focus:outline-none">
          <Dialog.Title className="text-lg font-bold text-navy-900">
            {blocked ? "Stroj se još ne može ukloniti" : "Ukloniti stroj?"}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">
            {blocked
              ? `${name} ima ${reservationCountLabel(blockingReservations)} koje još nisu završile. Riješi ih ili privremeno deaktiviraj stroj.`
              : `${name} se skriva iz kataloga i više se ne može rezervirati. Postojeće rezervacije i računi ostaju zapisani.`}
          </Dialog.Description>

          {error ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close className={secondaryButtonClass}>
              {blocked ? "Zatvori" : "Zadrži stroj"}
            </Dialog.Close>
            {blocked ? null : (
              <button
                type="button"
                onClick={confirm}
                disabled={isPending}
                className={dangerButtonClass}
              >
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Ukloni stroj
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
