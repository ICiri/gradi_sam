import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, TriangleAlert } from "lucide-react";

import { AuthShell, primaryButtonClass } from "@/components/auth/form-parts";
import ResendVerification from "@/components/auth/resend-verification";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Potvrda e-pošte - RentBuild",
  description: "Status potvrde e-pošte za RentBuild račun.",
};

const ERROR_MESSAGES: Record<string, string> = {
  TOKEN_EXPIRED: "Link je istekao. Zatražite novu poruku za potvrdu.",
  INVALID_TOKEN: "Link nije valjan. Zatražite novu poruku za potvrdu.",
  USER_NOT_FOUND: "Račun s tom e-poštom više ne postoji.",
  EMAIL_NOT_VERIFIED: "E-pošta još nije potvrđena. Zatražite novu poruku.",
};

export default async function PotvrdaEmailaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const me = await getCurrentUser();

  if (error) {
    return (
      <AuthShell
        title="Potvrda nije uspjela"
        subtitle={ERROR_MESSAGES[error] ?? "Potvrda e-pošte nije uspjela."}
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p className="leading-relaxed">
              Linkovi za potvrdu vrijede 60 minuta i mogu se iskoristiti jednom.
            </p>
          </div>
          <ResendVerification />
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="E-pošta je potvrđena"
      subtitle="Hvala. Račun je aktivan i možete rezervirati opremu."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800">
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-relaxed">
            {me
              ? "Prijavljeni ste, možete nastaviti tamo gdje ste stali."
              : "Sada se možete prijaviti sa svojom e-poštom i lozinkom."}
          </p>
        </div>
        <Link href={me ? "/racun" : "/prijava"} className={primaryButtonClass}>
          {me ? "Otvori Moj račun" : "Idi na prijavu"}
        </Link>
        <p className="text-center text-sm text-muted">
          <Link
            href="/oprema"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Pregledaj opremu
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
