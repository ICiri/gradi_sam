import type { ComponentType } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Headphones,
  KeyRound,
  MousePointerClick,
  Search,
  ShieldCheck,
  Tag,
} from "lucide-react";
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

const HERO_CUTOUTS: Record<string, string> = {
  bageri: "/images/categories/excavator.png",
  utovarivaci: "/images/categories/skid-steer.png",
  vilicari: "/images/categories/forklift.png",
  rovokopaci: "/images/categories/backhoe-loader.png",
  mjesalice: "/images/categories/concrete-mixer.png",
  agregati: "/images/categories/generator.png",
};

const STEPS: { title: string; text: string; Icon: IconComponent }[] = [
  {
    title: "Odaberi opremu",
    text: "Filtriraj po kategoriji i lokaciji te usporedi cijene po satu ili danu.",
    Icon: Search,
  },
  {
    title: "Odaberi termin",
    text: "Kalendar pokazuje slobodne termine najmodavca u stvarnom vremenu.",
    Icon: CalendarDays,
  },
  {
    title: "Rezerviraj online",
    text: "Potvrdi rezervaciju u nekoliko klikova i dobij potvrdu na e-mail.",
    Icon: ClipboardCheck,
  },
  {
    title: "Preuzmi na lokaciji",
    text: "Dođi na adresu preuzimanja u dogovoreno vrijeme i pokreni radove.",
    Icon: KeyRound,
  },
];

const TRUST: { title: string; text: string; Icon: IconComponent }[] = [
  {
    title: "Provjereni najmodavci",
    text: "Svaki najmodavac prolazi provjeru prije objave opreme.",
    Icon: ShieldCheck,
  },
  {
    title: "Transparentne cijene",
    text: "Cijena i polog vidljivi su prije potvrde rezervacije.",
    Icon: Tag,
  },
  {
    title: "Rezervacija u par klikova",
    text: "Bez telefoniranja i čekanja na ponudu.",
    Icon: MousePointerClick,
  },
  {
    title: "Podrška na hrvatskom",
    text: "Pomoć oko odabira stroja i termina, radnim danom.",
    Icon: Headphones,
  },
];

export default async function Home() {
  const [categories, items] = await Promise.all([
    listCategoriesWithCounts(),
    listImmediatelyAvailableEquipment(5),
  ]);

  const featured: FeaturedItem[] = items.map((item) => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    locationName: item.locationName,
    priceLabel: formatPrice(item.priceCents, item.pricingUnit),
    imageUrl:
      item.imageUrl?.startsWith("/images/categories/")
        ? item.imageUrl
        : (HERO_CUTOUTS[item.categorySlug] ?? item.imageUrl),
    imageAlt: item.imageAlt,
  }));

  return (
    <div className="flex flex-col">
      <HomeHero categories={categories} featured={featured} />

      {/* KATEGORIJE */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Pregledaj po kategorijama
            </h2>
            <p className="mt-2 text-sm text-muted">
              Odaberi vrstu stroja i vidi što je trenutno u najmu.
            </p>
          </div>
          <Link
            href="/oprema"
            className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-bold text-foreground transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Sve kategorije
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-8">
          <CategoryTiles categories={categories} />
        </div>
      </section>

      {/* ODMAH DOSTUPNA OPREMA */}
      {items.length > 0 ? (
        <section className="mx-auto w-full max-w-7xl px-4 pb-14 lg:pb-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Odmah dostupna oprema
              </h2>
              <p className="mt-2 text-sm text-muted">
                Strojevi koje možeš rezervirati bez čekanja.
              </p>
            </div>
            <Link
              href="/oprema"
              className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-bold text-foreground transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              Sva oprema
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 3).map((item) => (
              <EquipmentCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}

      {/* KAKO RADI */}
      <section id="kako-radi" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pb-14 lg:pb-16">
        <div className="rounded-3xl border border-border bg-panel p-6 shadow-sm sm:p-10">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Kako radi
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Od pretrage do preuzimanja stroja u četiri koraka.
          </p>

          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, stepIndex) => (
              <li key={step.title} className="flex flex-col gap-3">
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand text-navy-900">
                  <step.Icon className="size-6" />
                </span>
                <span className="text-xs font-bold tracking-[0.16em] text-muted uppercase">
                  Korak {stepIndex + 1}
                </span>
                <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* POVJERENJE */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-14 lg:pb-16">
        <ul className="grid gap-6 rounded-3xl border border-border bg-panel p-6 shadow-sm sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
          {TRUST.map((item) => (
            <li key={item.title} className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-panel-soft text-foreground">
                <item.Icon className="size-5" />
              </span>
              <span className="block">
                <span className="block text-sm font-bold text-foreground">{item.title}</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted">
                  {item.text}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* CTA ZA NAJMODAVCE */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-4">
        <div className="flex flex-col items-start gap-6 rounded-3xl bg-navy-800 p-8 text-white sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Imaš opremu koja stoji? Iznajmi je.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base">
              Objavi stroj, postavi cijenu po satu ili danu i primaj rezervacije bez
              telefonskih dogovaranja.
            </p>
          </div>
          <Link
            href="/registracija?tip=najmodavac"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            Postani najmodavac
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  );
}
