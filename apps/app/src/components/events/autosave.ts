/**
 * « Publier » reste sous le doigt pendant qu'on remplit les réglages d'un brouillon (RG-EVT-13), qui s'enregistrent
 * d'eux-mêmes une seconde après la dernière touche : il attend cet enregistrement. Sans cela, le lieu tapé juste avant
 * manquait encore, et la dernière modification se perdait en quittant la page.
 */
type Save = () => Promise<boolean>;
const forms = new Set<Save>();

/** Un formulaire qui s'enregistre tout seul : `save` enregistre tout de suite, et dit si la saisie est acceptée. */
export function registerAutosave(save: Save) {
  forms.add(save);
  return () => void forms.delete(save);
}

/** Enregistre ce qui attend encore ; faux si une saisie est refusée : son formulaire la montre. */
export async function saveFirst(): Promise<boolean> {
  const done = await Promise.all([...forms].map((save) => save()));
  return done.every(Boolean);
}
