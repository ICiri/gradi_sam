import { cache } from "react";
import { cookies, headers } from "next/headers";
import { PUBLIC_LOCALE_COOKIE, resolvePublicLocale } from "./locale";
import { publicMessages } from "./public-messages";

export const getPublicI18n = cache(async () => {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const stored = cookieStore.get(PUBLIC_LOCALE_COOKIE)?.value;
  const locale = resolvePublicLocale(stored, headerStore.get("accept-language"));

  return { locale, messages: publicMessages[locale] };
});
