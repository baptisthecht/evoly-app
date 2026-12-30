import { venueFull } from "@evoly/core";
import {
  formatDate,
  formatLongDay,
  formatTime,
  type Locale,
} from "@evoly/i18n";
import { getLocale, getTranslations } from "next-intl/server";
import { utcOffset, zoneLabel } from "@/components/events/zones";
import { AutoRefresh } from "@/components/public/AutoRefresh";
import { Banner } from "@/components/ui/Card";
import type { EventChangeState } from "@/server/eventChanges";

/**
 * RG-EVT-05, sous la date et sous le lieu : combien d'acheteurs seront prévenus du changement, quand, et tout ce qu'il faut
 * remettre pour que rien ne parte (l'enregistrement automatique a déjà remplacé l'ancienne valeur), avec le nom de l'onglet
 * où se trouve ce qui n'est pas dans celui-ci. Tout remis, il peut rester ceux qui ont commandé entre-temps. Ensuite, quand
 * ils l'ont été. L'heure est celle de l'événement, comme les autres champs ; son décalage est écrit quand l'organisation est
 * dans un autre fuseau.
 */
export async function ChangeNote({
  state,
  timezone,
  organizerZone,
  section,
}: {
  state: EventChangeState;
  timezone: string;
  organizerZone: string;
  section: "general" | "venue";
}) {
  const t = await getTranslations("eventSettings");
  const locale = (await getLocale()) as Locale;
  const { kind, buyers: count, at } = state;
  const offset = utcOffset(timezone, at);
  const time =
    formatTime(at, timezone, locale) +
    (offset === utcOffset(organizerZone, at) ? "" : `\u00a0(${offset})`);
  if (kind === "sent")
    return (
      <Banner
        inline
        live={false}
        tone="success"
        title={t("changeSent", {
          count,
          date: formatDate(at, timezone, locale),
          time,
        })}
      />
    );
  if (kind === "past")
    return (
      <Banner inline live={false} tone="warning" title={t("changePast")}>
        {t("changePastHelp", { count })}
      </Banner>
    );
  return (
    <>
      <AutoRefresh everyMs={30_000} maxTimes={240} />
      {kind === "sending" ? (
        <Banner
          inline
          live={false}
          tone="info"
          title={t("changeSending", { count })}
        />
      ) : (
        <Banner
          inline
          live={false}
          tone="info"
          title={t(state.change ? "changeWaiting" : "changeInterim", {
            count,
            time,
          })}
        >
          {[
            state.paid ? t("changeRefunds") : null,
            state.change
              ? t("changeUndo", {
                  was: await toPutBack(state, section, locale),
                })
              : null,
          ]
            .filter(Boolean)
            .join(" ") || null}
        </Banner>
      )}
    </>
  );
}

/** Ce qu'il faut remettre, tel que les champs l'écrivent : d'abord dans cet onglet, puis dans l'autre, nommé. */
async function toPutBack(
  { before, undo }: EventChangeState,
  section: "general" | "venue",
  locale: Locale,
): Promise<string> {
  const [t, events, nav, zones] = await Promise.all([
    getTranslations("eventSettings"),
    getTranslations("events"),
    getTranslations("nav"),
    getTranslations("timezones"),
  ]);
  const clock = (d: Date) => formatTime(d, before.timezone, locale);
  // « 20 janvier 2027, 20:00 » ne se coupe pas en fin de ligne
  const when = (d: Date) =>
    `${formatLongDay(d, before.timezone, locale)}, ${clock(d)}`.replace(
      /(?<=\d.*) /g,
      "\u00a0",
    );
  const joined = (parts: (string | null)[], by: string) =>
    parts.filter(Boolean).join(by);
  const next = locale === "fr" ? "\u00a0; " : "; ";
  const end = before.endsAt;
  const general = joined(
    [
      undo.start ? when(before.startsAt) : null,
      undo.end && end
        ? t("changeUndoEnd", {
            when: undo.end === "date" ? when(end) : clock(end),
          })
        : null,
      undo.zone
        ? zoneLabel(before.timezone, (city) =>
            zones.has(city) ? zones(city) : null,
          )
        : null,
    ],
    next,
  );
  const venue = joined(
    [
      undo.type
        ? t("changeUndoType", {
            type: events(`locationType_${before.locationType}`),
          })
        : null,
      undo.venue ? venueFull(before) : null,
    ],
    ", ",
  );
  const here = section === "general" ? general : venue;
  const there = section === "general" ? venue : general;
  return joined(
    [
      here,
      there
        ? t("changeUndoTab", {
            what: there,
            tab: nav(
              section === "general" ? "settingsVenue" : "settingsGeneral",
            ),
          })
        : null,
    ],
    next,
  );
}
