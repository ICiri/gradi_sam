"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";

export default function OpremaError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-brand">
          <TriangleAlert className="size-6" aria-hidden />
        </span>
        <h1 className="text-lg font-bold text-navy-900">
          Katalog se trenutno ne može učitati
        </h1>
        <p className="max-w-md text-sm text-muted">
          Došlo je do greške pri dohvatu opreme. Pokušaj ponovno, a ako se problem
          nastavi vrati se na početnu stranicu.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
          >
            Pokušaj ponovno
          </button>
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
