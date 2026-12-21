/* Billetterie sur votre site : la forme choisie (bouton ou module) change l'aperçu du site et le code à coller ; une
   région discrète le dit aux lecteurs d'écran */
SX.def("pg-forme", (v) => {
  const btns = Array.from(v.querySelectorAll("[data-f2-forme]"));
  const vis = v.querySelector("[data-f2-vis]");
  const codes = Array.from(v.querySelectorAll("[data-f2-code]"));
  const live = v.querySelector("[data-f2-live]");
  if (!btns.length || !vis) return;
  const NOMS = { bouton: "le bouton \u00ab\u00a0R\u00e9server\u00a0\u00bb", module: "le module de billetterie" };
  const montrer = (f, dire) => {
    for (const b of btns) b.setAttribute("aria-pressed", String(b.dataset.f2Forme === f));
    vis.dataset.forme = f;
    vis.setAttribute("aria-label", f === "bouton" ? vis.dataset.labelBouton : vis.dataset.labelModule);
    for (const c of codes) c.hidden = c.dataset.f2Code !== f;
    if (dire && live) live.textContent = "Aper\u00e7u et code\u00a0: " + NOMS[f] + ".";
  };
  for (const b of btns) b.addEventListener("click", () => montrer(b.dataset.f2Forme, true));
  const depart = btns.find((b) => b.getAttribute("aria-pressed") === "true");
  montrer(depart ? depart.dataset.f2Forme : "module", false);
});
