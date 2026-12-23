import { INTL_LOCALE, type Locale } from "@evoly/i18n";

/** Une journée de ventes (jour local AAAA-MM-JJ, dans le fuseau de l'événement). */
interface SalesDay {
  day: string;
  tickets: number;
}

// le dessin de la maquette (UIUX/appli-charte, « .chart ») : 872 × 214 unités, la zone des barres de x = 32 à 872, de
// y = 26 (le haut de l'échelle) à 186 (la ligne de base) ; les nombres de l'échelle à x = 22, les jours à y = 208
const W = 872;
const X0 = 32;
const TOP = 26;
const BASE = 186;
const H = BASE - TOP;

/** Le pas de l'échelle : 1, 2 ou 5 fois une puissance de dix, pour trois traits au plus (14 billets : 5, 10, 15). */
export function chartStep(max: number): number {
  for (let p = 1; ; p *= 10)
    for (const m of [1, 2, 5]) if (max / (m * p) <= 3) return m * p;
}

/** Une barre aux coins du haut arrondis (4 unités), posée sur la ligne de base. */
const bar = (x: number, w: number, top: number) => {
  const r = Math.min(4, w / 2, BASE - top);
  const f = (n: number) => Number(n.toFixed(1));
  return `M${f(x)} ${BASE}V${f(top + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(top)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(top + r)}V${BASE}Z`;
};

/**
 * Les billets vendus par jour (nouvelle charte, maquette UIUX/appli-charte « Bal folk des Rois ») : un histogramme sur
 * toute la largeur, trois traits d'échelle gris, des barres grises de 24 unités, celle d'aujourd'hui en rose avec son
 * chiffre au-dessus ; un jour sur deux nommé sous les barres (un sur sept au plus), « aujourd'hui » au bout. Chaque barre
 * dit son jour au survol ; pour les lecteurs d'écran, une phrase et le tableau des jours.
 */
export function SalesChart({
  days,
  locale,
  labels,
}: {
  days: readonly SalesDay[];
  locale: Locale;
  labels: {
    /** « Billets vendus par jour, du 9 au 22 décembre : 122 au total ; aujourd'hui, 13. » */
    summary: (v: {
      from: string;
      to: string;
      total: number;
      today: number;
    }) => string;
    /** Titre du tableau caché : « Billets vendus par jour, du 9 au 22 décembre ». */
    caption: (v: { from: string; to: string }) => string;
    day: string;
    tickets: string;
    today: string;
    /** « 6 billets le 9 décembre », « … (aujourd'hui) ». */
    bar: (v: { count: number; date: string; today: boolean }) => string;
  };
}) {
  const n = days.length;
  if (n === 0) return null;
  const intl = INTL_LOCALE[locale];
  const asDate = (d: string) => new Date(`${d}T12:00:00Z`);
  const short = new Intl.DateTimeFormat(intl, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const long = new Intl.DateTimeFormat(intl, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const num = new Intl.NumberFormat(intl);
  const first = asDate(days[0]!.day);
  const last = asDate(days[n - 1]!.day);
  // « du 9 au 22 décembre » : le mois une seule fois quand les deux jours sont du même mois
  const sameMonth =
    first.getUTCMonth() === last.getUTCMonth() &&
    first.getUTCFullYear() === last.getUTCFullYear();
  const from = sameMonth
    ? new Intl.DateTimeFormat(intl, { day: "numeric", timeZone: "UTC" }).format(
        first,
      )
    : long.format(first);
  const to = long.format(last);
  // le tableau des lecteurs d'écran porte aussi l'année (maquette : « du 9 au 22 décembre 2026 »)
  const toYear = new Intl.DateTimeFormat(intl, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(last);
  const total = days.reduce((s, d) => s + d.tickets, 0);
  const todayCount = days[n - 1]!.tickets;

  const max = Math.max(0, ...days.map((d) => d.tickets));
  const step = chartStep(Math.max(1, max));
  const scaleTop = Math.max(1, Math.ceil(max / step)) * step;
  const ticks: number[] = [];
  for (let v = step; v <= scaleTop; v += step) ticks.push(v);
  const y = (v: number) => BASE - (v / scaleTop) * H;
  const slot = (W - X0) / n;
  const bw = Math.min(24, slot * 0.4);
  const center = (i: number) => X0 + i * slot + slot / 2;
  // un jour nommé sur deux (14 jours), sur sept au plus ; jamais sous « aujourd'hui »
  const every = Math.max(1, Math.ceil(n / 7));
  const lastX = center(n - 1);
  const todayEnd = W - lastX < 36;
  const fmt = (n: number) => Number(n.toFixed(1));
  // le dessin garde ses unités (872 × 214), mais seules les barres et les traits s'étirent avec la largeur : le SVG
  // couvre la zone des barres (x de 32 à 872) sans proportion fixe, sur 214 px de haut. Les textes sont en HTML, à
  // 12 px quelle que soit la largeur (étirés avec le dessin, ils montaient à 15 px à 1 096 px et tombaient à 8 px à
  // 600 px) ; la marge de gauche reste de 32 px, l'échelle s'y aligne à 22 px
  const atX = (x: number) =>
    `calc(${X0}px + (100% - ${X0}px) * ${Number(((x - X0) / (W - X0)).toFixed(4))})`;
  const label = "pointer-events-none absolute whitespace-nowrap";

  return (
    <>
      <div
        role="img"
        aria-label={labels.summary({ from, to, total, today: todayCount })}
        className="relative h-[214px] text-[12px] leading-none tabular-nums"
      >
        <svg
          viewBox={`${X0} 0 ${W - X0} 214`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-y-0 right-0 left-8 block h-full w-[calc(100%-2rem)] overflow-visible"
        >
          <g>
            {ticks.map((v) => (
              <line
                key={v}
                x1={X0}
                x2={W}
                y1={fmt(y(v))}
                y2={fmt(y(v))}
                vectorEffect="non-scaling-stroke"
                className="stroke-line"
              />
            ))}
          </g>
          {days.map((d, i) => {
            const now = i === n - 1;
            const x = center(i) - bw / 2;
            return (
              <g key={d.day} className="group">
                <title>
                  {labels.bar({
                    count: d.tickets,
                    date: long.format(asDate(d.day)),
                    today: now,
                  })}
                </title>
                <rect
                  x={fmt(X0 + i * slot)}
                  y={TOP}
                  width={fmt(slot)}
                  height={H}
                  fill="transparent"
                />
                {d.tickets > 0 ? (
                  <path
                    d={bar(x, bw, y(d.tickets))}
                    className={
                      now
                        ? "fill-[var(--chart-now)] transition-opacity duration-[var(--motion-base)] group-hover:opacity-75"
                        : "fill-[var(--chart-bar)] transition-opacity duration-[var(--motion-base)] group-hover:opacity-75"
                    }
                  />
                ) : null}
              </g>
            );
          })}
          <line
            x1={X0}
            x2={W}
            y1={BASE}
            y2={BASE}
            vectorEffect="non-scaling-stroke"
            className="stroke-line-strong"
          />
        </svg>
        {/* l'échelle, alignée à droite à 22 px, centrée sur son trait */}
        {[0, ...ticks].map((v) => (
          <span
            key={v}
            data-chart-label
            className={`${label} right-[calc(100%-22px)] -translate-y-1/2 text-ink-soft`}
            style={{ top: fmt(y(v)) }}
          >
            {num.format(v)}
          </span>
        ))}
        {/* les jours, la ligne de base à 208 */}
        {days.map((d, i) =>
          i % every === 0 && (n - 1 - i) * slot >= 90 ? (
            <span
              key={d.day}
              data-chart-label
              data-anchor="middle"
              className={`${label} top-[198px] -translate-x-1/2 text-ink-soft`}
              style={{ left: atX(center(i)) }}
            >
              {short.format(asDate(d.day))}
            </span>
          ) : null,
        )}
        {/* le chiffre du jour, au-dessus de sa barre */}
        <span
          data-chart-label
          className={`${label} -translate-x-1/2 -translate-y-full text-[13px] font-semibold text-ink`}
          style={{ left: atX(lastX), top: fmt(y(todayCount) - 5) }}
        >
          {num.format(todayCount)}
        </span>
        <span
          data-chart-label
          data-anchor={todayEnd ? "end" : "middle"}
          className={`${label} top-[198px] font-medium text-ink ${todayEnd ? "right-0" : "-translate-x-1/2"}`}
          style={todayEnd ? undefined : { left: atX(lastX) }}
        >
          {labels.today}
        </span>
      </div>
      <table className="sr-only">
        <caption>{labels.caption({ from, to: toYear })}</caption>
        <tbody>
          <tr>
            <th scope="col">{labels.day}</th>
            <th scope="col">{labels.tickets}</th>
          </tr>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{long.format(asDate(d.day))}</td>
              <td>{num.format(d.tickets)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
