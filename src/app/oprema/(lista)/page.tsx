import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import EquipmentCard from "@/components/catalog/equipment-card";
import FilterBar from "@/components/catalog/filter-bar";
import {
  machineCountLabel,
  pricingUnitFromParam,
  pricingUnitLabel,
} from "@/components/catalog/labels";
import {
  countEquipment,
  listCategoryOptions,
  listEquipment,
  type EquipmentFilters,
  type EquipmentSort,
} from "@/components/catalog/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Oprema za najam - RentBuild",
  description:
    "Pregledaj građevinsku opremu dostupnu za najam po satu ili danu, filtriraj po kategoriji i lokaciji te rezerviraj termin online.",
};

const SORT_PARAMS: Record<string, EquipmentSort> = {
  "cijena-uzlazno": "price-asc",
  "cijena-silazno": "price-desc",
};

function firstParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim();
}

export default async function OpremaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  const kategorijaParam = firstParam(params.kategorija);
  const jedinicaParam = firstParam(params.jedinica);
  const sortParam = firstParam(params.sort);
  const q = firstParam(params.q);
  const lokacija = firstParam(params.lokacija);

  const categories = await listCategoryOptions();
  const activeCategory =
    categories.find((category) => category.slug === kategorijaParam) ?? null;
  const pricingUnit = pricingUnitFromParam(jedinicaParam);
  const sort = SORT_PARAMS[sortParam] ?? "newest";

  const filters: EquipmentFilters = {
    categorySlug: activeCategory?.slug,
    pricingUnit,
    query: q || undefined,
    location: lokacija || undefined,
    sort,
  };

  const [items, total] = await Promise.all([
    listEquipment(filters),
    countEquipment(filters),
  ]);

  const activeFilters = [
    activeCategory ? activeCategory.name : null,
    pricingUnit ? pricingUnitLabel(pricingUnit).toLowerCase() : null,
    lokacija ? `lokacija: ${lokacija}` : null,
    q ? `pretraga: ${q}` : null,
  ].filter((value): value is string => Boolean(value));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            Oprema za najam
          </h1>
          <p className="mt-2 text-sm text-muted">
            <span className="font-bold text-navy-900">{machineCountLabel(total)}</span>
            {activeFilters.length > 0 ? ` (${activeFilters.join(", ")})` : " dostupno za rezervaciju"}
          </p>
        </div>
      </header>

      <div className="mt-6">
        <FilterBar
          categories={categories}
          values={{
            kategorija: activeCategory?.slug ?? "",
            jedinica: pricingUnit ? jedinicaParam : "",
            q,
            lokacija,
            sort: SORT_PARAMS[sortParam] ? sortParam : "",
          }}
        />
      </div>

      {items.length > 0 ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, itemIndex) => (
            <EquipmentCard key={item.id} item={item} priority={itemIndex === 0} />
          ))}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center shadow-sm ring-1 ring-black/5">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-muted">
            <SearchX className="size-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold text-navy-900">
            Nema strojeva koji odgovaraju filterima
          </h2>
          <p className="max-w-md text-sm text-muted">
            Pokušaj s drugom kategorijom, širom lokacijom ili očisti filtere pa
            pregledaj svu dostupnu opremu.
          </p>
          <Link
            href="/oprema"
            className="mt-2 inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
          >
            Očisti filtere
          </Link>
        </div>
      )}
    </div>
  );
}
