"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { resetPasswordAction } from "@/app/zaboravljena-lozinka/actions";
import {
  Field,
  FormError,
  inputClass,
  primaryButtonClass,
} from "@/components/auth/form-parts";
import { resetPasswordSchema, type ResetPasswordValues } from "@/lib/auth-schemas";

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", passwordConfirm: "" },
  });

  async function onSubmit(values: ResetPasswordValues) {
    setServerError(null);
    const result = await resetPasswordAction({ ...values, token });
    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    router.push(result.redirectTo);
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormError message={serverError} />
      <input type="hidden" {...register("token")} />

      <Field
        label="Nova lozinka"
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

      <Field
        label="Ponovite novu lozinku"
        htmlFor="passwordConfirm"
        required
        error={errors.passwordConfirm?.message}
      >
        <input
          id="passwordConfirm"
          type="password"
          className={inputClass}
          autoComplete="new-password"
          aria-invalid={errors.passwordConfirm ? true : undefined}
          {...register("passwordConfirm")}
        />
      </Field>

      <button type="submit" className={primaryButtonClass} disabled={isSubmitting}>
        {isSubmitting ? "Postavljamo..." : "Postavi novu lozinku"}
      </button>
    </form>
  );
}
