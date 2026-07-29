import Link from "next/link";
import { PackageX } from "lucide-react";

export default function EquipmentNotFound() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-muted">
          <PackageX className="size-6" aria-hidden />
        </span>
        <h1 className="text-lg font-bold text-navy-900">Oprema nije pronađena</h1>
        <p className="max-w-md text-sm text-muted">
          Ovaj stroj više nije dostupan za najam ili je adresa pogrešna. Pregledaj
          ostalu opremu u katalogu.
        </p>
        <Link
          href="/oprema"
          className="mt-2 inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
        >
          Pregledaj opremu
        </Link>
      </div>
    </div>
  );
}
