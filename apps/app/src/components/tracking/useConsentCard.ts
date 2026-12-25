import { usePathname } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

export type ConsentScreen = "question" | "detail";

const animated = () =>
  !!window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;
const typing = () =>
  !!document.activeElement?.matches(
    'input:not([type="checkbox"], [type="radio"]), textarea, [contenteditable="true"]',
  );

/**
 * La place du bandeau des cookies (consent.css), avec les règles d'evoly.me (apps/web/tracking.js). Sa hauteur est posée
 * sur la page, pour ce qui est collé en bas, la fin de la page et ce qui reçoit le focus.
 * `inFlow` : texte très agrandi ou petit téléphone couché, la question laisserait moins de 12 rem à la page ; elle se
 * pose en haut au lieu de la couvrir (« Gérer les cookies », lui, l'ouvre en bas, là où on est dans la page).
 * `away` : le clavier du téléphone fait remonter ce qui est fixé en bas ; tant qu'il est ouvert, la carte s'écarte.
 */
export function useConsentCard(
  box: RefObject<HTMLElement | null>,
  screen: ConsentScreen | null,
  reopened: boolean,
) {
  const [tight, setTight] = useState(false);
  const inFlow = tight && !reopened;
  const [away, setAway] = useState(false);
  const height = useRef(0);
  const shown = !!screen;

  useLayoutEffect(() => {
    const el = box.current;
    const before = height.current;
    height.current = 0;
    if (!screen || !el) return;
    const root = document.documentElement;
    const measure = () => {
      height.current = el.offsetHeight;
      root.style.setProperty("--ck-h", `${height.current}px`);
      if (screen === "detail") return;
      const style = getComputedStyle(root);
      const tabBar = parseFloat(style.getPropertyValue("--onglets")) || 0;
      setTight(
        root.clientHeight - tabBar - height.current <
          12 * parseFloat(style.fontSize),
      );
    };
    measure();
    // déjà là, la carte grandit vers le haut au lieu de sauter
    if (
      screen === "detail" &&
      before &&
      root.classList.contains("ck-ici") &&
      animated()
    )
      el.animate(
        { translate: [`0 ${height.current - before}px`, "0 0"] },
        { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    const size =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    size?.observe(el);
    // l'écran peut aussi changer de hauteur seul (une fenêtre, deux applications l'une sur l'autre)
    const onResize = () => void (typing() || measure());
    window.addEventListener("resize", onResize);
    return () => {
      size?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [box, screen]);

  useLayoutEffect(() => {
    if (!shown || inFlow) return;
    const { classList } = document.documentElement;
    classList.add("ck-ici");
    return () => classList.remove("ck-ici");
  }, [shown, inFlow]);

  useEffect(() => {
    const view = window.visualViewport;
    if (!shown || !view) return;
    const root = document.documentElement;
    let full = root.clientHeight;
    let width = window.innerWidth;
    const onResize = () => {
      full =
        window.innerWidth === width
          ? Math.max(full, root.clientHeight)
          : root.clientHeight;
      width = window.innerWidth;
      setAway(typing() && view.height * view.scale < full - 120);
    };
    view.addEventListener("resize", onResize);
    return () => {
      view.removeEventListener("resize", onResize);
      setAway(false);
    };
  }, [shown]);

  // répondu tout en bas de la page : sa place reste jusqu'à la page suivante, rien ne bouge sous les yeux
  const path = usePathname();
  useEffect(
    () => () => document.documentElement.classList.remove("ck-reste"),
    [path],
  );
  const keepPlace = () => {
    const root = document.documentElement;
    const below = root.scrollHeight - window.innerHeight - window.scrollY;
    if (!inFlow && below < window.innerHeight - (box.current?.offsetTop ?? 0))
      root.classList.add("ck-reste");
  };
  return { inFlow, away, keepPlace };
}
