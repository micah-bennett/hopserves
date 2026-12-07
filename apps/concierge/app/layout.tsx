import type { Metadata, Viewport } from "next";
import "@hop/shared/styles/portal.css";
import { InAppMarker } from "@hop/shared/ui/InApp";

export const metadata: Metadata = {
  title: "Concierge Portal · HOP",
  description: "The Concierge by HOP: request errands, travel help and everyday tasks, and follow them to done.",
  icons: { icon: "/logo.png" }
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#012f6c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="phone-app">
        <InAppMarker />
        {children}
      </body>
    </html>
  );
}
