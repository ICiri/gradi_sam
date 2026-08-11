import type { ComponentType } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  ClipboardCheck,
  KeyRound,
  LockKeyhole,
  ReceiptText,
  Search,
} from "lucide-react";
import { getPublicI18n } from "@/lib/i18n/server";
import { formatPrice } from "@/lib/format";
import CategoryTiles from "@/components/catalog/category-tiles";
import EquipmentCard from "@/components/catalog/equipment-card";
import type { FeaturedItem } from "@/components/catalog/featured-equipment";
import HomeHero from "@/components/home/home-hero";
import {
  listCategoriesWithCounts,
  listImmediatelyAvailableEquipment,
} from "@/components/catalog/queries";

export const dynamic = "force-dynamic";

type IconComponent = ComponentType<{ className?: string }>;

const HERO_CATEGORY_ORDER = [
  "rovokopaci",
  "bageri",
  "utovarivaci",
  "vilicari",
  "mjesalice",
  "agregati",
];

const HERO_CUTOUTS: Record<string, string> = {
  bageri: "/images/categories/excavator.png",
  utovarivaci: "/images/categories/skid-steer.png",
  vilicari: "/images/categories/forklift.png",
  rovokopaci: "/images/categories/backhoe-loader.png",
  mjesalice: "/images/categories/concrete-mixer.png",
  agregati: "/images/categories/generator.png",
};

const STEP_ICONS: IconComponent[] = [Search, CalendarDays, ClipboardCheck, KeyRound];
const TRUST_ICONS: IconComponent[] = [
  CalendarCheck2,
  ReceiptText,
  ClipboardCheck,
  LockKeyhole,
];

export default async function Home() {
  const [categories, items, { locale, messages }] = await Promise.all([
    listCategoriesWithCounts(),
    listImmediatelyAvailableEquipment(5),
    getPublicI18n(),
  ]);

  const orderedItems = [...items].sort((a, b) => {
    const aIndex = HERO_CATEGORY_ORDER.indexOf(a.categorySlug);
    const bIndex = HERO_CATEGORY_ORDER.indexOf(b.categorySlug);
    return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
  });

  const categoryCutouts = new Map(
    categories.map((category) => [category.slug, category.imageUrl] as const),
  );

  const featured: FeaturedItem[] = orderedItems.map((item) => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    locationName: item.locationName,
    priceLabel: formatPrice(item.priceCents, item.pricingUnit, locale),
    // Prefer transparent category cutouts so only the machine changes in the hero.
    imageUrl:
      HERO_CUTOUTS[item.categorySlug] ??
      categoryCutouts.get(item.categorySlug) ??
      item.imageUrl,
    imageAlt: item.imageAlt,
  }));

  return (
    <div className="flex flex-col">
      <HomeHero featured={featured} />

      {/* KATEGORIJE — compact cards on mobile, clean cutouts on desktop */}
      <section className="bg-panel">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:py-10 lg:py-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="hidden text-[11px] font-black tracking-[0.12em] text-brand uppercase lg:block">
                {messages.home.browseEyebrow}
              </p>
              <h2 className="text-base font-extrabold tracking-tight text-foreground sm:text-2xl lg:mt-1 lg:text-3xl">
                {messages.home.browseTitle}
              </h2>
            </div>
            <Link
              href="/oprema"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1 py-1 text-[9px] font-bold text-foreground transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:text-sm"
            >
              {messages.home.viewAll}
              <ArrowRight className="size-3 text-brand sm:size-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-3 sm:mt-7">
            <CategoryTiles categories={categories} locale={locale} />
          </div>
        </div>
      </section>

      {/* Mobile-only featured row, matching the compact reference layout. */}
      {orderedItems.length > 0 ? (
        <section className="bg-surface px-4 py-4 lg:hidden">
          <div className="mx-auto w-full max-w-7xl">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-base font-extrabold tracking-tight text-foreground">
                {messages.home.featuredTitle}
              </h2>
              <Link
                href="/oprema"
                className="inline-flex items-center gap-1 text-[9px] font-bold text-foreground transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
              >
                {messages.home.viewAll}
                <ArrowRight className="size-3 text-brand" aria-hidden />
              </Link>
            </div>

            <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible">
              {orderedItems.slice(0, 5).map((item, itemIndex) => (
                <EquipmentCard
                  key={item.id}
                  item={item}
                  priority={itemIndex === 0}
                  variant="home"
                  locale={locale}
                  labels={messages.catalog}
                  featuredLabel={messages.home.featuredBadge}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* TRUST STRIP — immediately after categories on desktop and featured row on mobile. */}
      <section className="bg-panel px-2 pb-3 sm:px-4 sm:pb-10 lg:pb-14">
        <div className="mx-auto w-full max-w-7xl">
          <ul className="grid grid-cols-4 divide-x divide-border overflow-hidden rounded-xl border border-border bg-panel-soft/45 shadow-sm sm:rounded-2xl sm:p-2 lg:rounded-3xl lg:p-3">
            {messages.home.trust.map((item, index) => {
              const Icon = TRUST_ICONS[index];
              return (
                <li
                  key={item.title}
                  className="flex min-w-0 flex-col items-center gap-1 px-1.5 py-2 text-center sm:flex-row sm:items-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left"
                >
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-panel text-brand ring-1 ring-border sm:size-10 sm:rounded-xl">
                    <Icon className="size-3 sm:size-5" />
                  </span>
                  <span className="block min-w-0">
                    <span className="block text-[7px] leading-tight font-bold text-foreground sm:text-sm">
                      {item.title}
                    </span>
                    <span className="mt-1 hidden text-xs leading-relaxed text-muted sm:block">
                      {item.text}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* KAKO RADI */}
      <section id="kako-radi" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pb-14 lg:pb-16">
        <div className="rounded-3xl border border-border bg-panel p-6 shadow-sm sm:p-10">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {messages.home.howTitle}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            {messages.home.howDescription}
          </p>

          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {messages.home.steps.map((step, stepIndex) => {
              const Icon = STEP_ICONS[stepIndex];
              return (
                <li key={step.title} className="flex flex-col gap-3">
                  <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand text-navy-900">
                    <Icon className="size-6" />
                  </span>
                  <span className="text-xs font-bold tracking-[0.16em] text-muted uppercase">
                    {messages.home.stepLabel} {stepIndex + 1}
                  </span>
                  <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted">{step.text}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* CTA ZA NAJMODAVCE */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-4">
        <div className="flex flex-col items-start gap-6 rounded-3xl bg-navy-800 p-8 text-white sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {messages.home.providerTitle}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base">
              {messages.home.providerDescription}
            </p>
          </div>
          <Link
            href="/registracija?tip=najmodavac"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            {messages.home.providerAction}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  );
}
