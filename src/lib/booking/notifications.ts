/**
 * SERVER ONLY. Reservation e-mails.
 *
 * Reuses the auth workstream's transport in src/lib/email.ts (sendMailSafely
 * never throws and logs its own failures), so there is exactly one nodemailer
 * transport in the app. Plain text bodies: equipment names are user supplied
 * and text needs no escaping.
 *
 * Both helpers take only a reservation id and load everything else themselves,
 * so callers stay dumb: the provider decision actions live in the katalog
 * workstream and just call sendReservationDecision(id, decision).
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  equipment as equipmentTable,
  providers,
  reservations,
  user as userTable,
} from "@/db/schema";
import { sendMailSafely } from "@/lib/email";
import { APP_TZ, formatEur } from "@/lib/format";
import { formatQuantity, localDayKey, localDayStart } from "./price";
import { formatInTimeZone } from "date-fns-tz";
import { hr } from "date-fns/locale";

const SIGNATURE = "RentBuild, najam građevinske opreme";

type ReservationMailData = {
  id: string;
  startAt: Date;
  endAt: Date;
  quantity: number;
  pricingUnitSnapshot: "hour" | "day";
  totalCents: number;
  depositCentsSnapshot: number;
  equipmentName: string;
  locationName: string | null;
  companyName: string;
  providerEmail: string | null;
  providerName: string | null;
  customerEmail: string | null;
  customerName: string | null;
};

function formatDay(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "dd.MM.yyyy.", { locale: hr });
}

function formatTime(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "HH:mm", { locale: hr });
}

/** Same wording the customer sees in the app, so the mail matches the UI. */
export function reservationRangeLabel(
  startAt: Date,
  endAt: Date,
  unit: "hour" | "day",
): string {
  if (unit === "day") {
    const lastDay = localDayStart(localDayKey(new Date(endAt.getTime() - 1)));
    const first = formatDay(startAt);
    const last = formatDay(lastDay);
    return first === last ? first : `${first} do ${last}`;
  }
  return `${formatDay(startAt)}, ${formatTime(startAt)} do ${formatTime(endAt)}`;
}

async function loadReservationMailData(
  reservationId: string,
): Promise<ReservationMailData | null> {
  // The provider and the customer both live in "user"; they are fetched in two
  // separate queries so no self join aliasing is needed.
  const rows = await db
    .select({
      id: reservations.id,
      startAt: reservations.startAt,
      endAt: reservations.endAt,
      quantity: reservations.quantity,
      pricingUnitSnapshot: reservations.pricingUnitSnapshot,
      totalCents: reservations.totalCents,
      depositCentsSnapshot: reservations.depositCentsSnapshot,
      equipmentName: equipmentTable.name,
      locationName: equipmentTable.locationName,
      companyName: providers.companyName,
      providerEmail: userTable.email,
      providerName: userTable.name,
      customerId: reservations.customerId,
    })
    .from(reservations)
    .innerJoin(equipmentTable, eq(equipmentTable.id, reservations.equipmentId))
    .innerJoin(providers, eq(providers.id, equipmentTable.providerId))
    .innerJoin(userTable, eq(userTable.id, providers.userId))
    .where(eq(reservations.id, reservationId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const [customer] = await db
    .select({ email: userTable.email, name: userTable.name })
    .from(userTable)
    .where(eq(userTable.id, row.customerId))
    .limit(1);

  return {
    id: row.id,
    startAt: row.startAt,
    endAt: row.endAt,
    quantity: row.quantity,
    pricingUnitSnapshot: row.pricingUnitSnapshot,
    totalCents: row.totalCents,
    depositCentsSnapshot: row.depositCentsSnapshot,
    equipmentName: row.equipmentName,
    locationName: row.locationName,
    companyName: row.companyName,
    providerEmail: row.providerEmail,
    providerName: row.providerName,
    customerEmail: customer?.email ?? null,
    customerName: customer?.name ?? null,
  };
}

function detailLines(data: ReservationMailData): string[] {
  const lines = [
    `Stroj: ${data.equipmentName}`,
    `Termin: ${reservationRangeLabel(data.startAt, data.endAt, data.pricingUnitSnapshot)}`,
    `Trajanje: ${formatQuantity(data.quantity, data.pricingUnitSnapshot)}`,
    `Ukupno: ${formatEur(data.totalCents)}`,
  ];
  if (data.depositCentsSnapshot > 0) {
    lines.push(`Uključen polog: ${formatEur(data.depositCentsSnapshot)}`);
  }
  if (data.locationName) {
    lines.push(`Preuzimanje: ${data.locationName}`);
  }
  return lines;
}

/**
 * Tells the PROVIDER a new request came in. No customer personal data goes in
 * the mail; the provider sees the requester in the app.
 */
export async function sendReservationCreated(reservationId: string): Promise<boolean> {
  const data = await loadReservationMailData(reservationId);
  if (!data) {
    console.error("[booking] rezervacija za e-poštu nije pronađena", { reservationId });
    return false;
  }
  if (!data.providerEmail) {
    console.error("[booking] najmodavac nema e-poštu", { reservationId });
    return false;
  }

  const greeting = data.providerName ? `Pozdrav ${data.providerName},` : "Pozdrav,";
  const text = [
    greeting,
    "",
    "zaprimljen je novi zahtjev za rezervaciju.",
    "",
    ...detailLines(data),
    "",
    "Zahtjev čeka tvoju potvrdu u RentBuild aplikaciji, pod Zahtjevi.",
    "",
    SIGNATURE,
  ].join("\n");

  return sendMailSafely({
    to: data.providerEmail,
    subject: `Novi zahtjev za rezervaciju: ${data.equipmentName}`,
    text,
  });
}

/**
 * Tells the CUSTOMER that the provider confirmed or rejected the request.
 * Wired up by the katalog workstream inside its provider decision action.
 */
export async function sendReservationDecision(
  reservationId: string,
  decision: "confirmed" | "rejected",
): Promise<boolean> {
  const data = await loadReservationMailData(reservationId);
  if (!data) {
    console.error("[booking] rezervacija za e-poštu nije pronađena", { reservationId });
    return false;
  }
  if (!data.customerEmail) {
    console.error("[booking] najmoprimac nema e-poštu", { reservationId });
    return false;
  }

  const greeting = data.customerName ? `Pozdrav ${data.customerName},` : "Pozdrav,";
  const confirmed = decision === "confirmed";

  const opening = confirmed
    ? `najmodavac ${data.companyName} potvrdio je tvoju rezervaciju.`
    : `najmodavac ${data.companyName} nije mogao prihvatiti tvoju rezervaciju.`;

  const closing = confirmed
    ? [
        "Oprema te čeka u dogovoreno vrijeme. Plaćanje je kod preuzimanja, bez naplate online.",
        "Detalje vidiš u aplikaciji pod Moje rezervacije.",
      ]
    : [
        "Termin je ponovno slobodan za druge najmoprimce.",
        "U aplikaciji možeš odabrati drugi termin ili drugi stroj.",
      ];

  const text = [greeting, "", opening, "", ...detailLines(data), "", ...closing, "", SIGNATURE].join(
    "\n",
  );

  return sendMailSafely({
    to: data.customerEmail,
    subject: confirmed
      ? `Rezervacija je potvrđena: ${data.equipmentName}`
      : `Rezervacija je odbijena: ${data.equipmentName}`,
    text,
  });
}

/**
 * Fire and forget wrapper. A mail problem must never fail a booking, so this
 * swallows everything after logging. Used by the createReservation action.
 */
export function notifyReservationCreated(reservationId: string): void {
  void sendReservationCreated(reservationId).catch((error) => {
    console.error("[booking] obavijest o rezervaciji nije poslana", { reservationId, error });
  });
}
