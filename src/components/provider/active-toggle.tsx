"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Power, PowerOff } from "lucide-react";

import { toggleEquipmentActiveAction } from "@/lib/provider/actions";
import { secondaryButtonClass } from "./form-parts";

/** Flips isActive through the server action, then refreshes the server data. */
export default function ActiveToggle({
  equipmentId,
  isActive,
}: {
  equipmentId: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggle = () => {
    setError(null);
    startTransition(async () => {
      const result = await toggleEquipmentActiveAction(equipmentId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={toggle} disabled={isPending} className={secondaryButtonClass}>
        {isPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : isActive ? (
          <PowerOff className="size-4" aria-hidden />
        ) : (
          <Power className="size-4" aria-hidden />
        )}
        {isActive ? "Deaktiviraj" : "Aktiviraj"}
      </button>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
