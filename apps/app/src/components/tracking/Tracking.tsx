"use client";

import { trackingAllowed } from "@evoly/core";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Analytics } from "./Analytics";
import { ConsentBanner } from "./ConsentBanner";
import { ProductAnalytics } from "./ProductAnalytics";
import { productAnalyticsPage } from "./posthogClient";

/**
 * Mesure d'audience et bandeau, sur app.evoly.me seulement. Jamais sur la billetterie intégrée, le scanner, le
 * back-office, les pages des acheteurs ni les liens à jeton (RG-RGPD-04).
 */
export function Tracking() {
  const path = usePathname() ?? "/";
  useEffect(() => productAnalyticsPage(), [path]);
  if (!trackingAllowed(path)) return null;
  return (
    <>
      <Analytics />
      <ProductAnalytics />
      <ConsentBanner />
    </>
  );
}
