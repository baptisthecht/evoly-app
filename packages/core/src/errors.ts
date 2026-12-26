/** Erreur métier : un code stable, lisible par l'app pour choisir le message traduit. */
export class CoreError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
    /** Tous les motifs, quand il peut y en avoir plusieurs (RG-EVT-13 : ce qui manque pour publier). */
    public readonly details?: readonly string[],
  ) {
    super(message ?? code);
    this.name = "CoreError";
  }
}
