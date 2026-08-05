import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/site/header";
import Footer from "@/components/site/footer";
import CookieBanner from "@/components/consent/cookie-banner";
import FlashMessage from "@/components/auth/flash-message";
import ThemeBootstrap from "@/components/theme/theme-bootstrap";
import { DISPLAY_BRAND } from "@/lib/display-brand";
import { getPublicI18n } from "@/lib/i18n/server";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPublicI18n();
  return {
    title: `${DISPLAY_BRAND.name} - ${locale === "hr" ? "najam građevinske opreme" : "construction equipment rental"}`,
    description:
      locale === "hr"
        ? "Pronađi i rezerviraj građevinsku opremu po satu ili danu, uz preuzimanje na lokaciji."
        : "Find and book construction equipment by the hour or day, with local pickup.",
  };
}

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale } = await getPublicI18n();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col overflow-x-clip bg-background font-sans text-foreground">
        <ThemeBootstrap />
        <Header />
        <FlashMessage />
        <main className="flex-1">{children}</main>
        <Footer />
        <CookieBanner />
      </body>
    </html>
  );
}
