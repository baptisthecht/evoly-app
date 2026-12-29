/**
 * iPhone et iPad, dans tous leurs navigateurs (ils partagent le moteur de Safari) : leur calendrier et leur clavier n'ont
 * pas le comportement des autres. À n'appeler que dans une page ouverte, jamais pendant le rendu sur le serveur.
 */
export const isIos = () =>
  typeof CSS !== "undefined" &&
  !!CSS.supports?.("-webkit-touch-callout", "none");
