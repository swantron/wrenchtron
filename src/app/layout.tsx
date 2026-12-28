import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { GarageProvider } from "@/components/garage/GarageProvider";

// Self-hosted (OFL, see fonts/OFL.txt): next/font/google does not work with static export
const barlow = localFont({
  src: [
    { path: "./fonts/barlow-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/barlow-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/barlow-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-barlow",
});
const barlowCondensed = localFont({
  src: "./fonts/barlow-condensed-latin-600-normal.woff2",
  weight: "600",
  variable: "--font-barlow-condensed",
});

export const metadata: Metadata = {
  // Lets link previews resolve relative image paths
  metadataBase: new URL("https://wrenchtron.com"),
  title: "Wrenchtron",
  description:
    "A maintenance log for every vehicle you look after, from the family car to a fleet of vans. See what's due, with photos of the work.",
  // public/manifest.json. A manifest.ts route does not work with static export.
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Wrenchtron",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
  width: "device-width",
  initialScale: 1,
};

import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { ChunkLoadErrorHandler } from "@/components/ChunkLoadErrorHandler";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased">
        <AuthProvider>
          <ChunkLoadErrorHandler />
          <ThemeProvider>
            <ToastProvider>
              <GarageProvider>{children}</GarageProvider>
            </ToastProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
