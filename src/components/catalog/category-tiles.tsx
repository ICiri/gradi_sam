import Image from "next/image";
import Link from "next/link";
import { machineCountLabel } from "./labels";
import type { CategoryWithCount } from "./queries";

/**
 * One row of category cutouts. No boxes or borders around the images:
 * the transparent PNG lifts and scales on hover.
 */
export default function CategoryTiles({
  categories,
}: {
  categories: CategoryWithCount[];
}) {
  if (categories.length === 0) return null;

  return (
    <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
      {categories.map((category) => (
        <li key={category.id} className="w-36 shrink-0 snap-start sm:w-auto">
          <Link
            href={`/oprema?kategorija=${encodeURIComponent(category.slug)}`}
            className="group flex flex-col items-center gap-2 rounded-2xl p-2 text-center focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <span className="relative block h-24 w-full sm:h-28">
              {category.imageUrl ? (
                <Image
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  sizes="(min-width: 1024px) 180px, (min-width: 640px) 30vw, 144px"
                  className="object-contain transition duration-300 group-hover:-translate-y-1 group-hover:scale-105 group-hover:drop-shadow-xl"
                />
              ) : null}
            </span>
            <span className="text-sm font-bold text-navy-900">{category.name}</span>
            <span className="text-xs font-semibold text-amber-600">
              {machineCountLabel(category.equipmentCount)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
