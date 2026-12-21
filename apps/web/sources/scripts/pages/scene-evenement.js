/* Pages par type d'événement : le nom, la date et le prix tapés dans la barre de création remplissent l'exemple du
   haut de page (premier événement de la page du cercle, réservation, billet, page de vente). La description donnée
   aux lecteurs d'écran (role="img") suit ce qui est affiché. */
SX.def("pg-haut", (v) => {
  const vis = v.querySelector("[data-ev-vis]");
  if (!vis) return;
  const champs = [...vis.querySelectorAll("[data-ev]")];
  const base = new Map(champs.map((e) => [e, e.textContent]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const nb = (s) => s.replace(/(\d) (?=\D)/g, "$1\u00a0");
  const eur = (c) =>
    (c / 100).toLocaleString("fr-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, "\u00a0") + "\u00a0€";
  const h = vis.dataset.evH || "20";
  const decrire = () => {
    const modele = vis.dataset.evAria;
    if (!modele) return;
    vis.setAttribute(
      "aria-label",
      modele.replace(/\{(\w)\}/g, (m, k) => {
        const e = vis.querySelector('[data-ev="' + k + '"]');
        return e ? e.textContent : m;
      }),
    );
  };
  document.addEventListener("gbar:change", (e) => {
    const { nom, date, prix } = e.detail || {};
    let x = null;
    if (date) {
      const [a, mo, jo] = date.split("-").map(Number);
      x = new Date(a, mo - 1, jo, 12);
    }
    for (const el of champs) {
      const k = el.dataset.ev;
      let val = null;
      if (k === "n") val = nom || null;
      else if (k === "d" && x)
        val = cap(x.toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })) + ", " + h + " h";
      else if (k === "c" && x) val = cap(x.toLocaleDateString("fr-BE", { weekday: "short", day: "numeric", month: "short" })) + ", " + h + " h";
      else if (k === "j" && x) val = String(x.getDate());
      else if (k === "m" && x) val = x.toLocaleDateString("fr-BE", { month: "short" });
      else if (k === "p" && prix != null) val = prix === 0 ? "Gratuit" : (el.dataset.evPre || "") + eur(prix);
      el.textContent = val == null ? base.get(el) : nb(val);
    }
    decrire();
  });
});
