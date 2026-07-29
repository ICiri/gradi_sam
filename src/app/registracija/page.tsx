import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, HardHat, User } from "lucide-react";

import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Registracija - RentBuild",
  description:
    "Otvorite račun na RentBuildu kao korisnik koji rezervira opremu ili kao najmodavac koji je iznajmljuje.",
};

const cards = [
  {
    tip: "korisnik",
    href: "/registracija/korisnik",
    title: "Korisnik",
    claim: "želim rezervirati opremu",
    icon: User,
    bullets: [
      "Pretraga opreme po lokaciji i datumu",
      "Rezervacija po satu ili danu",
      "Pregled svih svojih najmova na jednom mjestu",
    ],
  },
  {
    tip: "najmodavac",
    href: "/registracija/najmodavac",
    title: "Najmodavac",
    claim: "želim iznajmljivati opremu",
    icon: HardHat,
    bullets: [
      "Objava strojeva s cijenom po satu ili danu",
      "Kalendar dostupnosti i upiti korisnika",
      "Profil tvrtke ili obrta s adresom preuzimanja",
    ],
  },
] as const;

export default async function RegistracijaPage({
  searchParams,
}: {
  searchParams: Promise<{ tip?: string }>;
}) {
  const me = await getCurrentUser();
  if (me) redirect("/racun");

  const { tip } = await searchParams;
  const preselected = tip === "najmodavac" || tip === "korisnik" ? tip : null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
          Otvorite račun na RentBuildu
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          Odaberite kako želite koristiti platformu. Kasnije možete zatražiti i drugu
          ulogu, javite nam se e-poštom.
        </p>
      </div>

      <div className="mx-auto mt-8 grid max-w-4xl gap-5 sm:grid-cols-2">
        {cards.map((card) => {
          const selected = preselected === card.tip;
          const Icon = card.icon;
          return (
            <Link
              key={card.tip}
              href={card.href}
              aria-current={selected ? "true" : undefined}
              className={`group flex flex-col rounded-2xl bg-white p-6 shadow-[0_10px_40px_-16px_rgba(8,18,32,0.25)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_50px_-18px_rgba(8,18,32,0.35)] ${
                selected ? "ring-2 ring-brand" : "ring-1 ring-transparent"
              }`}
            >
              <span className="inline-flex size-12 items-center justify-center rounded-xl bg-navy-900 text-brand">
                <Icon className="size-6" aria-hidden />
              </span>
              <h2 className="mt-4 text-xl font-extrabold text-navy-900">{card.title}</h2>
              <p className="mt-1 text-sm text-muted">{card.claim}</p>
              {selected ? (
                <p className="mt-2 inline-flex w-fit rounded-lg bg-brand/20 px-2.5 py-1 text-xs font-bold uppercase text-navy-900">
                  predodabrano
                </p>
              ) : null}
              <ul className="mt-4 flex-1 space-y-2 text-sm text-navy-900/80">
                {card.bullets.map((bullet) => (
                  <li key={bullet} className="flex gap-2">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" />
                    {bullet}
                  </li>
                ))}
              </ul>
              <span className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-navy-900 transition group-hover:bg-brand-bright">
                Nastavi kao {card.title.toLowerCase()}
                <ChevronRight className="size-4" aria-hidden />
              </span>
            </Link>
          );
        })}
      </div>

      <p className="mt-8 text-center text-sm text-muted">
        Već imate račun?{" "}
        <Link
          href="/prijava"
          className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
        >
          Prijavite se
        </Link>
      </p>
    </div>
  );
}
