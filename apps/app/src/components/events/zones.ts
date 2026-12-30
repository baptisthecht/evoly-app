/** Décalage du jour par rapport à UTC, comme la maquette « Paramètres » : « UTC+1 », « UTC+5:30 », « UTC ». */
export function utcOffset(zone: string, at: Date = new Date()): string {
  let name = "";
  try {
    name =
      new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        timeZoneName: "longOffset",
      })
        .formatToParts(at)
        .find((p) => p.type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
  const m = /([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m || (m[2] === "00" && m[3] === "00")) return "UTC";
  return `UTC${m[1]}${Number(m[2])}${m[3] === "00" ? "" : `:${m[3]}`}`;
}

/**
 * Libellé d'un fuseau, comme la maquette « Paramètres » : la ville traduite et le décalage du jour (« Bruxelles
 * (UTC+1) ») ; la valeur enregistrée reste l'identifiant (« Europe/Brussels »). Un fuseau hors de la liste garde le nom
 * de sa ville en anglais. `city` rend la ville traduite, ou rien.
 */
export function zoneLabel(
  zone: string,
  city: (key: string) => string | null,
): string {
  if (zone === "UTC") return "UTC";
  const key = zone.split("/").pop() ?? zone;
  const name = city(key) ?? key.replace(/_/g, " ");
  const offset = utcOffset(zone);
  return offset ? `${name} (${offset})` : name;
}
