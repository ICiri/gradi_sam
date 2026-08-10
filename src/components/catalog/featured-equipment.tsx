"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";

import type { PublicMessages } from "@/lib/i18n/public-messages";
import { isRemoteImageUrl } from "./image-src";

export type FeaturedItem = {
  id: string;
  slug: string;
  name: string;
  locationName: string | null;
  priceLabel: string;
  imageUrl: string | null;
  imageAlt: string | null;
};

const ROTATE_MS = 6000;

export default function FeaturedEquipment({
  items,
  labels,
}: {
  items: FeaturedItem[];
  labels: PublicMessages["carousel"];
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const update = () => setPageHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (paused || pageHidden || reducedMotion || items.length < 2) return;

    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % items.length);
    }, ROTATE_MS);

    return () => window.clearTimeout(timer);
  }, [index, items.length, pageHidden, paused, reducedMotion]);

  useEffect(() => {
    if (items.length < 2) return;
    const upcoming = items[(index + 1) % items.length]?.imageUrl;
    if (!upcoming) return;

    const image = new window.Image();
    image.src = upcoming;
    void image.decode?.().catch(() => undefined);
  }, [index, items]);

  if (items.length === 0) return null;

  const activeIndex = index % items.length;
  const activeItem = items[activeIndex];
  const goPrev = () => setIndex((current) => (current - 1 + items.length) % items.length);
  const goNext = () => setIndex((current) => (current + 1) % items.length);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={labels.label}
      className="relative h-[16rem] w-full sm:h-[22rem] lg:h-[33rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {items.map((item, itemIndex) => {
        const isActive = itemIndex === activeIndex;

        return (
          <Link
            key={item.id}
            href={`/oprema/${item.slug}`}
            aria-hidden={!isActive}
            aria-label={`${labels.show} ${item.name}`}
            tabIndex={isActive ? 0 : -1}
            className={`absolute inset-0 transition-opacity duration-300 ease-linear motion-reduce:transition-none ${
              isActive ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0"
            }`}
          >
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.imageAlt ?? item.name}
                fill
                sizes="(min-width: 1280px) 720px, (min-width: 768px) 52vw, 68vw"
                priority={itemIndex === 0}
                unoptimized={isRemoteImageUrl(item.imageUrl)}
                className="origin-bottom object-contain object-bottom drop-shadow-[0_26px_24px_rgba(0,0,0,0.55)] lg:translate-y-6 lg:scale-[0.86]"
              />
            ) : (
              <span className="flex h-full items-center justify-center text-neutral-300">
                <ImageOff className="size-10" aria-hidden />
              </span>
            )}
          </Link>
        );
      })}

      {items.length > 1 ? (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label={labels.previous}
            className="absolute left-0 top-1/2 z-20 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-navy-900/70 text-white shadow-lg backdrop-blur transition hover:border-brand/50 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:left-2 lg:size-12"
          >
            <ChevronLeft className="size-5 lg:size-6" aria-hidden />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label={labels.next}
            className="absolute right-0 top-1/2 z-20 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-navy-900/70 text-white shadow-lg backdrop-blur transition hover:border-brand/50 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:right-2 lg:size-12"
          >
            <ChevronRight className="size-5 lg:size-6" aria-hidden />
          </button>

          <div className="absolute bottom-1 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 lg:bottom-3">
            {items.map((item, itemIndex) => {
              const active = itemIndex === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIndex(itemIndex)}
                  aria-label={`${labels.show} ${item.name}`}
                  className={`rounded-full transition focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                    active
                      ? "h-2.5 w-8 bg-brand"
                      : "size-2.5 bg-white/65 hover:bg-white"
                  }`}
                />
              );
            })}
          </div>
        </>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {activeItem.name}. {labels.available}.
      </p>
    </div>
  );
}
