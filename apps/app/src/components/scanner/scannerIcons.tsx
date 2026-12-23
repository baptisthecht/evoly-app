// Pictogrammes du scanner, repris de la maquette validée de l'application (Hugeicons, trait de 1,75) : pastilles
// pleines des résultats, croix, hors ligne et scanner.

/** Pastille pleine d'un résultat : cercle à la couleur de l'état, marque à l'encre de la nuit. */
export function StateMark({
  tone,
  className,
}: {
  tone: "ok" | "warn" | "ko";
  className?: string;
}) {
  const mark = {
    fill: "none",
    stroke: "var(--scan-on-state)",
    strokeWidth: 2.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={1.5}
        d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
      />
      {tone === "ok" ? <path {...mark} d="M8 12.5L10.5 15L16 9" /> : null}
      {tone === "warn" ? (
        <>
          <path {...mark} d="M12 8V12" />
          <path
            {...mark}
            d="M12.125 15.75H12M12.25 15.75C12.25 15.8881 12.1381 16 12 16C11.8619 16 11.75 15.8881 11.75 15.75C11.75 15.6119 11.8619 15.5 12 15.5C12.1381 15.5 12.25 15.6119 12.25 15.75Z"
          />
        </>
      ) : null}
      {tone === "ko" ? (
        <path
          {...mark}
          d="M14.9994 15L12 12.0003M12 12.0003L9 9M12 12.0003L9.00064 15M12 12.0003L15 9"
        />
      ) : null}
    </svg>
  );
}

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function CloseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path {...line} d="M18.9991 19L5 5.00098" />
      <path {...line} d="M19 5L5.00092 18.999" />
    </svg>
  );
}

export function WifiOffIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        {...line}
        d="M8.5 14.5C9.62137 13.3944 10.9643 12.887 12.5 13.0212"
      />
      <path
        {...line}
        d="M18.5 11.5C17.0073 10.1794 15.2848 9.27433 13.5 9.00012"
      />
      <path
        {...line}
        d="M5.5 11.4999C6.59299 10.5891 7.778 9.91296 9 9.49989"
      />
      <path
        {...line}
        d="M22 8.49989C18.0717 5.18273 13.7362 3.92879 9.5 4.73808"
      />
      <path {...line} d="M2 8.5C3.22409 7.46632 4.5 6.5 5.5 6" />
      <circle {...line} cx="12" cy="18" r="1.5" />
      <path {...line} d="M2 2L22 22" />
    </svg>
  );
}

export function ScanIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        {...line}
        d="M2.5 8.18677C2.60406 6.08705 2.91537 4.77792 3.84664 3.84664C4.77792 2.91537 6.08705 2.60406 8.18677 2.5M21.5 8.18677C21.3959 6.08705 21.0846 4.77792 20.1534 3.84664C19.2221 2.91537 17.9129 2.60406 15.8132 2.5M15.8132 21.5C17.9129 21.3959 19.2221 21.0846 20.1534 20.1534C21.0846 19.2221 21.3959 17.9129 21.5 15.8132M8.18676 21.5C6.08705 21.3959 4.77792 21.0846 3.84664 20.1534C2.91537 19.2221 2.60406 17.9129 2.5 15.8132"
      />
      <path
        {...line}
        d="M10 13C9.06812 13 8.60218 13 8.23463 12.8478C7.74458 12.6448 7.35523 12.2554 7.15224 11.7654C7 11.3978 7 10.9319 7 10C7 9.06812 7 8.60218 7.15224 8.23463C7.35523 7.74458 7.74458 7.35523 8.23463 7.15224C8.60218 7 9.06812 7 10 7C10.9319 7 11.3978 7 11.7654 7.15224C12.2554 7.35523 12.6448 7.74458 12.8478 8.23463C13 8.60218 13 9.06812 13 10C13 10.9319 13 11.3978 12.8478 11.7654C12.6448 12.2554 12.2554 12.6448 11.7654 12.8478C11.3978 13 10.9319 13 10 13Z"
      />
      <path {...line} d="M17 7V7.01" />
      <path
        {...line}
        d="M17 11V13C17 14.8856 17 15.8284 16.4142 16.4142C15.8284 17 14.8856 17 13 17"
      />
      <path {...line} d="M9 17H7" />
    </svg>
  );
}
