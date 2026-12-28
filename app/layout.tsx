import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Geist_Mono,
  Montserrat,
  Source_Sans_3,
} from "next/font/google";
import { ConsoleBanner } from "@/components/console-banner";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
  display: "swap",
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "EasyContab — Facturación electrónica y contabilidad del Ecuador",
    template: "%s · EasyContab",
  },
  description:
    "EasyContab: plataforma de facturación electrónica y contabilidad para empresas y contadores del Ecuador. Incluye el Facturador Electrónico by EasyContab.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const tema = (await cookies()).get("tema")?.value;
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${sourceSans.variable} ${montserrat.variable} ${geistMono.variable} h-full antialiased${tema === "dark" ? " dark" : ""}`}
    >
      <body className="min-h-full">
        <ConsoleBanner />
        {children}
      </body>
    </html>
  );
}
