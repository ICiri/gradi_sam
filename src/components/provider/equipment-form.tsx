"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import {
  createEquipmentAction,
  updateEquipmentAction,
} from "@/lib/provider/actions";
import { IMAGE_PRESETS } from "@/lib/provider/image-presets";
import {
  equipmentFormSchema,
  type EquipmentFormValues,
} from "@/lib/provider/schemas";
import type { CategoryOption } from "@/components/catalog/queries";
import {
  Field,
  FieldSet,
  FormError,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./form-parts";

export type EquipmentFormMode =
  | { kind: "create" }
  | { kind: "edit"; equipmentId: string; slug: string };

/**
 * Shared create/edit form. Validates with the same zod schema the server
 * action re-validates, so the messages the user sees are identical on both
 * sides.
 */
export default function EquipmentForm({
  mode,
  categories,
  defaultValues,
}: {
  mode: EquipmentFormMode;
  categories: CategoryOption[];
  defaultValues: EquipmentFormValues;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EquipmentFormValues>({
    resolver: zodResolver(equipmentFormSchema),
    defaultValues,
  });

  // useWatch (not watch) so the React Compiler can memoize this component.
  const imageSource = useWatch({ control, name: "imageSource" });
  const selectedPreset = useWatch({ control, name: "imagePreset" });

  async function onSubmit(values: EquipmentFormValues) {
    setServerError(null);
    const result =
      mode.kind === "create"
        ? await createEquipmentAction(values)
        : await updateEquipmentAction(mode.equipmentId, values);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    router.push(result.redirectTo);
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormError message={serverError} />

      <div className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-8">
        <h2 className="text-sm font-bold tracking-[0.14em] text-muted uppercase">
          Osnovni podaci
        </h2>

        <Field label="Naziv stroja" htmlFor="name" required error={errors.name?.message}>
          <input
            id="name"
            className={inputClass}
            placeholder="Mini bager JCB 8018"
            aria-invalid={errors.name ? true : undefined}
            {...register("name")}
          />
        </Field>

        <Field
          label="Opis"
          htmlFor="description"
          error={errors.description?.message}
          hint="Nosivost, dimenzije, oprema u kompletu. Vidi ga korisnik na stranici stroja."
        >
          <textarea
            id="description"
            rows={5}
            className={inputClass}
            placeholder="Kompaktni mini bager od 1.8 t, dubina kopanja 2.8 m."
            aria-invalid={errors.description ? true : undefined}
            {...register("description")}
          />
        </Field>

        <Field
          label="Kategorija"
          htmlFor="categoryId"
          required
          error={errors.categoryId?.message}
        >
          <select
            id="categoryId"
            className={inputClass}
            aria-invalid={errors.categoryId ? true : undefined}
            {...register("categoryId")}
          >
            <option value="">Odaberi kategoriju</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-8">
        <h2 className="text-sm font-bold tracking-[0.14em] text-muted uppercase">
          Cijena
        </h2>

        <FieldSet legend="Jedinica naplate" required error={errors.pricingUnit?.message}>
          <div className="flex flex-wrap gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 has-checked:border-brand has-checked:bg-brand/10">
              <input type="radio" value="hour" className="accent-navy-900" {...register("pricingUnit")} />
              Po satu
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 has-checked:border-brand has-checked:bg-brand/10">
              <input type="radio" value="day" className="accent-navy-900" {...register("pricingUnit")} />
              Po danu
            </label>
          </div>
        </FieldSet>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Cijena u EUR"
            htmlFor="priceEur"
            required
            error={errors.priceEur?.message}
            hint="Na primjer 45 ili 45,50."
          >
            <input
              id="priceEur"
              inputMode="decimal"
              className={inputClass}
              placeholder="45,00"
              aria-invalid={errors.priceEur ? true : undefined}
              {...register("priceEur")}
            />
          </Field>

          <Field
            label="Polog u EUR"
            htmlFor="depositEur"
            error={errors.depositEur?.message}
            hint="Ostavi prazno ili 0 ako ne uzimaš polog."
          >
            <input
              id="depositEur"
              inputMode="decimal"
              className={inputClass}
              placeholder="0"
              aria-invalid={errors.depositEur ? true : undefined}
              {...register("depositEur")}
            />
          </Field>
        </div>
      </div>

      <div className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-8">
        <h2 className="text-sm font-bold tracking-[0.14em] text-muted uppercase">
          Lokacija preuzimanja
        </h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Naziv lokacije"
            htmlFor="locationName"
            error={errors.locationName?.message}
            hint="Grad ili naselje, na primjer Zagreb, Jankomir."
          >
            <input
              id="locationName"
              className={inputClass}
              placeholder="Zagreb, Jankomir"
              aria-invalid={errors.locationName ? true : undefined}
              {...register("locationName")}
            />
          </Field>

          <Field label="Adresa" htmlFor="address" error={errors.address?.message}>
            <input
              id="address"
              className={inputClass}
              placeholder="Jankomirska 33, Zagreb"
              aria-invalid={errors.address ? true : undefined}
              {...register("address")}
            />
          </Field>

          <Field
            label="Zemljopisna širina"
            htmlFor="latitude"
            error={errors.latitude?.message}
            hint="Neobavezno, za gumb Otvori u Google kartama."
          >
            <input
              id="latitude"
              inputMode="decimal"
              className={inputClass}
              placeholder="45.7967"
              aria-invalid={errors.latitude ? true : undefined}
              {...register("latitude")}
            />
          </Field>

          <Field
            label="Zemljopisna dužina"
            htmlFor="longitude"
            error={errors.longitude?.message}
          >
            <input
              id="longitude"
              inputMode="decimal"
              className={inputClass}
              placeholder="15.8886"
              aria-invalid={errors.longitude ? true : undefined}
              {...register("longitude")}
            />
          </Field>
        </div>
      </div>

      <div className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-8">
        <h2 className="text-sm font-bold tracking-[0.14em] text-muted uppercase">Slika</h2>

        <FieldSet legend="Odakle slika" error={errors.imageSource?.message}>
          <div className="flex flex-wrap gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 has-checked:border-brand has-checked:bg-brand/10">
              <input type="radio" value="preset" className="accent-navy-900" {...register("imageSource")} />
              Ponuđene slike
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 has-checked:border-brand has-checked:bg-brand/10">
              <input type="radio" value="url" className="accent-navy-900" {...register("imageSource")} />
              Adresa slike
            </label>
          </div>
        </FieldSet>

        {imageSource === "preset" ? (
          <FieldSet
            legend="Odaberi sliku"
            error={errors.imagePreset?.message}
            hint="Za demo koristimo pripremljene ilustracije strojeva."
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {IMAGE_PRESETS.map((preset) => {
                const checked = selectedPreset === preset.url;
                return (
                  <label
                    key={preset.url}
                    className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-center transition ${
                      checked
                        ? "border-brand bg-brand/10"
                        : "border-neutral-200 bg-white hover:border-navy-700"
                    }`}
                  >
                    <span className="relative block h-16 w-full">
                      <Image
                        src={preset.url}
                        alt={preset.label}
                        fill
                        sizes="120px"
                        className="object-contain"
                      />
                    </span>
                    <span className="text-xs font-semibold text-navy-900">
                      {preset.label}
                    </span>
                    <input
                      type="radio"
                      value={preset.url}
                      className="sr-only"
                      {...register("imagePreset")}
                    />
                  </label>
                );
              })}
            </div>
          </FieldSet>
        ) : (
          <Field
            label="Adresa slike"
            htmlFor="imageUrl"
            required
            error={errors.imageUrl?.message}
            hint="Putanja na ovoj stranici (/images/...) ili puna https adresa."
          >
            <input
              id="imageUrl"
              className={inputClass}
              placeholder="/images/categories/excavator.png"
              aria-invalid={errors.imageUrl ? true : undefined}
              {...register("imageUrl")}
            />
          </Field>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={primaryButtonClass} disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {mode.kind === "create" ? "Objavi stroj" : "Spremi izmjene"}
        </button>
        <Link href="/moja-oprema" className={secondaryButtonClass}>
          Odustani
        </Link>
        {mode.kind === "edit" ? (
          <Link
            href={`/oprema/${mode.slug}`}
            className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:text-navy-900 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Pogledaj javnu stranicu
          </Link>
        ) : null}
      </div>
    </form>
  );
}
