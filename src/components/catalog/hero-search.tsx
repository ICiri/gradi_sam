import Link from "next/link";
import { CalendarDays, MapPin, Search, SlidersHorizontal } from "lucide-react";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  localDayKey,
} from "@/lib/booking/price";
import { MAX_CATALOG_DATE_DAYS } from "@/lib/catalog/date-availability";
import { getPublicI18n } from "@/lib/i18n/server";

const labelClass =
  "block truncate text-[7px] font-bold tracking-[0.04em] text-neutral-400 sm:text-[9px] lg:text-[10px] lg:text-white";
const fieldClass =
  "h-9 min-w-0 w-full rounded-lg border border-white/10 bg-white/5 px-2 text-[9px] text-white transition placeholder:text-neutral-500 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:h-10 sm:text-xs lg:h-12 lg:rounded-xl lg:px-3 lg:text-sm";

export default async function HeroSearch() {
  const { messages } = await getPublicI18n();
  const today = localDayKey(new Date());
  const maxDate = dayKeyFromNumber(dayNumberFromKey(today) + MAX_CATALOG_DATE_DAYS);

  return (
    <form action="/oprema" method="get" className="min-w-0 space-y-2.5 lg:space-y-3">
      <div className="relative w-full lg:max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400 lg:left-4 lg:size-5 lg:text-navy-900"
          aria-hidden
        />
        <input
          id="hero-q"
          name="q"
          type="search"
          aria-label={messages.search.equipment}
          placeholder={messages.search.equipmentPlaceholder}
          className="h-12 min-w-0 w-full rounded-xl border border-white/12 bg-navy-900/88 pr-12 pl-10 text-xs text-white shadow-xl backdrop-blur placeholder:text-neutral-400 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:h-14 lg:bg-white lg:pr-4 lg:pl-12 lg:text-sm lg:text-navy-900 lg:placeholder:text-neutral-500"
        />
        <SlidersHorizontal
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-neutral-400 lg:hidden"
          aria-hidden
        />
      </div>

      <div
        id="hero-filteri"
        className="grid min-w-0 grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5 rounded-xl border border-white/10 bg-navy-900/90 p-2 shadow-2xl shadow-black/30 backdrop-blur-xl sm:gap-2 sm:p-3 lg:max-w-[45rem] lg:grid-cols-[1.12fr_1fr_1fr_auto] lg:gap-3 lg:rounded-2xl lg:p-4"
      >
        <div className="min-w-0 space-y-1">
          <label className={labelClass} htmlFor="hero-lokacija">
            {messages.search.location}
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-brand sm:size-3.5 lg:left-3 lg:size-4"
              aria-hidden
            />
            <input
              id="hero-lokacija"
              name="lokacija"
              type="text"
              autoComplete="address-level2"
              placeholder={messages.search.locationPlaceholder}
              className={`${fieldClass} pl-6 lg:pl-9`}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1">
          <label className={labelClass} htmlFor="hero-preuzimanje">
            {messages.search.pickup}
          </label>
          <div className="relative">
            <CalendarDays
              className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-neutral-400 sm:size-3.5 lg:left-3 lg:size-4 lg:text-brand"
              aria-hidden
            />
            <input
              id="hero-preuzimanje"
              name="preuzimanje"
              type="date"
              min={today}
              max={maxDate}
              className={`${fieldClass} pl-6 lg:pl-9`}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1">
          <label className={labelClass} htmlFor="hero-povrat">
            {messages.search.return}
          </label>
          <div className="relative">
            <CalendarDays
              className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-neutral-400 sm:size-3.5 lg:left-3 lg:size-4 lg:text-brand"
              aria-hidden
            />
            <input
              id="hero-povrat"
              name="povrat"
              type="date"
              min={today}
              max={maxDate}
              className={`${fieldClass} pl-6 lg:pl-9`}
            />
          </div>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-brand px-3 text-[9px] font-extrabold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:h-10 sm:px-4 sm:text-xs lg:h-12 lg:rounded-xl lg:px-6 lg:text-sm"
          >
            <span className="hidden sm:inline">{messages.search.action}</span>
            <span aria-hidden>→</span>
          </button>
        </div>
      </div>

      <p className="hidden max-w-xl text-xs text-neutral-300 lg:block">
        {messages.search.dateNote}{" "}
        <Link
          href="/oprema"
          className="font-semibold text-white underline decoration-brand decoration-2 underline-offset-2 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          {messages.search.browseAll}
        </Link>
        .
      </p>
    </form>
  );
}
