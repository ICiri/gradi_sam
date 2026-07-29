/**
 * Croatian plurals with zero dependencies, so client components can import
 * them without pulling date-fns or the booking helpers into the bundle.
 */

/** 1 rezervacija, 2 rezervacije, 5 rezervacija. */
export function reservationCountLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} rezervacija`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} rezervacije`;
  }
  return `${count} rezervacija`;
}

/** 1 stroj, 2 stroja, 5 strojeva. */
export function machineCountLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} stroj`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} stroja`;
  return `${count} strojeva`;
}

/** "aktivnu rezervaciju" / "aktivne rezervacije" / "aktivnih rezervacija". */
export function blockingReservationsPhrase(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "aktivnu rezervaciju";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return "aktivne rezervacije";
  }
  return "aktivnih rezervacija";
}

/** Integer cents -> the decimal string the equipment form expects. */
export function centsToEuroInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
