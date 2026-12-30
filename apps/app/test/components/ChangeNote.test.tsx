import { render } from "@testing-library/react";
import {
  EVENT_CHANGE_DELAY_MS,
  eventChange,
  eventChangeUndo,
  type EventWhenWhere,
  zonedLocalToUtc,
} from "@evoly/core";
import { LOCALES, type Locale, MESSAGES } from "@evoly/i18n";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventChangeState } from "@/server/eventChanges";

// RG-EVT-05 : la phrase des réglages, composant serveur asynchrone rendu ici avec les vrais textes de chaque langue
let locale: Locale = "fr";
vi.mock("next-intl/server", () => ({
  getLocale: async () => locale,
  getTranslations: async (namespace: string) =>
    createTranslator({
      locale,
      messages: MESSAGES[locale],
      namespace: namespace as "events",
      onError: (e) => {
        throw e;
      },
    }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
const { ChangeNote } =
  await import("@/app/o/[orgSlug]/events/[eventId]/settings/ChangeNote");

const PARIS = "Europe/Paris";
const at = (local: string, zone = PARIS) => zonedLocalToUtc(local, zone);
const concert: EventWhenWhere = {
  startsAt: at("2027-01-20T20:00"),
  endsAt: at("2027-01-21T02:00"),
  timezone: PARIS,
  locationType: "PHYSICAL",
  locationName: "Le Grand Mix",
  addressLine1: "5 place Notre-Dame",
  postalCode: "59200",
  city: "Tourcoing",
};
const SALLE = "Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing";

/** La phrase d'un onglet, après une modification de l'événement. */
async function note(
  after: Partial<EventWhenWhere>,
  section: "general" | "venue" = "general",
  o: Partial<EventChangeState> & {
    from?: EventWhenWhere;
    organizerZone?: string;
  } = {},
) {
  const { from = concert, organizerZone = PARIS, ...state } = o;
  const next = { ...from, ...after };
  const view = render(
    <>
      {await ChangeNote({
        state: {
          kind: "waiting",
          buyers: 12,
          at: new Date(
            at("2027-01-05T13:35").getTime() + EVENT_CHANGE_DELAY_MS,
          ),
          paid: false,
          before: from,
          change: eventChange(from, next),
          undo: eventChangeUndo(from, next),
          ...state,
        },
        timezone: next.timezone,
        organizerZone,
        section,
      })}
    </>,
  );
  const text = view.container.textContent!;
  view.unmount();
  return text;
}
const plain = (s: string) => s.replace(/\u00a0/g, " ");
const asked = async (...a: Parameters<typeof note>) =>
  /remettez d’ici là : (.*)\.$/.exec(plain(await note(...a)))?.[1];

beforeEach(() => void (locale = "fr"));

describe("RG-EVT-05, réglages : la phrase dit tout ce qu'il faut remettre", () => {
  it("la soirée repoussée : la date et la fin ; l'heure de fin seule quand son jour n'a pas bougé", async () => {
    expect(
      await asked({
        startsAt: at("2027-01-27T20:00"),
        endsAt: at("2027-01-28T02:00"),
      }),
    ).toBe(
      "mercredi 20 janvier 2027, 20:00 ; jeudi 21 janvier 2027, 02:00 pour la fin",
    );
    expect(await asked({ endsAt: at("2027-01-21T04:00") })).toBe(
      "02:00 pour la fin",
    );
  });

  it("la date ne se coupe pas en fin de ligne, et le premier du mois s'écrit « 1er »", async () => {
    const from = {
      ...concert,
      startsAt: at("2027-01-01T20:00"),
      endsAt: null,
    };
    expect(
      await note({ startsAt: at("2027-01-02T20:00") }, "general", { from }),
    ).toContain("vendredi 1er\u00a0janvier\u00a02027,\u00a020:00.");
  });

  it("le lieu : son choix entre guillemets quand il a changé, son adresse quand elle n'est plus à l'écran", async () => {
    const both: EventWhenWhere = { ...concert, locationType: "HYBRID" };
    expect(await asked({ city: "Lille", addressLine1: "" }, "venue")).toBe(
      SALLE,
    );
    expect(await asked({ locationType: "ONLINE" }, "venue")).toBe(
      `« Sur place », ${SALLE}`,
    );
    expect(
      await asked({ locationType: "PHYSICAL" }, "venue", { from: both }),
    ).toBe("« Les deux »");
  });

  it("en ligne, un autre fuseau : le nom de l'ancien, comme dans la liste", async () => {
    const zone = "Europe/London";
    expect(
      await asked(
        {
          timezone: zone,
          startsAt: at("2027-01-20T20:00", zone),
          endsAt: at("2027-01-21T02:00", zone),
        },
        "general",
        { from: { ...concert, locationType: "ONLINE" } },
      ),
    ).toMatch(/^Paris \(UTC\+\d\)$/);
  });

  it("date et lieu : dans les deux onglets, celui d'à côté est nommé", async () => {
    const moved = { startsAt: at("2027-01-20T21:00"), city: "Lille" };
    expect(await asked(moved, "general")).toBe(
      `mercredi 20 janvier 2027, 20:00 ; ${SALLE} (onglet Lieu)`,
    );
    expect(await asked(moved, "venue")).toBe(
      `${SALLE} ; mercredi 20 janvier 2027, 20:00 (onglet Général)`,
    );
    // le lieu remis : la date partirait toujours, l'onglet Lieu le dit encore
    expect(await asked({ startsAt: moved.startsAt }, "venue")).toBe(
      "mercredi 20 janvier 2027, 20:00 (onglet Général)",
    );
  });
});

describe("RG-EVT-05, réglages : le reste de la phrase", () => {
  const moved = { startsAt: at("2027-01-20T21:00") };

  it("combien d'acheteurs, à quelle heure, et les remboursements acceptés d'office quand des billets sont payés", async () => {
    const free = plain(await note(moved));
    expect(free).toMatch(
      /^Vos 12 acheteurs seront prévenus par e-mail vers 13:45\. Pour ne rien envoyer/,
    );
    expect(plain(await note(moved, "general", { paid: true }))).toContain(
      "vers 13:45. Les remboursements demandés sous 14 jours seront acceptés automatiquement. Pour ne rien envoyer",
    );
    expect(plain(await note(moved, "general", { buyers: 1 }))).toContain(
      "Votre acheteur sera prévenu",
    );
  });

  it("tout remis, mais quelqu'un a commandé entre-temps : qui, quand, et rien à remettre", async () => {
    const back = { change: null, buyers: 1, paid: true };
    expect(plain(await note({}, "general", back))).toBe(
      "Un acheteur a commandé entre-temps, avec une autre date ou un autre lieu : il sera prévenu par e-mail vers 13:45. Les remboursements demandés sous 14 jours seront acceptés automatiquement.",
    );
    expect(
      plain(await note({}, "venue", { ...back, buyers: 3, paid: false })),
    ).toBe(
      "3 acheteurs ont commandé entre-temps, avec une autre date ou un autre lieu : ils seront prévenus par e-mail vers 13:45.",
    );
  });

  it("un événement dans un autre fuseau que l'organisation : l'heure du départ avec son décalage", async () => {
    const from = { ...concert, timezone: "Europe/Lisbon" };
    const text = plain(await note(moved, "general", { from }));
    expect(text).toContain("vers 12:45 (UTC).");
    expect(plain(await note(moved))).not.toContain("UTC");
  });

  it("date déjà passée, départ en cours, acheteurs prévenus : rien à remettre", async () => {
    expect(await note(moved, "venue", { kind: "past" })).toBe(
      "La date de l’événement est déjà passée. Vos 12 acheteurs ne seront pas prévenus tant qu’elle n’est pas corrigée.",
    );
    expect(await note(moved, "general", { kind: "sending" })).toBe(
      "L’e-mail part en ce moment à vos 12 acheteurs.",
    );
    expect(plain(await note(moved, "general", { kind: "sent" }))).toBe(
      "Vos 12 acheteurs ont été prévenus par e-mail le 5 janvier 2027 à 13:45.",
    );
  });

  it("les sept langues : aucune clé manquante, aucune accolade", async () => {
    for (const l of LOCALES) {
      locale = l;
      for (const kind of ["waiting", "past", "sending", "sent"] as const)
        for (const section of ["general", "venue"] as const) {
          const text = await note(
            {
              startsAt: at("2027-01-27T20:00"),
              endsAt: at("2027-01-28T02:00"),
              locationType: "ONLINE",
            },
            section,
            { kind, paid: true },
          );
          expect(text, `${l} ${kind}`).not.toMatch(/[{}]|eventSettings/);
          if (kind === "waiting") expect(text).toContain(SALLE);
        }
    }
  });
});
