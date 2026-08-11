import Image from "next/image";
import { BadgeCheck } from "lucide-react";
import FeaturedEquipment, {
  type FeaturedItem,
} from "@/components/catalog/featured-equipment";
import HeroSearch from "@/components/catalog/hero-search";
import { getPublicI18n } from "@/lib/i18n/server";
import AvailabilityTape from "./availability-tape";

export default async function HomeHero({ featured }: { featured: FeaturedItem[] }) {
  const { locale, messages } = await getPublicI18n();
  const isCroatian = locale === "hr";

  return (
    <section className="relative isolate overflow-hidden bg-navy-900 text-white lg:min-h-[32rem]">
      <Image
        src="/images/home/construction-site.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-30 object-cover object-[58%_center] sm:object-[60%_center] lg:object-center"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 bg-[linear-gradient(180deg,rgba(8,18,32,0.9)_0%,rgba(8,18,32,0.62)_45%,rgba(8,18,32,0.94)_100%)] lg:bg-[linear-gradient(90deg,rgba(8,18,32,0.98)_0%,rgba(8,18,32,0.91)_31%,rgba(8,18,32,0.38)_65%,rgba(8,18,32,0.2)_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_84%_38%,rgba(244,180,0,0.18),transparent_29%)]"
      />

      <div className="mx-auto w-full max-w-7xl px-4 pt-5 pb-5 sm:pt-8 sm:pb-7 lg:py-6">
        <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(9.5rem,1.1fr)] items-end gap-0 sm:grid-cols-[minmax(0,0.82fr)_minmax(15rem,1.18fr)] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-center lg:gap-6">
          <div className="relative z-20 min-w-0 self-center pb-4 sm:max-w-xl sm:pb-7 lg:pb-2">
            <p className="text-[8px] font-black tracking-[0.13em] text-brand uppercase sm:text-xs">
              {messages.home.eyebrow}
            </p>

            <h1 className="mt-2 text-[1.82rem] leading-[0.97] font-black tracking-[-0.05em] text-balance sm:mt-4 sm:text-5xl lg:text-[3.2rem] lg:leading-[1.02]">
              {isCroatian ? (
                <>
                  <span className="block">
                    Unajmi <span className="text-brand">moćnu</span>
                  </span>
                  <span className="block">opremu,</span>
                  <span className="block lg:hidden">bilo kada,</span>
                  <span className="block lg:hidden">bilo gdje.</span>
                  <span className="hidden lg:block">bilo kada, bilo gdje.</span>
                </>
              ) : (
                <>
                  <span className="block">
                    Rent <span className="text-brand">powerful</span>
                  </span>
                  <span className="block">equipment,</span>
                  <span className="block lg:hidden">anytime,</span>
                  <span className="block lg:hidden">anywhere.</span>
                  <span className="hidden lg:block">anytime, anywhere.</span>
                </>
              )}
            </h1>

            <p className="mt-3 max-w-lg text-[10px] leading-relaxed text-neutral-300 sm:mt-5 sm:text-base lg:text-lg">
              {isCroatian
                ? "Pouzdana oprema za ozbiljne poslove. Brzo, jednostavno i sigurno."
                : "Reliable equipment for demanding jobs. Fast, simple, and secure."}
            </p>

            <ul className="mt-4 hidden flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-neutral-100 sm:flex lg:mt-6">
              <li className="flex items-center gap-2">
                <BadgeCheck className="size-4 text-brand" aria-hidden />
                {messages.home.verified}
              </li>
              <li className="flex items-center gap-2">
                <BadgeCheck className="size-4 text-brand" aria-hidden />
                {messages.home.clearPrice}
              </li>
            </ul>
          </div>

          {featured.length > 0 ? (
            <div className="relative z-10 min-w-0 self-end lg:-mb-8">
              <FeaturedEquipment items={featured} labels={messages.carousel} />
              <AvailabilityTape label={messages.carousel.available} />
            </div>
          ) : null}
        </div>

        <div className="relative z-30 -mt-1 min-w-0 sm:-mt-2 lg:-mt-14">
          <HeroSearch />
        </div>
      </div>
    </section>
  );
}
