import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

/** Shared frame for the legal pages, including the mandatory draft notice. */
export function LegalPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm font-semibold text-amber-900"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>NACRT: ovaj tekst mora pregledati pravnik prije produkcije.</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_10px_40px_-16px_rgba(8,18,32,0.25)] sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Verzija teksta: {updated}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-navy-900/80">{intro}</p>
          <div className="mt-6 space-y-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function LegalSection({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-navy-900">
        <span className="text-brand">{number}.</span> {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-navy-900/80">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2">
          <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function LegalTable({
  head,
  rows,
}: {
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-surface">
          <tr>
            {head.map((cell) => (
              <th key={cell} className="px-3 py-2.5 font-semibold text-navy-900">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-neutral-200 align-top">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2.5 text-navy-900/80">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
