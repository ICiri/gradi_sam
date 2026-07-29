import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Inbox, User } from "lucide-react";

import {
  MissingProviderNotice,
  NotProviderNotice,
  ProviderShell,
} from "@/components/provider/provider-shell";
import ReservationDecision from "@/components/provider/reservation-decision";
import { formatQuantity } from "@/lib/booking/price";
import { STATUS_CLASSES, STATUS_LABELS } from "@/lib/booking/types";
import { formatEur } from "@/lib/format";
import { resolveProviderAccess } from "@/lib/provider/guard";
import { formatDayTime, formatRangeLabel, reservationCountLabel } from "@/lib/provider/labels";
import { listProviderRequests, type ProviderRequestRow } from "@/lib/provider/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Zahtjevi - RentBuild",
  description: "Potvrdi ili odbij zahtjeve za najam svoje opreme.",
};

function RequestCard({
  row,
  decidable,
}: {
  row: ProviderRequestRow;
  decidable: boolean;
}) {
  const rangeLabel = formatRangeLabel(row.startAt, row.endAt, row.pricingUnitSnapshot);

  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-navy-900">
              <Link
                href={`/oprema/${row.equipmentSlug}`}
                className="rounded-sm transition hover:text-navy-700 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
              >
                {row.equipmentName}
              </Link>
            </h3>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASSES[row.status]}`}
            >
              {STATUS_LABELS[row.status]}
            </span>
          </div>

          <p className="mt-2 text-sm font-medium text-navy-900">{rangeLabel}</p>

          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <User className="size-4 shrink-0 text-brand" aria-hidden />
            {row.customerName}
          </p>

          <p className="mt-2 text-sm text-muted">
            {formatQuantity(row.quantity, row.pricingUnitSnapshot)}, ukupno{" "}
            <span className="font-semibold text-navy-900">{formatEur(row.totalCents)}</span>
            {row.depositCentsSnapshot > 0
              ? ` (uključen polog ${formatEur(row.depositCentsSnapshot)})`
              : ""}
          </p>

          {row.note ? (
            <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-sm text-neutral-700">
              {row.note}
            </p>
          ) : null}

          <p className="mt-2 text-xs text-muted">Zatraženo {formatDayTime(row.createdAt)}</p>
        </div>

        {decidable ? (
          <ReservationDecision
            reservationId={row.id}
            equipmentName={row.equipmentName}
            rangeLabel={rangeLabel}
            customerName={row.customerName}
          />
        ) : null}
      </div>
    </li>
  );
}

function EmptySection({ message }: { message: string }) {
  return (
    <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm text-muted shadow-sm ring-1 ring-black/5">
      {message}
    </p>
  );
}

export default async function ZahtjeviPage() {
  const access = await resolveProviderAccess("/zahtjevi");

  if (access.state === "anonymous") redirect(access.loginHref);
  if (access.state === "not_provider") {
    return (
      <ProviderShell title="Zahtjevi">
        <NotProviderNotice />
      </ProviderShell>
    );
  }
  if (access.state === "missing_provider") {
    return (
      <ProviderShell title="Zahtjevi">
        <MissingProviderNotice />
      </ProviderShell>
    );
  }

  const { pending, upcoming } = await listProviderRequests(access.provider.id);

  return (
    <ProviderShell
      title="Zahtjevi"
      subtitle={
        <>
          {pending.length > 0
            ? `${reservationCountLabel(pending.length)} čeka tvoj odgovor.`
            : "Nema zahtjeva koji čekaju odgovor."}{" "}
          Vremena su po lokalnom vremenu (Europe/Zagreb).
        </>
      }
    >
      <section aria-labelledby="na-cekanju">
        <h2
          id="na-cekanju"
          className="flex items-center gap-2 text-lg font-bold text-navy-900"
        >
          <Inbox className="size-5 text-brand" aria-hidden />
          Na čekanju
        </h2>
        <div className="mt-4">
          {pending.length === 0 ? (
            <EmptySection message="Trenutno nema novih zahtjeva. Kad korisnik rezervira stroj, zahtjev se pojavljuje ovdje." />
          ) : (
            <ul className="space-y-4">
              {pending.map((row) => (
                <RequestCard key={row.id} row={row} decidable />
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="nadolazece" className="mt-12">
        <h2
          id="nadolazece"
          className="flex items-center gap-2 text-lg font-bold text-navy-900"
        >
          <CalendarCheck className="size-5 text-brand" aria-hidden />
          Nadolazeće potvrđene
        </h2>
        <div className="mt-4">
          {upcoming.length === 0 ? (
            <EmptySection message="Nema potvrđenih rezervacija u budućnosti." />
          ) : (
            <ul className="space-y-4">
              {upcoming.map((row) => (
                <RequestCard key={row.id} row={row} decidable={false} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </ProviderShell>
  );
}
