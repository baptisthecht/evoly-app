import {
  LOGO_RING_PATH,
  LOGO_VIEWBOX,
  LOGO_WORD_PATH,
  O_PATH,
  O_VIEWBOX,
} from "@evoly/ui";

/**
 * Le logo de la charte : l'anneau rose vif (--logo-anneau, rose vif par défaut), puis le mot à la couleur du texte
 * (l'encre le jour, le blanc la nuit et dans la barre latérale).
 */
export function Logo({
  className,
  title = "Evoly",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      className={className}
      role="img"
      aria-label={title}
    >
      <path
        d={LOGO_RING_PATH}
        style={{ fill: "var(--logo-anneau, var(--evoly-rose-vif))" }}
      />
      <path d={LOGO_WORD_PATH} fill="currentColor" />
    </svg>
  );
}

/** Le symbole : l'anneau seul, en motif ou quand la place manque (à la couleur du texte). */
export function OMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={O_VIEWBOX}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" d={O_PATH} />
    </svg>
  );
}
