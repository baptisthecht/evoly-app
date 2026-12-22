/**
 * Tests A/B du parcours de création (docs/TRACKING.md, « Tests A/B ») : chaque bras est une version complète et honnête
 * du service ; le premier est celui que le porteur a gardé après essai (20 décembre 2026), le second le compare à son
 * absence. Le partage ne change jamais en cours de test.
 *
 * Le site vitrine tire le bras de « Voir ma page » avec la même empreinte (apps/web/sources/scripts/start) : un test
 * vérifie que les deux donnent le même bras.
 */
export const EXPERIMENTS = {
  /** Après le compte : trois lignes qui se cochent quand chaque étape est faite, ou l'espace organisateur directement. */
  "trois-lignes": { arms: ["lignes", "directe"], unit: "organization" },
  /** Avant le compte : le lien « Voir ma page » (la page de vente en brouillon), ou pas de lien. */
  "voir-ma-page": { arms: ["avec", "sans"], unit: "draft" },
} as const;

export type ExperimentKey = keyof typeof EXPERIMENTS;
export type ExperimentArm<K extends ExperimentKey = ExperimentKey> =
  (typeof EXPERIMENTS)[K]["arms"][number];

export const isExperimentKey = (k: string): k is ExperimentKey =>
  Object.prototype.hasOwnProperty.call(EXPERIMENTS, k);

/**
 * RG-RGPD-06 : place d'une unité dans un test, de 0 à 99 : empreinte FNV-1a sur 32 bits de « clé:identifiant »
 * (caractères UTF-16), modulo 100. La même unité a toujours la même place ; aucune donnée sur la personne.
 */
export function experimentBucket(key: string, unitId: string): number {
  const s = `${key}:${unitId}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % 100;
}

/** RG-RGPD-06 : moitié-moitié, le premier bras sous 50. */
export function assignArm<K extends ExperimentKey>(
  key: K,
  unitId: string,
): ExperimentArm<K> {
  const [first, second] = EXPERIMENTS[key].arms;
  return (
    experimentBucket(key, unitId) < 50 ? first : second
  ) as ExperimentArm<K>;
}

/** Identifiant d'un brouillon, tiré au hasard sur l'appareil : 16 à 64 caractères sûrs, rien d'autre. */
export const isDraftId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(v);
