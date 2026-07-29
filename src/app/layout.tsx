import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/site/header";
import Footer from "@/components/site/footer";
import CookieBanner from "@/components/consent/cookie-banner";
import FlashMessage from "@/components/auth/flash-message";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "RentBuild - najam građevinske opreme",
  description:
    "Pronađi i rezerviraj građevinsku opremu po satu ili danu, uz preuzimanje na lokaciji.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hr" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-surface font-sans text-foreground">
        <Header />
        <FlashMessage />
        <main className="flex-1">{children}</main>
        <Footer />
        <CookieBanner />
      </body>
    </html>
  );
}
