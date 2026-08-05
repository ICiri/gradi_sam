import Image from "next/image";
import { BadgeCheck } from "lucide-react";
import FeaturedEquipment, {
  type FeaturedItem,
} from "@/components/catalog/featured-equipment";
import HeroSearch from "@/components/catalog/hero-search";
import { getPublicI18n } from "@/lib/i18n/server";
import AvailabilityTape from "./availability-tape";

export default async function HomeHero({ featured }: { featured: FeaturedItem[] }) {
  const { messages } = await getPublicI18n();

  return (
    <section className="relative isolate overflow-hidden bg-navy-900 text-white lg:min-h-[42rem]">
      <Image
        src="/images/home/construction-site.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-30 object-cover object-[61%_center] lg:object-center"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 bg-[linear-gradient(180deg,rgba(8,18,32,0.82)_0%,rgba(8,18,32,0.48)_50%,rgba(8,18,32,0.94)_100%)] lg:bg-[linear-gradient(90deg,rgba(8,18,32,0.97)_0%,rgba(8,18,32,0.82)_38%,rgba(8,18,32,0.22)_72%,rgba(8,18,32,0.42)_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_92%_42%,rgba(244,180,0,0.24),transparent_34%)]"
      />

      <div className="mx-auto grid w-full max-w-7xl items-center gap-5 px-4 py-10 sm:py-14 lg:grid-cols-[0.9fr_1.1fr] lg:grid-rows-[auto_auto] lg:gap-x-6 lg:gap-y-6 lg:py-16">
        <div className="relative z-30 order-1 min-w-0 max-w-xl lg:col-start-1 lg:row-start-1">
          <p className="text-[11px] font-black tracking-[0.1em] text-brand uppercase sm:text-xs">
            {messages.home.eyebrow}
          </p>
          <h1 className="mt-4 text-4xl leading-[1.02] font-black tracking-[-0.035em] text-balance sm:text-5xl lg:text-[3.55rem]">
            <span className="block">{messages.home.headlineLead}</span>
            <span className="mt-1 block text-brand">{messages.home.headlineAccent}</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-neutral-200 sm:text-lg">
            {messages.home.description}
          </p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-neutral-200 sm:text-sm">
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
          <div className="relative z-10 order-2 -mx-2 min-w-0 sm:mx-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:pl-1">
            <FeaturedEquipment items={featured} labels={messages.carousel} />
            <AvailabilityTape />
          </div>
        ) : null}

        <div className="relative z-30 order-3 min-w-0 lg:col-start-1 lg:row-start-2 lg:col-span-2">
          <HeroSearch />
        </div>
      </div>
    </section>
  );
}
