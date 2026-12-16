"use client";

import { usePathname } from "next/navigation";
import { RouteScroll } from "@/components/animations/route-scroll";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");

  if (isAdminRoute) {
    return (
      <main id="main-content" className="admin-main-content">
        {children}
      </main>
    );
  }

  return (
    <>
      <SiteHeader />
      <RouteScroll />
      <main id="main-content">{children}</main>
      <SiteFooter />
    </>
  );
}
