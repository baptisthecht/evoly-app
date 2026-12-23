/* Les réactions de chaque piste : une arrivée courte, puis le panneau répond à ce que l'on fait. Aucune boucle. */
(() => {
  const racine = document.documentElement, calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mail = document.querySelector('input[type="email"]'), mdp = document.querySelector('input[type="password"]');
  const tous = (s, r = document) => [...r.querySelectorAll(s)];
  const alea = (g) => () => ((g = (g * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const ANNEAU = new Path2D("M91.81 18.06C108.17 36.95 108.88 64.78 93.49 84.48C78.1 104.18 50.92 110.23 28.63 98.92L47.05 75.35C55.98 77.37 65.28 74.06 70.92 66.85C76.55 59.63 77.52 49.81 73.39 41.63ZM57.52 29.23C48.59 27.21 39.29 30.52 33.65 37.73C28.02 44.95 27.05 54.77 31.18 62.95L12.76 86.52C-3.6 67.63 -4.3 39.8 11.08 20.1C26.47 0.4 53.65 -5.65 75.94 5.66Z");

  /* Un bracelet tissé, fil à fil : fond en satin de chaîne, lettres en satin de trame, lisières, légère ondulation */
  function tisser(c, o) {
    const e = o.densite || 2, L = (c.width = Math.round(o.l * e)), H = (c.height = Math.round(o.h * e)), k = H / 200, P = Math.max(2, Math.round((e > 2 ? 3.4 : 4) * k)), r = alea(o.graine * 7919 + 13);
    const m = new OffscreenCanvas(L, H), x = m.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; const fin = o.motif(x, L, H, k); const M = x.getImageData(0, 0, L, H).data;
    const g = c.getContext("2d"), im = g.createImageData(L, H), D = im.data, F = rgb(o.fond), T = rgb(o.lettres), N = rgb(o.fil); const ch = Array.from({ length: (H / P | 0) + 2 }, () => r() * 2 - 1), tr = Array.from({ length: (L / P | 0) + 2 }, () => r() * 2 - 1);
    const cl = new Float32Array(L), cu = new Float32Array(L); for (let i = 0; i < L; i++) { const X = i / H, f = o.phase; cl[i] = 1 + 0.085 * (0.62 * Math.cos(X * 1.05 + f) + 0.38 * Math.cos(X * 2.3 + f * 2.1) + 0.15 * Math.cos(X * 5.1 + f * 3.3)); cu[i] = 0.5 + 0.5 * Math.cos((i / P - (i / P | 0) - 0.5) * 6.2832); }
    for (let j = 0; j < H; j++) {
      const cj = (j / P) | 0, v = 0.5 + 0.5 * Math.cos((j / P - cj - 0.5) * 6.2832), y = (2 * (j + 0.5)) / H - 1, e = Math.abs(y), lis = e > 0.925, lig = e > 0.83 && e < 0.875, om = 1 - 0.06 * e * e * e * e - 0.03 * y, mj = Math.min(H - 1, cj * P + (P >> 1)) * L;
      for (let i = 0; i < L; i++) {
        const ci = (i / P) | 0; let b, q;
        if (lis) { b = 0.83 + 0.14 * Math.sin((i / (7 * k) + (y > 0 ? 0.5 : 0)) * 6.2832); q = F; b *= 0.92; }
        else if (lig || M[(mj + Math.min(L - 1, ci * P + (P >> 1))) * 4 + 3] > 127) { b = 0.89 + 0.13 * cu[i] + 0.02 * tr[ci]; if (!lig && (cj * 3 + ci) % 8 === 0) b *= 0.93; q = lig ? N : T; }
        else { b = 0.88 + 0.13 * v + 0.022 * ch[cj]; if ((ci * 3 + cj) % 8 === 0) b *= 0.915; q = F; }
        b *= cl[i] * om; const z = (j * L + i) * 4; D[z] = q[0] * b; D[z + 1] = q[1] * b; D[z + 2] = q[2] * b; D[z + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0); return fin;
  }
  const police = (n, t, g = 600) => `${g} ${t}px "Stack Sans ${n}"`;
  const suite = (nom, date, dec, g) => (x, L, H, k) => { let u = -dec * k; while (u < L) { x.font = police("Headline", 112 * k, g); x.letterSpacing = `${-k}px`; x.fillText(nom, u, 138 * k); u += x.measureText(nom).width + 58 * k; x.save(); x.translate(u, 66 * k); x.scale(0.68 * k, 0.68 * k); x.fill(ANNEAU); x.restore(); u += 130 * k; x.font = police("Notch", 84 * k, g); x.fillText(date, u, 130 * k); u += x.measureText(date).width + 58 * k; x.save(); x.translate(u, 66 * k); x.scale(0.68 * k, 0.68 * k); x.fill(ANNEAU); x.restore(); u += 130 * k; } return u; };
  const seul = (nom, large) => (x, L, H, k) => { x.save(); x.translate(44 * k, 62 * k); x.scale(0.74 * k, 0.74 * k); x.fill(ANNEAU); x.restore(); let t = 116 * k; x.font = police("Headline", t); x.letterSpacing = `${-k}px`; const w = x.measureText(nom).width, max = large - 190 * k; if (w > max) { t *= max / w; x.font = police("Headline", t); } x.fillText(nom, 152 * k, (100 * k + t * 0.345) | 0); return 152 * k + Math.min(w, max); };
  // le nom tiré de l'adresse ; rien pour une boîte partagée (« info@ ») ou un mot trop long pour être un prénom
  const GENERIQUES = new Set("info infos contact hello bonjour salut coucou admin administration secretariat tresorerie tresorier presidence comite comites bureau bde bda bds asbl association asso cercle club equipe team staff event events evenement evenements soiree soirees billetterie tickets ticket reservation reservations organisation orga mail email courrier office support aide noreply no reply newsletter compta comptabilite test".split(" "));
  const joli = (v) => { const m = v.split("@")[0].toLowerCase().split(/[^a-zà-öø-ÿœæ]+/).filter(Boolean); if (!m.length || m.some((x) => GENERIQUES.has(x)) || m[0].length > 14 || (v.includes("@") && m.length === 1 && m[0].length < 3)) return ""; return m.map((x) => x[0].toUpperCase() + x.slice(1)).reduce((r, x) => (`${r} ${x}`.trim().length <= 20 ? `${r} ${x}`.trim() : r.endsWith(".") ? r : `${r} ${x[0]}.`), ""); };
  const BR = [["Minuit Électro", "15 janv.", "#17171c", "#ffffff", "#ff3d8b"], ["Bal des Lumières", "9 janv.", "#1e6bff", "#ffffff", "#ffd43b"], ["Gala des Ingénieurs", "13 févr.", "#ffd43b", "#17171c", "#17171c"], ["Souper du club", "6 févr.", "#0e4a33", "#ffffff", "#ff8a5c"], ["Bal de Printemps", "5 mars", "#ff5a1f", "#17171c", "#ffffff"]];

  const pistes = {
    async 1(p, signal) {
      // au téléphone, les bracelets sont coupés net : le nom commence au bord, et la maille est plus fine
      const bande = p.classList.contains("is-bande"); await Promise.all([document.fonts.load(police("Headline", 40)), document.fonts.load(police("Notch", 40))]).catch(() => {}); if (signal.aborted) return;
      const liste = racine.dataset.theme === "dark" ? [["Nuits du Parc", "2 juil.", "#f4f4f6", "#17171c", "#1e6bff"], ...BR.slice(1)] : BR, l = tous(".br", p); l.forEach((b, i) => { const t = liste[i]; tisser(b.querySelector("canvas"), { l: bande ? 672 : 1200, h: bande ? 30 : 84, fond: t[2], lettres: t[3], fil: t[4], phase: 0.7 + i * 1.7, graine: i + 1, densite: bande ? 3 : 2, motif: suite(t[0], t[1], bande ? (-172 * 200) / 30 : 260 + i * 410, bande ? 480 : 600) }); });
      const moi = p.querySelector(".br-moi"), [c, vide] = tous("canvas", moi), l0 = moi.offsetWidth, h0 = bande ? 50 : 112, densite = bande ? 3 : 2, pince = (bande ? 272 : 420) * densite; const base = { l: l0, h: h0, densite, fond: "#ff3d8b", lettres: "#17171c", fil: "#ffffff", phase: 2.4, graine: 9 }; tisser(vide, { ...base, motif: () => 0 }); let avant = 0;
      const ecrire = (nom, tire = true) => { const fin = tisser(c, { ...base, motif: seul(nom, pince) }) / densite + 8; if (calme) { vide.style.clipPath = `inset(0 0 0 ${fin}px)`; return; } vide.style.transition = "none"; vide.style.clipPath = `inset(0 0 0 ${Math.min(avant, fin)}px)`; void vide.offsetWidth; vide.style.transition = ""; vide.style.clipPath = `inset(0 0 0 ${fin}px)`; avant = fin; if (tire) { x += 1; l.forEach((b, i) => b.style.setProperty("--x", (i % 2 ? -1 : 1) * va(x * (bande ? 5 : 11), bande ? 40 : 88))); } };
      let x = 0; const va = (n, m) => { const q = n % (2 * m); return q <= m ? q : 2 * m - q; }; p.classList.add("is-pret"); const vaut = p.dataset.vide; if (calme) { ecrire(joli(mail.value) || vaut, false); } else { l.forEach((b, i) => { b.style.transition = "none"; b.style.setProperty("--a", bande ? 260 : (i % 2 ? -1 : 1) * (900 + i * 60)); }); moi.style.transition = "none"; moi.style.setProperty("--a", 760); void p.offsetWidth; { [1, 0, 3, 2, 4].forEach((i, r) => { const b = l[i]; if (!b) return; b.style.transition = `transform ${1.15 + r * 0.06}s cubic-bezier(0.16, 1, 0.3, 1) ${[0, 60, 40, 130, 90][r]}ms`; b.style.setProperty("--a", 0); }); moi.style.transition = "transform 1s cubic-bezier(0.2, 1.1, 0.3, 1) 260ms"; moi.style.setProperty("--a", 0); setTimeout(() => { l.forEach((b) => (b.style.transition = "")); moi.style.transition = ""; }, 1700); setTimeout(() => ecrire(joli(mail.value) || vaut, false), 820); } }
      mail.addEventListener("input", () => ecrire(joli(mail.value) || vaut), { signal });
    },
    2(p, signal) { const im = tous(racine.dataset.theme === "dark" ? ".da .nuit" : ".da .jour", p); let i = 0, dernier = 0, prevu = 0; im.forEach((x) => (x.loading = "eager"));
      const suivante = () => { const t = performance.now(), reste = 400 - (t - dernier); if (reste > 0) { prevu ||= setTimeout(() => { prevu = 0; suivante(); }, reste); return; } dernier = t; const s = (i + 1) % im.length, a = im[i]; im[s].style.zIndex = 1; a.style.zIndex = 0; im[s].classList.add("on"); i = s; setTimeout(() => a !== im[i] && a.classList.remove("on"), 180); }; // jamais plus de 2,5 changements par seconde
      if (!calme) { let n = 0; const t = setInterval(() => { suivante(); if (++n >= 6) clearInterval(t); }, 520); signal.addEventListener("abort", () => clearInterval(t)); [mail, mdp].forEach((c) => c.addEventListener("input", suivante, { signal })); } },
    3(p, signal) { const c = p.querySelector("canvas"); if (!c || calme) return; window.jouerFile?.(p, c, mail, mdp, signal); },
    4(p, signal) { const e = p.querySelector(".ev-e"); const qui = e.querySelector('[style*="--i: 0"] .pz-who'), sans = qui?.textContent; if (!calme) { tous(":scope > div", e).forEach((d) => (d.style.transition = "none")); e.style.setProperty("--p", 0.08); void e.offsetWidth; tous(":scope > div", e).forEach((d) => (d.style.transition = "")); setTimeout(() => e.style.setProperty("--p", 1), 260); }
      const nommer = () => { if (qui) qui.textContent = joli(mail.value).split(" ")[0] || sans; }; nommer(); mail.addEventListener("input", nommer, { signal }); if (!calme) { let a = null; const plan = (v) => e.style.setProperty("--p", v); [mail, mdp].forEach((c) => c.addEventListener("focus", () => { plan(1.1); clearTimeout(a); a = setTimeout(() => plan(1), 260); }, { signal })); } },
  };
  /* Monter le panneau visible ; le remonter de zéro quand le thème ou la largeur change (ce que l'on a tapé reste) */
  const depart = new Map(); let arret = null, pose = "";
  const monter = () => {
    arret?.abort(); arret = new AbortController(); pose = racine.dataset.theme; if (bouton) bouton.textContent = pose === "dark" ? "Jour" : "Nuit";
    tous(".cx-p").forEach((p) => { if (depart.has(p)) { p.innerHTML = depart.get(p); p.classList.remove("is-pret"); } else depart.set(p, p.innerHTML); if (p.getClientRects().length) pistes[p.dataset.piste]?.(p, arret.signal); });
  };

  /* La page d'essai : l'œil du mot de passe, des liens inertes, le jour et la nuit (le choix fait ici passe avant celui de la visionneuse) */
  tous("main button").filter((b) => b.textContent.trim() === "Afficher").forEach((b) => b.addEventListener("click", () => { const v = mdp.type === "password"; mdp.type = v ? "text" : "password"; b.textContent = v ? "Masquer" : "Afficher"; }));
  tous("main form").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault())); document.addEventListener("click", (e) => { if (e.target.closest("main a, .cx-l")) e.preventDefault(); });
  const bouton = document.querySelector("[data-nuit]"); let rappels = 0;
  bouton?.addEventListener("click", () => { const c = racine.dataset.theme === "dark" ? "light" : "dark"; rappels = 0; racine.dataset.choix = c; racine.dataset.theme = c; try { sessionStorage.setItem("theme", c); } catch {} });
  new MutationObserver(() => { const t = racine.dataset.choix || racine.dataset.theme || "light"; if (racine.dataset.theme !== t && rappels++ < 20) { racine.dataset.theme = t; return; } if (racine.dataset.theme !== pose) monter(); }).observe(racine, { attributes: true, attributeFilter: ["data-theme"] });
  let large = racine.clientWidth, attente = 0; addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { if (racine.clientWidth === large) return; large = racine.clientWidth; monter(); }, 160); });
  monter();
})();
