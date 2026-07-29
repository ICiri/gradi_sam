import type { Metadata } from "next";
import Link from "next/link";

import ForgotPasswordForm from "@/components/auth/forgot-password-form";
import { AuthShell } from "@/components/auth/form-parts";

export const metadata: Metadata = {
  title: "Zaboravljena lozinka - RentBuild",
  description: "Zatražite link za postavljanje nove lozinke na RentBuildu.",
};

export default function ZaboravljenaLozinkaPage() {
  return (
    <AuthShell
      title="Zaboravljena lozinka"
      subtitle="Unesite e-poštu s kojom ste otvorili račun i poslat ćemo vam link za novu lozinku."
      footer={
        <>
          Sjetili ste se lozinke?{" "}
          <Link
            href="/prijava"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Idite na prijavu
          </Link>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
