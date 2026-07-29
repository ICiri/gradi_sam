import { z } from "zod";

import { isOibFormat, isPlausiblePhone } from "@/lib/auth-utils";

/**
 * Validation shared by the client forms (react-hook-form resolvers) and by the
 * server actions, which re-validate everything they receive. Messages are the
 * ones shown to the user, so they are Croatian.
 */

const requiredText = (label: string, min = 2) =>
  z
    .string()
    .trim()
    .min(min, `${label} je obavezno polje.`);

export const emailSchema = z
  .string()
  .trim()
  .min(1, "E-pošta je obavezno polje.")
  .email("Unesi ispravnu e-poštu, na primjer ime@firma.hr.");

export const passwordSchema = z
  .string()
  .min(8, "Lozinka mora imati najmanje 8 znakova.")
  .max(128, "Lozinka može imati najviše 128 znakova.");

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Telefon je obavezno polje.")
  .refine(isPlausiblePhone, "Unesi ispravan broj telefona, na primjer +385 91 123 4567.");

export const consentChoicesSchema = z.object({
  terms: z.boolean().refine((v) => v === true, {
    message: "Za nastavak je potrebno prihvatiti Uvjete korištenja.",
  }),
  privacy: z.boolean().refine((v) => v === true, {
    message: "Za nastavak je potrebno potvrditi da ste pročitali Politiku privatnosti.",
  }),
  newsletter: z.boolean(),
  marketing_email: z.boolean(),
  third_party: z.boolean(),
});

export type ConsentFormValues = z.infer<typeof consentChoicesSchema>;

export const customerRegistrationSchema = z.object({
  name: requiredText("Ime i prezime"),
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
  address: requiredText("Adresa", 4),
  consents: consentChoicesSchema,
});

export type CustomerRegistrationInput = z.input<typeof customerRegistrationSchema>;
export type CustomerRegistrationValues = z.output<typeof customerRegistrationSchema>;

export const providerRegistrationSchema = z.object({
  name: requiredText("Ime i prezime kontakt osobe"),
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
  address: requiredText("Adresa", 4),
  companyName: requiredText("Naziv tvrtke ili obrta"),
  oib: z
    .string()
    .trim()
    .min(1, "OIB je obavezno polje.")
    .refine(isOibFormat, "OIB se sastoji od 11 brojeva, bez slova i razmaka."),
  pickupAddress: requiredText("Adresa preuzimanja", 4),
  description: z
    .string()
    .trim()
    .min(20, "Opis mora imati najmanje 20 znakova, opišite čime se bavite.")
    .max(600, "Opis može imati najviše 600 znakova."),
  consents: consentChoicesSchema,
});

export type ProviderRegistrationInput = z.input<typeof providerRegistrationSchema>;
export type ProviderRegistrationValues = z.output<typeof providerRegistrationSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Lozinka je obavezno polje."),
  redirect: z.string().optional(),
});

export type LoginValues = z.output<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "Link za promjenu lozinke nije ispravan."),
    password: passwordSchema,
    passwordConfirm: z.string().min(1, "Ponovite novu lozinku."),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    message: "Lozinke se ne podudaraju.",
  });

export type ResetPasswordValues = z.output<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Unesite trenutnu lozinku."),
    newPassword: passwordSchema,
    newPasswordConfirm: z.string().min(1, "Ponovite novu lozinku."),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirm, {
    path: ["newPasswordConfirm"],
    message: "Lozinke se ne podudaraju.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "Nova lozinka mora biti različita od trenutne.",
  });

export type ChangePasswordValues = z.output<typeof changePasswordSchema>;
