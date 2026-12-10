import { Suspense } from "react";
import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import "./globals.css";
import "./yard.css";
import { MarketplaceSearchProvider } from "@/components/marketplace-search";
import { YardProvider } from "@/components/yard-provider";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Yard — Venues and equipment in Metro Cebu",
  description:
    "Find event venues and rental equipment in Metro Cebu. Search separately and start wherever your event needs you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${poppins.variable} h-full antialiased`}>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <YardProvider>
          <MarketplaceSearchProvider>
            <Suspense fallback={<div className="header-placeholder" />}>
              <SiteHeader />
            </Suspense>
            {children}
            <Suspense fallback={null}>
              <SiteFooter />
            </Suspense>
          </MarketplaceSearchProvider>
        </YardProvider>
      </body>
    </html>
  );
}
