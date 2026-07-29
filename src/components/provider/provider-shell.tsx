import Link from "next/link";
import type { ReactNode } from "react";
import { HardHat, LifeBuoy } from "lucide-react";

/** Page frame shared by every provider screen. */
export function ProviderShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            {title}
          </h1>
          {subtitle ? <div className="mt-2 text-sm text-muted">{subtitle}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </header>
      <div className="mt-8">{children}</div>
    </div>
  );
}

/** Shown to signed in users whose role is not "provider". */
export function NotProviderNotice() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-brand">
        <HardHat className="size-6" aria-hidden />
      </span>
      <h2 className="text-lg font-bold text-navy-900">Ovaj dio je za najmodavce</h2>
      <p className="max-w-md text-sm text-muted">
        Tvoj račun je korisnički, pa nema opreme za upravljanje. Ako želiš iznajmljivati
        svoje strojeve, otvori račun najmodavca i objavi prvi stroj.
      </p>
      <Link
        href="/registracija?tip=najmodavac"
        className="mt-2 inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
      >
        Postani najmodavac
      </Link>
    </div>
  );
}

/** Provider role without a providers row: never auto created, ask support. */
export function MissingProviderNotice() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-brand">
        <LifeBuoy className="size-6" aria-hidden />
      </span>
      <h2 className="text-lg font-bold text-navy-900">Profil najmodavca nije dovršen</h2>
      <p className="max-w-md text-sm text-muted">
        Tvoj račun ima ulogu najmodavca, ali nema povezan profil tvrtke, pa oprema ne
        može biti objavljena. Obrati se podršci i dovršit ćemo profil.
      </p>
      <p className="text-sm font-semibold text-navy-900">podrska@rentbuild.local</p>
    </div>
  );
}
