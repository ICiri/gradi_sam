import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Building2,
  ChevronRight,
  ExternalLink,
  ImageOff,
  MapPin,
} from "lucide-react";
import BookingPanel from "@/components/booking/booking-panel";
import { isRemoteImageUrl } from "@/components/catalog/image-src";
import { formatEur, formatPrice } from "@/lib/format";
import { pricingUnitLabel, pricingUnitPhrase } from "@/components/catalog/labels";
import { getEquipmentBySlug } from "@/components/catalog/queries";
import { DISPLAY_BRAND } from "@/lib/display-brand";

export const dynamic = "force-dynamic";

// Do NOT add a loading.tsx to this segment or to /oprema: the Suspense boundary
// it creates would contain the notFound() below, and Next would answer unknown
// slugs with HTTP 200 (soft 404) instead of a real 404. The listing keeps its
// skeleton through the (lista) route group.

type DetailPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = await getEquipmentBySlug(slug);

  if (!item) {
    return { title: `Oprema nije pronađena - ${DISPLAY_BRAND.name}` };
  }

  const fallback = `${item.name} u najmu za ${formatPrice(item.priceCents, item.pricingUnit)}${
    item.locationName ? `, preuzimanje u ${item.locationName}` : ""
  }.`;

  return {
    title: `${item.name} - ${DISPLAY_BRAND.name}`,
    description: item.description ?? fallback,
  };
}

export default async function EquipmentDetailPage({ params }: DetailPageProps) {
  const { slug } = await params;
  const item = await getEquipmentBySlug(slug);

  if (!item) notFound();

  const mainImage = item.images[0] ?? null;
  const mapsQuery =
    item.latitude !== null && item.longitude !== null
      ? encodeURIComponent(`${item.latitude},${item.longitude}`)
      : null;
  const pickupAddress = item.address ?? item.providerPickupAddress;

  const specs: { label: string; value: React.ReactNode }[] = [
    {
      label: "Kategorija",
      value: (
        <Link
          href={`/oprema?kategorija=${encodeURIComponent(item.categorySlug)}`}
          className="rounded-sm font-semibold text-foreground underline decoration-brand decoration-2 underline-offset-2 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          {item.categoryName}
        </Link>
      ),
    },
    { label: "Jedinica naplate", value: pricingUnitLabel(item.pricingUnit) },
    ...(item.depositCents > 0
      ? [{ label: "Polog", value: formatEur(item.depositCents) }]
      : []),
    {
      label: "Lokacija",
      value: item.locationName ?? pickupAddress ?? "Po dogovoru s najmodavcem",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 lg:py-12">
      <nav aria-label="Navigacija po stranicama" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link
              href="/oprema"
              className="rounded-sm font-semibold transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              Oprema
            </Link>
          </li>
          <li aria-hidden className="flex items-center">
            <ChevronRight className="size-4" />
          </li>
          <li>
            <Link
              href={`/oprema?kategorija=${encodeURIComponent(item.categorySlug)}`}
              className="rounded-sm font-semibold transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              {item.categoryName}
            </Link>
          </li>
          <li aria-hidden className="flex items-center">
            <ChevronRight className="size-4" />
          </li>
          <li aria-current="page" className="text-foreground">
            {item.name}
          </li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        {/* LIJEVI STUPAC */}
        <div className="space-y-6 lg:col-span-2">
          <header>
            <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">
              {item.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
              <span className="rounded-full bg-panel px-3 py-1 font-semibold text-navy-800 border border-border">
                {item.categoryName}
              </span>
              {item.locationName ? (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4 text-brand" aria-hidden />
                  {item.locationName}
                </span>
              ) : null}
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                Dostupno odmah
              </span>
            </div>
          </header>

          {/* GALERIJA */}
          <section
            aria-label="Fotografije opreme"
            className="rounded-3xl bg-panel p-4 shadow-sm border border-border"
          >
            <div className="relative aspect-4/3 w-full overflow-hidden rounded-2xl bg-panel-soft">
              {mainImage ? (
                <Image
                  src={mainImage.url}
                  alt={mainImage.altText ?? item.name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 720px, 100vw"
                  unoptimized={isRemoteImageUrl(mainImage.url)}
                  className="object-contain p-6"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-muted">
                  <ImageOff className="size-10" aria-hidden />
                </span>
              )}
            </div>

            {item.images.length > 1 ? (
              <ul className="mt-4 grid grid-cols-4 gap-3">
                {item.images.map((image) => (
                  <li
                    key={image.id}
                    className="relative aspect-4/3 overflow-hidden rounded-xl bg-panel-soft border border-border"
                  >
                    <Image
                      src={image.url}
                      alt={image.altText ?? item.name}
                      fill
                      sizes="(min-width: 1024px) 160px, 22vw"
                      unoptimized={isRemoteImageUrl(image.url)}
                      className="object-contain p-2"
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {/* OPIS */}
          <section className="rounded-3xl bg-panel p-6 shadow-sm border border-border sm:p-8">
            <h2 className="text-lg font-bold text-foreground">Opis</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {item.description ??
                `${item.name} dostupan je za najam ${pricingUnitPhrase(item.pricingUnit)}. Detalje zatraži od najmodavca prije preuzimanja.`}
            </p>

            <h3 className="mt-8 text-sm font-bold tracking-[0.14em] text-muted uppercase">
              Specifikacije
            </h3>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {specs.map((spec) => (
                <div key={spec.label} className="rounded-2xl bg-surface px-4 py-3">
                  <dt className="text-xs font-bold tracking-[0.12em] text-muted uppercase">
                    {spec.label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* NAJMODAVAC */}
          <section className="rounded-3xl bg-panel p-6 shadow-sm border border-border sm:p-8">
            <h2 className="text-lg font-bold text-foreground">Najmodavac</h2>
            <div className="mt-4 flex items-start gap-4">
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-foreground">
                <Building2 className="size-6" aria-hidden />
              </span>
              <div>
                <p className="text-base font-bold text-foreground">{item.providerName}</p>
                {item.providerPickupAddress ? (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
                    {item.providerPickupAddress}
                  </p>
                ) : null}
                {item.providerDescription ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {item.providerDescription}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {/* LOKACIJA */}
          <section className="rounded-3xl bg-panel p-6 shadow-sm border border-border sm:p-8">
            <h2 className="text-lg font-bold text-foreground">Lokacija preuzimanja</h2>
            <p className="mt-3 flex items-start gap-2 text-sm text-muted">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <span>
                {pickupAddress ?? item.locationName ?? "Adresa se dogovara s najmodavcem."}
                {item.locationName && pickupAddress ? (
                  <span className="block text-muted">{item.locationName}</span>
                ) : null}
              </span>
            </p>

            {mapsQuery ? (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
              >
                <MapPin className="size-4" aria-hidden />
                Otvori u Google kartama
                <ExternalLink className="size-3.5 text-muted" aria-hidden />
              </a>
            ) : null}
          </section>
        </div>

        {/* DESNI STUPAC */}
        <aside className="lg:col-span-1">
          <div className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-3xl bg-navy-900 p-6 text-white shadow-lg">
              <p className="text-[11px] font-bold tracking-[0.16em] text-neutral-400 uppercase">
                Cijena najma
              </p>
              <p className="mt-2 text-3xl font-extrabold">
                {formatPrice(item.priceCents, item.pricingUnit)}
              </p>
              <p className="mt-2 text-sm text-neutral-300">
                Naplata {pricingUnitPhrase(item.pricingUnit)}
                {item.depositCents > 0
                  ? `, polog ${formatEur(item.depositCents)}`
                  : ", bez pologa"}
              </p>
            </div>

            <div id="rezervacija" className="scroll-mt-28">
              <BookingPanel
                equipment={{
                  id: item.id,
                  slug: item.slug,
                  name: item.name,
                  pricingUnit: item.pricingUnit,
                  priceCents: item.priceCents,
                  depositCents: item.depositCents,
                }}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
