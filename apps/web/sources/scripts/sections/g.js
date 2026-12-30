/* ---------- G. Rappels, campagnes et ambassadeurs ---------- */
/* Tout le sujet dans sa propre portée : les scripts des sujets se suivent dans un seul <script> */
(() => {
  const NB = " ";
  const nombre = (n) => new Intl.NumberFormat("fr-BE").format(n);

  /* G1 : chaque e-mail a son interrupteur ; désactivé, il passe en gris */
  const rappels = (v) => {
    v.querySelectorAll("[data-g1-sw]").forEach((sw) => {
      const it = sw.closest("[data-g1-it]");
      sw.addEventListener("change", () => it.classList.toggle("is-off", !sw.checked));
    });
  };
  SX.def("G1", rappels);

  /* G2 : la phrase de ciblage. Le nombre de destinataires et l'aperçu suivent les trois listes ; le résultat est
     annoncé une seule fois, sans les nombres intermédiaires. */
  SX.def("G2", (v, SX) => {
    const phrase = v.querySelector("[data-g2-phrase]");
    const sels = Array.from(v.querySelectorAll("[data-g2]"));
    const nEl = v.querySelector("[data-g2-n]");
    const live = v.querySelector("[data-g2-live]");
    const sujet = v.querySelector("[data-g2-sujet]");
    const texte = v.querySelector("[data-g2-texte]");
    const cta = v.querySelector("[data-g2-cta]");
    if (!phrase || sels.length !== 3) return;
    // Participants par événement (concert, Noël, tous), part des présents, part des contacts d'accord pour les e-mails
    // Acheteurs en prévente : moins que les billets de prévente (120 pour le concert), certains en ont pris deux
    const BASE = { p: { concert: 450, noel: 380, tous: 1260 }, v: { concert: 96, noel: 80, tous: 250 }, e: { concert: 50, noel: 70, tous: 160 } };
    const PRES = { oui: 0.69, non: 0.31, tous: 1 };
    const ACCORD = 0.78;
    const LIEU = { concert: "au Concert acoustique", noel: "au Concert de Noël", tous: "à nos soirées" };

    // Un anneau au clavier seulement : la souris pose data-pointer, le clavier l'enlève
    phrase.addEventListener("pointerdown", () => phrase.setAttribute("data-pointer", ""));
    phrase.addEventListener("keydown", () => phrase.removeAttribute("data-pointer"));

    // Chaque liste prend la largeur de son choix, comme un mot de la phrase
    const mesure = document.createElement("span");
    mesure.className = "g2-mesure";
    mesure.setAttribute("aria-hidden", "true");
    phrase.append(mesure);
    const ajuster = () =>
      sels.forEach((s) => {
        mesure.textContent = s.options[s.selectedIndex].text;
        s.style.width = `calc(${mesure.offsetWidth + 1}px + 1.95em)`;
      });
    ajuster();
    document.fonts?.ready.then(ajuster);
    addEventListener("resize", ajuster);

    let courant = Number(nEl.textContent) || 0;
    let jeton = 0;
    const compter = (fin) => {
      const mien = ++jeton;
      const debut = courant;
      courant = fin;
      if (SX.reduce() || debut === fin) {
        nEl.textContent = nombre(fin);
        return;
      }
      const t0 = performance.now();
      const pas = (t) => {
        if (mien !== jeton) return;
        const p = Math.min(1, (t - t0) / 420);
        nEl.textContent = nombre(Math.round(debut + (fin - debut) * (1 - (1 - p) ** 3)));
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    };
    const maj = () => {
      const [a, b, c] = sels.map((s) => s.value);
      const n = Math.round(BASE[a][b] * PRES[c] * ACCORD);
      compter(n);
      let s;
      let t;
      let b2;
      if (c === "oui") {
        s = `Merci d’être venus ${LIEU[b]}${NB}!`;
        t = "Merci pour cette belle soirée. Les photos sont en ligne, et la prochaine date arrive bientôt.";
        b2 = "Voir les photos";
      } else if (c === "non") {
        s = "On vous a gardé une place pour la prochaine";
        t = `Vous n’avez pas pu venir${NB}? La prochaine soirée arrive${NB}: réservez avant tout le monde.`;
        b2 = "Réserver ma place";
      } else {
        s = "Notre prochaine soirée arrive";
        t = `Les préventes ouvrent samedi à 10${NB}h. Réservez avant tout le monde.`;
        b2 = "Voir la soirée";
      }
      /* Le bouton suit le message : rien à réserver tant que la prochaine date n'est pas en vente */
      if (cta) cta.textContent = b2;
      if (sujet.textContent !== s) {
        sujet.textContent = s;
        texte.textContent = t;
        if (!SX.reduce())
          [sujet, texte].forEach((el) =>
            el.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], {
              duration: 280,
              easing: "cubic-bezier(.22, 1, .36, 1)",
            }),
          );
      }
      live.textContent = `${nombre(n)} destinataires, tous d’accord pour recevoir vos e-mails. Objet${NB}: ${s}`;
    };
    sels.forEach((s) =>
      s.addEventListener("change", () => {
        ajuster();
        maj();
      }),
    );
  });

  /* G4 : la phrase de G2 avec les listes du système (motif « select-only combobox » de l'ARIA). Le bouton ouvre son
     menu ; le focus passe à la liste, le choix actif suit les flèches (aria-activedescendant). Entrée ou Espace
     choisit, Échap referme sans rien changer, Tab choisit et passe au suivant ; un clic à côté referme. */
  const cible = (v, SX) => {
    const btns = Array.from(v.querySelectorAll("[data-g4]"));
    const nEl = v.querySelector("[data-g2-n]");
    const live = v.querySelector("[data-g2-live]");
    const sujet = v.querySelector("[data-g2-sujet]");
    const texte = v.querySelector("[data-g2-texte]");
    const cta = v.querySelector("[data-g2-cta]");
    if (btns.length !== 3) return;
    const BASE = { p: { concert: 450, noel: 380, tous: 1260 }, v: { concert: 96, noel: 80, tous: 250 }, e: { concert: 50, noel: 70, tous: 160 } };
    const PRES = { oui: 0.69, non: 0.31, tous: 1 };
    const ACCORD = 0.78;
    const LIEU = { concert: "au Concert acoustique", noel: "au Concert de Noël", tous: "à nos soirées" };
    const NOMS = { a: "Destinataires", b: "Événement", c: "Présence" };
    const val = { a: "p", b: "concert", c: "oui" };
    const menuDe = (b) => document.getElementById(b.getAttribute("aria-controls"));
    const options = (m) => Array.from(m.querySelectorAll('[role="option"]'));
    let ouvert = null;
    let actif = -1;

    const activer = (m, i) => {
      const os = options(m);
      actif = Math.max(0, Math.min(os.length - 1, i));
      os.forEach((o, k) => o.classList.toggle("is-active", k === actif));
      m.setAttribute("aria-activedescendant", os[actif].id);
    };
    const fermer = (rendre) => {
      if (!ouvert) return;
      const b = ouvert;
      menuDe(b).hidden = true;
      b.setAttribute("aria-expanded", "false");
      ouvert = null;
      if (rendre) b.focus({ preventScroll: true });
    };
    const ouvrir = (b, i) => {
      if (ouvert && ouvert !== b) fermer(false);
      const m = menuDe(b);
      m.hidden = false;
      m.style.translate = "";
      b.setAttribute("aria-expanded", "true");
      ouvert = b;
      const os = options(m);
      activer(m, i ?? os.findIndex((o) => o.getAttribute("aria-selected") === "true"));
      m.focus({ preventScroll: true });
      // Le menu reste dans l'écran : il s'ouvre vers le haut s'il manque de place en bas, et se décale vers la
      // gauche s'il dépasse à droite
      m.classList.remove("is-up");
      let r = m.getBoundingClientRect();
      const bh = b.getBoundingClientRect();
      if (r.bottom > innerHeight - 12 && bh.top - r.height - 12 > 0) m.classList.add("is-up");
      r = m.getBoundingClientRect();
      const trop = r.right - (document.documentElement.clientWidth - 12);
      if (trop > 0) m.style.translate = `${-trop}px 0`;
    };
    const choisir = (b, o) => {
      const cle = b.dataset.g4;
      const m = menuDe(b);
      options(m).forEach((x) => x.setAttribute("aria-selected", String(x === o)));
      val[cle] = o.dataset.v;
      b.querySelector("[data-g4-t]").textContent = o.querySelector(".g4-ot").textContent;
      b.querySelector("[data-g4-i]").innerHTML = o.querySelector(".g4-oi").innerHTML;
      b.setAttribute("aria-label", `${NOMS[cle]} : ${o.querySelector(".g4-ot").textContent}`);
      maj();
    };

    btns.forEach((b) => {
      const m = menuDe(b);
      b.addEventListener("click", () => (ouvert === b ? fermer(true) : ouvrir(b)));
      b.addEventListener("keydown", (e) => {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
          e.preventDefault();
          ouvrir(b);
        }
      });
      m.addEventListener("keydown", (e) => {
        const os = options(m);
        if (e.key === "ArrowDown") activer(m, actif + 1);
        else if (e.key === "ArrowUp") activer(m, actif - 1);
        else if (e.key === "Home") activer(m, 0);
        else if (e.key === "End") activer(m, os.length - 1);
        else if (e.key === "Enter" || e.key === " ") {
          choisir(b, os[actif]);
          fermer(true);
        } else if (e.key === "Escape") fermer(true);
        else if (e.key === "Tab") {
          choisir(b, os[actif]);
          fermer(false);
          return;
        } else return;
        e.preventDefault();
      });
      // Le clic dans le menu ne déplace pas le focus (il est déjà sur la liste) : sans cela, le navigateur pouvait
      // faire défiler la page entre l'appui et le relâchement, et le choix se perdait
      m.addEventListener("mousedown", (e) => e.preventDefault());
      m.addEventListener("click", (e) => {
        const o = e.target.closest('[role="option"]');
        if (!o) return;
        choisir(b, o);
        fermer(true);
      });
      m.addEventListener("pointermove", (e) => {
        const o = e.target.closest('[role="option"]');
        if (o) activer(m, options(m).indexOf(o));
      });
    });
    document.addEventListener("pointerdown", (e) => {
      if (ouvert && !ouvert.parentElement.contains(e.target)) fermer(false);
    });

    let courant = Number(nEl.textContent) || 0;
    let jeton = 0;
    const compter = (fin) => {
      const mien = ++jeton;
      const debut = courant;
      courant = fin;
      if (SX.reduce() || debut === fin) {
        nEl.textContent = nombre(fin);
        return;
      }
      const t0 = performance.now();
      const pas = (t) => {
        if (mien !== jeton) return;
        const p = Math.min(1, (t - t0) / 420);
        nEl.textContent = nombre(Math.round(debut + (fin - debut) * (1 - (1 - p) ** 3)));
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    };
    const maj = () => {
      const n = Math.round(BASE[val.a][val.b] * PRES[val.c] * ACCORD);
      compter(n);
      let s;
      let t;
      let b2;
      if (val.c === "oui") {
        s = `Merci d’être venus ${LIEU[val.b]}${NB}!`;
        t = "Merci pour cette belle soirée. Les photos sont en ligne, et la prochaine date arrive bientôt.";
        b2 = "Voir les photos";
      } else if (val.c === "non") {
        s = "On vous a gardé une place pour la prochaine";
        t = `Vous n’avez pas pu venir${NB}? La prochaine soirée arrive${NB}: réservez avant tout le monde.`;
        b2 = "Réserver ma place";
      } else {
        s = "Notre prochaine soirée arrive";
        t = `Les préventes ouvrent samedi à 10${NB}h. Réservez avant tout le monde.`;
        b2 = "Voir la soirée";
      }
      if (cta) cta.textContent = b2;
      if (sujet.textContent !== s) {
        sujet.textContent = s;
        texte.textContent = t;
        if (!SX.reduce())
          [sujet, texte].forEach((el) =>
            el.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], {
              duration: 280,
              easing: "cubic-bezier(.22, 1, .36, 1)",
            }),
          );
      }
      live.textContent = `${nombre(n)} destinataires, tous d’accord pour recevoir vos e-mails. Objet${NB}: ${s}`;
    };
  };
  SX.def("G4", cible);

  /* G6 et G7 (troisième tour) : les rappels et la phrase de ciblage, l'un sous l'autre, sans onglets */
  const lesDeux = (v, SX) => {
    rappels(v);
    cible(v, SX);
  };
  SX.def("G6", lesDeux);
  SX.def("G7", lesDeux);

  /* G5 : les rappels de G1 et la phrase de G4, en deux onglets (motif « tabs » de l'ARIA, activation au focus) */
  SX.def("G5", (v, SX) => {
    rappels(v);
    const camp = v.querySelector("#g5-p-c");
    if (camp) cible(camp, SX);
    const tabs = Array.from(v.querySelectorAll("[data-g5-tab]"));
    const montrer = (t, focus) => {
      tabs.forEach((x) => {
        const on = x === t;
        x.setAttribute("aria-selected", String(on));
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) t.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => montrer(t));
      t.addEventListener("keydown", (e) => {
        const n = tabs.length;
        const j = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (j === undefined) return;
        e.preventDefault();
        montrer(tabs[j], true);
      });
    });
  });

  /* G3 : classement par billets ou par montant. Les lignes glissent vers leur nouvelle place (rien ne bouge avec le
     mouvement réduit) ; la personne en tête est annoncée. */
  SX.def("G3", (v, SX) => {
    const list = v.querySelector("[data-g3-list]");
    const btns = Array.from(v.querySelectorAll("[data-g3]"));
    const live = v.querySelector("[data-g3-live]");
    if (!list || !btns.length) return;
    const OBJ = 40;
    const eur = (n) => (!EVF.fr ? EVF.eur(Math.round(n * 100), true) : nombre(n) + NB + "€");
    const montrer = (mode) => {
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.g3 === mode)));
      list.setAttribute("data-g3-mode", mode);
      const rows = Array.from(list.children);
      const avant = new Map(rows.map((r) => [r, r.getBoundingClientRect().top]));
      rows.sort((x, y) => Number(y.dataset[mode]) - Number(x.dataset[mode]));
      const max = Number(rows[0].dataset[mode]);
      rows.forEach((r, i) => {
        list.append(r);
        const val = Number(r.dataset[mode]);
        r.querySelector(".g3-rk").textContent = String(i + 1);
        r.querySelector(".g3-v").textContent = mode === "b" ? String(val) : eur(val);
        const bar = r.querySelector(".g3-bar");
        const w = mode === "b" ? Math.min(100, (val / OBJ) * 100) : (val / max) * 100;
        bar.firstElementChild.style.setProperty("--w", w.toFixed(1) + "%");
        bar.classList.toggle("is-full", mode === "b" && val >= OBJ);
      });
      if (!SX.reduce())
        rows.forEach((r) => {
          const d = avant.get(r) - r.getBoundingClientRect().top;
          if (Math.abs(d) > 0.5)
            r.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], {
              duration: 520,
              easing: "cubic-bezier(.22, 1, .36, 1)",
            });
        });
      const tete = rows[0].querySelector(".g3-who b").textContent;
      live.textContent =
        mode === "b"
          ? `Classement par billets vendus. En tête${NB}: ${tete}, ${rows[0].dataset.b} billets.`
          : `Classement par montant des ventes. En tête${NB}: ${tete}, ${eur(Number(rows[0].dataset.m))}.`;
    };
    btns.forEach((b) =>
      b.addEventListener("click", () => {
        if (b.getAttribute("aria-pressed") !== "true") montrer(b.dataset.g3);
      }),
    );
  });
})();
