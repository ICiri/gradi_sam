import Image from "next/image";
import Link from "next/link";
import { ImageOff, MapPin } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { isRemoteImageUrl } from "./image-src";
import { pricingUnitLabel } from "./labels";
import type { EquipmentListItem } from "./queries";

export default function EquipmentCard({
  item,
  priority = false,
}: {
  item: EquipmentListItem;
  priority?: boolean;
}) {
  const detailHref = `/oprema/${item.slug}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-panel shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand/35 hover:shadow-xl">
      <Link
        href={detailHref}
        tabIndex={-1}
        aria-hidden
        className="relative block aspect-4/3 bg-panel-soft"
      >
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.imageAlt ?? item.name}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            priority={priority}
            unoptimized={isRemoteImageUrl(item.imageUrl)}
            className="object-contain p-4 transition duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="flex h-full items-center justify-center text-muted">
            <ImageOff className="size-8" aria-hidden />
          </span>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-navy-800 ring-1 ring-black/5">
          {item.categoryName}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="text-base leading-snug font-bold text-foreground">
          <Link
            href={detailHref}
            className="rounded-sm transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            {item.name}
          </Link>
        </h3>

        {item.locationName ? (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
            {item.locationName}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <p className="text-xl font-extrabold text-foreground">
            {formatPrice(item.priceCents, item.pricingUnit)}
          </p>
          <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-muted">
            {pricingUnitLabel(item.pricingUnit)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Link
            href={detailHref}
            className="inline-flex items-center justify-center rounded-xl border border-border px-3 py-2.5 text-sm font-semibold text-foreground transition hover:border-brand/50 hover:bg-panel-soft focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Detalji
          </Link>
          <Link
            href={`${detailHref}#rezervacija`}
            className="inline-flex items-center justify-center rounded-xl bg-brand px-3 py-2.5 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
          >
            Rezerviraj
          </Link>
        </div>
      </div>
    </article>
  );
}
