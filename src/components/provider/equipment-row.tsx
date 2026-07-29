import Image from "next/image";
import Link from "next/link";
import { CalendarClock, ImageOff, Pencil } from "lucide-react";

import { isRemoteImageUrl } from "@/components/catalog/image-src";
import { formatPrice } from "@/lib/format";
import { reservationCountLabel } from "@/lib/provider/plural";
import type { ProviderEquipmentRow } from "@/lib/provider/queries";
import ActiveToggle from "./active-toggle";
import RemoveEquipmentDialog from "./remove-equipment-dialog";
import { secondaryButtonClass } from "./form-parts";

export default function EquipmentRow({ item }: { item: ProviderEquipmentRow }) {
  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl bg-surface sm:w-32">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.imageAlt ?? item.name}
              fill
              sizes="128px"
              unoptimized={isRemoteImageUrl(item.imageUrl)}
              className="object-contain p-2"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-muted">
              <ImageOff className="size-6" aria-hidden />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-navy-900">
                <Link
                  href={`/oprema/${item.slug}`}
                  className="rounded-sm transition hover:text-navy-700 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  {item.name}
                </Link>
              </h3>
              <p className="mt-1 text-sm text-muted">
                {item.categoryName}
                {item.locationName ? `, ${item.locationName}` : ""}
              </p>
            </div>

            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                item.isActive
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-neutral-200 text-neutral-700"
              }`}
            >
              {item.isActive ? "Aktivno" : "Neaktivno"}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="font-extrabold text-navy-900">
              {formatPrice(item.priceCents, item.pricingUnit)}
            </span>
            <span className="flex items-center gap-1.5 text-muted">
              <CalendarClock className="size-4 shrink-0 text-brand" aria-hidden />
              {item.upcomingConfirmed > 0
                ? `${reservationCountLabel(item.upcomingConfirmed)} u dolasku`
                : "Nema nadolazećih rezervacija"}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-start gap-2">
            <Link href={`/moja-oprema/${item.id}/uredi`} className={secondaryButtonClass}>
              <Pencil className="size-4" aria-hidden />
              Uredi
            </Link>
            <ActiveToggle equipmentId={item.id} isActive={item.isActive} />
            <RemoveEquipmentDialog
              equipmentId={item.id}
              name={item.name}
              blockingReservations={item.blockingReservations}
            />
          </div>
        </div>
      </div>
    </li>
  );
}
