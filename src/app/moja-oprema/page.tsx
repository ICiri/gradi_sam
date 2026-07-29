import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Wrench } from "lucide-react";

import EquipmentRow from "@/components/provider/equipment-row";
import { FormNotice } from "@/components/provider/form-parts";
import {
  MissingProviderNotice,
  NotProviderNotice,
  ProviderShell,
} from "@/components/provider/provider-shell";
import { resolveProviderAccess } from "@/lib/provider/guard";
import { machineCountLabel } from "@/lib/provider/plural";
import { listProviderEquipment } from "@/lib/provider/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moja oprema - RentBuild",
  description: "Upravljaj strojevima koje iznajmljuješ preko RentBuilda.",
};

const SUCCESS_MESSAGES: Record<string, string> = {
  stvoreno: "Stroj je objavljen i od sada je vidljiv u katalogu.",
  azurirano: "Izmjene su spremljene.",
  uklonjeno: "Stroj je uklonjen iz kataloga.",
};

function firstParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim();
}

export default async function MojaOpremaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await resolveProviderAccess("/moja-oprema");

  if (access.state === "anonymous") redirect(access.loginHref);
  if (access.state === "not_provider") {
    return (
      <ProviderShell title="Moja oprema">
        <NotProviderNotice />
      </ProviderShell>
    );
  }
  if (access.state === "missing_provider") {
    return (
      <ProviderShell title="Moja oprema">
        <MissingProviderNotice />
      </ProviderShell>
    );
  }

  const [params, items] = await Promise.all([
    searchParams,
    listProviderEquipment(access.provider.id),
  ]);

  const successMessage = SUCCESS_MESSAGES[firstParam(params.uspjeh)] ?? null;
  const activeCount = items.filter((item) => item.isActive).length;

  return (
    <ProviderShell
      title="Moja oprema"
      subtitle={
        <>
          {access.provider.companyName}. {machineCountLabel(items.length)} u ponudi,
          aktivnih {activeCount}.
        </>
      }
      actions={
        <Link
          href="/moja-oprema/nova"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
        >
          <Plus className="size-4" aria-hidden />
          Dodaj stroj
        </Link>
      }
    >
      {successMessage ? (
        <div className="mb-6">
          <FormNotice message={successMessage} />
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-brand">
            <Wrench className="size-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold text-navy-900">Još nemaš objavljenih strojeva</h2>
          <p className="max-w-md text-sm text-muted">
            Dodaj stroj, postavi cijenu po satu ili danu i tvoja oprema se pojavljuje u
            katalogu istog trenutka.
          </p>
          <Link
            href="/moja-oprema/nova"
            className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-brand-bright focus-visible:ring-2 focus-visible:ring-navy-900 focus-visible:outline-none"
          >
            <Plus className="size-4" aria-hidden />
            Dodaj prvi stroj
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <EquipmentRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </ProviderShell>
  );
}
