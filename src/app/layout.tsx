import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import type { ReactNode } from "react";

import { AnalyticsConsent } from "@/components/analytics/AnalyticsConsent";
import { analyticsConfig } from "@/lib/server/product-analytics";
import { AppShell } from "@/components/layout/AppShell";
import { ScrollReveal } from "@/components/layout/ScrollReveal";
import { PwaProvider } from "@/components/pwa/PwaProvider";
import { ToastProvider } from "@/components/ui/Toast";

import "./globals.css";
import "leaflet/dist/leaflet.css";

const inter = localFont({
  src: [{ path: "../assets/fonts/inter/InterVariable.woff2", weight: "400 800", style: "normal" }],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bundleen",
  description: "Your neighbourhood. Your power. Your price.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Bundleen",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/bundleen/brand/bundleen-company-icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F8FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1926" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={inter.variable}
    >
      <body>
        <ClerkProvider>
          <script
            dangerouslySetInnerHTML={{
              __html: `try{var t=localStorage.getItem("bundleen.theme");if(t==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}`,
            }}
          />
          <ScrollReveal />
          <PwaProvider />
          {analyticsConfig() && <AnalyticsConsent />}
          <ToastProvider>
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
