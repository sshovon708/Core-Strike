import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import type { ReactNode } from "react";
import SiteShell from "@/components/site-shell";

const bengaliFont = localFont({
  src: "../Fonts/Noto_Serif_Bengali/NotoSerifBengali-VariableFont_wdth,wght.ttf",
  variable: "--font-bengali",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Core Strike Esports Org.",
  description: "Garena Free Fire tournament management platform",
  icons: {
    icon: [
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      {
        url: "/favicon/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/favicon/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    apple: "/favicon/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${bengaliFont.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
