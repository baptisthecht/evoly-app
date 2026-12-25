"use client";

import { internalDevice, trackingAllowed } from "@evoly/core";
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
  useEffect(() => {
    productAnalyticsPage();
    // un compte de l'équipe vient de se connecter sur un appareil encore inconnu (RG-RGPD-07) : la page repart sans les
    // outils qu'elle avait chargés
    if (
      internalDevice(document.cookie) &&
      document.querySelector("#evoly-gtag, #evoly-posthog")
    )
      location.reload();
  }, [path]);
  if (!trackingAllowed(path)) return null;
  return (
    <>
      <Analytics />
      <ProductAnalytics />
      <ConsentBanner />
    </>
  );
}
