import Link from "next/link";
import type { ReactNode } from "react";

import { clsx } from "clsx";

/** Shared building blocks for the auth forms. Server safe, no state inside. */

export const inputClass =
  "w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-[15px] text-navy-900 outline-none transition placeholder:text-neutral-400 focus:border-navy-700 focus:ring-2 focus:ring-brand/40 disabled:bg-neutral-100";

export const primaryButtonClass =
  "inline-flex w-full items-center justify-center rounded-xl bg-brand px-5 py-3 text-[15px] font-bold text-navy-900 transition hover:bg-brand-bright disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 disabled:opacity-60";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:py-14">
      <div className={clsx("mx-auto w-full", wide ? "max-w-3xl" : "max-w-md")}>
        <div className="rounded-2xl bg-white p-6 shadow-[0_10px_40px_-16px_rgba(8,18,32,0.25)] sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">{title}</h1>
          {subtitle ? (
            <div className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</div>
          ) : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-5 text-center text-sm text-muted">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  required = false,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-navy-900">
        {label}
        {required ? <span className="ml-1 text-brand">*</span> : null}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      {message}
    </div>
  );
}

export function FormNotice({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
      {message}
    </div>
  );
}

export function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2 hover:text-navy-700"
    >
      {children}
    </Link>
  );
}
