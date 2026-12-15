import type { Metadata, Viewport } from "next";
import { Fraunces } from "next/font/google";
import "./globals.css";

/**
 * Display face for the wordmark and room titles — a warm, slightly quirky
 * serif that pairs with the ivory paper palette. Body text stays on the
 * native system sans (best legibility for field officers on phones).
 */
const display = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Report Duck 2.1.4",
  description: "Daily duty result collection with real-time sync",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Report Duck 2.1.4",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`min-h-screen flex flex-col ${display.variable}`}>
        {children}
      </body>
    </html>
  );
}
