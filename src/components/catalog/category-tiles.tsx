import Image from "next/image";
import Link from "next/link";
import { publicCategoryLabel, type PublicLocale } from "@/lib/i18n/public-messages";
import { machineCountLabel } from "./labels";
import type { CategoryWithCount } from "./queries";

export default function CategoryTiles({
  categories,
  locale,
}: {
  categories: CategoryWithCount[];
  locale: PublicLocale;
}) {
  if (categories.length === 0) return null;

  return (
    <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6 lg:gap-5">
      {categories.map((category) => {
        const name = publicCategoryLabel(locale, category.slug, category.name);
        return (
          <li
            key={category.id}
            className="w-[7.15rem] shrink-0 snap-start sm:w-auto"
          >
            <Link
              href={`/oprema?kategorija=${encodeURIComponent(category.slug)}`}
              className="group flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-panel-soft/75 text-left shadow-sm transition hover:border-brand/40 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:items-center sm:border-transparent sm:bg-transparent sm:text-center sm:shadow-none"
            >
              <span className="relative block h-24 w-full sm:h-32 lg:h-40">
                {category.imageUrl ? (
                  <Image
                    src={category.imageUrl}
                    alt={name}
                    fill
                    sizes="(min-width: 1024px) 190px, (min-width: 640px) 30vw, 115px"
                    className="scale-[1.12] object-contain p-0.5 transition duration-300 group-hover:-translate-y-1 group-hover:scale-[1.18] group-hover:drop-shadow-xl sm:p-1 lg:p-0"
                  />
                ) : null}
              </span>
              <span className="flex min-h-14 w-full flex-col justify-center border-t border-white/8 px-2.5 py-2 sm:min-h-0 sm:border-0 sm:px-1 sm:py-0">
                <span className="line-clamp-2 text-[11px] leading-tight font-bold text-foreground sm:text-sm">
                  {name}
                </span>
                <span className="mt-1 text-[9px] leading-none font-semibold text-brand sm:text-xs">
                  {machineCountLabel(category.equipmentCount, locale)}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
