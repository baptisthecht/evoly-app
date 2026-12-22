SX.def("pg-haut", (v) => {
  const vis = v.querySelector("[data-ev-vis]");
  if (!vis) return;
  const champs = [...vis.querySelectorAll("[data-ev]")];
  const base = new Map(champs.map((e) => [e, e.innerHTML]));
  const txt = (e) => {
    const c = e.cloneNode(true);
    c.querySelectorAll("br").forEach((b) => b.replaceWith(" "));
    return c.textContent;
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const nb = (s) => s.replace(/(\d) (?=\D)/g, "$1 ");
  const eur = (c) =>
    !EVF.fr ? EVF.eur(c) : (c / 100).toLocaleString("fr-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, " ") + " €";
  const h = vis.dataset.evH || "20";
  const decrire = () => {
    const modele = vis.dataset.evAria;
    if (!modele) return;
    vis.setAttribute("aria-label", modele.replace(/\{(\w)\}/g, (m, k) => {
      const e = vis.querySelector('[data-ev="' + k + '"]');
      return e ? txt(e) : m;
    }));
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
        val = cap(x.toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })) + ", " + (EVF.fr ? h + " h" : EVF.heure(h));
      else if (k === "c" && x) val = cap(EVF.fr ? x.toLocaleDateString("fr-BE", { weekday: "short", day: "numeric", month: "short" }) : EVF.court(x)) + ", " + (EVF.fr ? h + " h" : EVF.heure(h));
      else if (k === "a" && x) val = x.toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
      else if (k === "l" && x) val = x.toLocaleDateString("fr-BE", { day: "numeric", month: "long" });
      else if (k === "j" && x) val = String(x.getDate());
      else if (k === "m" && x) val = x.toLocaleDateString("fr-BE", { month: "short" });
      else if (k === "p" && prix != null) val = prix === 0 ? "Gratuit" : (el.dataset.evPre || "") + eur(prix);
      if (val == null) el.innerHTML = base.get(el);
      else el.textContent = nb(val);
    }
    decrire();
  });
});
