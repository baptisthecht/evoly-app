import { cn } from "./cn";

/**
 * La jauge seule (nouvelle charte, « .gauge ») : 8 px, fond gris, remplissage à l'encre (vert au complet ; le retard se
 * lit au mot, pas à la couleur) ; le trait rose du rythme (3 px) dépasse de 5 px de chaque côté, détouré du fond.
 */
export function Gauge({
  ratio,
  tone = "ink",
  marker = null,
  label,
  thin = false,
}: {
  ratio: number;
  tone?: "ink" | "warning" | "success";
  marker?: number | null;
  label?: string;
  /** Dans un tableau (« .gauge.is-thin ») : 6 px. */
  thin?: boolean;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "relative block rounded-full bg-surface-2",
        thin ? "h-1.5" : "h-2",
      )}
    >
      <span
        data-tone={tone === "success" ? "success" : "ink"}
        className={cn(
          "evoly-gauge-fill absolute inset-y-0 left-0 rounded-full",
          tone === "success" ? "bg-[var(--positive)]" : "bg-ink",
        )}
        style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }}
      />
      {marker != null ? (
        <span
          className="evoly-gauge-m absolute -inset-y-[0.3125rem] w-[0.1875rem] rounded-[2px] bg-[var(--brand)] shadow-[0_0_0_2px_var(--surface)]"
          style={{ left: `${marker * 100}%` }}
        />
      ) : null}
    </span>
  );
}
