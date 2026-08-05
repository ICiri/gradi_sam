"use client";

import { useRouter } from "next/navigation";
import {
  PUBLIC_LOCALE_COOKIE,
  PUBLIC_LOCALE_MAX_AGE,
} from "@/lib/i18n/locale";
import type { PublicLocale } from "@/lib/i18n/public-messages";

export default function LocaleToggle({ locale }: { locale: PublicLocale }) {
  const router = useRouter();
  const nextLocale: PublicLocale = locale === "hr" ? "en" : "hr";

  const changeLocale = () => {
    document.cookie = [
      `${PUBLIC_LOCALE_COOKIE}=${nextLocale}`,
      "Path=/",
      `Max-Age=${PUBLIC_LOCALE_MAX_AGE}`,
      "SameSite=Lax",
    ].join("; ");
    document.documentElement.lang = nextLocale;
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={changeLocale}
      aria-label={locale === "hr" ? "Switch to English" : "Prebaci na hrvatski"}
      title={locale === "hr" ? "English" : "Hrvatski"}
      className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-border bg-panel-soft px-2 text-[11px] font-black tracking-[0.12em] text-foreground uppercase transition hover:border-brand/60 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
    >
      {nextLocale.toUpperCase()}
    </button>
  );
}
