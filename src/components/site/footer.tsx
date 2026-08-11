import Link from "next/link";
import CookieSettingsLink from "@/components/consent/cookie-settings-link";
import { DISPLAY_BRAND } from "@/lib/display-brand";
import { getPublicI18n } from "@/lib/i18n/server";

const linkClass =
  "rounded-sm text-sm text-neutral-400 transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

export default async function Footer() {
  const { locale, messages } = await getPublicI18n();
  const catalogLinks = [
    { href: "/oprema", label: messages.header.equipment },
    { href: "/#kako-radi", label: messages.header.howItWorks },
    { href: "/registracija?tip=najmodavac", label: messages.header.becomeProvider },
  ];
  const legalLinks = [
    { href: "/uvjeti", label: messages.footer.terms },
    { href: "/privatnost", label: messages.footer.privacy },
    { href: "/kolacici", label: messages.footer.cookies },
  ];

  return (
    <footer className="mt-20 bg-navy-900 text-neutral-400">
      <div className="mx-auto max-w-7xl px-4 py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2 lg:pr-10">
            <Link
              href="/"
              className="rounded-md text-lg font-extrabold tracking-tight text-white focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              {DISPLAY_BRAND.leading}
              <span className="text-brand">{DISPLAY_BRAND.accent}</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed">
              {messages.footer.description}
            </p>
          </div>

          <nav aria-label={messages.footer.catalog}>
            <h2 className="text-xs font-bold tracking-[0.16em] text-white uppercase">
              {messages.footer.catalog}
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

          <nav aria-label={messages.footer.legal}>
            <h2 className="text-xs font-bold tracking-[0.16em] text-white uppercase">
              {messages.footer.legal}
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
                <CookieSettingsLink
                  className={linkClass}
                  label={messages.footer.settings}
                />
              </li>
            </ul>
          </nav>
        </div>

        <p className="mt-12 border-t border-white/10 pt-6 text-xs text-neutral-500">
          © 2026 {DISPLAY_BRAND.name}. {messages.footer.demo}
        </p>
        {locale === "en" ? (
          <p className="mt-2 text-[11px] text-neutral-600">
            Legal and account workflows are currently provided in Croatian.
          </p>
        ) : null}
      </div>
    </footer>
  );
}
