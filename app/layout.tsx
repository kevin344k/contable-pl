import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Contable — Sistema contable para contadores del Ecuador",
    template: "%s · Contable",
  },
  description:
    "Sistema contable para contadores del Ecuador. Gestiona ventas, compras, retenciones y la información de todas tus empresas en un solo lugar.",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased${tema === "dark" ? " dark" : ""}`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
