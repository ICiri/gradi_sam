import Link from "next/link";
import { CalendarDays, MapPin, Search } from "lucide-react";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  localDayKey,
} from "@/lib/booking/price";
import { MAX_CATALOG_DATE_DAYS } from "@/lib/catalog/date-availability";
import { getPublicI18n } from "@/lib/i18n/server";

const labelClass =
  "block text-[10px] font-bold tracking-[0.08em] text-neutral-300 lg:text-white";
const fieldClass =
  "h-12 min-w-0 w-full rounded-xl border border-white/12 bg-white/6 px-3 text-sm text-white transition placeholder:text-neutral-400 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

export default async function HeroSearch() {
  const { messages } = await getPublicI18n();
  const today = localDayKey(new Date());
  const maxDate = dayKeyFromNumber(dayNumberFromKey(today) + MAX_CATALOG_DATE_DAYS);

  return (
    <form action="/oprema" method="get" className="min-w-0 space-y-3">
      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brand lg:text-navy-900"
          aria-hidden
        />
        <input
          id="hero-q"
          name="q"
          type="search"
          aria-label={messages.search.equipment}
          placeholder={messages.search.equipmentPlaceholder}
          className="h-14 min-w-0 w-full rounded-xl border border-white/15 bg-panel-soft/92 pr-4 pl-12 text-sm text-foreground shadow-xl backdrop-blur placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:bg-white lg:text-navy-900 lg:placeholder:text-neutral-500"
        />
      </div>

      <div className="grid min-w-0 gap-3 rounded-2xl border border-white/12 bg-navy-900/88 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl sm:grid-cols-2 lg:max-w-[45rem] lg:grid-cols-[1.12fr_1fr_1fr_auto]">
        <div className="min-w-0 space-y-1.5">
          <label className={labelClass} htmlFor="hero-lokacija">
            {messages.search.location}
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand"
              aria-hidden
            />
            <input
              id="hero-lokacija"
              name="lokacija"
              type="text"
              autoComplete="address-level2"
              placeholder={messages.search.locationPlaceholder}
              className={`${fieldClass} pl-9`}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label className={labelClass} htmlFor="hero-preuzimanje">
            {messages.search.pickup}
          </label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand" aria-hidden />
            <input
              id="hero-preuzimanje"
              name="preuzimanje"
              type="date"
              min={today}
              max={maxDate}
              className={`${fieldClass} pl-9`}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label className={labelClass} htmlFor="hero-povrat">
            {messages.search.return}
          </label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand" aria-hidden />
            <input
              id="hero-povrat"
              name="povrat"
              type="date"
              min={today}
              max={maxDate}
              className={`${fieldClass} pl-9`}
            />
          </div>
        </div>

        <div className="flex items-end sm:col-span-2 lg:col-span-1">
          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-extrabold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            {messages.search.action}
            <span aria-hidden>→</span>
          </button>
        </div>
      </div>

      <p className="max-w-xl text-xs text-neutral-300">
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
