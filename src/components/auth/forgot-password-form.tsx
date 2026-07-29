"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { requestPasswordResetAction } from "@/app/zaboravljena-lozinka/actions";
import {
  Field,
  FormError,
  FormNotice,
  inputClass,
  primaryButtonClass,
} from "@/components/auth/form-parts";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/lib/auth-schemas";

export default function ForgotPasswordForm() {
  const [notice, setNotice] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    setNotice(null);
    setServerError(null);
    const result = await requestPasswordResetAction(values);
    if (result.ok) setNotice(result.message);
    else setServerError(result.message);
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormError message={serverError} />
      <FormNotice message={notice} />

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

      <button type="submit" className={primaryButtonClass} disabled={isSubmitting}>
        {isSubmitting ? "Šaljemo..." : "Pošalji link za novu lozinku"}
      </button>
    </form>
  );
}
