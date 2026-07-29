"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export type MobileNavLink = { href: string; label: string };

/** Hamburger menu for small screens. Rendered by the (server) site header. */
export default function MobileNav({
  links,
  providerLinks = [],
  account,
}: {
  links: MobileNavLink[];
  providerLinks?: MobileNavLink[];
  account: MobileNavLink;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobilna-navigacija"
        aria-label={open ? "Zatvori meni" : "Otvori meni"}
        className="inline-flex size-10 items-center justify-center rounded-xl text-white ring-1 ring-white/20 transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>

      {open ? (
        <nav
          id="mobilna-navigacija"
          aria-label="Mobilna navigacija"
          className="absolute inset-x-0 top-full border-t border-white/10 bg-navy-900 px-4 pt-2 pb-4 shadow-xl"
        >
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={close}
                  className="block rounded-lg px-2 py-3 text-sm font-semibold text-neutral-200 transition hover:bg-white/5 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}

            {providerLinks.length > 0 ? (
              <li className="mt-2 border-t border-white/10 pt-2">
                <p className="px-2 pb-1 text-[11px] font-bold tracking-[0.16em] text-neutral-500 uppercase">
                  Najmodavac
                </p>
                <ul className="flex flex-col">
                  {providerLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={close}
                        className="block rounded-lg px-2 py-3 text-sm font-semibold text-neutral-200 transition hover:bg-white/5 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ) : null}

            <li className="pt-3">
              <Link
                href={account.href}
                onClick={close}
                className="block rounded-xl bg-brand px-4 py-3 text-center text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                {account.label}
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
