import { isValidTimeZone, utcToZonedLocal, zonedLocalToUtc } from "./time";

/**
 * RG-ONB-07 : « Me le rappeler demain à 18 h » (création rapide) : le lendemain du jour de la demande, à 18 h, à l'heure
 * de l'appareil de l'organisateur, sinon à celle de l'événement ; un changement d'heure dans la nuit ne décale rien.
 */
export function startReminderDueAt(
  now: Date,
  deviceTimeZone: string | null | undefined,
  eventTimeZone: string,
): Date {
  const timeZone =
    deviceTimeZone && isValidTimeZone(deviceTimeZone)
      ? deviceTimeZone
      : eventTimeZone;
  const [y, m, d] = utcToZonedLocal(now, timeZone)
    .slice(0, 10)
    .split("-")
    .map(Number) as [number, number, number];
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1))
    .toISOString()
    .slice(0, 10);
  return zonedLocalToUtc(`${tomorrow}T18:00`, timeZone);
}
