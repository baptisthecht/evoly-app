import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { describe, expect, it } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import {
  EventFields,
  type EventFieldValues,
  type PartnerVenueOption,
} from "@/components/events/EventFields";
import { utcOffset } from "@/components/events/zones";
import { Fr } from "./intl";

const ev = fr.events as unknown as Record<string, string>; // espace de traduction avec des sous-objets (statuts…)
const values = (over: Partial<EventFieldValues> = {}): EventFieldValues => ({
  title: "Gala",
  summary: "",
  startsAtLocal: "2026-11-20T20:00",
  endsAtLocal: "",
  timezone: "Europe/Brussels",
  locationType: "PHYSICAL",
  locationName: "",
  addressLine1: "",
  postalCode: "",
  city: "",
  country: "BE",
  onlineUrl: "",
  ...over,
});
const venue: PartnerVenueOption = {
  name: "La Rotonde",
  addressLine1: "Rue Haute 1",
  postalCode: "1000",
  city: "Bruxelles",
};
const draw = (
  v: EventFieldValues = values(),
  opts: {
    venue?: PartnerVenueOption;
    error?: (n: string) => string | null;
  } = {},
) =>
  render(
    <Fr>
      <form>
        <EventFields
          values={v}
          venue={opts.venue}
          error={opts.error ?? (() => null)}
        />
      </form>
    </Fr>,
  );
// les champs du lieu et le lien restent dans la page, masqués et désactivés quand ils ne servent pas
const shown = (el: HTMLElement | null) => (el?.closest("[hidden]") ? null : el);
const address = () => shown(screen.queryByLabelText(new RegExp(ev.address!)));
const online = () => shown(screen.queryByLabelText(new RegExp(ev.onlineUrl!)));
const pick = (type: "PHYSICAL" | "ONLINE" | "HYBRID") =>
  fireEvent.click(screen.getByLabelText(ev[`locationType_${type}`]!));

describe("informations d'un événement : champs du lieu (section 9.6)", () => {
  it("sur place : l'adresse, sans lien en ligne ; en ligne : le lien, sans adresse ; hybride : les deux", () => {
    draw();
    expect([!!address(), !!online()]).toEqual([true, false]);
    pick("ONLINE");
    expect([!!address(), !!online()]).toEqual([false, true]);
    pick("HYBRID");
    expect([!!address(), !!online()]).toEqual([true, true]);
  });

  it("« En ligne » puis « Sur place » : le lieu et l'adresse tapés reviennent, le lien aussi ; masqués, ils ne partent pas (RG-EVT-01)", () => {
    const { container, rerender } = draw(
      values({ addressLine1: "Rue Haute 1", city: "Bruxelles" }),
      { venue },
    );
    const sent = () =>
      Object.fromEntries(new FormData(container.querySelector("form")!));
    const fill = (id: string, value: string) =>
      fireEvent.change(document.getElementById(id)!, { target: { value } });
    fireEvent.click(screen.getByRole("checkbox")); // une autre salle que celle du partenaire
    fill("locationName", "Salle des fêtes");
    fill("postalCode", "1000");
    expect(sent()).toMatchObject({ locationName: "Salle des fêtes" });
    expect(sent()).not.toHaveProperty("onlineUrl");

    pick("ONLINE");
    fill("onlineUrl", "https://exemple.fr/direct");
    expect(address()).toBeNull();
    expect(Object.keys(sent())).not.toEqual(
      expect.arrayContaining(["locationName"]),
    );
    for (const name of ["addressLine1", "postalCode", "city", "country"])
      expect(sent(), name).not.toHaveProperty(name);
    // l'enregistrement automatique : l'événement en ligne n'a plus d'adresse, la page relit ses réglages
    rerender(
      <Fr>
        <form>
          <EventFields
            values={values({
              locationType: "ONLINE",
              onlineUrl: "https://exemple.fr/direct",
            })}
            venue={venue}
            error={() => null}
          />
        </form>
      </Fr>,
    );

    pick("PHYSICAL");
    expect(sent()).toMatchObject({
      locationName: "Salle des fêtes",
      addressLine1: "Rue Haute 1",
      postalCode: "1000",
      city: "Bruxelles",
      country: "BE",
    });
    expect(sent()).not.toHaveProperty("onlineUrl");
    // la salle du partenaire, puis non : de même
    fireEvent.click(screen.getByRole("checkbox"));
    expect(sent()).not.toHaveProperty("locationName");
    fireEvent.click(screen.getByRole("checkbox"));
    expect(sent()).toMatchObject({ locationName: "Salle des fêtes" });
    pick("HYBRID");
    expect(sent()).toMatchObject({ onlineUrl: "https://exemple.fr/direct" });
  });

  it("heure de début laissée à plus tard : le champ la demande, au lieu d'écrire « 00:00 » (RG-ONB-06)", () => {
    const at = { startsAtLocal: "2027-01-08T00:00" };
    const r = draw(values({ ...at, startTimePending: true }));
    expect(screen.getByText("8 janv. 2027")).toBeTruthy();
    const start = screen.getByLabelText(ev.startsAt!);
    expect(start.getAttribute("aria-describedby")).toBe(
      screen.getByText(ev.timeToChoose!).id,
    );
    fireEvent.change(start, { target: { value: "2027-01-08T19:30" } });
    expect(screen.getByText("8 janv. 2027, 19:30")).toBeTruthy();
    expect(screen.queryByText(ev.timeToChoose!)).toBeNull();
    r.unmount();
    draw(values(at)); // minuit, choisi
    expect(screen.getByText("8 janv. 2027, 00:00")).toBeTruthy();
  });

  it("salle partenaire : case cochée par défaut, son adresse affichée à la place des champs ; décochée : les champs reviennent", () => {
    const { container } = draw(values(), { venue });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(container.textContent).toContain("Rue Haute 1, 1000 Bruxelles");
    expect(address()).toBeNull();
    fireEvent.click(box);
    expect(address()).not.toBeNull();
  });

  it("salle partenaire refusée auparavant : case décochée, adresse à saisir", () => {
    draw(values({ atVenue: false }), { venue });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
      false,
    );
    expect(address()).not.toBeNull();
  });

  it("événement en ligne : la salle partenaire n'est pas proposée", () => {
    draw(values({ locationType: "ONLINE" }), { venue });
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("fuseau horaire hors liste déjà enregistré : gardé en tête de liste, lisible", () => {
    draw(values({ timezone: "America/New_York" }));
    const select = screen.getByLabelText(
      new RegExp(ev.timezone!),
    ) as HTMLSelectElement;
    expect(select.value).toBe("America/New_York");
    expect(select.options[0]!.textContent).toMatch(/^New York \(UTC-[45]\)$/);
  });

  it("fuseaux : la ville traduite et le décalage du jour (« Bruxelles (UTC+1) »), la valeur reste l'identifiant", () => {
    draw(values({ timezone: "Europe/Brussels" }));
    const select = screen.getByLabelText(
      new RegExp(ev.timezone!),
    ) as HTMLSelectElement;
    const option = (v: string) =>
      [...select.options].find((o) => o.value === v)!.textContent;
    expect(select.value).toBe("Europe/Brussels");
    expect(option("Europe/Brussels")).toMatch(/^Bruxelles \(UTC\+[12]\)$/);
    expect(option("Europe/London")).toMatch(/^Londres \(UTC(\+1)?\)$/);
    expect(option("UTC")).toBe("UTC");
    expect(utcOffset("Asia/Kolkata")).toBe("UTC+5:30");
    expect(utcOffset("Pas/Un_Fuseau")).toBe("");
  });

  it("licence d'un producteur invité : sous la description courte, en France seulement (RG-EVT-17)", () => {
    const { unmount } = draw();
    expect(screen.queryByLabelText(ev.producerLicence!)).toBeNull();
    unmount();
    draw(values({ producerLicence: "2-654321" }), {
      error: (n) => (n === "producerLicence" ? "Invalide." : null),
    });
    const field = screen.getByLabelText(ev.producerLicence!);
    expect(field).toHaveProperty("value", "2-654321");
    expect(field).toHaveProperty("name", "producerLicence");
    expect(screen.getByText("Invalide.")).toBeTruthy();
    expect(
      screen
        .getByLabelText(new RegExp(ev.summary!))
        .compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("erreurs affichées sous leur champ, et le champ signalé", () => {
    draw(values(), { error: (n) => (n === "title" ? "Obligatoire." : null) });
    expect(screen.getByText("Obligatoire.")).toBeTruthy();
    expect(
      screen.getByLabelText(new RegExp(ev.title!)).getAttribute("aria-invalid"),
    ).toBe("true");
  });
});

describe("lieu de l'événement : recherche d'adresse", () => {
  it("lieu choisi : adresse, code postal et ville remplis, pays du lieu enregistré (ici la France)", async () => {
    const zenith = {
      id: "2",
      kind: "venue",
      name: "Le Zénith",
      addressLine1: "Avenue Jean Jaurès 211",
      postalCode: "75019",
      city: "Paris",
      country: "FR",
      detail: "Avenue Jean Jaurès 211, 75019 Paris, France",
      lat: 48.89,
      lon: 2.39,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ places: [zenith] }))),
    );
    const { container } = draw();
    fireEvent.change(document.getElementById("locationName")!, {
      target: { value: "Zénith Paris" },
    });
    fireEvent.mouseDown(
      await screen.findByRole("option", { name: /Le Zénith/ }),
    );
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement).value;
    expect([
      val("locationName"),
      val("addressLine1"),
      val("postalCode"),
      val("city"),
    ]).toEqual(["Le Zénith", "Avenue Jean Jaurès 211", "75019", "Paris"]);
    expect(
      (container.querySelector('input[name="country"]') as HTMLInputElement)
        .value,
    ).toBe("FR");
    vi.unstubAllGlobals();
  });
});

describe("RG-EVT-05 : la place de la phrase sous les dates et sous le lieu", () => {
  const tree = (whenNote?: string | null) => (
    <Fr>
      <EventFields values={values()} error={() => null} whenNote={whenNote} />
    </Fr>
  );
  const scroll = vi.fn();
  const phrase = "Vos acheteurs seront prévenus";
  /** Les réglages ouverts sans phrase, puis elle arrive après l'enregistrement. */
  const arrive = (before?: () => void) => {
    scroll.mockClear();
    Element.prototype.scrollIntoView = scroll;
    const { container, rerender } = render(tree(null));
    const place = container.querySelector<HTMLElement>("[role=status]")!;
    expect(place.textContent).toBe("");
    before?.();
    rerender(tree(phrase));
    expect(place.isConnected).toBe(true); // la même place : les lecteurs d'écran l'annoncent
    expect(place.textContent).toBe(phrase);
    return scroll.mock.calls.length;
  };

  it("toujours dans la page des réglages, sans écart tant qu'elle est vide ; absente à la création", () => {
    const { container, unmount } = render(tree(null));
    expect(container.querySelector("[role=status]")!.className).toBe(
      "absolute",
    );
    unmount();
    expect(render(tree()).container.querySelector("[role=status]")).toBeNull();
  });

  it("elle arrive : la page la montre, sauf pendant la saisie d'un texte ; déjà là à l'ouverture, rien ne bouge", () => {
    expect(arrive()).toBe(1);
    expect(
      arrive(() => document.getElementById("startsAtLocal")!.focus()),
    ).toBe(1);
    expect(arrive(() => document.getElementById("title")!.focus())).toBe(0);
    scroll.mockClear();
    render(tree(phrase));
    expect(scroll).not.toHaveBeenCalled();
  });
});
