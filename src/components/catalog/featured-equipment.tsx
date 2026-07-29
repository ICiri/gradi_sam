"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, MapPin } from "lucide-react";

import { isRemoteImageUrl } from "./image-src";

export type FeaturedItem = {
  slug: string;
  name: string;
  locationName: string | null;
  priceLabel: string;
  imageUrl: string | null;
  imageAlt: string | null;
};

const ROTATE_MS = 4000;

/**
 * Hero showcase: fades through a few machines, pauses on hover or keyboard
 * focus, and carries the "PREUZMI ODMAH" construction ribbon across the card.
 */
export default function FeaturedEquipment({ items }: { items: FeaturedItem[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || items.length < 2) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused, items.length]);

  if (items.length === 0) return null;

  const activeIndex = index % items.length;

  return (
    <div
      className="w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative aspect-4/3 w-full overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-white/10">
        {items.map((item, itemIndex) => {
          const isActive = itemIndex === activeIndex;
          return (
            <Link
              key={item.slug}
              href={`/oprema/${item.slug}`}
              aria-hidden={!isActive}
              tabIndex={isActive ? undefined : -1}
              className={`absolute inset-0 flex flex-col transition-opacity duration-700 ease-out focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                isActive ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <span className="relative block flex-1 bg-linear-to-b from-white to-surface">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.imageAlt ?? item.name}
                    fill
                    sizes="(min-width: 1024px) 560px, 100vw"
                    priority={itemIndex === 0}
                    unoptimized={isRemoteImageUrl(item.imageUrl)}
                    className="object-contain p-6"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-muted">
                    <ImageOff className="size-8" aria-hidden />
                  </span>
                )}
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                  <span className="size-1.5 rounded-full bg-white" aria-hidden />
                  Dostupno odmah
                </span>
              </span>

              <span className="flex items-end justify-between gap-4 border-t border-black/5 bg-white px-5 py-4">
                <span className="block min-w-0">
                  <span className="block truncate text-sm font-bold text-navy-900 sm:text-base">
                    {item.name}
                  </span>
                  {item.locationName ? (
                    <span className="mt-1 flex items-center gap-1.5 text-xs text-muted sm:text-sm">
                      <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
                      {item.locationName}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-sm font-extrabold text-navy-900 sm:text-base">
                  {item.priceLabel}
                </span>
              </span>
            </Link>
          );
        })}

        {/* Construction tape ribbon across the card corner. */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-[46%] -right-6 -left-6 z-10 -rotate-12"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-45deg, #111827 0 14px, #F4B400 14px 28px)",
          }}
        >
          <p
            className="py-2 text-center text-xs font-extrabold tracking-[0.3em] text-white uppercase sm:text-sm"
            style={{ textShadow: "0 2px 4px rgba(8, 18, 32, 0.95)" }}
          >
            PREUZMI ODMAH
          </p>
        </div>
      </div>

      {items.length > 1 ? (
        <div className="mt-4 flex justify-center gap-2">
          {items.map((item, itemIndex) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => setIndex(itemIndex)}
              aria-label={`Prikaži ${item.name}`}
              aria-current={itemIndex === activeIndex}
              className={`h-2.5 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                itemIndex === activeIndex
                  ? "w-7 bg-brand"
                  : "w-2.5 bg-white/30 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
