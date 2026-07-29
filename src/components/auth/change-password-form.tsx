"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { changePasswordAction } from "@/app/racun/actions";
import {
  Field,
  FormError,
  FormNotice,
  inputClass,
  primaryButtonClass,
} from "@/components/auth/form-parts";
import { changePasswordSchema, type ChangePasswordValues } from "@/lib/auth-schemas";

/**
 * Password change on the account page. Other sessions are revoked server side,
 * this browser keeps a fresh session cookie.
 */
export default function ChangePasswordForm() {
  const [notice, setNotice] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", newPasswordConfirm: "" },
  });

  async function onSubmit(values: ChangePasswordValues) {
    setNotice(null);
    setServerError(null);
    const result = await changePasswordAction(values);
    if (!result.ok) {
      setServerError(result.message);
      return;
    }
    setNotice(result.message);
    reset({ currentPassword: "", newPassword: "", newPasswordConfirm: "" });
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <FormError message={serverError} />
      <FormNotice message={notice} />

      <Field
        label="Trenutna lozinka"
        htmlFor="currentPassword"
        required
        error={errors.currentPassword?.message}
      >
        <input
          id="currentPassword"
          type="password"
          className={inputClass}
          autoComplete="current-password"
          aria-invalid={errors.currentPassword ? true : undefined}
          {...register("currentPassword")}
        />
      </Field>

      <Field
        label="Nova lozinka"
        htmlFor="newPassword"
        required
        error={errors.newPassword?.message}
        hint="Najmanje 8 znakova."
      >
        <input
          id="newPassword"
          type="password"
          className={inputClass}
          autoComplete="new-password"
          aria-invalid={errors.newPassword ? true : undefined}
          {...register("newPassword")}
        />
      </Field>

      <Field
        label="Ponovite novu lozinku"
        htmlFor="newPasswordConfirm"
        required
        error={errors.newPasswordConfirm?.message}
      >
        <input
          id="newPasswordConfirm"
          type="password"
          className={inputClass}
          autoComplete="new-password"
          aria-invalid={errors.newPasswordConfirm ? true : undefined}
          {...register("newPasswordConfirm")}
        />
      </Field>

      <p className="text-xs text-muted">
        Nakon promjene odjavljujemo sve druge uređaje. Na ovom uređaju ostajete
        prijavljeni.
      </p>

      <button
        type="submit"
        className={`${primaryButtonClass} sm:w-auto sm:px-6`}
        disabled={isSubmitting}
      >
        {isSubmitting ? "Mijenjamo lozinku..." : "Promijeni lozinku"}
      </button>
    </form>
  );
}
