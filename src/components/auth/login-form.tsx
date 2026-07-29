"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { loginAction } from "@/app/prijava/actions";
import { resendVerificationAction } from "@/app/registracija/actions";
import {
  Field,
  FormError,
  FormNotice,
  inputClass,
  primaryButtonClass,
} from "@/components/auth/form-parts";
import { loginSchema, type LoginValues } from "@/lib/auth-schemas";

export default function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", redirect: redirectTo },
  });

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    setNotice(null);
    setUnverifiedEmail(null);
    const result = await loginAction({ ...values, redirect: redirectTo });
    if (!result.ok) {
      setServerError(result.error);
      setUnverifiedEmail(result.unverifiedEmail ?? null);
      return;
    }
    router.push(result.redirectTo);
    router.refresh();
  }

  async function resend() {
    if (!unverifiedEmail) return;
    setResending(true);
    const result = await resendVerificationAction(unverifiedEmail);
    setResending(false);
    if (result.ok) {
      setServerError(null);
      setNotice(result.message);
    } else {
      setServerError(result.message);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormError message={serverError} />
      <FormNotice message={notice} />

      {unverifiedEmail ? (
        <button
          type="button"
          onClick={resend}
          disabled={resending}
          className="text-sm font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
        >
          {resending ? "Šaljemo..." : "Pošalji novu poruku za potvrdu e-pošte"}
        </button>
      ) : null}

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

      <Field label="Lozinka" htmlFor="password" required error={errors.password?.message}>
        <input
          id="password"
          type="password"
          className={inputClass}
          autoComplete="current-password"
          aria-invalid={errors.password ? true : undefined}
          {...register("password")}
        />
      </Field>

      <div className="flex justify-end">
        <Link
          href="/zaboravljena-lozinka"
          className="text-sm font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2 hover:text-navy-700"
        >
          Zaboravljena lozinka
        </Link>
      </div>

      <button type="submit" className={primaryButtonClass} disabled={isSubmitting}>
        {isSubmitting ? "Prijava u tijeku..." : "Prijavi se"}
      </button>
    </form>
  );
}
