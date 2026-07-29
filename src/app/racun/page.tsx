import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { FileJson, KeyRound, ShieldCheck } from "lucide-react";

import { db } from "@/db";
import { providers, userConsents } from "@/db/schema";
import ChangePasswordForm from "@/components/auth/change-password-form";
import { AuthShell } from "@/components/auth/form-parts";
import SignOutButton from "@/components/auth/sign-out-button";
import ConsentManager, {
  type ConsentStateForUi,
} from "@/components/consent/consent-manager";
import DataExportButton from "@/components/consent/data-export-button";
import DeleteAccountDialog from "@/components/consent/delete-account-dialog";
import {
  latestConsentState,
  REGISTRATION_CONSENTS,
  type ConsentType,
} from "@/lib/consents";
import { getCurrentUserProfile } from "@/lib/session";

export const metadata: Metadata = {
  title: "Moj račun - RentBuild",
  description: "Profil, privole i zahtjevi za pristup ili brisanje podataka.",
};

const ROLE_LABELS: Record<string, string> = {
  customer: "Korisnik",
  provider: "Najmodavac",
  admin: "Administrator",
};

export default async function RacunPage() {
  const me = await getCurrentUserProfile();
  if (!me) redirect("/prijava?redirect=/racun");

  const consentRows = await db
    .select({
      consentType: userConsents.consentType,
      accepted: userConsents.accepted,
      acceptedAt: userConsents.acceptedAt,
      textVersion: userConsents.textVersion,
    })
    .from(userConsents)
    .where(eq(userConsents.userId, me.id))
    .orderBy(desc(userConsents.acceptedAt));

  const state = latestConsentState(consentRows);
  const consentUi: ConsentStateForUi[] = REGISTRATION_CONSENTS.map((consent) => {
    const current = state[consent.type as ConsentType];
    return {
      type: consent.type,
      accepted: current?.accepted === true,
      at: current?.at ? current.at.toISOString() : null,
      textVersion: current?.textVersion,
    };
  });

  const providerRows =
    me.role === "provider"
      ? await db
          .select({
            companyName: providers.companyName,
            oib: providers.oib,
            pickupAddress: providers.pickupAddress,
          })
          .from(providers)
          .where(eq(providers.userId, me.id))
          .limit(1)
      : [];
  const provider = providerRows[0] ?? null;

  return (
    <AuthShell
      wide
      title="Moj račun"
      subtitle="Vaši podaci, privole i prava iz Opće uredbe o zaštiti podataka na jednom mjestu."
    >
      <div className="space-y-8">
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-navy-900">Profil</h2>
          <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2">
            <Row label="Ime i prezime" value={me.name} />
            <Row
              label="E-pošta"
              value={
                me.emailVerified ? `${me.email} (potvrđena)` : `${me.email} (nije potvrđena)`
              }
            />
            <Row label="Telefon" value={me.phone ?? "nije uneseno"} />
            <Row label="Adresa" value={me.address ?? "nije uneseno"} />
            <Row label="Uloga" value={ROLE_LABELS[me.role] ?? me.role} />
            <Row
              label="Račun otvoren"
              value={me.createdAt ? me.createdAt.toLocaleDateString("hr-HR") : "nepoznato"}
            />
            {provider ? (
              <>
                <Row label="Tvrtka ili obrt" value={provider.companyName} />
                <Row label="OIB" value={provider.oib ?? "nije uneseno"} />
                <Row
                  label="Adresa preuzimanja"
                  value={provider.pickupAddress ?? "nije uneseno"}
                />
              </>
            ) : null}
          </dl>
          <div className="flex flex-wrap gap-2">
            <SignOutButton />
            {me.role === "customer" ? (
              <Link
                href="/registracija?tip=najmodavac"
                className="inline-flex items-center rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700"
              >
                Želim iznajmljivati opremu
              </Link>
            ) : null}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy-900">
            <KeyRound className="size-5 text-navy-700" aria-hidden />
            Promjena lozinke
          </h2>
          <ChangePasswordForm />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-navy-900">Privole</h2>
          <ConsentManager initial={consentUi} />
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy-900">
            <ShieldCheck className="size-5 text-navy-700" aria-hidden />
            Vaši podaci
          </h2>
          <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-start gap-3 text-sm leading-relaxed text-muted">
              <FileJson className="mt-0.5 size-4 shrink-0 text-navy-700" aria-hidden />
              <p>
                Preuzimanje daje JSON datoteku s vašim korisničkim podacima, evidencijom
                privola i svim rezervacijama. Lozinku ne možemo izvesti jer je čuvamo samo
                kao nepovratni hash.
              </p>
            </div>
            <DataExportButton />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-navy-900">Brisanje računa</h2>
          <div className="space-y-4 rounded-xl border border-red-200 bg-red-50/50 p-4">
            <p className="text-sm leading-relaxed text-navy-900/80">
              Zahtjev odmah deaktivira račun i odjavljuje vas sa svih uređaja. Dio
              podataka moramo zadržati koliko zakon nalaže, na primjer podatke s izdanih
              računa i evidenciju najma prema poreznim propisima. Ostalo anonimiziramo.
              Pisani odgovor dobivate najkasnije u roku od 30 dana.
            </p>
            <DeleteAccountDialog />
          </div>
        </section>

        <p className="text-xs text-muted">
          Pitanja o podacima: privatnost@rentbuild.local. Više u{" "}
          <Link
            href="/privatnost"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Politici privatnosti
          </Link>
          .
        </p>
      </div>
    </AuthShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-navy-900">{value}</dd>
    </div>
  );
}
