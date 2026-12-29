import { isIos } from "@/lib/ios";

/** L'espace gardé au-dessus du champ et sous la liste. */
const GAP = 8;
/** Au moins une suggestion, si peu de place qu'il y ait. */
const ONE = 52;

/**
 * Ce que la page montre au plus bas de son défilement, clavier ouvert : sur iPhone, la partie visible seule ; ailleurs, tout
 * l'écran, dont le clavier cache le bas.
 */
const screenful = () =>
  isIos() ? window.visualViewport!.height : window.innerHeight;

/** La place ajoutée au bas d'une page trop courte pour que son champ vienne en haut, et ce qui attend de la rendre. */
let spacer: HTMLElement | null = null;
let release: (() => void) | null = null;
const keep = () => {
  if (release) window.removeEventListener("scroll", release);
  release = null;
};

/**
 * RG-EVT-18 : au téléphone, une liste de suggestions reste dans la partie visible de l'écran, dont le clavier prend la moitié
 * (même comportement que la création rapide d'evoly.me, apps/web/sources/scripts/start.js). Quand elle en dépasse, la page
 * défile une fois et le champ vient en haut ; la suite est à la personne. La liste ne défile en elle-même qu'en dernier
 * recours (un écran très court). Tout se compte depuis le haut de la partie visible : sur iPhone, les rectangles en partent
 * déjà, et `visualViewport.offsetTop` ne s'y ajoute pas. Sur un ordinateur, rien ne bouge.
 */
export function keepVisible(field: HTMLElement, list: HTMLElement) {
  list.style.maxHeight = "";
  keep();
  const view = window.visualViewport;
  if (!view || !window.matchMedia?.("(pointer: coarse)").matches) return;
  const top = (el: HTMLElement) =>
    el.getBoundingClientRect().top + window.scrollY - view.pageTop;
  const y = top(field);
  const start = top(list);
  const height = list.offsetHeight;
  if (y >= 0 && start + height <= view.height) return;
  const dy = y - GAP;
  const room = view.height - (start - dy) - GAP;
  if (height > room) list.style.maxHeight = `${Math.max(room, ONE)}px`;
  const end = window.scrollY + dy + screenful();
  if (end > document.documentElement.scrollHeight) {
    if (!spacer) {
      spacer = document.body.appendChild(document.createElement("div"));
      spacer.style.cssText =
        "position: absolute; left: 0; width: 1px; height: 1px; pointer-events: none";
    }
    spacer.style.top = `${Math.ceil(end) - 1}px`;
  }
  window.scrollTo({
    top: window.scrollY + dy,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}

/**
 * Le clavier du téléphone s'ouvre ou se ferme : `place` remet la liste où elle se voit. Les barres du navigateur, qui
 * rentrent et sortent quand on fait défiler, ne comptent pas. Renvoie de quoi arrêter.
 */
export function onKeyboard(place: () => void): () => void {
  const view = window.visualViewport;
  if (!view) return () => {};
  let height = view.height;
  let pause: ReturnType<typeof setTimeout> | undefined;
  const resized = () => {
    clearTimeout(pause);
    pause = setTimeout(() => {
      if (Math.abs(view.height - height) <= 120) return;
      height = view.height;
      place();
    }, 100);
  };
  view.addEventListener("resize", resized);
  return () => {
    clearTimeout(pause);
    view.removeEventListener("resize", resized);
  };
}

/**
 * Liste fermée : la place ajoutée au bas de la page est rendue dès qu'elle n'est plus à l'écran, pour que rien ne saute ;
 * tout de suite si le champ a quitté la page (`atOnce`).
 */
export function releaseSpace(atOnce = false) {
  if (!spacer) return;
  keep();
  release = () => {
    const end = document.body.getBoundingClientRect().bottom + window.scrollY;
    if (!atOnce && window.scrollY > Math.max(0, end - screenful()) + 1) return;
    keep();
    spacer?.remove();
    spacer = null;
  };
  window.addEventListener("scroll", release, { passive: true });
  release();
}
