import Link from "next/link";

// Placeholder shell; the catalog workstream owns and will replace this file.
export default function Footer() {
  return (
    <footer className="bg-navy-900 text-sm text-neutral-400">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8">
        <p>RentBuild, najam građevinske opreme. Demo okruženje.</p>
        <nav className="flex gap-5">
          <Link href="/uvjeti" className="hover:text-white">
            Uvjeti korištenja
          </Link>
          <Link href="/privatnost" className="hover:text-white">
            Privatnost
          </Link>
          <Link href="/kolacici" className="hover:text-white">
            Kolačići
          </Link>
        </nav>
      </div>
    </footer>
  );
}
