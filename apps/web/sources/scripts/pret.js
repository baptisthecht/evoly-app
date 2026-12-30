/* La page suivante prête avant le clic (30 décembre 2026). Un lien du site survolé 65 ms, ou touché du doigt : le navigateur est
   prié d'aller chercher sa page (« prefetch »). Au clic, elle est là, ou déjà en route, jamais demandée deux fois ; elle
   s'ouvre comme une autre, entrée du haut de page comprise. Elle sert telle quelle parce qu'une page reste valable cinq minutes
   (ops/Caddyfile). Safari ne connaît pas cette demande, et une page demandée par un script n'y sert pas au clic : rien n'y est
   demandé. Rien non plus si le visiteur économise ses données, ni tant que sa campagne suit les liens (tracking.js, qui change
   leur adresse au clic). */
(() => {
  "use strict";
  if (!document.createElement("link").relList?.supports?.("prefetch")) return;
  if (navigator.connection?.saveData) return;
  if (/[?&](utm_[a-z]+|gclid|gbraid|wbraid)=/.test(location.search)) return;
  const SURVOL = 65;
  const VALABLE = 290000;
  const demandes = new Map();
  let vise = null;
  let minuteur = 0;
  const lien = (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return null;
    if (a.pathname === location.pathname || !a.pathname.endsWith("/") || /\/start\/$/.test(a.pathname)) return null;
    return a;
  };
  const preparer = (a) => {
    const u = a.href.split("#")[0];
    if (performance.now() - (demandes.get(u) ?? -VALABLE) < VALABLE) return;
    demandes.set(u, performance.now());
    const demande = document.createElement("link");
    demande.rel = "prefetch";
    demande.href = u;
    document.head.append(demande);
  };
  addEventListener("pointerover", (e) => {
    const a = e.pointerType === "mouse" ? lien(e) : null;
    if (a === vise) return;
    clearTimeout(minuteur);
    vise = a;
    if (a) minuteur = setTimeout(preparer, SURVOL, a);
  });
  addEventListener("pointerdown", (e) => {
    const a = e.button ? null : lien(e);
    if (a) preparer(a);
  });
})();
