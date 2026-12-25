"use client";

import { trackingAllowed } from "@evoly/core";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { openConsent } from "./cookies";

/**
 * « Gérer les cookies » : rouvre le bandeau pour changer ou retirer son accord à tout moment. Absent des pages jamais
 * mesurées, où le bandeau n'est pas (RG-RGPD-04). `data-evoly-cookies` : le menu où il se trouve se ferme avec lui.
 */
export function CookieSettingsButton({
  className,
  icon,
}: {
  className?: string;
  icon?: ReactNode;
}) {
  const t = useTranslations("consent");
  if (!trackingAllowed(usePathname() ?? "/")) return null;
  return (
    <button
      type="button"
      data-evoly-cookies=""
      onClick={(e) => openConsent(e.currentTarget)}
      className={className}
    >
      {icon}
      {t("manage")}
    </button>
  );
}
