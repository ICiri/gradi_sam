import Link from "next/link";
import { UserRound } from "lucide-react";
import { getCurrentUser } from "@/lib/session";
import MobileNav from "./mobile-nav";

const NAV_LINKS = [
  { href: "/", label: "Početna" },
  { href: "/oprema", label: "Oprema" },
  { href: "/#kako-radi", label: "Kako radi" },
  { href: "/registracija?tip=najmodavac", label: "Postani najmodavac" },
];

/** Only signed in providers see the dashboard links. */
const PROVIDER_LINKS = [
  { href: "/moja-oprema", label: "Moja oprema" },
  { href: "/zahtjevi", label: "Zahtjevi" },
];

export default async function Header() {
  const user = await getCurrentUser();
  const providerLinks = user?.role === "provider" ? PROVIDER_LINKS : [];

  return (
    <header className="sticky top-0 z-50 bg-navy-900 text-white shadow-lg shadow-navy-900/20">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
        <Link
          href="/"
          className="rounded-md text-lg font-extrabold tracking-tight focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          Rent<span className="text-brand">Build</span>
        </Link>

        <nav aria-label="Glavna navigacija" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md text-sm font-semibold text-neutral-200 transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {providerLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-neutral-200 transition hover:bg-white/10 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:inline-flex"
            >
              {link.label}
            </Link>
          ))}

          {user ? (
            <Link
              href="/racun"
              className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:inline-flex"
            >
              <UserRound className="size-4" aria-hidden />
              Moj račun
            </Link>
          ) : (
            <Link
              href="/prijava"
              className="hidden rounded-xl bg-brand px-4 py-2 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none lg:inline-flex"
            >
              Prijava
            </Link>
          )}

          <MobileNav
            links={NAV_LINKS}
            providerLinks={providerLinks}
            account={
              user
                ? { href: "/racun", label: "Moj račun" }
                : { href: "/prijava", label: "Prijava" }
            }
          />
        </div>
      </div>
    </header>
  );
}
