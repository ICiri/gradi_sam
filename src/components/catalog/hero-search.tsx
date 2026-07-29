import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import type { CategoryOption } from "./queries";

const labelClass =
  "block text-[11px] font-bold tracking-[0.14em] text-muted uppercase";
const fieldClass =
  "h-12 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-navy-900 transition placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

/**
 * Hero search card. Plain GET form: works without JavaScript and lands on
 * /oprema with the filters already applied.
 */
export default function HeroSearch({
  categories,
}: {
  categories: CategoryOption[];
}) {
  return (
    <form
      action="/oprema"
      method="get"
      className="rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-black/5 sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_auto]">
        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="hero-lokacija">
            Lokacija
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
              placeholder="npr. Zagreb"
              className={`${fieldClass} pl-9`}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="hero-kategorija">
            Kategorija
          </label>
          <select id="hero-kategorija" name="kategorija" defaultValue="" className={fieldClass}>
            <option value="">Sve kategorije</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <span className={`${labelClass} invisible hidden lg:block`} aria-hidden>
            Pretraga
          </span>
          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-6 text-sm font-bold text-white transition hover:bg-navy-800 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Search className="size-4" aria-hidden />
            Pretraži opremu
          </button>
        </div>
      </div>

      <p className="mt-3 text-xs text-muted">
        Ili pregledaj{" "}
        <Link
          href="/oprema"
          className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2 hover:text-navy-700 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          svu dostupnu opremu
        </Link>
        .
      </p>
    </form>
  );
}
