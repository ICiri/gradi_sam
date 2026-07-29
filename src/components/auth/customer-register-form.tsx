"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { registerCustomerAction } from "@/app/registracija/actions";
import ConsentCheckboxes from "@/components/auth/consent-checkboxes";
import {
  Field,
  FormError,
  inputClass,
  primaryButtonClass,
} from "@/components/auth/form-parts";
import {
  customerRegistrationSchema,
  type CustomerRegistrationValues,
} from "@/lib/auth-schemas";
import type { ConsentType } from "@/lib/consents";

export default function CustomerRegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CustomerRegistrationValues>({
    resolver: zodResolver(customerRegistrationSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: "",
      address: "",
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

  async function onSubmit(values: CustomerRegistrationValues) {
    setServerError(null);
    const result = await registerCustomerAction(values);
    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    router.push(result.redirectTo);
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormError message={serverError} />

      <Field label="Ime i prezime" htmlFor="name" required error={errors.name?.message}>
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
          placeholder="ivan@primjer.hr"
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
        label="Adresa"
        htmlFor="address"
        required
        error={errors.address?.message}
        hint="Adresa za račun i dostavu dokumentacije."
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
        {isSubmitting ? "Otvaramo račun..." : "Otvori račun"}
      </button>
      {!requiredConsentsGiven ? (
        <p className="text-center text-xs text-muted">
          Za nastavak prihvatite Uvjete korištenja i potvrdite Politiku privatnosti.
        </p>
      ) : null}
    </form>
  );
}
