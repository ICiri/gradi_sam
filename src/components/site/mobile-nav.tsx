"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export type MobileNavLink = { href: string; label: string };

export default function MobileNav({
  links,
  providerLinks = [],
  account,
  labels,
}: {
  links: MobileNavLink[];
  providerLinks?: MobileNavLink[];
  account: MobileNavLink;
  labels: { open: string; close: string; provider: string };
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
        aria-label={open ? labels.close : labels.open}
        className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-panel-soft text-foreground transition hover:border-brand/60 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>

      {open ? (
        <nav
          id="mobilna-navigacija"
          aria-label={labels.open}
          className="absolute inset-x-0 top-full border-t border-border bg-panel px-4 pt-2 pb-4 shadow-xl"
        >
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={close}
                  className="block rounded-lg px-2 py-3 text-sm font-semibold text-foreground transition hover:bg-panel-soft hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}

            {providerLinks.length > 0 ? (
              <li className="mt-2 border-t border-border pt-2">
                <p className="px-2 pb-1 text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
                  {labels.provider}
                </p>
                <ul className="flex flex-col">
                  {providerLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={close}
                        className="block rounded-lg px-2 py-3 text-sm font-semibold text-foreground transition hover:bg-panel-soft hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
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
                className="block rounded-xl bg-brand px-4 py-3 text-center text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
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
