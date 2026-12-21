"use client";

import type { Consent } from "@evoly/core";
import { useEffect } from "react";
import { readConsent } from "./cookies";
import { loadProductAnalytics, productAnalyticsConsent } from "./posthogClient";

/** PostHog (docs/TRACKING.md) : chargé à l'arrivée, accordé au choix de l'internaute dès qu'il change. */
export function ProductAnalytics() {
  useEffect(() => {
    loadProductAnalytics(readConsent());
    const onConsent = (e: Event) =>
      productAnalyticsConsent((e as CustomEvent<Consent>).detail);
    window.addEventListener("evoly:consent", onConsent);
    return () => window.removeEventListener("evoly:consent", onConsent);
  }, []);
  return null;
}
