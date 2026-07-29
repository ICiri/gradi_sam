"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { registerProviderAction } from "@/app/registracija/actions";
import ConsentCheckboxes from "@/components/auth/consent-checkboxes";
import {
  Field,
  FormError,
  inputClass,
  primaryButtonClass,
} from "@/components/auth/form-parts";
import {
  providerRegistrationSchema,
  type ProviderRegistrationValues,
} from "@/lib/auth-schemas";
import { isOibChecksumValid, isOibFormat } from "@/lib/auth-utils";
import type { ConsentType } from "@/lib/consents";

export default function ProviderRegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProviderRegistrationValues>({
    resolver: zodResolver(providerRegistrationSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: "",
      address: "",
      companyName: "",
      oib: "",
      pickupAddress: "",
      description: "",
      consents: {
        terms: false,
        privacy: false,
        newsletter: false,
        marketing_email: false,
        third_party: false,
      },
    },
  });

  const consents = useWatch({ control, name: "consents" });
  const requiredConsentsGiven = consents?.terms === true && consents?.privacy === true;

  const oib = useWatch({ control, name: "oib" }) ?? "";
  const oibChecksumWarning =
    isOibFormat(oib) && !isOibChecksumValid(oib)
      ? "Kontrolna cifra OIB-a ne odgovara, provjerite broj."
      : null;

  async function onSubmit(values: ProviderRegistrationValues) {
    setServerError(null);
    const result = await registerProviderAction(values);
    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    router.push(result.redirectTo);
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormError message={serverError} />

      <Field
        label="Ime i prezime kontakt osobe"
        htmlFor="name"
        required
        error={errors.name?.message}
      >
        <input
          id="name"
          className={inputClass}
          autoComplete="name"
          placeholder="Ivan Horvat"
          aria-invalid={errors.name ? true : undefined}
          {...register("name")}
        />
      </Field>

      <Field label="E-pošta" htmlFor="email" required error={errors.email?.message}>
        <input
          id="email"
          type="email"
          className={inputClass}
          autoComplete="email"
          placeholder="najam@firma.hr"
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
      </Field>

      <Field
        label="Lozinka"
        htmlFor="password"
        required
        error={errors.password?.message}
        hint="Najmanje 8 znakova."
      >
        <input
          id="password"
          type="password"
          className={inputClass}
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          {...register("password")}
        />
      </Field>

      <Field label="Telefon" htmlFor="phone" required error={errors.phone?.message}>
        <input
          id="phone"
          type="tel"
          className={inputClass}
          autoComplete="tel"
          placeholder="+385 91 123 4567"
          aria-invalid={errors.phone ? true : undefined}
          {...register("phone")}
        />
      </Field>

      <Field
        label="Naziv tvrtke ili obrta"
        htmlFor="companyName"
        required
        error={errors.companyName?.message}
      >
        <input
          id="companyName"
          className={inputClass}
          autoComplete="organization"
          placeholder="Cirijevi bageri d.o.o."
          aria-invalid={errors.companyName ? true : undefined}
          {...register("companyName")}
        />
      </Field>

      <Field
        label="OIB"
        htmlFor="oib"
        required
        error={errors.oib?.message}
        hint="11 brojeva, bez razmaka."
      >
        <input
          id="oib"
          className={inputClass}
          inputMode="numeric"
          maxLength={11}
          placeholder="12345678901"
          aria-invalid={errors.oib ? true : undefined}
          {...register("oib")}
        />
        {oibChecksumWarning && !errors.oib ? (
          <p className="mt-1 rounded-lg bg-brand/15 px-2.5 py-1.5 text-xs font-semibold text-navy-900">
            {oibChecksumWarning}
          </p>
        ) : null}
      </Field>

      <Field
        label="Adresa sjedišta"
        htmlFor="address"
        required
        error={errors.address?.message}
      >
        <input
          id="address"
          className={inputClass}
          autoComplete="street-address"
          placeholder="Ilica 1, 10000 Zagreb"
          aria-invalid={errors.address ? true : undefined}
          {...register("address")}
        />
      </Field>

      <Field
        label="Adresa preuzimanja opreme"
        htmlFor="pickupAddress"
        required
        error={errors.pickupAddress?.message}
        hint="Mjesto na kojem korisnici preuzimaju strojeve."
      >
        <input
          id="pickupAddress"
          className={inputClass}
          placeholder="Jankomirska 33, 10090 Zagreb"
          aria-invalid={errors.pickupAddress ? true : undefined}
          {...register("pickupAddress")}
        />
      </Field>

      <Field
        label="Kratki opis"
        htmlFor="description"
        required
        error={errors.description?.message}
        hint="Čime se bavite i kakvu opremu nudite. Vidjet će ga korisnici na vašem profilu."
      >
        <textarea
          id="description"
          rows={4}
          className={inputClass}
          placeholder="Iznajmljujemo mini bagere, viličare i agregate na području Zagreba."
          aria-invalid={errors.description ? true : undefined}
          {...register("description")}
        />
      </Field>

      <ConsentCheckboxes
        registerCheckbox={(type: ConsentType) =>
          register(`consents.${type}` as "consents.terms")
        }
        errorFor={(type: ConsentType) =>
          errors.consents?.[type as "terms"]?.message as string | undefined
        }
      />

      <button
        type="submit"
        className={primaryButtonClass}
        disabled={isSubmitting || !requiredConsentsGiven}
      >
        {isSubmitting ? "Otvaramo račun..." : "Otvori račun najmodavca"}
      </button>
      {!requiredConsentsGiven ? (
        <p className="text-center text-xs text-muted">
          Za nastavak prihvatite Uvjete korištenja i potvrdite Politiku privatnosti.
        </p>
      ) : null}
    </form>
  );
}
