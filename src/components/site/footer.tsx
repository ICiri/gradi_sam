import Link from "next/link";
import CookieSettingsLink from "@/components/consent/cookie-settings-link";
import { DISPLAY_BRAND } from "@/lib/display-brand";

const catalogLinks = [
  { href: "/oprema", label: "Oprema" },
  { href: "/#kako-radi", label: "Kako radi" },
  { href: "/registracija?tip=najmodavac", label: "Postani najmodavac" },
];

const legalLinks = [
  { href: "/uvjeti", label: "Uvjeti korištenja" },
  { href: "/privatnost", label: "Politika privatnosti" },
  { href: "/kolacici", label: "Kolačići" },
];

const linkClass =
  "rounded-sm text-sm text-neutral-400 transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

export default function Footer() {
  return (
    <footer className="mt-20 bg-navy-900 text-neutral-400">
      <div className="mx-auto max-w-7xl px-4 py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2 lg:pr-10">
            <Link
              href="/"
              className="rounded-md text-lg font-extrabold tracking-tight text-white focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              {DISPLAY_BRAND.leading}<span className="text-brand">{DISPLAY_BRAND.accent}</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed">
              Najam građevinske opreme na jednom mjestu. Pronađi stroj u blizini,
              rezerviraj termin online i preuzmi opremu kod provjerenog najmodavca.
            </p>
          </div>

          <nav aria-label="Katalog">
            <h2 className="text-xs font-bold tracking-[0.16em] text-white uppercase">
              Katalog
            </h2>
            <ul className="mt-4 space-y-3">
              {catalogLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Pravni dokumenti">
            <h2 className="text-xs font-bold tracking-[0.16em] text-white uppercase">
              Pravno
            </h2>
            <ul className="mt-4 space-y-3">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <CookieSettingsLink className={linkClass} />
              </li>
            </ul>
          </nav>
        </div>

        <p className="mt-12 border-t border-white/10 pt-6 text-xs text-neutral-500">
          © 2026 {DISPLAY_BRAND.name}. Demo okruženje, nije stvarna usluga.
        </p>
      </div>
    </footer>
  );
}
