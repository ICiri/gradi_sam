"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  MapPin,
  Pause,
  Play,
} from "lucide-react";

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
  const rootRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const goTo = useCallback(
    (nextIndex: number) => {
      if (items.length === 0) return;
      setIndex((current) => {
        const normalized = ((nextIndex % items.length) + items.length) % items.length;
        if (normalized !== current) setPreviousIndex(current);
        return normalized;
      });
    },
    [items.length],
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const previous = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const update = () => setPageHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (
      reducedMotion ||
      interactionPaused ||
      manuallyPaused ||
      pageHidden ||
      items.length < 2
    ) {
      return;
    }
    const timer = window.setTimeout(next, ROTATE_MS);
    return () => window.clearTimeout(timer);
  }, [interactionPaused, items.length, manuallyPaused, next, pageHidden, reducedMotion]);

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

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={labels.label}
      className="relative w-full"
      onMouseEnter={() => setInteractionPaused(true)}
      onMouseLeave={() => setInteractionPaused(false)}
      onFocusCapture={() => setInteractionPaused(true)}
      onBlurCapture={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setInteractionPaused(false);
        }
      }}
    >
      <div className="relative min-h-[21rem] overflow-visible sm:min-h-[26rem] lg:min-h-[32rem]">
        {items.map((item, itemIndex) => {
          const isActive = itemIndex === activeIndex;
          const isOutgoing = itemIndex === previousIndex;
          return (
            <Link
              key={item.id}
              href={`/oprema/${item.slug}`}
              aria-hidden={!isActive}
              tabIndex={isActive ? undefined : -1}
              className={`absolute inset-0 z-10 transition-[opacity,transform] duration-[800ms] ease-out motion-reduce:transition-none ${
                isActive
                  ? "translate-x-0 opacity-100"
                  : isOutgoing
                    ? "pointer-events-none -translate-x-4 opacity-0"
                    : "pointer-events-none translate-x-6 opacity-0"
              }`}
            >
              <span className="absolute inset-x-0 top-0 bottom-20 block sm:bottom-18">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.imageAlt ?? item.name}
                    fill
                    sizes="(min-width: 1280px) 620px, (min-width: 768px) 52vw, 100vw"
                    priority={itemIndex === 0}
                    unoptimized={isRemoteImageUrl(item.imageUrl)}
                    className="object-contain object-bottom drop-shadow-[0_22px_18px_rgba(0,0,0,0.48)]"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-neutral-300">
                    <ImageOff className="size-10" aria-hidden />
                  </span>
                )}
              </span>

              <span className="absolute right-2 bottom-2 left-2 flex items-end justify-between gap-3 rounded-2xl border border-white/15 bg-navy-900/78 px-4 py-3 text-white shadow-xl backdrop-blur-md sm:right-8 sm:left-8">
                <span className="block min-w-0">
                  <span className="flex items-center gap-2 text-[10px] font-extrabold tracking-[0.16em] text-brand uppercase">
                    <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                    {labels.available}
                  </span>
                  <span className="mt-1 block truncate text-sm font-extrabold sm:text-base">
                    {item.name}
                  </span>
                  {item.locationName ? (
                    <span className="mt-1 flex items-center gap-1.5 text-xs text-neutral-300">
                      <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden />
                      {item.locationName}
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-extrabold sm:text-base">{item.priceLabel}</span>
                  <ArrowUpRight className="size-4 text-brand" aria-hidden />
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {items.length > 1 ? (
        <div className="relative z-30 mt-2 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={previous}
            aria-label={labels.previous}
            className="inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-navy-900/70 text-white backdrop-blur transition hover:border-brand hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>

          <div className="flex items-center gap-1.5" aria-label="Odabir stroja">
            {items.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(itemIndex)}
                aria-label={`${labels.show} ${item.name}`}
                aria-current={itemIndex === activeIndex}
                className={`h-2.5 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                  itemIndex === activeIndex
                    ? "w-7 bg-brand"
                    : "w-2.5 bg-white/35 hover:bg-white/70"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={next}
            aria-label={labels.next}
            className="inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-navy-900/70 text-white backdrop-blur transition hover:border-brand hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setManuallyPaused((value) => !value)}
            aria-label={manuallyPaused ? labels.play : labels.pause}
            aria-pressed={manuallyPaused}
            className="ml-1 inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-navy-900/70 text-white backdrop-blur transition hover:border-brand hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            {manuallyPaused ? (
              <Play className="size-3.5" aria-hidden />
            ) : (
              <Pause className="size-3.5" aria-hidden />
            )}
          </button>
        </div>
      ) : null}
    </div>
  );
}
