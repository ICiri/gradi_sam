import Link from "next/link";
import { UserRound } from "lucide-react";
import ThemeToggle from "@/components/theme/theme-toggle";
import { DISPLAY_BRAND } from "@/lib/display-brand";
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
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 lg:h-[5.15rem]">
        <Link
          href="/"
          className="flex flex-col rounded-md leading-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          <span className="text-xl font-black tracking-[-0.04em] lg:text-2xl">
            {DISPLAY_BRAND.leading}
            <span className="text-brand">{DISPLAY_BRAND.accent}</span>
          </span>
          <span className="mt-1 text-[8px] font-bold tracking-[0.22em] text-muted uppercase lg:hidden">
            Equipment rentals
          </span>
        </Link>

        <nav aria-label={locale === "hr" ? "Glavna navigacija" : "Main navigation"} className="hidden h-full items-center gap-9 lg:flex">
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
          <LocaleToggle locale={locale} />
          <ThemeToggle />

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
