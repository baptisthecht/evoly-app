import {
  formatEventWhen,
  formatMoney,
  formatTime,
  type Locale,
} from "@evoly/i18n";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CopyLinkButton } from "@/components/shell/CopyLinkButton";
import { buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { DraftActions } from "@/components/events/DraftActions";
import { paceBadgeTone } from "@/components/events/paceTone";
import { SectionTitle } from "@/components/ui/Controls";
import {
  BandCountdown,
  BandKicker,
  BandText,
  BandTitle,
  HighlightBand,
} from "@/components/ui/HighlightBand";
import { Picto, type PictoName } from "@/components/ui/Picto";
import { Gauge } from "@/components/ui/SalesGauge";
import { EventsTable } from "@/components/events/EventsTable";
import type { homeOverview } from "@/server/home";

/*
 * Accueil, nouvelle charte (maquette UIUX/appli-charte, « Accueil ») : les indicateurs en colonnes à filets, l'encart
 * gris du prochain événement avec un seul grand chiffre rose, le tableau des événements à venir, puis les dernières
 * commandes et ce qu'il reste à faire, en listes à filets.
 */

type Home = Awaited<ReturnType<typeof homeOverview>>;
const dayOf = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
/** Jours pleins entre aujourd'hui et la date de l'événement, dans son fuseau. */
const daysUntil = (d: Date, tz: string) =>
  Math.round(
    (Date.parse(dayOf(d, tz)) - Date.parse(dayOf(new Date(), tz))) / 86_400_000,
  );
/** La première lettre en capitale (« Mardi 5 janvier », « En avance ») : en tête de ligne ou de badge. */
const capitalize = (s: string, locale: Locale) =>
  s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);

/**
 * Encart du prochain événement (« .inset.next ») : le titre, la date et le lieu ; les jours avant les portes en grand
 * chiffre rose ; les ventes sur la jauge du rythme avec leur badge, et les deux actions les plus courantes. Au
 * téléphone : le chiffre à droite du titre, la jauge dessous, sans le lieu, le montant ni les actions.
 */
export async function NextEventBand({
  next,
  url,
  base,
  locale,
  money,
}: {
  next: NonNullable<Home["next"]>;
  url: string;
  base: string;
  locale: Locale;
  money: boolean;
}) {
  const [t, tp] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("pace"),
  ]);
  const days = daysUntil(next.startsAt, next.timezone);
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: next.timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(next.startsAt);
  const when = capitalize(
    t("nextOn", {
      date,
      time: formatTime(next.startsAt, next.timezone, locale),
    }),
    locale,
  );
  const word =
    next.pace.pace === "unknown" || next.pace.pace === "notStarted"
      ? null
      : tp(next.pace.pace);
  const tone = paceBadgeTone(next.pace.pace);
  // à l'euro près, comme la maquette (« 312 sur 400, 4 998 € ») ; le détail est sur la page de l'événement
  const cash = next.free
    ? t("free")
    : formatMoney(next.collectedMinor, next.currency, locale, { units: true });
  return (
    <HighlightBand
      aria-labelledby="next-event"
      className="grid-cols-[minmax(0,1fr)_auto] max-md:items-end max-md:gap-x-4 max-md:gap-y-3 md:grid-cols-[minmax(0,1.2fr)_11rem_minmax(0,1fr)] md:gap-8 md:p-8"
    >
      <div className="grid min-w-0 gap-2">
        <BandKicker>{t("nextLabel")}</BandKicker>
        <BandTitle>
          <Link
            id="next-event"
            href={`${base}/events/${next.id}`}
            className="hover:underline"
          >
            {next.title}
          </Link>
        </BandTitle>
        <BandText>
          {when}
          {next.place ? (
            <span className="max-md:hidden">{`, ${next.place}`}</span>
          ) : null}
        </BandText>
      </div>
      <BandCountdown
        value={
          days <= 0
            ? t("countdownToday")
            : days === 1
              ? t("countdownTomorrow")
              : days
        }
        word={days <= 1}
        unit={days > 1 ? t("daysUnit", { count: days }) : null}
        caption={days > 1 ? t("daysBeforeDoors", { count: days }) : null}
      />
      <div className="grid min-w-0 gap-5 max-md:col-span-2">
        <div className="grid gap-3">
          <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[0.875rem] tabular-nums">
            <span>
              <b className="font-semibold">
                {next.capacity != null
                  ? tp("soldOf", { sold: next.sold, capacity: next.capacity })
                  : tp("sold", { sold: next.sold })}
              </b>
              {money ? (
                <span className="max-md:hidden">{`, ${cash}`}</span>
              ) : null}
            </span>
            {word ? (
              <Badge tone={tone} dot>
                {capitalize(word, locale)}
              </Badge>
            ) : null}
          </p>
          {next.capacity != null ? (
            <Gauge
              ratio={next.pace.soldRatio ?? 0}
              tone={next.pace.pace === "soldOut" ? "success" : "ink"}
              marker={
                next.pace.elapsedRatio != null &&
                next.pace.pace !== "soldOut" &&
                next.pace.pace !== "notStarted"
                  ? next.pace.elapsedRatio
                  : null
              }
              label={tp("label", {
                sold: next.sold,
                capacity: next.capacity,
                pace: word ?? "",
              })}
            />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3 max-md:hidden">
          <CopyLinkButton url={url} />
          <Link
            href={`${base}/events/${next.id}`}
            className={buttonClass("secondary")}
          >
            <Picto name="i-open" className="size-5" />
            {t("open")}
          </Link>
        </div>
      </div>
    </HighlightBand>
  );
}

/**
 * Encart du brouillon, quand rien n'est encore en ligne (RG-EVT-13, écran sans maquette : l'encart du prochain
 * événement) : ce qu'il reste à faire en une phrase, le titre, la date et le lieu, puis « Aperçu » et « Publier ».
 */
export async function DraftBand({
  draft,
  orgSlug,
  base,
  locale,
  canPublish,
}: {
  draft: NonNullable<Home["draft"]>;
  orgSlug: string;
  base: string;
  locale: Locale;
  canPublish: boolean;
}) {
  const t = await getTranslations("dashboard");
  const when = formatEventWhen(
    draft.startsAt,
    draft.timezone,
    locale,
    draft.startTimePending,
  );
  return (
    <HighlightBand
      aria-labelledby="draft-event"
      className="gap-y-6 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8 md:p-8"
    >
      <div className="grid min-w-0 gap-2">
        <BandKicker>{t("draftLabel")}</BandKicker>
        <BandTitle>
          <Link
            id="draft-event"
            href={`${base}/events/${draft.id}`}
            className="break-words hover:underline"
          >
            {draft.title}
          </Link>
        </BandTitle>
        <BandText>
          {[when, draft.place].filter(Boolean).join(" \u00b7 ")}
        </BandText>
        <BandText>{t("draftText")}</BandText>
      </div>
      <DraftActions
        orgSlug={orgSlug}
        eventId={draft.id}
        canPublish={canPublish}
        place="band"
      />
    </HighlightBand>
  );
}

/** Les événements suivants : le tableau des événements, sous son titre (caché au téléphone, comme la maquette). */
export async function UpcomingTable({
  events,
  base,
  locale,
  money,
}: {
  events: Home["fill"];
  base: string;
  locale: Locale;
  money: boolean;
}) {
  const t = await getTranslations("dashboard");
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="upcoming" className="max-sm:hidden">
      <SectionTitle
        id="upcoming"
        title={t("upcomingTitle")}
        link={{ href: `${base}/events`, label: t("allEvents") }}
      />
      <EventsTable
        events={events}
        base={base}
        locale={locale}
        money={money}
        withTime={false}
      />
    </section>
  );
}

/** Une liste à filets (« .rows ») : 15 px, un filet au-dessus et sous chaque ligne. */
const rows = "border-t border-line text-[0.9375rem]";
const row = "border-b border-line";

/**
 * Les dernières commandes (« .ord ») : le nom, le nombre de billets (ou d'invitations) et l'événement ; le montant
 * (« Offert » pour une invitation) et depuis quand.
 */
export async function LiveOrders({
  recent,
  base,
  locale,
  money,
}: {
  recent: Home["recent"];
  base: string;
  locale: Locale;
  money: boolean;
}) {
  const [t, tov, tor] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("overview"),
    getTranslations("ordersAdmin"),
  ]);
  const rtf = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  });
  const ago = (d: Date) => {
    const m = Math.round((d.getTime() - Date.now()) / 60_000);
    if (Math.abs(m) < 60) return rtf.format(m, "minute");
    const h = Math.round(m / 60);
    if (Math.abs(h) < 24) return rtf.format(h, "hour");
    return rtf.format(Math.round(h / 24), "day");
  };
  return (
    <section aria-labelledby="recent-orders" className="min-w-0">
      <SectionTitle
        id="recent-orders"
        title={t("liveTitle")}
        link={{ href: `${base}/orders`, label: t("allOrders"), phone: false }}
      />
      {recent.length === 0 ? (
        <p
          className={`${rows} flex min-h-14 items-center border-b text-ink-soft`}
        >
          {t("liveEmpty")}
        </p>
      ) : (
        <ul role="list" className={rows}>
          {recent.map((o) => (
            <li key={o.id} className={row}>
              <Link
                href={`${base}/orders/${o.id}`}
                className="flex items-center gap-3 py-3 transition-colors hover:bg-[var(--row-hover)]"
              >
                <span className="min-w-0 flex-1">
                  <b className="block font-medium">
                    {o.name || tor("onsiteSale")}
                  </b>
                  <span className="block text-[0.875rem] text-ink-soft">
                    {o.complimentary
                      ? tov("invitations", { count: o.tickets })
                      : t("tickets", { count: o.tickets })}
                    , {o.event}
                  </span>
                </span>
                <span className="flex-none text-right">
                  {money ? (
                    <b className="block font-medium tabular-nums">
                      {o.complimentary
                        ? tor("complimentary")
                        : o.totalMinor === 0
                          ? t("free")
                          : formatMoney(o.totalMinor, o.currency, locale)}
                    </b>
                  ) : null}
                  <span className="block text-[0.875rem] text-ink-soft">
                    {ago(o.paidAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const TODO_ICONS: Record<"look" | "cover" | "place" | "draft", PictoName> = {
  look: "i-palette",
  cover: "i-image",
  place: "i-pin",
  draft: "i-cal",
};

/**
 * Ce qu'il reste à faire (« .rows.todo ») : les brouillons à publier, les pages encore sans personnalisation, les images
 * et les lieux manquants. Relier Mollie n'y est pas : l'avis en haut de l'accueil le dit déjà (MollieBanner).
 */
export async function TodoList({
  todo,
  base,
  canBrand,
}: {
  todo: Home["todo"];
  base: string;
  /** Le droit de régler l'apparence de la marque, qui change toutes les pages d'un coup. */
  canBrand: boolean;
}) {
  const t = await getTranslations("dashboard");
  const items = [
    ...todo.drafts.map((d) => ({
      href: `${base}/events/${d.id}`,
      label: t("todoDraft", { title: d.title }),
      action: t("todoActionDrafts"),
      kind: "draft" as const,
    })),
    // RG-EVT-15 : une page en ligne avec l'apparence d'Evoly ; plusieurs, l'apparence de la marque les change toutes
    ...(todo.plain.length === 1
      ? [
          {
            href: `${base}/events/${todo.plain[0]!.id}/appearance`,
            label: t("todoLookOne", { title: todo.plain[0]!.title }),
            action: t("todoActionLook"),
            kind: "look" as const,
          },
        ]
      : todo.plain.length > 1
        ? [
            {
              href: `${base}/${canBrand ? "brand" : "events"}`,
              label: t("todoLook", { count: todo.plain.length }),
              action: t("todoActionLook"),
              kind: "look" as const,
            },
          ]
        : []),
    ...(todo.noCover.length === 1
      ? [
          {
            href: `${base}/events/${todo.noCover[0]!.id}/appearance/images`,
            label: t("todoCoverOne", { title: todo.noCover[0]!.title }),
            action: t("todoActionCover"),
            kind: "cover" as const,
          },
        ]
      : todo.noCover.length > 1
        ? [
            {
              href: `${base}/events`,
              label: t("todoCover", { count: todo.noCover.length }),
              action: t("todoActionCover"),
              kind: "cover" as const,
            },
          ]
        : []),
    ...(todo.noPlace.length === 1
      ? [
          {
            href: `${base}/events/${todo.noPlace[0]!.id}/settings/venue`,
            label: t("todoPlaceOne", { title: todo.noPlace[0]!.title }),
            action: t("todoActionPlace"),
            kind: "place" as const,
          },
        ]
      : todo.noPlace.length > 1
        ? [
            {
              href: `${base}/events`,
              label: t("todoPlace", { count: todo.noPlace.length }),
              action: t("todoActionPlace"),
              kind: "place" as const,
            },
          ]
        : []),
  ];
  return (
    <section aria-labelledby="todo" className="min-w-0">
      <SectionTitle id="todo" title={t("todoTitle")} />
      {items.length === 0 ? (
        <p className={`${rows} flex min-h-14 items-center gap-3 border-b`}>
          <span className="text-[var(--positive)]">
            <Picto name="i-check" className="size-6" />
          </span>
          {t("todoNone")}
        </p>
      ) : (
        <ul role="list" className={rows}>
          {items.map((i) => (
            <li
              key={i.label}
              className={`${row} flex min-h-14 items-center gap-3 py-3`}
            >
              <span className="text-ink-soft">
                <Picto name={TODO_ICONS[i.kind]} className="size-6" />
              </span>
              <span className="min-w-0 flex-1">{i.label}</span>
              <Link
                href={i.href}
                className="shrink-0 text-[0.875rem] font-medium underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] hover:decoration-ink"
              >
                {i.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
