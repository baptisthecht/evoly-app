/* ---------- C. Le jour J ---------- */
/* Tout le sujet dans sa propre portée : les scripts des sujets se suivent dans un seul <script> */
(() => {

/* Une fois la section à l'écran (même seuil que les apparitions communes) */
const cAEcran = (el, f) => {
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        f();
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  io.observe(el);
};
const cNombre = (n) => new Intl.NumberFormat("fr-BE").format(n);

/* C1 : le nombre de présents rejoint la jauge (268, puis 312) */
SX.def("C1", (v, SX) => {
  const st = v.querySelector(".c1-stage");
  const fig = v.querySelector("[data-c1-fig]");
  if (!st || !fig || SX.reduce()) return;
  fig.textContent = "268";
  cAEcran(st, () => SX.compter(fig, 44, 1400, (n) => String(Math.round(268 + n))));
});

/* C2 : le scanner à essayer. Billet valide : le compteur et la jauge avancent ; déjà scanné : le dernier billet
   validé ; billet inconnu : refus. Le résultat est annoncé aux lecteurs d'écran. */
const essai = (v, SX) => {
  const $ = (s) => v.querySelector(s);
  const vf = $("[data-c2-vf]");
  const slot = $("[data-c2-slot]");
  const res = $("[data-c2-res]");
  const ic = $("[data-c2-ic]");
  const t = $("[data-c2-t]");
  const n = $("[data-c2-n]");
  const m = $("[data-c2-m]");
  const live = $("[data-c2-live]");
  const count = $("[data-c2-count]");
  const fig = $("[data-c2-fig]");
  const bar = $("[data-c2-bar]");
  const porte = $("[data-c2-porte]");
  const qrs = Array.from(v.querySelectorAll("[data-c2-qr]"));
  if (!vf || !res) return;
  const TOTAL = 450;
  let presents = 312;
  let heure = 37;
  let qrValide = "83";
  // Léa Martin vient d'entrer : l'écran la montre à 19:37, l'heure de la barre d'état
  let dernier = { nom: "Léa Martin", tarif: "Normal", heure: "19:37" };
  // Huit prénoms et huit noms : 64 participants différents avant qu'un nom revienne (la relecture du troisième tour
  // voyait Camille Renard validée une deuxième fois au septième scan, « Billet 1 sur 1 », contre « Un billet, une entrée »)
  const prenoms = ["Camille", "Yanis", "Zoé", "Inès", "Hugo", "Noah", "Emma", "Lucas"];
  const noms = ["Renard", "El Amrani", "Moreau", "Garnier", "Simon", "Dubois", "Lefèvre", "Lambert"];
  const tarifs = ["Normal", "Prévente", "Tarif réduit", "Prévente", "Normal", "Normal"];
  const suivant = (i) => [`${prenoms[i % 8]} ${noms[(i + Math.floor(i / 8)) % 8]}`, tarifs[i % tarifs.length]];
  const horloge = v.querySelector(".st-t");
  let k = 0;
  let minuteur = 0;
  let annonce = 0;
  // La zone d'annonce est vidée au clic, puis remplie 100 ms au moins après, même avec le mouvement réduit : deux
  // résultats pareils de suite sont annoncés deux fois (relecture de la page complète)
  const annoncer = (texte) => {
    clearTimeout(annonce);
    annonce = setTimeout(() => (live.textContent = texte), 100);
  };

  const montrerQr = (id) => qrs.forEach((q) => q.classList.toggle("is-shown", q.dataset.c2Qr === id));
  const poser = (etat, icone, titre, ligne, plus) => {
    vf.classList.remove("is-ok", "is-warn", "is-ko");
    vf.classList.add("is-" + etat);
    res.classList.remove("state-ok", "state-warn", "state-ko");
    res.classList.add("state-" + etat);
    ic.setAttribute("href", "#" + icone);
    t.textContent = titre;
    n.textContent = ligne;
    m.textContent = plus || "";
    m.hidden = !plus;
    slot.classList.add("is-on");
  };
  const scanner = (type) => {
    clearTimeout(minuteur);
    clearTimeout(annonce);
    // Vidée d'abord, pour qu'un même résultat deux fois de suite soit annoncé deux fois
    live.textContent = "";
    // Le billet passe devant le viseur, puis le résultat s'affiche (immédiat si le mouvement réduit est demandé)
    slot.classList.remove("is-on");
    vf.classList.remove("is-ok", "is-warn", "is-ko");
    let id = qrValide;
    if (type === "ok") id = qrValide === "83" ? "57" : "83";
    if (type === "ko") id = "29";
    montrerQr("");
    const afficher = () => {
      montrerQr(id);
      minuteur = setTimeout(
        () => {
          const hh = "19:" + String(heure).padStart(2, "0");
          if (type === "ok") {
            const [nom, tarif] = suivant(k++ % 64);
            presents = Math.min(TOTAL, presents + 1);
            heure = Math.min(59, heure + 1);
            qrValide = id;
            dernier = { nom, tarif, heure: hh };
            // La barre d'état suit l'heure des scans
            if (horloge) horloge.textContent = hh;
            poser("ok", "s-ok", "Billet valide", `${nom}\u00a0· ${tarif}`, "Billet 1 sur 1");
            count.textContent = cNombre(presents);
            fig.textContent = cNombre(presents);
            bar.style.setProperty("--w", ((presents / TOTAL) * 100).toFixed(2) + "%");
            if (porte) porte.textContent = cNombre(Number(porte.textContent.replace(/\D/g, "")) + 1);
            annoncer(`Billet valide : ${nom}, ${tarif}. ${presents} présents sur ${TOTAL}.`);
          } else if (type === "warn") {
            poser("warn", "s-warn", "Déjà scanné", `${dernier.nom}\u00a0· ${dernier.tarif}`, `Scanné à ${dernier.heure}, entrée principale`);
            annoncer(`Déjà scanné : ${dernier.nom}, scanné à ${dernier.heure}. Le compteur ne bouge pas.`);
          } else {
            poser("ko", "s-ko", "Billet inconnu", "Ce QR code n’appartient pas au Concert acoustique. Ne laissez pas entrer.");
            annoncer("Billet inconnu : ce QR code n’appartient pas au Concert acoustique.");
          }
        },
        SX.reduce() ? 0 : 420,
      );
    };
    if (SX.reduce()) afficher();
    else minuteur = setTimeout(afficher, 160);
  };
  v.querySelectorAll("[data-scan]").forEach((b) => b.addEventListener("click", () => scanner(b.dataset.scan)));
  // « Scanner le suivant », dans le téléphone, a l'air d'un bouton : un clic fait passer le billet valide suivant
  // (souris seulement ; les trois vrais boutons restent pour le clavier et les lecteurs d'écran)
  v.querySelector(".scan-act .btn")?.addEventListener("click", () => scanner("ok"));
};
SX.def("C2", essai);
/* C6 : le même essai, de nuit, dans la disposition de C5 (la jauge compte aussi les entrées par la porte principale) */
SX.def("C6", essai);

/* C3 : les derniers scans arrivent un par un (toutes les 3,2 s, douze au plus), seulement à l'écran ; un bouton les
   met en pause. Rien ne bouge avec le mouvement réduit. */
SX.def("C3", (v, SX) => {
  const feed = v.querySelector("[data-c3-feed]");
  const fig = v.querySelector("[data-c3-fig]");
  const bar = v.querySelector("[data-c3-bar]");
  const doors = Array.from(v.querySelectorAll("[data-c3-door]"));
  const pause = v.querySelector("[data-c3-pause]");
  if (!feed || SX.reduce()) return;
  const TOTAL = 450;
  let presents = 312;
  let portes = [247, 65];
  let n = 0;
  let vu = false;
  let arret = false;
  let heure = 37;
  const gens = [
    ["Inès Garnier", 0, "ok"],
    ["Noah Dubois", 1, "ok"],
    ["Léna Lefèvre", 0, "ok"],
    ["Hugo Simon", 0, "ok"],
    ["Camille Renard", 0, "warn"],
    ["Sacha Lemaire", 1, "ok"],
    ["Adam Roussel", 0, "ok"],
    ["Emma Girard", 1, "ok"],
    ["Louis Lambert", 0, "ok"],
    ["Jade Mercier", 0, "ok"],
    ["Nina Hubert", 1, "ok"],
    ["Tom Leclercq", 0, "ok"],
  ];
  const PORTES = ["Principale", "Côté parc"];
  const pas = () => {
    if (!vu || arret || n >= gens.length) return;
    const [nom, p, etat] = gens[n++];
    if (n % 2 === 0) heure = Math.min(59, heure + 1);
    const li = document.createElement("li");
    li.className = "is-new";
    const hh = "19:" + String(heure).padStart(2, "0");
    const etatTexte = etat === "ok" ? "Valide" : "Déjà scanné";
    li.innerHTML = `<time class="num">${hh}</time><span class="c3-n"></span><span class="c3-d">${PORTES[p]}</span><span class="state state-${etat}"><i class="state-pt"></i>${etatTexte}</span>`;
    li.querySelector(".c3-n").textContent = nom;
    feed.prepend(li);
    while (feed.children.length > 4) feed.lastElementChild.remove();
    if (etat === "ok") {
      presents += 1;
      portes[p] += 1;
      fig.textContent = cNombre(presents);
      doors[p].textContent = cNombre(portes[p]);
      bar.style.setProperty("--w", ((presents / TOTAL) * 100).toFixed(2) + "%");
    }
  };
  setInterval(pas, 3200);
  new IntersectionObserver(([e]) => (vu = e.isIntersecting), { rootMargin: "0px 0px -12% 0px" }).observe(feed);
  pause?.addEventListener("click", () => {
    arret = !arret;
    pause.toggleAttribute("data-paused", arret);
    pause.setAttribute("aria-label", arret ? "Reprendre les derniers scans" : "Mettre en pause les derniers scans");
  });
});
})();
