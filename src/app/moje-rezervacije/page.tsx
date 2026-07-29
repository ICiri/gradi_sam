import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { CalendarClock, ImageOff, LogIn } from "lucide-react";
import { db } from "@/db";
import { equipment, equipmentImages, reservations } from "@/db/schema";
import CancelReservationDialog from "@/components/booking/cancel-reservation-dialog";
import { formatQuantity, localDayKey, localDayStart } from "@/lib/booking/price";
import {
  STATUS_CLASSES,
  STATUS_LABELS,
  type ReservationStatus,
} from "@/lib/booking/types";
import { APP_TZ, formatEur } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { formatInTimeZone } from "date-fns-tz";
import { hr } from "date-fns/locale";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moje rezervacije - RentBuild",
  description: "Pregled i otkazivanje tvojih rezervacija građevinske opreme.",
};

const CANCELLABLE: ReservationStatus[] = ["pending", "confirmed"];

/** 1 rezervacija, 2 rezervacije, 5 rezervacija. */
function reservationsWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "rezervacija";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "rezervacije";
  return "rezervacija";
}

function formatDay(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "dd.MM.yyyy.", { locale: hr });
}

function formatTime(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "HH:mm", { locale: hr });
}

function formatDayTime(instant: Date): string {
  return `${formatDay(instant)} u ${formatTime(instant)}`;
}

/**
 * A customer may cancel a future rental that is still pending or confirmed.
 * The server action re-checks this against the database clock; this is only
 * about whether to render the button.
 */
function isCancellable(status: ReservationStatus, startAt: Date): boolean {
  return CANCELLABLE.includes(status) && startAt.getTime() > Date.now();
}

/** Human range: whole days are inclusive, hours are shown as a clock window. */
function rangeLabel(startAt: Date, endAt: Date, unit: "hour" | "day"): string {
  if (unit === "day") {
    // endAt is exclusive: the last rental day is the day before it
    const lastDay = localDayStart(localDayKey(new Date(endAt.getTime() - 1)));
    const first = formatDay(startAt);
    const last = formatDay(lastDay);
    return first === last ? first : `${first} do ${last}`;
  }
  return `${formatDay(startAt)}, ${formatTime(startAt)} do ${formatTime(endAt)}`;
}

function StatusBadge({ status }: { status: ReservationStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Moje rezervacije</h1>
      {children}
    </div>
  );
}

export default async function MojeRezervacijePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <PageShell>
        <div className="mt-6 rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
          <LogIn className="mx-auto h-10 w-10 text-brand" aria-hidden />
          <p className="mt-3 text-base font-semibold text-navy-900">
            Prijavi se da vidiš svoje rezervacije.
          </p>
          <p className="mt-1 text-sm text-muted">
            Rezervacije su vezane na tvoj račun, pa ih vidiš samo kad si prijavljen.
          </p>
          <Link
            href="/prijava?redirect=/moje-rezervacije"
            className="mt-5 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-brand-bright"
          >
            Prijava
          </Link>
        </div>
      </PageShell>
    );
  }

  const rows = await db
    .select({
      id: reservations.id,
      startAt: reservations.startAt,
      endAt: reservations.endAt,
      status: reservations.status,
      pricingUnitSnapshot: reservations.pricingUnitSnapshot,
      unitPriceCentsSnapshot: reservations.unitPriceCentsSnapshot,
      quantity: reservations.quantity,
      depositCentsSnapshot: reservations.depositCentsSnapshot,
      totalCents: reservations.totalCents,
      createdAt: reservations.createdAt,
      equipmentId: equipment.id,
      equipmentName: equipment.name,
      equipmentSlug: equipment.slug,
      locationName: equipment.locationName,
    })
    .from(reservations)
    .innerJoin(equipment, eq(equipment.id, reservations.equipmentId))
    .where(eq(reservations.customerId, user.id))
    .orderBy(desc(reservations.createdAt));

  const equipmentIds = [...new Set(rows.map((row) => row.equipmentId))];
  const images = equipmentIds.length
    ? await db
        .select({
          equipmentId: equipmentImages.equipmentId,
          url: equipmentImages.url,
          altText: equipmentImages.altText,
        })
        .from(equipmentImages)
        .where(inArray(equipmentImages.equipmentId, equipmentIds))
        .orderBy(asc(equipmentImages.sortOrder))
    : [];

  const firstImage = new Map<string, { url: string; altText: string | null }>();
  for (const image of images) {
    if (!firstImage.has(image.equipmentId)) firstImage.set(image.equipmentId, image);
  }

  if (rows.length === 0) {
    return (
      <PageShell>
        <div className="mt-6 rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
          <CalendarClock className="mx-auto h-10 w-10 text-brand" aria-hidden />
          <p className="mt-3 text-base font-semibold text-navy-900">Još nemaš rezervacija.</p>
          <p className="mt-1 text-sm text-muted">
            Pronađi stroj, odaberi termin i rezerviraj u nekoliko klikova.
          </p>
          <Link
            href="/oprema"
            className="mt-5 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-brand-bright"
          >
            Pregledaj opremu
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <p className="mt-1 text-sm text-muted">
        Ukupno {rows.length} {reservationsWord(rows.length)}. Vremena su po lokalnom vremenu
        (Europe/Zagreb).
      </p>

      <ul className="mt-6 space-y-4">
        {rows.map((row) => {
          const status = row.status as ReservationStatus;
          const image = firstImage.get(row.equipmentId);
          const label = rangeLabel(row.startAt, row.endAt, row.pricingUnitSnapshot);
          const canCancel = isCancellable(status, row.startAt);

          return (
            <li
              key={row.id}
              className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl bg-surface sm:w-32">
                  {image ? (
                    <Image
                      src={image.url}
                      alt={image.altText ?? row.equipmentName}
                      fill
                      sizes="128px"
                      className="object-contain p-2"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted">
                      <ImageOff className="h-6 w-6" aria-hidden />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link
                      href={`/oprema/${row.equipmentSlug}`}
                      className="text-base font-bold text-navy-900 hover:text-brand"
                    >
                      {row.equipmentName}
                    </Link>
                    <StatusBadge status={status} />
                  </div>

                  <p className="mt-1 text-sm font-medium text-navy-900">{label}</p>

                  <p className="mt-0.5 text-sm text-muted">
                    {formatQuantity(row.quantity, row.pricingUnitSnapshot)}
                    {row.locationName ? `, ${row.locationName}` : ""}
                  </p>

                  <p className="mt-2 text-sm text-muted">
                    Ukupno:{" "}
                    <span className="font-semibold text-navy-900">
                      {formatEur(row.totalCents)}
                    </span>
                    {row.depositCentsSnapshot > 0
                      ? ` (uključen polog ${formatEur(row.depositCentsSnapshot)})`
                      : ""}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted">
                      Zatraženo {formatDayTime(row.createdAt)}
                    </span>
                    {canCancel ? (
                      <CancelReservationDialog
                        reservationId={row.id}
                        equipmentName={row.equipmentName}
                        rangeLabel={label}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
