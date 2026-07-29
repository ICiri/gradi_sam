import Link from "next/link";

// Placeholder shell; the catalog workstream owns and will replace this file.
export default function Header() {
  return (
    <header className="bg-navy-900 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-extrabold tracking-tight">
          Rent<span className="text-brand">Build</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/oprema" className="hover:text-brand">
            Oprema
          </Link>
          <Link
            href="/prijava"
            className="rounded-xl bg-brand px-4 py-2 font-semibold text-navy-900 hover:bg-brand-bright"
          >
            Prijava
          </Link>
        </nav>
      </div>
    </header>
  );
}
