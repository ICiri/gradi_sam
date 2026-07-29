import Link from "next/link";
import { Compass } from "lucide-react";

/**
 * Root 404 boundary, added by the catalog workstream together with the soft 404
 * fix on /oprema/[slug]. When notFound() escapes the render (which is what
 * gives the response a real 404 status) Next renders this document instead of a
 * segment level not-found.tsx, so without this file unknown URLs would answer
 * with the built in English page. Shared surface: move or restyle freely.
 */
export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-brand">
          <Compass className="size-6" aria-hidden />
        </span>
        <p className="text-xs font-bold tracking-[0.16em] text-muted uppercase">
          Greška 404
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
          Stranica nije pronađena
        </h1>
        <p className="max-w-md text-sm text-muted">
          Adresa je pogrešna ili je sadržaj uklonjen. Vrati se na početnu stranicu ili
          pregledaj opremu dostupnu za najam.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/oprema"
            className="inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
          >
            Pregledaj opremu
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-navy-900/15 px-5 py-3 text-sm font-semibold text-navy-900 transition hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Početna
          </Link>
        </div>
      </div>
    </div>
  );
}
