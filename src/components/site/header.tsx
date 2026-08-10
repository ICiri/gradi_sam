import Image from "next/image";
import Link from "next/link";
import { Search, UserRound } from "lucide-react";
import ThemeToggle from "@/components/theme/theme-toggle";
import { getPublicI18n } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/session";
import LocaleToggle from "./locale-toggle";
import MobileNav from "./mobile-nav";

export default async function Header() {
  const [user, { locale, messages }] = await Promise.all([
    getCurrentUser(),
    getPublicI18n(),
  ]);
  const navLinks = [
    { href: "/", label: messages.header.home },
    { href: "/oprema", label: messages.header.equipment },
    { href: "/#kako-radi", label: messages.header.howItWorks },
    { href: "/registracija?tip=najmodavac", label: messages.header.becomeProvider },
  ];
  const providerLinks =
    user?.role === "provider"
      ? [
          { href: "/moja-oprema", label: messages.header.myEquipment },
          { href: "/zahtjevi", label: messages.header.requests },
        ]
      : [];
  const account = user
    ? { href: "/racun", label: messages.header.account }
    : { href: "/prijava", label: messages.header.login };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-panel/96 text-foreground shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 lg:h-[5.15rem]">
        <Link
          href="/"
          aria-label={locale === "hr" ? "RentEquip — početna" : "RentEquip — home"}
          className="relative block h-8 w-[8.6rem] shrink-0 rounded-md focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:h-11 lg:w-[11.7rem]"
        >
          <Image
            src="/images/brand/rentequip-logo-light.png"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 188px, 138px"
            className="brand-logo-light object-contain object-left"
          />
          <Image
            src="/images/brand/rentequip-logo-dark.png"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 188px, 138px"
            className="brand-logo-dark object-contain object-left"
          />
        </Link>

        <nav
          aria-label={locale === "hr" ? "Glavna navigacija" : "Main navigation"}
          className="hidden h-full items-center gap-9 lg:flex"
        >
          {navLinks.map((link, index) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative flex h-full items-center text-sm font-semibold transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                index === 0
                  ? "text-foreground after:absolute after:right-0 after:bottom-4 after:left-0 after:h-0.5 after:bg-brand"
                  : "text-muted"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            <LocaleToggle locale={locale} />
            <ThemeToggle />
          </div>

          {providerLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:bg-panel-soft hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none xl:inline-flex"
            >
              {link.label}
            </Link>
          ))}

          <Link
            href={account.href}
            className="hidden items-center gap-2 rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-navy-700 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:inline-flex"
          >
            <UserRound className="size-4" aria-hidden />
            {account.label}
          </Link>

          <Link
            href="/#hero-q"
            aria-label={locale === "hr" ? "Pretraži opremu" : "Search equipment"}
            className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-panel-soft text-foreground transition hover:border-brand/60 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:hidden"
          >
            <Search className="size-5" aria-hidden />
          </Link>

          <MobileNav
            links={navLinks}
            providerLinks={providerLinks}
            account={account}
            labels={{
              open: messages.header.openMenu,
              close: messages.header.closeMenu,
              provider: messages.header.providerSection,
            }}
          />
        </div>
      </div>
    </header>
  );
}
