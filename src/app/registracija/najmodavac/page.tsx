import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/form-parts";
import ProviderRegisterForm from "@/components/auth/provider-register-form";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Registracija najmodavca - RentBuild",
  description:
    "Otvorite račun najmodavca i objavite svoju građevinsku opremu za najam po satu ili danu.",
};

export default async function RegistracijaNajmodavacPage() {
  const me = await getCurrentUser();
  if (me) redirect("/racun");

  return (
    <AuthShell
      wide
      title="Registracija najmodavca"
      subtitle={
        <>
          Iznajmljujete strojeve. Uz kontakt podatke trebamo i podatke tvrtke ili obrta
          jer stoje na ponudi i računu.{" "}
          <Link
            href="/registracija/korisnik"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Želite samo rezervirati opremu?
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
      <ProviderRegisterForm />
    </AuthShell>
  );
}
