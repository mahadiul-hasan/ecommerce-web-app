import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Suspense } from "react";

import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { NavigationProgress } from "@/components/navigation-progress";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: "Marketplace - Shop from trusted stores",
  description:
    "Multi-vendor marketplace: products from verified stores, delivered nationwide.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <SiteHeader />
        {/* Bottom padding leaves room for the mobile bottom navigation. */}
        <main className="pb-16 md:pb-0">{children}</main>
        <MobileBottomNav />
      </body>
    </html>
  );
}
