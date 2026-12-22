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
  const reponse = (status, data) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });
  const repondre = (chemin, q, corps) => {
    const e = lire();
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
    const m = chemin.match(/^\/api\/start\/evenement\/([^/]+)(\/publier)?$/);
    const ev = m && e.evts[decodeURIComponent(m[1])];
    if (!ev) return reponse(404, { error: "NOT_FOUND" });
    if (m[2]) {
      if (restants(e, ev).length)
        return reponse(409, {
          error: "DETAILS_MISSING",
          restants: restants(e, ev),
        });
      return reponse(200, { adresse: ev.adresse, venteOuverte: ev.prix === 0 });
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
    return repondre(u.pathname, u.searchParams, corps);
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
