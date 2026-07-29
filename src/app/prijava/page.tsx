import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell, FormNotice } from "@/components/auth/form-parts";
import LoginForm from "@/components/auth/login-form";
import { sanitizeRedirect } from "@/lib/auth-utils";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Prijava - RentBuild",
  description: "Prijavite se na RentBuild i upravljajte svojim najmovima.",
};

export default async function PrijavaPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; lozinka?: string }>;
}) {
  const params = await searchParams;
  const redirectTo = sanitizeRedirect(params.redirect, "/");

  const me = await getCurrentUser();
  if (me) redirect(redirectTo);

  const notice =
    params.lozinka === "promijenjena"
      ? "Lozinka je promijenjena. Prijavite se s novom lozinkom."
      : null;

  return (
    <AuthShell
      title="Prijava"
      subtitle="Unesite e-poštu i lozinku svog RentBuild računa."
      footer={
        <>
          Nemate račun?{" "}
          <Link
            href="/registracija"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Registrirajte se
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <FormNotice message={notice} />
        <LoginForm redirectTo={redirectTo} />
      </div>
    </AuthShell>
  );
}
