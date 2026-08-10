import Image from "next/image";
import Link from "next/link";
import { machineCountLabel } from "./labels";
import type { CategoryWithCount } from "./queries";

export default function CategoryTiles({
  categories,
}: {
  categories: CategoryWithCount[];
}) {
  if (categories.length === 0) return null;

  return (
    <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
      {categories.map((category) => (
        <li key={category.id} className="w-[calc((100vw-3.5rem)/5)] max-w-[5.5rem] shrink-0 snap-start sm:w-auto sm:max-w-none">
          <Link
            href={`/oprema?kategorija=${encodeURIComponent(category.slug)}`}
            className="group flex h-full flex-col items-center gap-1 rounded-lg border border-white/8 bg-panel-soft/70 p-1 text-center shadow-sm transition hover:border-brand/35 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:gap-2 sm:rounded-xl sm:border-transparent sm:bg-transparent sm:p-2 sm:shadow-none"
          >
            <span className="relative block h-[3.1rem] w-full sm:h-28">
              {category.imageUrl ? (
                <Image
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  sizes="(min-width: 1024px) 180px, (min-width: 640px) 30vw, 18vw"
                  className="object-contain transition duration-300 group-hover:-translate-y-1 group-hover:scale-105 group-hover:drop-shadow-xl"
                />
              ) : null}
            </span>
            <span className="line-clamp-2 text-[8px] leading-[1.05] font-bold text-foreground sm:text-sm">
              {category.name}
            </span>
            <span className="text-[7px] leading-none font-semibold text-brand sm:text-xs">
              {machineCountLabel(category.equipmentCount)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
