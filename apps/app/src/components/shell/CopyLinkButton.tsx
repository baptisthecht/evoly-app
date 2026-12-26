"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Picto } from "@/components/ui/Picto";

/**
 * « Copier le lien » : copie l'adresse publique, confirmée deux secondes par « Lien copié ». Bouton secondaire (bande du
 * prochain événement), ou principal dans l'en-tête d'un événement (maquette UIUX/appli-charte).
 */
export function CopyLinkButton({
  url,
  variant = "secondary",
  size,
}: {
  url: string;
  variant?: "primary" | "secondary";
  /** 42 px par défaut ; 50 px à côté du bouton principal d'une page. */
  size?: "md" | "lg";
}) {
  const t = useTranslations("nav");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={copy}
      aria-live="polite"
    >
      {/* nouvelle charte (maquette UIUX/appli-charte) : le pictogramme du lien */}
      <Picto name="i-link" />
      {copied ? t("linkCopied") : t("copyLink")}
    </Button>
  );
}
