/* Liaison avec le parcours de création (tour 2 de la création rapide, 19 décembre 2026).
   « Créer mon événement » garde son adresse en ligne (https://app.evoly.me/start) ; dans la maquette, il mène à la
   maquette du parcours, avec ce qui est déjà tapé dans la barre et la couleur choisie sur l'aperçu. Au départ, ce qui ne
   continue pas dans le parcours s'efface ; l'iPhone et le billet restent en place, et leur place et leur inclinaison
   partent avec l'adresse (sc, t, sp) : le parcours les reprend là, puis les glisse à leur place. Ailleurs qu'à
   l'ordinateur, ou si l'iPhone n'est pas à l'écran, la page s'efface simplement. Sous « mouvement réduit », on part
   sans attendre. Au retour arrière, la barre retrouve ce qui y était tapé, même si le navigateur n'a pas gardé la page
   en mémoire. */
(() => {
  "use strict";
  const CIBLE = "creation-rapide-tour-2-1.html";
  const CLE = "evoly-barre";
  const d = document;
  const root = d.documentElement;
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mqDesk = matchMedia("(min-width: 62.5em)");
  const bar = d.querySelector("[data-bar]");
  const fbar = d.querySelector("[data-fbar]");
  /* Le contrôle du prix, le même que celui de la barre */
  const prixNet = (v) => v.replace(/\s|€|euros?/gi, "");
  const prixRefuse = (v) => prixNet(v) !== "" && !/^\d+([.,]\d{1,2})?$/.test(prixNet(v));
  let parti = false;
  const valeurs = (form) => {
    const v = (n) => (form?.querySelector(`[name="${n}"]`)?.value || "").trim();
    const c = d.querySelector('input[name="couleur"]:checked');
    return { evenement: v("evenement"), date: v("date"), prix: v("prix"), couleur: form && c ? c.value : "" };
  };
  const adresse = (g) => {
    const u = new URL(CIBLE, location.href);
    for (const n of ["evenement", "date", "prix", "couleur"]) if (g[n]) u.searchParams.set(n, g[n]);
    u.searchParams.set("depuis", "accueil");
    /* La campagne de l'arrivée suit (utm_*, clic sur une annonce) : l'accord aux cookies vient parfois à la page
       suivante, qui sans elle ne saurait plus d'où vient la visite */
    for (const [k, v] of new URLSearchParams(location.search))
      if (/^(utm_[a-z]+|gclid|gbraid|wbraid)$/.test(k)) u.searchParams.set(k, v);
    return u;
  };
  const rect = (el) => {
    const r = el?.getBoundingClientRect();
    return r && r.width > 0 ? [r.left, r.top, r.width, r.height].map((x) => x.toFixed(1)).join(",") : "";
  };
  const partir = (form) => {
    if (parti) return;
    const g = valeurs(form);
    /* Ce qui est tapé reste pour le retour arrière (dans cet onglet seulement) */
    try {
      sessionStorage.setItem(CLE, JSON.stringify(g));
    } catch {}
    const u = adresse(g);
    if (mqReduce.matches) return location.assign(u.href);
    parti = true;
    const ip = d.querySelector(".hx .it-phone .ip");
    const r = ip?.getBoundingClientRect();
    const voit = !!(mqDesk.matches && r && r.width > 0 && r.top > -r.height / 4 && r.bottom < innerHeight + r.height / 4);
    if (voit) {
      u.searchParams.set("sc", rect(ip));
      const cs = getComputedStyle(d.querySelector(".hx .sc-rig"));
      const sc = d.querySelector(".hx .sc");
      const t = ["--rx", "--ry", "--rz"]
        .map((k) => parseFloat(cs.getPropertyValue(k)) || 0)
        .concat(["--px", "--py"].map((k) => parseFloat(sc.style.getPropertyValue(k)) || 0));
      u.searchParams.set("t", t.map((x) => x.toFixed(3)).join(","));
      /* La place du billet : le parcours le fait partir de là, sans saut */
      const sp = rect(d.querySelector(".hx .it-pass .pz"));
      if (sp) u.searchParams.set("sp", sp);
    }
    root.classList.add("hx-part", voit ? "hx-part-sc" : "hx-part-tout");
    setTimeout(() => location.assign(u.href), voit ? 280 : 240);
  };
  for (const form of [bar, fbar]) {
    form?.addEventListener("submit", (e) => {
      /* La barre a refusé le prix (elle le dit sous le champ) : on reste */
      if (e.defaultPrevented) return;
      e.preventDefault();
      partir(form);
    });
  }
  /* Les autres « Créer mon événement » (barre du site, menu, appel final) emportent ce qui est tapé dans la barre ; la
     barre contrôle d'abord le prix, comme pour son propre bouton. À l'ordinateur, si elle s'était retirée devant
     l'appel final, elle revient d'abord : le prix refusé se voit, et le focus y va. */
  d.addEventListener("click", (e) => {
    const a = e.target.closest('a[href="https://app.evoly.me/start"]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!bar) return partir(null);
    if (prixRefuse(bar.querySelector('[name="prix"]')?.value || "") && (bar.inert || bar.classList.contains("is-away"))) {
      bar.classList.remove("is-away");
      bar.inert = false;
    }
    bar.requestSubmit();
  });
  /* Le parcours prêt avant le clic (proposition retenue le 20 décembre 2026) : dès que le visiteur s'approche de la
     barre ou d'un « Créer mon événement » (survol, toucher, focus), le navigateur charge ce que /start ajoute aux pages
     du site, posé par la construction dans un modèle inerte (build.py, modele_prets) ; Chrome charge aussi la page,
     qui sert pour toutes ses adresses (No-Vary-Search, ops/Caddyfile). Une fois par page, rien si le visiteur
     économise ses données. */
  let prepare = false;
  const preparer = () => {
    const modele = d.getElementById("start-prets");
    if (prepare || !modele || navigator.connection?.saveData) return;
    prepare = true;
    const f = d.importNode(modele.content, true);
    const page = f.querySelector("[data-page]");
    page?.remove();
    if (page && HTMLScriptElement.supports?.("speculationrules")) {
      const s = d.createElement("script");
      s.type = "speculationrules";
      s.textContent = JSON.stringify({ prefetch: [{ source: "list", urls: [page.href], expects_no_vary_search: "params" }] });
      d.head.append(s);
    }
    d.head.append(f);
  };
  for (const type of ["pointerover", "touchstart", "focusin"])
    d.addEventListener(
      type,
      (e) => e.target.closest?.('[data-bar], [data-fbar], a[href="https://app.evoly.me/start"]') && preparer(),
      { passive: true },
    );
  /* Retour arrière, page gardée en mémoire par le navigateur : elle revient comme elle était */
  addEventListener("pageshow", () => {
    parti = false;
    root.classList.remove("hx-part", "hx-part-sc", "hx-part-tout");
  });
  /* Retour arrière, page rechargée : la barre retrouve ce qui y était tapé, puis tout se redessine comme à la saisie
     (les champs de la barre n'ont pas la saisie automatique du navigateur) */
  try {
    const nav = (performance.getEntriesByType("navigation")[0] || {}).type;
    const g = nav === "back_forward" ? JSON.parse(sessionStorage.getItem(CLE) || "null") : null;
    const nom = bar?.querySelector('[name="evenement"]');
    if (g && nom && !nom.value) {
      for (const f of [bar, fbar]) {
        const dt = f?.querySelector('[name="date"]');
        if (dt && g.date) dt.value = g.date;
      }
      if (g.couleur) {
        const r = d.querySelector(`input[name="couleur"][value="${CSS.escape(g.couleur)}"]`);
        if (r && !r.checked) {
          r.checked = true;
          r.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      const prix = bar.querySelector('[name="prix"]');
      if (prix && g.prix) {
        prix.value = g.prix;
        prix.dispatchEvent(new Event("input", { bubbles: true }));
      }
      nom.value = g.evenement || "";
      nom.dispatchEvent(new Event("input", { bubbles: true }));
    }
  } catch {}

  /* ---------- Le brouillon (proposition 17) ----------
     Le parcours garde ce qui est saisi sur cet appareil sept jours, tant que le compte n'existe pas. Ici, une pastille
     le propose : « Reprendre » rouvre le parcours à la première question sans réponse ; la croix supprime le brouillon
     d'une touche, et le dit. À l'ordinateur, elle est posée par-dessus la page, en haut, sans rien déplacer : elle se
     retire quand on descend dans la page ou qu'on commence un autre événement, et revient en haut. Tant que le haut de
     page tient en une colonne (téléphone, tablette, jusqu'à 999 px), elle est dans la page, juste au-dessus de la barre
     de création : elle ne couvre jamais la barre ni le titre. */
  const BROUILLON = "evoly-brouillon";
  const SEPT_JOURS = 7 * 24 * 3600 * 1000;
  const lireBrouillon = () => {
    try {
      const b = JSON.parse(localStorage.getItem(BROUILLON) || "null");
      if (b && typeof b.nom === "string" && b.nom.trim().length >= 2 && Date.now() - b.t < SEPT_JOURS) return b;
      localStorage.removeItem(BROUILLON);
    } catch {}
    return null;
  };
  const hero = d.querySelector(".hx");
  const nav = d.querySelector("[data-nav]");
  const dock = d.querySelector(".hx-dock");
  let pastille = null;
  /* Ce que la croix a fait, dit aux lecteurs d'écran */
  const annonce = d.createElement("p");
  annonce.className = "sr-only";
  annonce.setAttribute("role", "status");
  (hero || d.body).append(annonce);
  let loin = false;
  let autre = false;
  const mqBas = matchMedia("(max-width: 62.49em)");
  const montrer = () => pastille?.classList.toggle("is-retiree", !pastille.classList.contains("is-dans") && (loin || autre));
  /* Au téléphone, en tête du bloc de la barre (il entre avec elle) ; à l'ordinateur, sous la barre du site */
  const placer = () => {
    if (!pastille) return;
    const dans = mqBas.matches && !!dock;
    pastille.classList.toggle("is-dans", dans);
    if (dans) {
      if (pastille.parentElement !== dock) dock.prepend(pastille);
    } else if (!nav || pastille.previousElementSibling !== nav) (nav || d.body.firstElementChild).after(pastille);
    montrer();
  };
  mqBas.addEventListener?.("change", placer);
  const retirer = () => {
    pastille?.remove();
    pastille = null;
  };
  const proposer = () => {
    const b = lireBrouillon();
    if (!b) return retirer();
    const u = new URL(CIBLE, location.href);
    u.searchParams.set("evenement", b.nom.trim().slice(0, 80));
    if (/^\d{4}-\d{2}-\d{2}$/.test(b.date || "")) u.searchParams.set("date", b.date);
    if (b.prix) u.searchParams.set("prix", String(b.prix).slice(0, 9));
    if (/^#[0-9a-f]{6}$/i.test(b.couleur || "")) u.searchParams.set("couleur", b.couleur);
    u.searchParams.set("depuis", "accueil");
    u.searchParams.set("reprise", "1");
    if (!pastille) {
      pastille = d.createElement("section");
      /* « ph-no-capture » : le nom du brouillon, dit aussi par ses boutons, ne sort jamais d'ici (RG-RGPD-04) */
      pastille.className = "hx-reprise ph-no-capture";
      pastille.setAttribute("aria-label", "Votre brouillon");
      pastille.innerHTML =
        '<p><b></b><span class="t-k">Brouillon gardé sur cet appareil</span></p>' +
        '<a class="btn btn-primary btn-sm">Reprendre</a>' +
        '<button class="btn btn-ghost btn-sm btn-icon" type="button"><svg class="ic" aria-hidden="true"><use href="#i-close" /></svg></button>';
      pastille.querySelector("button").addEventListener("click", () => {
        try {
          localStorage.removeItem(BROUILLON);
        } catch {}
        retirer();
        annonce.textContent = "Brouillon supprimé.";
        /* Le focus ne se perd pas : il revient en haut de la page, sans la faire défiler */
        const h = d.querySelector(".hx h1");
        if (h) {
          h.tabIndex = -1;
          h.focus({ preventScroll: true });
        }
      });
    }
    pastille.querySelector("b").textContent = b.nom.trim();
    const lien = pastille.querySelector("a");
    lien.href = u.href;
    lien.setAttribute("aria-label", `Reprendre ${b.nom.trim()}`);
    pastille.querySelector("button").setAttribute("aria-label", `Supprimer le brouillon ${b.nom.trim()}`);
    if (nav) pastille.style.setProperty("--hx-nav", nav.getBoundingClientRect().height + "px");
    placer();
  };
  /* Plus bas que le haut de page, elle se retire ; elle revient en remontant */
  if (hero && "IntersectionObserver" in window)
    new IntersectionObserver(
      ([e]) => {
        loin = e.intersectionRatio < 0.35;
        montrer();
      },
      { threshold: [0, 0.35, 1] },
    ).observe(hero);
  /* Un autre événement commence dans la barre : elle se retire (le brouillon reste, jusqu'au prochain départ) */
  for (const f of [bar, fbar]) {
    const nom = f?.querySelector('[name="evenement"]');
    nom?.addEventListener("input", () => {
      autre = nom.value.trim() !== "";
      montrer();
    });
  }
  /* Sur la page d'accueil seulement (celle qui a le haut de page et la barre) */
  if (hero) {
    proposer();
    /* Retour arrière, page gardée en mémoire : le compte a peut-être été créé depuis (le brouillon n'est plus là) */
    addEventListener("pageshow", (e) => e.persisted && proposer());
  }
})();
