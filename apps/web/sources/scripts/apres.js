/* Le premier affichage d'abord (30 décembre 2026). Les scripts de la page, annoncés juste au-dessus, partent dans leur ordre dès
   que le haut de page est à l'écran : déjà dans le navigateur, ils passaient avant lui et le retardaient. En même temps, les
   sections laissées de côté par tete.js (.cv) sont calculées une à une, quand le navigateur est libre, ou toutes d'un coup si
   un lien va vers l'une d'elles : la page est alors exactement celle d'avant. */
(() => {
  const d = document;
  const page = d.documentElement;
  const scripts = Array.from(d.querySelectorAll('body > link[as="script"]'), (l) => l.href);
  /* La page doit s'ouvrir plus bas (tete.js) : ses scripts changent la hauteur de ce qui précède, ils passent d'abord */
  if (!page.classList.contains("cv")) {
    d.write(scripts.map((src) => `<script src="${src}"><\/script>`).join(""));
    return;
  }
  const libre = window.requestIdleCallback || ((f) => setTimeout(f, 40));
  const sections = Array.from(d.querySelectorAll("[data-sx] > *, #pied"));
  let rang = 0;
  const finir = () => {
    rang = sections.length;
    page.classList.remove("cv");
    for (const s of sections) s.style.removeProperty("content-visibility");
  };
  const calculer = () => {
    if (rang >= sections.length) return finir();
    sections[rang++].style.setProperty("content-visibility", "visible");
    libre(calculer, { timeout: 300 });
  };
  let lances = false;
  let prets = false;
  let vise = "";
  const lancer = () => {
    if (lances) return;
    lances = true;
    let s;
    for (const src of scripts) {
      s = d.createElement("script");
      s.src = src;
      s.async = false;
      d.body.append(s);
    }
    s.onload = s.onerror = () => {
      prets = true;
      if (vise && vise === location.hash) d.getElementById(decodeURIComponent(vise.slice(1)))?.scrollIntoView();
    };
    libre(calculer, { timeout: 300 });
  };
  /* Un lien vers une section, touché avant la fin : tout est calculé avant d'y aller, puis la page y revient si ses scripts,
     arrivés pendant le trajet, ont changé la hauteur de ce qui précède */
  addEventListener(
    "click",
    (e) => {
      const lien = prets && rang >= sections.length ? null : e.target.closest?.('a[href^="#"]');
      if (!lien) return;
      vise = prets ? "" : lien.hash;
      finir();
      lancer();
    },
    true,
  );
  for (const geste of ["wheel", "touchmove", "keydown"]) addEventListener(geste, () => (vise = ""), { passive: true });
  requestAnimationFrame(() => setTimeout(lancer));
  /* Onglet caché ou page préparée avant le clic : aucune image n'y est dessinée, les scripts partent quand même */
  setTimeout(lancer, 250);
})();
