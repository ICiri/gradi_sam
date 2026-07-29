// CONTRACT: the booking workstream owns and implements this component.
// The catalog workstream imports it on the equipment detail page and passes
// the equipment fields below; it must not change this props shape without
// coordination.

export type BookingPanelEquipment = {
  id: string;
  slug: string;
  name: string;
  pricingUnit: "hour" | "day";
  priceCents: number;
  depositCents: number;
};

export default function BookingPanel({
  equipment,
}: {
  equipment: BookingPanelEquipment;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
      Kalendar rezervacija za {equipment.name} se učitava...
    </div>
  );
}
