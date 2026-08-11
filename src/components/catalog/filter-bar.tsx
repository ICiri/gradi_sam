import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  localDayKey,
} from "@/lib/booking/price";
import { MAX_CATALOG_DATE_DAYS } from "@/lib/catalog/date-availability";
import {
  publicCategoryLabel,
  type PublicLocale,
  type PublicMessages,
} from "@/lib/i18n/public-messages";
import type { CategoryOption } from "./queries";

export type FilterBarValues = {
  kategorija: string;
  jedinica: string;
  q: string;
  lokacija: string;
  preuzimanje: string;
  povrat: string;
  sort: string;
};

const labelClass =
  "block text-[11px] font-bold tracking-[0.14em] text-muted uppercase";
const fieldClass =
  "h-11 min-w-0 w-full rounded-xl border border-border bg-input px-3 text-sm text-foreground transition placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

/** Listing filters. Plain GET form, so every filter state is a shareable URL. */
export default function FilterBar({
  categories,
  values,
  locale,
  labels,
}: {
  categories: CategoryOption[];
  values: FilterBarValues;
  locale: PublicLocale;
  labels: PublicMessages;
}) {
  const today = localDayKey(new Date());
  const maxDate = dayKeyFromNumber(dayNumberFromKey(today) + MAX_CATALOG_DATE_DAYS);

  return (
    <form
      method="get"
      action="/oprema"
      className="overflow-hidden rounded-2xl border border-border bg-panel p-4 shadow-sm sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <div className="space-y-1.5 xl:col-span-2">
          <label className={labelClass} htmlFor="filter-q">
            {labels.catalog.search}
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={values.q}
            placeholder={labels.catalog.searchPlaceholder}
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="filter-lokacija">
            {labels.catalog.location}
          </label>
          <input
            id="filter-lokacija"
            name="lokacija"
            type="text"
            defaultValue={values.lokacija}
            placeholder={locale === "hr" ? "npr. Zagreb" : "e.g. Berlin"}
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="filter-kategorija">
            {labels.catalog.category}
          </label>
          <select
            id="filter-kategorija"
            name="kategorija"
            defaultValue={values.kategorija}
            className={fieldClass}
          >
            <option value="">{labels.search.allCategories}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>
                {publicCategoryLabel(locale, category.slug, category.name)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="filter-preuzimanje">
            {labels.search.pickup}
          </label>
          <input
            id="filter-preuzimanje"
            name="preuzimanje"
            type="date"
            min={today}
            max={maxDate}
            defaultValue={values.preuzimanje}
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="filter-povrat">
            {labels.search.return}
          </label>
          <input
            id="filter-povrat"
            name="povrat"
            type="date"
            min={today}
            max={maxDate}
            defaultValue={values.povrat}
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="filter-jedinica">
            {labels.catalog.billing}
          </label>
          <select
            id="filter-jedinica"
            name="jedinica"
            defaultValue={values.jedinica}
            className={fieldClass}
          >
            <option value="">{labels.catalog.bothUnits}</option>
            <option value="sat">{labels.catalog.hourly}</option>
            <option value="dan">{labels.catalog.daily}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="filter-sort">
            {labels.catalog.sorting}
          </label>
          <select
            id="filter-sort"
            name="sort"
            defaultValue={values.sort}
            className={fieldClass}
          >
            <option value="">{labels.catalog.newest}</option>
            <option value="cijena-uzlazno">{labels.catalog.priceLow}</option>
            <option value="cijena-silazno">{labels.catalog.priceHigh}</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          {labels.catalog.filter}
        </button>
        <Link
          href="/oprema"
          className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          {labels.catalog.clear}
        </Link>
      </div>
    </form>
  );
}
