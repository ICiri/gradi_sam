import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell, FormError } from "@/components/auth/form-parts";
import ResetPasswordForm from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Nova lozinka - RentBuild",
  description: "Postavite novu lozinku za svoj RentBuild račun.",
};

export default async function NovaLozinkaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;

  if (!token || error) {
    return (
      <AuthShell
        title="Link nije valjan"
        subtitle="Link za promjenu lozinke je istekao ili je već iskorišten."
        footer={
          <Link
            href="/zaboravljena-lozinka"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Zatraži novi link
          </Link>
        }
      >
        <FormError message="Zatražite novi link, vrijedi 60 minuta od slanja." />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Postavite novu lozinku"
      subtitle="Nakon promjene odjavljujemo sve prijave na drugim uređajima."
      footer={
        <Link
          href="/prijava"
          className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
        >
          Natrag na prijavu
        </Link>
      }
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
