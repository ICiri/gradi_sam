import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, TriangleAlert } from "lucide-react";
import EquipmentCard from "@/components/catalog/equipment-card";
import FilterBar from "@/components/catalog/filter-bar";
import {
  machineCountLabel,
  pricingUnitFromParam,
  pricingUnitLabel,
} from "@/components/catalog/labels";
import {
  listCategoryOptions,
  searchEquipment,
  type EquipmentFilters,
  type EquipmentSort,
} from "@/components/catalog/queries";
import { parseCatalogDateRange, type CatalogDateErrorCode } from "@/lib/catalog/date-availability";
import { DISPLAY_BRAND } from "@/lib/display-brand";
import { publicCategoryLabel, type PublicLocale } from "@/lib/i18n/public-messages";
import { getPublicI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getPublicI18n();
  return {
    title: `${messages.catalog.title} - ${DISPLAY_BRAND.name}`,
    description: messages.catalog.description,
  };
}

const SORT_PARAMS: Record<string, EquipmentSort> = {
  "cijena-uzlazno": "price-asc",
  "cijena-silazno": "price-desc",
};

function firstParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim();
}

function formatDayKey(dayKey: string, locale: PublicLocale): string {
  const [year, month, day] = dayKey.split("-");
  return locale === "hr" ? `${day}.${month}.${year}.` : `${month}/${day}/${year}`;
}

function dateErrorMessage(code: CatalogDateErrorCode, locale: PublicLocale): string {
  const messages: Record<PublicLocale, Record<CatalogDateErrorCode, string>> = {
    hr: {
      invalid: "Unesi ispravne datume preuzimanja i povrata.",
      reversed: "Datum povrata ne može biti prije preuzimanja.",
      past: "Datum preuzimanja ne može biti u prošlosti.",
      too_far: "Dostupnost možeš provjeriti najviše šest mjeseci unaprijed.",
      too_long: "Odabrano razdoblje može trajati najviše šest mjeseci.",
    },
    en: {
      invalid: "Enter valid pick-up and return dates.",
      reversed: "The return date cannot be before the pick-up date.",
      past: "The pick-up date cannot be in the past.",
      too_far: "Availability can be checked up to six months ahead.",
      too_long: "The selected period can be up to six months long.",
    },
  };
  return messages[locale][code];
}

export default async function OpremaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, { locale, messages }] = await Promise.all([
    searchParams,
    getPublicI18n(),
  ]);

  const kategorijaParam = firstParam(params.kategorija);
  const jedinicaParam = firstParam(params.jedinica);
  const sortParam = firstParam(params.sort);
  const q = firstParam(params.q);
  const lokacija = firstParam(params.lokacija);
  const preuzimanje = firstParam(params.preuzimanje);
  const povrat = firstParam(params.povrat);
  const dateResult = parseCatalogDateRange(preuzimanje, povrat);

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
    dateRange: dateResult.range ?? undefined,
    sort,
  };

  const { items, total } = await searchEquipment(filters);

  const activeFilters = [
    activeCategory
      ? publicCategoryLabel(locale, activeCategory.slug, activeCategory.name)
      : null,
    pricingUnit ? pricingUnitLabel(pricingUnit, locale).toLowerCase() : null,
    lokacija ? `${locale === "hr" ? "lokacija" : "location"}: ${lokacija}` : null,
    q ? `${locale === "hr" ? "pretraga" : "search"}: ${q}` : null,
    dateResult.range
      ? dateResult.range.fromKey === dateResult.range.toKey
        ? `${locale === "hr" ? "datum" : "date"}: ${formatDayKey(dateResult.range.fromKey, locale)}`
        : `${locale === "hr" ? "termin" : "period"}: ${formatDayKey(dateResult.range.fromKey, locale)} - ${formatDayKey(dateResult.range.toKey, locale)}`
      : null,
  ].filter((value): value is string => Boolean(value));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {messages.catalog.title}
          </h1>
          <p className="mt-2 text-sm text-muted">
            <span className="font-bold text-foreground">
              {machineCountLabel(total, locale)}
            </span>
            {activeFilters.length > 0
              ? ` (${activeFilters.join(", ")})`
              : ` ${messages.catalog.availableForBooking}`}
          </p>
        </div>
      </header>

      <div className="mt-6">
        <FilterBar
          categories={categories}
          locale={locale}
          labels={messages}
          values={{
            kategorija: activeCategory?.slug ?? "",
            jedinica: pricingUnit ? jedinicaParam : "",
            q,
            lokacija,
            preuzimanje,
            povrat,
            sort: SORT_PARAMS[sortParam] ? sortParam : "",
          }}
        />
      </div>

      {dateResult.error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-4 py-3 text-sm text-foreground"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <span>
            {dateErrorMessage(dateResult.error.code, locale)}{" "}
            {messages.catalog.invalidDateSuffix}
          </span>
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, itemIndex) => (
            <EquipmentCard
              key={item.id}
              item={item}
              priority={itemIndex === 0}
              locale={locale}
              labels={messages.catalog}
            />
          ))}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-border bg-panel px-6 py-16 text-center shadow-sm">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-panel-soft text-muted">
            <SearchX className="size-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold text-foreground">
            {messages.catalog.noResults}
          </h2>
          <p className="max-w-md text-sm text-muted">
            {messages.catalog.noResultsText}
          </p>
          <Link
            href="/oprema"
            className="mt-2 inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            {messages.catalog.clear}
          </Link>
        </div>
      )}
    </div>
  );
}
