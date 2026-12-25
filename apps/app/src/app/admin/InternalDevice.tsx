"use client";

import { useEffect } from "react";

/**
 * Chaque visite du back-office renouvelle le cookie de l'appareil (RG-RGPD-07). Par une route : une page ne peut pas poser
 * un cookie, et une action serveur ferait refaire toute la page.
 */
export function InternalDevice() {
  useEffect(() => {
    fetch("/api/admin/appareil", { method: "POST" }).catch(() => {});
  }, []);
  return null;
}
