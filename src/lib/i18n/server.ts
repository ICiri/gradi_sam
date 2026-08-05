import { cache } from "react";
import { cookies, headers } from "next/headers";
import { isPublicLocale, localeFromAcceptLanguage, PUBLIC_LOCALE_COOKIE } from "./locale";
import { publicMessages } from "./public-messages";

export const getPublicI18n = cache(async () => {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const stored = cookieStore.get(PUBLIC_LOCALE_COOKIE)?.value;
  const locale = isPublicLocale(stored)
    ? stored
    : localeFromAcceptLanguage(headerStore.get("accept-language"));

  return { locale, messages: publicMessages[locale] };
});
