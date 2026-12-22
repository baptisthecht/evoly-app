/* Aperçu du site en artefact (tools/artefact.py) : la création rapide sans l'app, comme dans la maquette. Les appels à
   l'app reçoivent des réponses de démonstration : aucun e-mail n'est envoyé, tout code à 6 chiffres convient sauf
   « 000 000 » (refusé, pour voir l'erreur), rien n'est enregistré ailleurs que dans l'onglet. Les liens vers l'espace
   organisateur, la page de l'événement et Mollie ne quittent pas l'aperçu. Jamais dans le site en ligne. */
(() => {
  const conf = JSON.parse(document.getElementById("pf-conf").textContent);
  const APP = conf.app;
  const CLE = "evoly-demo-start";
  const lire = () => {
    try {
      return (
        JSON.parse(sessionStorage.getItem(CLE) || "null") || {
          orgs: [],
          evts: {},
        }
      );
    } catch {
      return { orgs: [], evts: {} };
    }
  };
  const garder = (e) => {
    try {
      sessionStorage.setItem(CLE, JSON.stringify(e));
    } catch {}
  };
  const adresseDe = (t) =>
    t
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/, "") || "evenement";
  /* les lieux de la maquette */
  const LIEUX = [
    [
      "Salle des fêtes",
      "Place de la Station 12",
      "5000",
      "Namur",
      50.468,
      4.862,
    ],
    [
      "Le Belvédère",
      "Avenue Marie d’Autriche 1",
      "5000",
      "Namur",
      50.459,
      4.857,
    ],
    [
      "Maison des étudiants",
      "Rue de Bruxelles 61",
      "5000",
      "Namur",
      50.466,
      4.862,
    ],
    ["Salle Ambiorix", "Square Ambiorix 7", "1000", "Bruxelles", 50.846, 4.384],
    ["Le Hangar", "Quai des Vennes 4", "4020", "Liège", 50.626, 5.587],
    [
      "Ferme du Biéreau",
      "Avenue du Jardin Botanique 3",
      "1348",
      "Louvain-la-Neuve",
      50.669,
      4.623,
    ],
    ["Salle Saint-Georges", "Grand-Place 18", "7000", "Mons", 50.454, 3.952],
  ].map(([name, addressLine1, postalCode, city, lat, lon], i) => ({
    id: "demo-" + i,
    kind: "venue",
    name,
    addressLine1,
    postalCode,
    city,
    country: "BE",
    detail: "",
    lat,
    lon,
  }));
  const simple = (t) =>
    t
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const restants = (e, ev) => {
    const org = e.orgs.find((o) => o.id === ev.org);
    return [
      !org || !org.name ? "ORGANIZATION_NAME_MISSING" : "",
      ev.prix === null ? "NO_TICKET_TYPE" : "",
      ev.heure ? "" : "TIME_MISSING",
      ev.lieu ? "" : "PLACE_MISSING",
    ].filter(Boolean);
  };
  /* Le code QR de la page publiée : l'app le fait avec la bibliothèque des billets ; ici, le même code (mode octet,
     correction M, versions 1 à 6, où tient toujours l'adresse d'une page), pour qu'il se lise comme le vrai */
  const qrDe = (texte) => {
    const octets = Array.from(new TextEncoder().encode(texte));
    /* par version : codes de données par bloc, blocs, codes de correction par bloc ; centres des motifs d'alignement */
    const V = [
      null,
      [16, 1, 10],
      [28, 1, 16],
      [44, 1, 26],
      [32, 2, 18],
      [43, 2, 24],
      [27, 4, 16],
    ];
    const ALIGNE = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
    let v = 1;
    while (v < 7 && V[v][0] * V[v][1] * 8 < 12 + 8 * octets.length) v++;
    if (v === 7) return null;
    const [nd, nb, ne] = V[v];
    const bits = [];
    const pousser = (x, l) => {
      for (let i = l - 1; i >= 0; i--) bits.push((x >>> i) & 1);
    };
    pousser(4, 4);
    pousser(octets.length, 8);
    octets.forEach((o) => pousser(o, 8));
    pousser(0, Math.min(4, nd * nb * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const donnees = [];
    for (let i = 0; i < bits.length; i += 8)
      donnees.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let k = 0; donnees.length < nd * nb; k++)
      donnees.push(k % 2 ? 0x11 : 0xec);
    /* Reed-Solomon dans GF(256) */
    const EXP = [];
    const LOG = [];
    for (let i = 0, x = 1; i < 255; i++) {
      EXP[i] = EXP[i + 255] = x;
      LOG[x] = i;
      x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
    }
    const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
    let gen = [1];
    for (let i = 0; i < ne; i++) {
      const g = new Array(gen.length + 1).fill(0);
      gen.forEach((c, j) => {
        g[j] ^= c;
        g[j + 1] ^= mul(c, EXP[i]);
      });
      gen = g;
    }
    const blocs = [];
    const corrections = [];
    for (let b = 0; b < nb; b++) {
      const bloc = donnees.slice(b * nd, (b + 1) * nd);
      const reste = bloc.concat(new Array(ne).fill(0));
      for (let i = 0; i < nd; i++) {
        const f = reste[i];
        if (f) gen.forEach((c, j) => (reste[i + j] ^= mul(c, f)));
      }
      blocs.push(bloc);
      corrections.push(reste.slice(nd));
    }
    const suite = [];
    for (let i = 0; i < nd; i++) blocs.forEach((b) => suite.push(b[i]));
    for (let i = 0; i < ne; i++) corrections.forEach((b) => suite.push(b[i]));
    /* la matrice : repères, lignes de synchronisation, alignement, format, puis les données en zigzag */
    const n = 17 + 4 * v;
    const m = new Array(n * n).fill(0);
    const pris = new Array(n * n).fill(false);
    const poser = (r, c, x) => {
      m[r * n + c] = x ? 1 : 0;
      pris[r * n + c] = true;
    };
    for (const [r0, c0] of [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ])
      for (let r = -1; r <= 7; r++)
        for (let c = -1; c <= 7; c++)
          if (r0 + r >= 0 && r0 + r < n && c0 + c >= 0 && c0 + c < n)
            poser(
              r0 + r,
              c0 + c,
              (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
                (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
                (r >= 2 && r <= 4 && c >= 2 && c <= 4),
            );
    for (let i = 8; i < n - 8; i++) {
      poser(i, 6, i % 2 === 0);
      poser(6, i, i % 2 === 0);
    }
    const A = ALIGNE[v];
    const bout = A[A.length - 1];
    for (const r0 of A)
      for (const c0 of A)
        if (!(
          (r0 === 6 && c0 === 6) ||
          (r0 === 6 && c0 === bout) ||
          (r0 === bout && c0 === 6)
        ))
          for (let r = -2; r <= 2; r++)
            for (let c = -2; c <= 2; c++)
              poser(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
    const format = (masque) => {
      let e = masque << 10;
      for (let i = 14; i >= 10; i--) if ((e >>> i) & 1) e ^= 0x537 << (i - 10);
      const f = ((masque << 10) | e) ^ 0x5412;
      for (let i = 0; i < 15; i++) {
        const b = (f >>> i) & 1;
        poser(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, b);
        poser(8, i < 8 ? n - i - 1 : i < 9 ? 15 - i : 14 - i, b);
      }
      poser(n - 8, 8, 1);
    };
    format(0);
    let k = 0;
    for (let c = n - 1, monte = true; c > 0; c -= 2, monte = !monte) {
      if (c === 6) c--;
      for (let t = 0; t < n; t++) {
        const r = monte ? n - 1 - t : t;
        for (const cc of [c, c - 1])
          if (!pris[r * n + cc]) {
            m[r * n + cc] = (suite[k >> 3] >>> (7 - (k & 7))) & 1 || 0;
            k++;
          }
      }
    }
    /* le masque le moins pénalisé, comme le fait la bibliothèque */
    const MASQUES = [
      (i, j) => (i + j) % 2 === 0,
      (i) => i % 2 === 0,
      (i, j) => j % 3 === 0,
      (i, j) => (i + j) % 3 === 0,
      (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
      (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
      (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
      (i, j) => (((i * j) % 3) + ((i + j) % 2)) % 2 === 0,
    ];
    const masquer = (q) => {
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++)
          if (!pris[r * n + c] && MASQUES[q](r, c)) m[r * n + c] ^= 1;
    };
    const penalite = () => {
      let s = 0;
      for (let a = 0; a < n; a++)
        for (const ligne of [true, false]) {
          let meme = 0;
          let avant = -1;
          let fenetre = 0;
          for (let b = 0; b < n; b++) {
            const x = ligne ? m[a * n + b] : m[b * n + a];
            if (x === avant) meme++;
            else {
              if (meme >= 5) s += meme - 2;
              avant = x;
              meme = 1;
            }
            fenetre = ((fenetre << 1) & 0x7ff) | x;
            if (b >= 10 && (fenetre === 0x5d0 || fenetre === 0x05d)) s += 40;
          }
          if (meme >= 5) s += meme - 2;
        }
      for (let r = 0; r < n - 1; r++)
        for (let c = 0; c < n - 1; c++) {
          const x =
            m[r * n + c] +
            m[r * n + c + 1] +
            m[(r + 1) * n + c] +
            m[(r + 1) * n + c + 1];
          if (x === 0 || x === 4) s += 3;
        }
      const noirs = m.reduce((a, b) => a + b, 0);
      return s + 10 * Math.abs(Math.ceil((noirs * 100) / m.length / 5) - 10);
    };
    let meilleur = 0;
    let moins = Infinity;
    for (let q = 0; q < 8; q++) {
      format(q);
      masquer(q);
      const s = penalite();
      masquer(q);
      if (s < moins) [moins, meilleur] = [s, q];
    }
    format(meilleur);
    masquer(meilleur);
    return { taille: n, modules: m.join("") };
  };
  /* la première vente de la démonstration : quelques secondes après la publication, un nom d'exemple de la langue
     (i18n/exemples.md) */
  const ACHETEUSE = {
    fr: ["Léa", "Martin"],
    en: ["Ciara", "Hayes"],
    nl: ["Lotte", "Maes"],
    de: ["Lea", "Becker"],
    es: ["Lucía", "García"],
    it: ["Giulia", "Rossi"],
    pt: ["Beatriz", "Silva"],
  };
  const reponse = (status, data) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });
  const repondre = (chemin, q, corps, methode) => {
    const e = lire();
    /* la clé d'accès (RG-AUTH-11) : des options et une réponse de démonstration */
    if (chemin === "/api/auth/passkey/generate-register-options")
      return reponse(200, {
        challenge: "ZGVtbw",
        rp: { id: location.hostname, name: "Evoly" },
        user: { id: "ZGVtbw", name: e.email || "", displayName: e.email || "" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      });
    if (chemin === "/api/auth/passkey/verify-registration")
      return reponse(200, { verified: true });
    if (chemin === "/api/start/config")
      return reponse(200, {
        google: false,
        apple: false,
        googleClientId: null,
      });
    if (chemin === "/api/start/adresse")
      return reponse(200, { adresse: adresseDe(q.get("nom") || "") });
    if (chemin === "/api/start/lieux") {
      const t = simple(q.get("q") || "");
      const pris = LIEUX.filter((l) =>
        simple(`${l.name} ${l.addressLine1} ${l.city}`).includes(t),
      );
      return reponse(200, { lieux: (pris.length ? pris : LIEUX).slice(0, 7) });
    }
    if (chemin === "/api/auth/email-otp/send-verification-otp")
      return reponse(200, { success: true });
    if (chemin === "/api/auth/sign-in/email-otp") {
      if (String(corps.otp || "") === "000000")
        return reponse(400, { code: "INVALID_OTP", message: "Invalid OTP" });
      e.email = String(corps.email || "");
      e.connecte = true;
      garder(e);
      return reponse(200, { token: "demo", user: { email: e.email } });
    }
    if (chemin === "/api/auth/sign-out") {
      e.connecte = false;
      garder(e);
      return reponse(200, { success: true });
    }
    if (!e.connecte) return reponse(401, { error: "UNAUTHORIZED" });
    if (chemin === "/api/start/moi") {
      const organisations = e.orgs.map((o) => ({
        id: o.id,
        slug: o.slug,
        name: o.name,
        events: Object.values(e.evts).filter((ev) => ev.org === o.id).length,
      }));
      return reponse(200, { name: "", email: e.email, organisations });
    }
    if (chemin === "/api/start/creer") {
      let org = e.orgs.find((o) => o.id === corps.organisationId);
      const nouvelle = !org;
      if (!org) {
        const n = e.orgs.length + 1;
        org = { id: "demo-org-" + n, slug: "demo-" + n, name: "" };
        e.orgs.push(org);
      }
      const id = "demo-evt-" + (Object.keys(e.evts).length + 1);
      const ev = {
        id,
        org: org.id,
        titre: String(corps.titre || ""),
        heure: corps.heure || null,
        lieu: corps.lieu || null,
        prix:
          typeof corps.prixCentimes === "number" ? corps.prixCentimes : null,
        adresse: adresseDe(String(corps.titre || "")) + "." + conf.base,
      };
      e.evts[id] = ev;
      garder(e);
      return reponse(200, {
        organisation: { id: org.id, slug: org.slug, nom: org.name, nouvelle },
        evenement: { id, titre: ev.titre, adresse: ev.adresse },
        restants: restants(e, ev),
      });
    }
    const m = chemin.match(
      /^\/api\/start\/evenement\/([^/]+)(\/publier|\/rappel)?$/,
    );
    const ev = m && e.evts[decodeURIComponent(m[1])];
    if (!ev) return reponse(404, { error: "NOT_FOUND" });
    /* le rappel du lendemain à 18 h (RG-ONB-07) : rien ne part de l'aperçu */
    if (m[2] === "/rappel") {
      if (methode === "DELETE") return reponse(200, { annule: true });
      const demain = new Date();
      demain.setDate(demain.getDate() + 1);
      demain.setHours(18, 0, 0, 0);
      return reponse(200, { prevu: demain.toISOString(), email: e.email });
    }
    if (m[2]) {
      if (restants(e, ev).length)
        return reponse(409, {
          error: "DETAILS_MISSING",
          restants: restants(e, ev),
        });
      ev.publie = ev.publie || Date.now();
      garder(e);
      return reponse(200, {
        adresse: ev.adresse,
        venteOuverte: ev.prix === 0,
        qr: qrDe("https://" + ev.adresse),
      });
    }
    if (methode === "GET") {
      const [prenom, nom] = ACHETEUSE[conf.langue] || ACHETEUSE.fr;
      return reponse(
        200,
        ev.publie && Date.now() - ev.publie > 15000
          ? { commandes: 1, premiere: { prenom, nom, billets: 2 } }
          : { commandes: 0, premiere: null },
      );
    }
    if (typeof corps.organisation === "string") {
      const org = e.orgs.find((o) => o.id === ev.org);
      if (org) org.name = corps.organisation.trim();
    }
    if ("prixCentimes" in corps)
      ev.prix =
        typeof corps.prixCentimes === "number" ? corps.prixCentimes : null;
    if ("heure" in corps) ev.heure = corps.heure || null;
    if ("lieu" in corps) ev.lieu = corps.lieu || null;
    garder(e);
    return reponse(200, { restants: restants(e, ev) });
  };
  /* La clé d'accès : rien n'est créé dans l'aperçu, la fenêtre de l'appareil se résume à un court instant ; aucune
     clé n'est proposée dans le champ de l'adresse ; la proposition revient à chaque ouverture de l'aperçu */
  try {
    localStorage.removeItem("evoly-cle-proposee");
    window.PublicKeyCredential = {
      isUserVerifyingPlatformAuthenticatorAvailable: async () => true,
      isConditionalMediationAvailable: async () => false,
    };
    Object.defineProperty(navigator, "credentials", {
      configurable: true,
      value: {
        create: () =>
          new Promise((ok) =>
            setTimeout(
              () => ok({ id: "demo", toJSON: () => ({ id: "demo" }) }),
              600,
            ),
          ),
        get: () => new Promise(() => {}),
      },
    });
  } catch {}
  const vrai = window.fetch.bind(window);
  window.fetch = async (url, init = {}) => {
    const u = new URL(typeof url === "string" ? url : url.url, location.href);
    if (u.origin !== new URL(APP).origin) return vrai(url, init);
    let corps = {};
    try {
      corps = init.body ? JSON.parse(init.body) : {};
    } catch {}
    /* l'attente d'un vrai réseau */
    await new Promise((r) => setTimeout(r, 400));
    return repondre(
      u.pathname,
      u.searchParams,
      corps,
      String(init.method || "GET").toUpperCase(),
    );
  };

  /* Ce qui quitterait l'aperçu : une note en bas de l'écran, à la place */
  let note = null;
  let fin = 0;
  const dire = (texte) => {
    if (!note) {
      note = document.createElement("div");
      note.setAttribute("role", "status");
      note.style.cssText =
        "position:fixed;left:50%;bottom:1.5rem;translate:-50% 0;z-index:100;max-width:calc(100vw - 2rem);" +
        "width:max-content;padding:0.875rem 1rem;border-radius:var(--r-md,14px);background:var(--encre,#121216);" +
        "color:#fff;box-shadow:var(--shadow-float);font-size:0.875rem;font-weight:500;line-height:1.4";
      document.body.append(note);
    }
    note.textContent = texte;
    note.hidden = false;
    clearTimeout(fin);
    fin = setTimeout(() => (note.hidden = true), 5000);
  };
  document.addEventListener(
    "click",
    (ev) => {
      const b = ev.target.closest?.("[data-mollie]");
      if (b) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return dire(
          "Aperçu : ici, la page de Mollie s’ouvre (création ou connexion du compte), puis vous revenez dans Evoly.",
        );
      }
      const a = ev.target.closest?.("a[href]");
      if (!a) return;
      const u = new URL(a.href, location.href);
      if (u.origin === new URL(APP).origin) {
        ev.preventDefault();
        return dire(
          "Aperçu : ce lien ouvre votre espace organisateur, dans l’app.",
        );
      }
      if (u.hostname.endsWith("." + conf.base)) {
        ev.preventDefault();
        return dire("Aperçu : ce lien ouvre la page de l’événement, en ligne.");
      }
    },
    true,
  );
})();
