import { utcToZonedLocal } from "./time";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Rien n'a bougé depuis trois heures : la personne est passée à autre chose. */
const QUIET = 3 * HOUR;
/** Entre le premier rappel et le dernier. */
const BETWEEN = 3 * DAY;
/** Passé ce délai (tâche arrêtée, brouillon retouché chaque jour), un rappel tomberait de nulle part : il ne part plus. */
const TOO_LATE = { first: 2 * DAY, last: 14 * DAY };

/**
 * RG-EVT-19 : le rappel d'un événement resté en brouillon peut-il partir maintenant ? Le premier trois heures après le dernier
 * changement ; le dernier trois jours après le premier, et jamais pendant que la personne y travaille. Entre 9 h et 20 h, à
 * l'heure de l'événement.
 */
export function draftReminderDue(o: {
  now: Date;
  /** Le dernier changement : de l'événement, ou de ses tarifs et de son apparence par la personne. */
  lastChangeAt: Date;
  /** Le premier rappel, s'il est parti : c'est alors le dernier qui attend. */
  firstAt: Date | null;
  timeZone: string;
}): boolean {
  const quiet = o.now.getTime() - o.lastChangeAt.getTime();
  if (quiet < QUIET) return false;
  if (o.firstAt) {
    const waited = o.now.getTime() - o.firstAt.getTime();
    if (waited < BETWEEN || waited > TOO_LATE.last) return false;
  } else if (quiet > TOO_LATE.first) return false;
  const hour = Number(utcToZonedLocal(o.now, o.timeZone).slice(11, 13));
  return hour >= 9 && hour < 20;
}
