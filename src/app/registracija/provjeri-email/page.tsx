import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";

import { AuthShell } from "@/components/auth/form-parts";
import ResendVerification from "@/components/auth/resend-verification";

export const metadata: Metadata = {
  title: "Potvrdite e-poštu - RentBuild",
  description: "Poslali smo poruku s linkom za potvrdu e-pošte.",
};

export default async function ProvjeriEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <AuthShell
      title="Provjerite svoju e-poštu"
      subtitle={
        <>
          Račun je otvoren. Poslali smo poruku
          {email ? (
            <>
              {" "}
              na <span className="font-semibold text-navy-900">{email}</span>
            </>
          ) : null}{" "}
          s linkom za potvrdu. Prijava je moguća nakon potvrde, a link vrijedi 60 minuta.
        </>
      }
      footer={
        <>
          Potvrdili ste e-poštu?{" "}
          <Link
            href="/prijava"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Idite na prijavu
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl bg-surface px-4 py-3.5 text-sm text-navy-900">
          <Mail className="mt-0.5 size-4 shrink-0 text-navy-700" aria-hidden />
          <p className="leading-relaxed">
            Ako poruka ne dođe u nekoliko minuta, provjerite mapu neželjene pošte. Ako s
            ovom e-poštom već imate račun, nove poruke nema, pokušajte prijavu ili
            promjenu lozinke.
          </p>
        </div>

        {isDev ? (
          <div className="rounded-xl border border-brand/40 bg-brand/10 px-4 py-3.5 text-sm text-navy-900">
            <p className="font-semibold">Razvojno okruženje</p>
            <p className="mt-1 leading-relaxed">
              Poruke ne izlaze van, hvata ih Mailpit. Otvorite{" "}
              <a
                href="http://localhost:8025"
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline decoration-brand decoration-2 underline-offset-2"
              >
                http://localhost:8025
              </a>{" "}
              i kliknite link u poruci.
            </p>
          </div>
        ) : null}

        <ResendVerification email={email ?? ""} />
      </div>
    </AuthShell>
  );
}
