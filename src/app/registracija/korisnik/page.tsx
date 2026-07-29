import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import CustomerRegisterForm from "@/components/auth/customer-register-form";
import { AuthShell } from "@/components/auth/form-parts";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Registracija korisnika - RentBuild",
  description: "Otvorite korisnički račun i rezervirajte građevinsku opremu.",
};

export default async function RegistracijaKorisnikPage() {
  const me = await getCurrentUser();
  if (me) redirect("/racun");

  return (
    <AuthShell
      wide
      title="Registracija korisnika"
      subtitle={
        <>
          Želite rezervirati opremu. Trebamo kontakt podatke da najmodavac zna s kim
          dogovara preuzimanje.{" "}
          <Link
            href="/registracija?tip=najmodavac"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Iznajmljujete opremu?
          </Link>
        </>
      }
      footer={
        <>
          Već imate račun?{" "}
          <Link
            href="/prijava"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Prijavite se
          </Link>
        </>
      }
    >
      <CustomerRegisterForm />
    </AuthShell>
  );
}
