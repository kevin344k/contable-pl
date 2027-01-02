import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import {
  Geist_Mono,
  Montserrat,
  Source_Sans_3,
} from "next/font/google";
import { ConsoleBanner } from "@/components/console-banner";
import { ThemeRouteSync } from "@/components/theme-route-sync";
import { VersionWatcher } from "@/components/version-watcher";
import { getVersionInfo } from "@/lib/version";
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
  applicationName: "EasyContab",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon-32x32.png",
    apple: [
      {
        url: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "EasyContab",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#005ace",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const tema = (await cookies()).get("tema")?.value;
  const { version, build } = getVersionInfo();
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${sourceSans.variable} ${montserrat.variable} ${geistMono.variable} h-full antialiased${tema === "dark" ? " dark" : ""}`}
    >
      <body className="min-h-full">
        <ConsoleBanner />
        <ThemeRouteSync />
        <VersionWatcher version={version} build={build} />
        {children}
      </body>
    </html>
  );
}
