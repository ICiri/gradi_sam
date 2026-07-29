import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { listCategoryOptions } from "@/components/catalog/queries";
import EquipmentForm from "@/components/provider/equipment-form";
import {
  MissingProviderNotice,
  NotProviderNotice,
  ProviderShell,
} from "@/components/provider/provider-shell";
import { resolveProviderAccess } from "@/lib/provider/guard";
import { IMAGE_PRESETS, isPresetUrl } from "@/lib/provider/image-presets";
import { centsToEuroInput } from "@/lib/provider/plural";
import { getProviderEquipmentDraft } from "@/lib/provider/queries";
import type { EquipmentFormValues } from "@/lib/provider/schemas";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Uredi stroj - RentBuild",
  description: "Izmijeni podatke o stroju koji iznajmljuješ.",
};

type EditPageProps = {
  params: Promise<{ id: string }>;
};

export default async function UrediOpremuPage({ params }: EditPageProps) {
  const { id } = await params;
  const access = await resolveProviderAccess(`/moja-oprema/${id}/uredi`);

  if (access.state === "anonymous") redirect(access.loginHref);
  if (access.state === "not_provider") {
    return (
      <ProviderShell title="Uredi stroj">
        <NotProviderNotice />
      </ProviderShell>
    );
  }
  if (access.state === "missing_provider") {
    return (
      <ProviderShell title="Uredi stroj">
        <MissingProviderNotice />
      </ProviderShell>
    );
  }

  // Ownership is part of the query: another provider's id simply does not exist.
  const draft = await getProviderEquipmentDraft(id, access.provider.id);
  if (!draft) notFound();

  const categories = await listCategoryOptions();
  const usesPreset = draft.imageUrl !== null && isPresetUrl(draft.imageUrl);

  const defaultValues: EquipmentFormValues = {
    name: draft.name,
    description: draft.description ?? "",
    categoryId: draft.categoryId,
    pricingUnit: draft.pricingUnit,
    priceEur: centsToEuroInput(draft.priceCents),
    depositEur: draft.depositCents > 0 ? centsToEuroInput(draft.depositCents) : "",
    locationName: draft.locationName ?? "",
    address: draft.address ?? "",
    latitude: draft.latitude !== null ? String(draft.latitude) : "",
    longitude: draft.longitude !== null ? String(draft.longitude) : "",
    imageSource: usesPreset || draft.imageUrl === null ? "preset" : "url",
    imagePreset: usesPreset && draft.imageUrl ? draft.imageUrl : IMAGE_PRESETS[0].url,
    imageUrl: !usesPreset && draft.imageUrl ? draft.imageUrl : "",
  };

  return (
    <ProviderShell
      title="Uredi stroj"
      subtitle={
        <nav aria-label="Navigacija po stranicama">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link
                href="/moja-oprema"
                className="rounded-sm font-semibold transition hover:text-navy-900 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
              >
                Moja oprema
              </Link>
            </li>
            <li aria-hidden className="flex items-center">
              <ChevronRight className="size-4" />
            </li>
            <li aria-current="page" className="text-navy-900">
              {draft.name}
            </li>
          </ol>
        </nav>
      }
    >
      <div className="max-w-3xl space-y-4">
        <p className="rounded-xl bg-white px-4 py-3 text-xs text-muted shadow-sm ring-1 ring-black/5">
          Adresa stranice ostaje <span className="font-semibold text-navy-900">/oprema/{draft.slug}</span>{" "}
          i kad promijeniš naziv, da postojeći linkovi i dalje rade.
        </p>
        <EquipmentForm
          mode={{ kind: "edit", equipmentId: draft.id, slug: draft.slug }}
          categories={categories}
          defaultValues={defaultValues}
        />
      </div>
    </ProviderShell>
  );
}
