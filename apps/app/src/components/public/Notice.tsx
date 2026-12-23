import type { CSSProperties, ReactNode } from "react";
import { Picto } from "../ui/Picto";

/**
 * Note de la billetterie et de la boutique (charte : encart gris, pastille d'état pleine, texte à l'encre) : une
 * erreur ou une alerte, annoncée aux lecteurs d'écran.
 */
export function Notice({
  tone,
  children,
}: {
  tone: "danger" | "warning";
  children: ReactNode;
}) {
  return (
    <p
      role="alert"
      className="flex items-start gap-3 rounded-[var(--r-lg)] bg-surface-sunken p-4 text-[0.9375rem] [corner-shape:var(--corner)]"
    >
      <span
        aria-hidden="true"
        className="flex shrink-0"
        style={
          {
            "--state-c": tone === "danger" ? "var(--danger)" : "var(--warning)",
          } as CSSProperties
        }
      >
        <Picto
          name={tone === "danger" ? "s-ko" : "s-warn"}
          className="size-5"
        />
      </span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}
