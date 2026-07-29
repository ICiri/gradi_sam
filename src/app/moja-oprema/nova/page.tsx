import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { listCategoryOptions } from "@/components/catalog/queries";
import EquipmentForm from "@/components/provider/equipment-form";
import {
  MissingProviderNotice,
  NotProviderNotice,
  ProviderShell,
} from "@/components/provider/provider-shell";
import { resolveProviderAccess } from "@/lib/provider/guard";
import { IMAGE_PRESETS } from "@/lib/provider/image-presets";
import type { EquipmentFormValues } from "@/lib/provider/schemas";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dodaj stroj - RentBuild",
  description: "Objavi novi stroj u najam na RentBuildu.",
};

export default async function NovaOpremaPage() {
  const access = await resolveProviderAccess("/moja-oprema/nova");

  if (access.state === "anonymous") redirect(access.loginHref);
  if (access.state === "not_provider") {
    return (
      <ProviderShell title="Dodaj stroj">
        <NotProviderNotice />
      </ProviderShell>
    );
  }
  if (access.state === "missing_provider") {
    return (
      <ProviderShell title="Dodaj stroj">
        <MissingProviderNotice />
      </ProviderShell>
    );
  }

  const categories = await listCategoryOptions();

  const defaultValues: EquipmentFormValues = {
    name: "",
    description: "",
    categoryId: "",
    pricingUnit: "day",
    priceEur: "",
    depositEur: "",
    locationName: "",
    address: access.provider.pickupAddress ?? "",
    latitude: "",
    longitude: "",
    imageSource: "preset",
    imagePreset: IMAGE_PRESETS[0].url,
    imageUrl: "",
  };

  return (
    <ProviderShell
      title="Dodaj stroj"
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
              Novi stroj
            </li>
          </ol>
        </nav>
      }
    >
      <div className="max-w-3xl">
        <EquipmentForm
          mode={{ kind: "create" }}
          categories={categories}
          defaultValues={defaultValues}
        />
      </div>
    </ProviderShell>
  );
}
