import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Tracklyn - Gamezone Occupancy App",
    template: "%s | Tracklyn",
  },
  description:
    "Book gaming zones, join tournaments, attend events, and more. Your ultimate gaming destination with real-time occupancy tracking and seat booking.",
  keywords: [
    "gaming zone",
    "esports",
    "tournaments",
    "gaming cafe",
    "seat booking",
    "occupancy",
    "gaming events",
  ],
  authors: [{ name: "Tracklyn" }],
  openGraph: {
    title: "Tracklyn - Gamezone Occupancy App",
    description:
      "Book gaming zones, join tournaments, attend events. Your ultimate gaming destination.",
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tracklyn - Gamezone Occupancy App",
    description:
      "Book gaming zones, join tournaments, attend events. Your ultimate gaming destination.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f0f14",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased">
        <AuthProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: "oklch(0.16 0.02 280)",
                border: "1px solid oklch(0.25 0.03 280)",
                color: "oklch(0.98 0 0)",
              },
            }}
          />
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
