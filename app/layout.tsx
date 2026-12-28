import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Geist_Mono,
  Source_Sans_3,
  Source_Serif_4,
} from "next/font/google";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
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
      className={`${sourceSans.variable} ${sourceSerif.variable} ${geistMono.variable} h-full antialiased${tema === "dark" ? " dark" : ""}`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
