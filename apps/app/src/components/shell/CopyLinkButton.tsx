"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Picto } from "@/components/ui/Picto";

/** « Copier le lien » (refonte A3, maquettes UIUX/) : copie l'adresse publique, confirmée deux secondes par « Lien copié ». */
export function CopyLinkButton({ url }: { url: string }) {
  const t = useTranslations("nav");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button type="button" variant="secondary" onClick={copy} aria-live="polite">
      {/* nouvelle charte (maquette UIUX/appli-charte) : le pictogramme du lien */}
      <Picto name="i-link" />
      {copied ? t("linkCopied") : t("copyLink")}
    </Button>
  );
}
