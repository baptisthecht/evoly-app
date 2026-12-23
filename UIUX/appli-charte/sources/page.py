# Maquette « L'application Evoly dans la nouvelle charte » : assemble les écrans, les réglages et la liste de ce qui change.
# Se lance avec python3 -I page.py <dossier de sortie> ; écrit index.html et, si demandé, les captures d'aujourd'hui.
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

import orga  # noqa: E402
import perso  # noqa: E402
import public  # noqa: E402
from base import APPLI_CSS, TEXTE_CSS, cadre, charte, ic, symboles_en_plus, typo_html

TITRE = "L’application Evoly dans la nouvelle charte"


def avant(fit, src=None, note=None):
    """Ajoute à un cadre l'écran d'aujourd'hui (chargé seulement quand le réglage le demande) ; sinon, une note."""
    if not src:
        attr = f' data-sans-avant="{note}"' if note else " data-sans-avant"
        return fit.replace('<div class="fit"', f'<div class="fit"{attr}', 1)
    assert fit.endswith("</div></div>")
    img = f'<img class="avant" data-src="avant/{src}.jpg" alt="L’écran d’aujourd’hui" />'
    return fit[: -len("</div>")] + img + "</div>"


def section(id_, titre, lead, contenu):
    return (
        f'<section class="ds-sec" id="{id_}" aria-labelledby="t-{id_}">'
        f'<h2 class="h2" id="t-{id_}">{titre}</h2><p class="lead">{lead}</p>{contenu}</section>'
    )


def rangee(*fits, cls="frames"):
    return f'<div class="{cls}">{"".join(fits)}</div>'


def cap(texte):
    return f'<p class="cap">{texte}</p>'


CHANGEMENTS = [
    ("Le logo", "Le nouveau logo remplace l’ancien partout : barre latérale, connexion, scanner, pied des billetteries et onglet du navigateur.", "Logo du 15 décembre"),
    ("Les polices", "Stack Sans Headline pour les titres (graisse 400, 500 pour les petits), Stack Sans Text pour le texte, Notch pour le grand chiffre. Plus de police système, d’Archivo Black, de Poppins ni de Yellowtail.", "Charte"),
    ("Les couleurs", "L’encre et les gris neutres remplacent le charbon, la crème et le rose pâle. Le rose vif ne marque plus que le grand chiffre de l’écran, le trait du rythme prévu et la barre d’aujourd’hui.", "Charte"),
    ("La barre latérale", "En encre, avec l’organisation dans une carte en haut, trois groupes titrés (Piloter, Développer, Organisation) et le compte en bas. Le lien ouvert passe en gris clair et en gras.", "Barres et en-têtes"),
    ("Les boutons", "42 px dans l’application (34 aujourd’hui), 50 px sur la billetterie et à la connexion, coins en super-ellipse. Principal en encre, secondaire gris sans contour, suppression en rouge.", "Charte"),
    ("Les champs", "42 px dans l’application (40 aujourd’hui), 50 px ailleurs, bord gris, 16 px entre deux champs. « Facultatif » se dit sur le champ facultatif.", "Formulaires"),
    ("Les badges d’état", "Le texte en encre sur gris ; la couleur tient dans la pastille (un résultat : payée, complet) ou dans le point (un état : en vente, brouillon). Plus de badge bleu ni rose.", "Badges A"),
    ("Les initiales", "En carré très arrondi, jamais en cercle. La marque de l’organisation est un carré à sa couleur, rose d’Evoly sans choix.", "Validation du 16 décembre"),
    ("Le prochain événement", "Le bandeau rose devient un encart gris : le nombre de jours en grand chiffre rose, la jauge en encre et le trait rose du rythme prévu.", "Espace organisateur"),
    ("Les tableaux", "Lignes de 56 px, en-têtes gris, montants à droite, une feuille de date grise par événement, une seule action « … » par ligne, en menu.", "Tableaux"),
    ("Les fenêtres", "30 rem de large, coins de 24 px, boutons dans le pied à droite. Au téléphone, les boutons s’empilent, le principal dessous, sous le pouce.", "Fenêtres"),
    ("Le thème de nuit", "Tout l’écran passe en encre quand l’appareil est réglé sur sombre ; un filet sépare la barre du contenu. Le scanner reste toujours de nuit.", "Charte"),
    ("Au téléphone", "Les onglets du bas, comme aujourd’hui : Accueil, Événements, Commandes, Finances et Plus. « Plus » garde l’organisation, les autres rubriques et le compte.", "Votre retour du 22 décembre"),
    ("La personnalisation", "Un seul jeu de réglages par organisation, que chaque événement peut changer (ce qui suit la marque le dit) : disposition, affiche, image de fond, images en plus, police (six au choix ou la vôtre), couleurs, formes, sections et texte du bouton. Il habille la page de vente, la page de l’organisation, les e-mails, le billet PDF et le pass Wallet ; le billet et le pass gardent le dessin validé dans leur maquette, seuls leur teinte, la police du nom et la photo changent. Par défaut, tout est à la charte d’Evoly, dans le bleu d’un événement créé sans choisir ; chaque style prêt a des couleurs mesurées et une police hors des plus courantes. Les réglages déjà faits sont gardés.", "Votre retour du 22 décembre"),
    ("La page de vente", "Allégée : le titre une seule fois, l’organisateur dessous, la date, le lieu, un tarif par ligne et la barre d’achat. La description, les photos, le lieu et la règle de remboursement viennent plus bas ; la règle est rappelée avant de payer, avec le code promo. Evoly ne paraît que dans le pied de page.", "Votre retour du 22 décembre"),
    ("La connexion", "Plus vivante : un panneau animé à gauche (A, B ou C, à choisir), avec un bouton pause. Le formulaire est celui de la planche : Google et Apple, puis l’e-mail ; un code par e-mail pour qui n’a pas de mot de passe. Le même panneau pour l’inscription, le mot de passe oublié et la double authentification.", "Votre retour du 22 décembre"),
    ("Le scanner", "Thème de nuit, cadre de visée à la couleur du résultat, grande pastille, « Scanner le suivant » toujours en bas de l’écran. Six résultats : valide, déjà scanné, désactivé, autre événement, inconnu, et sans réseau.", "Jour J"),
    ("Les pictogrammes", "Hugeicons au trait de 1,75 partout, à la place des dessins maison d’aujourd’hui.", "Charte"),
    ("Le nouveau modèle", "Plus rien de l’ancien modèle dans l’application : ni relevé de commissions, ni abonnement, ni badge « Pro », ni « Passez en Pro ». Le détail est juste dessous.", "Votre consigne du 22 décembre"),
]

MODELE = [
    ("Finances", "Plus de liste « Anciens relevés de commissions », plus de bloc Mollie : une phrase en petit sous le tableau. Le relevé de décembre (commissions prises avant le passage au nouveau modèle) part encore par e-mail le 1er janvier, car c’est leur facture ; ensuite, plus aucun relevé."),
    ("Accueil", "« Encaissé sur 30 jours » se calcule comme aux finances : ventes moins remboursements. Aujourd’hui, il retire encore une commission et des frais bancaires."),
    ("Boutique", "Plus de ligne « Frais de paiement de Mollie » dans une commande, plus de phrase sur les frais de service."),
    ("Équipe et notifications", "Plus de permission « Gérer l’abonnement », plus d’alertes « Paiement de l’abonnement refusé » ni « Fin de l’essai Pro »."),
    ("Organisation suspendue", "« Cette organisation est suspendue : aucune modification possible. » au lieu de « … tant qu’elle n’est pas en Pro »."),
    ("Abonnement", "La page Abonnement, les badges « Pro », les encarts « Passez en Pro » et les écrans verrouillés disparaissent : tout est ouvert à tous."),
    ("Lieux partenaires", "Cachés tant que les reversements sont en pause : plus de « 20 % des frais de service » ni de « Solde à verser »."),
    ("Back-office", "« Frais de service (30 j) » à la place des commissions ; plus d’offres, d’essais ni de colonne « Pro » ; « Partenaire (sans frais de service pour ses acheteurs) »."),
    ("Hors de l’application", "Les e-mails de l’abonnement et du relevé : la session des e-mails est prévenue. L’acheteur voit toujours « frais compris » et la ligne des frais au paiement : la loi le demande."),
]


def changements():
    li = "".join(
        f'<li class="change"><span class="change-n">{i}</span><div><h3>{t}</h3><p>{p}</p></div><p class="change-src">{s}</p></li>'
        for i, (t, p, s) in enumerate(CHANGEMENTS, 1)
    )
    reste = (
        '<h3 class="h3 ds-sub">Ce qui ne change pas</h3>'
        "<p>La structure de la refonte A3 : lignes à filets plutôt que cartes, rangées de réglages, en-têtes d’écran et onglets, "
        "boutons des fenêtres dans le pied. Les textes, les sept langues et les fonctions restent les mêmes.</p>"
        '<h3 class="h3 ds-sub">Provisoire</h3>'
        "<p>Les pictogrammes de l’accueil, des réglages, du menu « … », de la déconnexion et des finances, comme sur la planche, plus "
        "ceux de la boutique, de l’image, de la copie, du téléchargement et de la poignée, dessinés ici : ce seront ceux de Hugeicons. Les boutons "
        "Google, Apple et Apple Wallet seront les boutons officiels. Noms, montants et adresses viennent de la base de démonstration ; les autres organisateurs, leurs affiches et leurs photos sont inventés et dessinés pour l’exemple ; "
        "le QR code est décoratif.</p>"
    )
    modele = "".join(
        f'<li class="change"><span class="change-n">{i}</span><div><h3>{t}</h3><p>{p}</p></div><p class="change-src"></p></li>'
        for i, (t, p) in enumerate(MODELE, 1)
    )
    nm = (
        '<h3 class="h3 ds-sub" id="modele">Le nouveau modèle, vérifié écran par écran</h3>'
        "<p>Une recherche dans tout le code de l’application, hors e-mails et billets. Ce qui part :</p>"
        f'<ol class="changes ou-va">{modele}</ol>'
    )
    return f'<ol class="changes">{li}</ol>{nm}{reste}'


REGLAGES = [
    ("theme", "Thème", [("jour", "Jour"), ("nuit", "Nuit")]),
    ("org", "Couleur de l’organisateur (billetterie)", [("aucune", "Bleu : un événement créé sans choisir"), ("bordeaux", "Bordeaux"), ("boutons", "Bordeaux, boutons bordeaux")]),
    ("voir", "Montrer", [("nouveau", "La nouvelle charte"), ("avant", "L’écran d’aujourd’hui")]),
]


def reglages():
    fs = "".join(
        f'<fieldset data-r="{k}"><legend>{titre}</legend><div class="segmented">'
        + "".join(f'<button type="button" data-v="{v}" aria-pressed="false">{n}</button>' for v, n in opts)
        + "</div></fieldset>"
        for k, titre, opts in REGLAGES
    )
    return (
        f'<button class="btn btn-secondary btn-md tune-b" type="button" aria-expanded="false" aria-controls="tune">{ic("i-settings")}Réglages</button>'
        f'<div class="tune" id="tune" role="region" aria-label="Réglages de la maquette" hidden>{fs}'
        '<p class="t-k">« L’écran d’aujourd’hui » montre la capture de l’application actuelle, avec les mêmes données.</p></div>'
    )


SCRIPT = """<script>
(() => {
  // Un cadre garde la taille réelle de son écran ; il se réduit (zoom) quand la colonne est plus étroite : jamais sous 60 %
  // sur ordinateur, en entier au téléphone (à agrandir avec deux doigts)
  const ajuste = (fit) => {
    const f = fit.querySelector(":scope > .frame[data-w]");
    if (!f) return;
    const w = Number(f.dataset.w);
    const min = Number(f.dataset.zmin) || (window.innerWidth < 700 ? 0.2 : 0.6);
    const z = Math.max(min, Math.min(1, fit.clientWidth / w));
    f.style.zoom = z;
    fit.style.overflowX = w * z > fit.clientWidth + 1 ? "auto" : "visible";
  };
  const ro = new ResizeObserver((entrees) => entrees.forEach((e) => ajuste(e.target)));
  document.querySelectorAll(".fit").forEach((fit) => {
    ajuste(fit);
    ro.observe(fit);
  });

  // Réglages de la maquette
  const main = document.querySelector("main.ds");
  const tune = document.getElementById("tune");
  const tuneBs = [...document.querySelectorAll('[aria-controls="tune"]')];
  let dernier = tuneBs[0];
  const r = { theme: "jour", org: "aucune", voir: "nouveau" };
  // Une valeur gardée d'une version précédente n'est reprise que si elle existe encore
  const permis = (g, v) => !!g && [...g.querySelectorAll("button[data-v]")].some((b) => b.dataset.v === v);
  try {
    const garde = JSON.parse(localStorage.getItem("evoly-appli-charte") || "{}");
    Object.entries(garde).forEach(([k, v]) => {
      if (permis(tune.querySelector(`[data-r="${k}"]`), v)) r[k] = v;
    });
  } catch (e) {}
  const applique = () => {
    main.dataset.org = r.org;
    main.dataset.voir = r.voir;
    main.dataset.theme = r.theme;
    tune.dataset.theme = r.theme;
    tuneBs.forEach((b) => (b.dataset.theme = r.theme));
    document.querySelectorAll(".frame[data-suit]").forEach((f) => (f.dataset.theme = r.theme));
    if (r.voir === "avant")
      document.querySelectorAll("img.avant[data-src]").forEach((i) => {
        i.src = i.dataset.src;
        i.removeAttribute("data-src");
      });
    tune.querySelectorAll("[data-r]").forEach((g) =>
      g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === r[g.dataset.r]))),
    );
    try {
      localStorage.setItem("evoly-appli-charte", JSON.stringify(r));
    } catch (e) {}
  };
  tune.querySelectorAll("[data-r]").forEach((g) =>
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      r[g.dataset.r] = b.dataset.v;
      applique();
    }),
  );
  tuneBs.forEach((b) =>
    b.addEventListener("click", () => {
      const ouvrir = tune.hidden;
      tune.hidden = !ouvrir;
      dernier = b;
      tuneBs.forEach((x) => x.setAttribute("aria-expanded", String(ouvrir)));
    }),
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !tune.hidden) {
      tune.hidden = true;
      tuneBs.forEach((x) => x.setAttribute("aria-expanded", "false"));
      dernier.focus();
    }
  });

  // La connexion : le bouton pause arrête le panneau (rien ne bouge plus de 5 secondes sans bouton pause)
  document.querySelectorAll(".lg-pause").forEach((b) =>
    b.addEventListener("click", () => {
      const v = b.closest(".lg-vis");
      const pause = !v.classList.contains("is-paused");
      v.classList.toggle("is-paused", pause);
      b.setAttribute("aria-label", pause ? "Relancer l’animation" : "Mettre en pause l’animation");
    }),
  );
  applique();

  // L'atelier : chaque réglage change un attribut du bloc .pz ; la page, l'e-mail, le billet et le pass suivent
  const at = document.getElementById("atelier");
  if (at) {
    const pz = at.querySelector(".at-prev.pz");
    const a = {};
    try {
      const garde = JSON.parse(localStorage.getItem("evoly-appli-perso-4") || "{}");
      Object.entries(garde).forEach(([k, v]) => {
        if (permis(at.querySelector(`fieldset[data-a="${k}"]`), v)) a[k] = v;
      });
    } catch (e) {}
    const montre = () => {
      Object.entries(a).forEach(([k, v]) => (pz.dataset[k] = v));
      at.querySelectorAll("fieldset[data-a]").forEach((g) =>
        g.querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === pz.dataset[g.dataset.a]))),
      );
      try {
        localStorage.setItem("evoly-appli-perso-4", JSON.stringify(a));
      } catch (e) {}
    };
    at.querySelectorAll("fieldset[data-a]").forEach((g) =>
      g.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-v]");
        if (!b) return;
        a[g.dataset.a] = b.dataset.v;
        montre();
      }),
    );
    montre();
  }

  // Les éditeurs : « Page, E-mail, Billet, Wallet » change l'aperçu
  document.querySelectorAll("[data-vues]").forEach((w) => {
    const seg = w.querySelector(".segmented");
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      w.querySelectorAll(".vue").forEach((v) => v.classList.toggle("is-on", v.dataset.vue === b.textContent.trim()));
    });
  });
})();
</script>"""


def sous_titre(texte, id_=None):
    i = f' id="{id_}"' if id_ else ""
    return f'<h3 class="h3 ds-sub"{i}>{texte}</h3>'


def corps():
    ex = {ev: r for ev, r, _ in perso.EXEMPLES}
    orga_page = lambda r, k: cadre(f'<div class="pz" {perso.attrs(r)} style="height: 100%">{perso.page_orga("bal")}</div>', 390, 844, k, cls="phone", theme=False)
    perso_ = section(
        "perso", "Tout se personnalise",
        "Un seul jeu de réglages habille la page de vente, la page de l’organisation, les e-mails, le billet PDF et le pass "
        "Wallet. Essayez-les ici : les quatre aperçus suivent.",
        perso.atelier()
        + cap("Par défaut, la page d’Evoly : rien à régler pour une page soignée. Sans marque ni couleur : le thème d’Evoly (encre, libellés roses, anneau du logo), comme les billets validés (RG-BRD-03). « En-tête de couleur » est l’en-tête de nuit "
              "de la planche, à la lueur de la couleur choisie ; « Plein écran » met la photo derrière le haut de la page. "
              "L’affiche est une image de l’organisateur, avec son propre texte : elle reste telle quelle, quelle que soit la "
              "police. Les aperçus défilent de côté au téléphone.")
        + sous_titre("Quatre organisateurs, quatre billetteries")
        + rangee(*perso.galerie(), cls="frames is-4")
        + cap("Les mêmes écrans, d’autres réglages. Chaque style prêt a des couleurs mesurées (texte à 4,5 pour 1 au moins) "
              "et une police hors des plus courantes. Organisateurs, affiches et photos sont inventés pour l’exemple.")
        + perso.ordi_exemple()
        + rangee(
            avant(public.site_orga(), "64-site-organisateur"),
            avant(orga_page({**ex["bal"], "dispo": "banniere"}, "La même, à ses couleurs : Bannière, Young Serif, cobalt"), "64-site-organisateur"),
        )
        + sous_titre("Où tout se règle")
        + avant(perso.apparence(), note="La capture d’aujourd’hui de cet onglet n’est pas dans la maquette ; « Marque », plus bas, se compare.")
        + cap("L’onglet « Apparence » de l’événement : chaque rangée, puis l’aperçu à droite, qui montre au choix la page, "
              "l’e-mail, le billet ou le pass, et reste à l’écran pendant qu’on fait défiler. « Comme la marque » dit ce qui "
              "suit la marque de l’organisation ; changé ici, le réglage ne vaut que pour l’événement, et « Revenir à la "
              "marque » le remet. Rien n’est en ligne avant « Enregistrer », comme dans les paramètres. Les sections "
              "changent d’ordre en glissant, ou avec leurs flèches.")
        + rangee(perso.tel_apparence(), perso.tel_police())
        + avant(perso.apparence(orga=True), "39-marque")
        + cap("La marque de l’organisation a les mêmes réglages, plus le logo et le nom : ce sont ceux de tous ses événements "
              "et de sa page. La barre d’enregistrement apparaît après une modification.")
        + sous_titre("Où va chaque réglage")
        + perso.ou_va(),
    )
    vente = section(
        "vente", "La page de vente, allégée",
        "Au premier écran, l’en-tête et son titre, l’organisateur, la date, le lieu, les billets et la barre d’achat, rien "
        "de plus. Sans réglage, elle prend la charte d’Evoly ; « Réglages » essaie la couleur d’un organisateur.",
        rangee(
            avant(public.page_evenement_tel(), "t-70-achat-quantites"),
            avant(public.page_evenement_bas(), "t-65-page-evenement"),
            avant(public.coordonnees()),
        )
        + cap("Ce qui quitte le premier écran : le titre écrit deux fois, « Dans 14 jours », le fuseau horaire (montré "
              "seulement si celui du visiteur diffère), la description, le bloc de l’organisateur. Le lieu mène à sa section, "
              "plus bas, avec la description, les photos et la règle de remboursement ; la règle est rappelée à l’étape des "
              "coordonnées, où passe aussi le code promo. Un tarif épuisé propose la liste d’attente.")
        + avant(public.page_evenement_ordi(), "65-page-evenement")
        + cap("Sur ordinateur, Evoly ne paraît que dans le pied. Dans une fenêtre étroite (ou zoomée à 200 %), la page passe "
              "sur une colonne, les billets juste après la date et le lieu.")
        + rangee(avant(public.coordonnees(refus=True)), avant(public.billet()), avant(public.retrouver(), "t-67-retrouver-mes-billets"))
        + cap("Un paiement refusé garde tout l’écran et ajoute seulement l’avis, relié au bouton.")
        + avant(public.mes_billets(), "48-mon-espace"),
    )
    connexion = section(
        "connexion", "Une connexion plus vivante",
        "Trois panneaux à comparer, chacun animé doucement, avec un bouton pause (rien ne bouge si l’appareil demande moins "
        "d’animations). Le formulaire est celui de la planche : Google et Apple, « ou », l’e-mail et le mot de passe, et un code "
        "par e-mail pour les comptes sans mot de passe ; la clé d’accès se propose dans le champ e-mail. « Réglages » montre "
        "l’ancienne connexion.",
        avant(public.connexion("a"), "60-connexion")
        + cap("A. Le plus proche d’aujourd’hui : le bloc de nuit, avec le nuage de « + » roses de la charte qui scintille, et la "
              "phrase d’aujourd’hui, vouvoyée.")
        + avant(public.connexion("b"), "60-connexion")
        + cap("B. La scène de la page d’accueil : une page de vente dans l’iPhone, le pass devant, les ventes qui arrivent. Celle "
              "que je recommande : elle montre le produit à chaque connexion.")
        + avant(public.connexion("c"), "60-connexion")
        + cap("C. Le mur des billetteries : des pages d’organisateurs à leurs couleurs, qui défilent lentement, sous un voile "
              "d’encre en haut pour que le logo reste lisible.")
        + rangee(public.connexion_tel("a"), public.connexion_tel("b"), public.connexion_tel("c"))
        + cap("Au téléphone, le panneau en bandeau, plus court, le formulaire dessous ; Apple d’abord sur iPhone."),
    )
    tel = section(
        "telephone", "Au téléphone",
        "Les onglets du bas, comme aujourd’hui : Accueil, Événements, Commandes, Finances et Plus. En haut, seulement le titre "
        "de l’écran.",
        rangee(
            avant(orga.tel_accueil(), "t-01-accueil"),
            avant(orga.tel_evenement(), "t-04-evenement-vue-d-ensemble"),
            avant(orga.tel_commandes(), "t-32-commandes"),
            avant(orga.tel_menu()),
        )
        + cap("« Plus » garde l’organisation (pour en changer), les autres rubriques par groupes et le compte."),
    )
    espace = section(
        "espace", "L’espace organisateur, validé",
        "Validé au premier tour, relu : les chiffres s’accordent d’un écran à l’autre, un seul bouton principal par écran, "
        "plus d’initiales sur les acheteurs, et Mollie relié partout sauf au premier jour. Pour le nouveau modèle : les "
        "finances sans relevés de commissions, l’encaissé de l’accueil calculé comme aux finances.",
        avant(orga.accueil(), "01-accueil")
        + cap("L’ancien bandeau rose du prochain événement devient un encart gris : un seul grand chiffre rose, les jours avant "
              "les portes. L’encaissé est celui des finances : ventes moins remboursements.")
        + avant(orga.accueil_premier_jour())
        + cap("Le premier jour : Mollie à relier, dit une seule fois, dans un avis ; les événements gratuits et la page en "
              "ligne n’attendent pas Mollie.")
        + avant(orga.evenements(), "02-evenements")
        + cap("Chaque événement garde sa feuille de date, en gris. La jauge est en encre, le trait rose marque le rythme prévu ; "
              "« un peu lent » se dit en orange foncé, lisible.")
        + avant(orga.evenement(), "04-evenement-vue-d-ensemble")
        + cap("La vue d’ensemble reprend la planche : l’encart du rythme, trois chiffres, puis les billets vendus par jour.")
        + avant(orga.tarifs_page(), "05-evenement-tarifs")
        + cap("Les sous-rubriques de la billetterie passent en commande segmentée, au-dessus du tableau.")
        + avant(orga.tarifs_page(fenetre=True), "05b-evenement-tarifs-fenetre")
        + cap("La fenêtre « Nouveau tarif » : champs de 42 px, deux par ligne quand ils vont ensemble, « Plus d’options » à gauche "
              "du pied, l’action à droite.")
        + avant(orga.commandes(), "32-commandes")
        + rangee(avant(orga.commandes_vides()), avant(orga.commandes_chargement()), avant(orga.commandes_erreur()))
        + cap("Reprises de la planche : rien encore, puis le chargement ; en plus, le chargement raté, qui dit quoi faire.")
        + avant(orga.commande(), "33-commande-detail")
        + avant(orga.finances(), "35-finances")
        + cap("Aux finances, le grand chiffre rose est le total de la période. Plus de relevés de commissions ; Mollie tient "
              "en une phrase en petit sous le tableau.")
        + avant(orga.marketing(), "36-marketing")
        + avant(orga.equipe(), "38-equipe")
        + avant(orga.parametres(), "43-parametres")
        + cap("Les réglages gardent leurs rangées : le titre et son explication à gauche, les champs à droite. La barre "
              "d’enregistrement n’apparaît qu’après une modification.")
        + avant(public.securite(), "47-compte-securite"),
    )
    scanner = section(
        "scanner", "Le scanner, toujours de nuit",
        "Repris de la planche : résultat lisible d’un coup d’œil, un seul gros bouton, toujours au même endroit. Sans réseau, "
        "les scans continuent.",
        rangee(avant(public.scanner_accueil(), "t-68-scanner"), *[avant(f) for f in public.scanner_etats()], cls="frames is-4"),
    )
    bo = section(
        "backoffice", "Le back-office",
        "Les mêmes composants pour l’équipe d’Evoly, sans barre latérale. Les indicateurs du nouveau modèle : ventes, frais "
        "de service payés par les acheteurs, organisations actives, Mollie relié.",
        avant(orga.back_office(), note="Pas de capture d’aujourd’hui : le back-office demande la double authentification."),
    )
    chg = section(
        "changements", "Ce qui change",
        "Le tour des écrans d’aujourd’hui, comparé à la charte validée le 16 décembre 2026 et à vos retours du 22 décembre.",
        changements(),
    )
    tete = (
        '<header class="ds-head"><svg class="logo" role="img" aria-label="Evoly"><use href="#logo" /></svg>'
        f'<h1 class="h1">{TITRE}</h1>'
        '<p class="lead">Deuxième tour, d’après vos retours du 22 décembre : tout se personnalise (page de vente, page de '
        "l’organisation, e-mails, billets, Wallet) et, par défaut, tout reste à la charte d’Evoly ; la page de vente est "
        "allégée, la connexion plus vivante, les onglets restent en bas au téléphone et plus rien ne parle de l’ancien "
        "modèle. L’espace organisateur, validé, est relu et accordé. « Réglages » : jour ou nuit, la couleur d’un "
        "organisateur, et l’écran d’aujourd’hui pour comparer.</p>"
        '<p class="ds-hint">Écrans d’ordinateur : agrandissez avec deux doigts.</p>'
        '<nav class="ds-toc" aria-label="Sommaire">'
        '<a href="#perso">Personnalisation</a><a href="#vente">Page de vente</a><a href="#connexion">Connexion</a>'
        '<a href="#telephone">Au téléphone</a><a href="#espace">Espace organisateur</a><a href="#scanner">Scanner</a>'
        '<a href="#backoffice">Back-office</a><a href="#changements">Ce qui change</a>'
        '<button class="tune-t" type="button" aria-expanded="false" aria-controls="tune">Réglages</button></nav></header>'
    )
    return f'<main class="ds" data-theme="jour">{tete}{perso_}{vente}{connexion}{tel}{espace}{scanner}{bo}{chg}</main>'


def page():
    css, sprite, icone = charte()
    sprite = sprite[: -len("</svg>")] + symboles_en_plus() + "</svg>"
    c = typo_html(corps())
    ids = re.findall(r'\sid="([^"]+)"', c)
    doublons = {i for i in ids if ids.count(i) > 1}
    assert not doublons, doublons
    sym = set(re.findall(r'<symbol id="([^"]+)"', sprite))
    manquants = set(re.findall(r'<use href="#([^"]+)"', c)) - sym
    assert not manquants, manquants
    recherche = (
        "Maquette de l’application Evoly (billetterie en ligne) dans la nouvelle charte graphique, deuxième tour : "
        "personnalisation de la page de vente, des e-mails, des billets et du pass Wallet, page de vente allégée, trois "
        "connexions animées, onglets du bas au téléphone, espace organisateur, scanner et back-office ; ce qui change et le "
        "nouveau modèle vérifié écran par écran."
    )
    html = (
        '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f"<title>{TITRE}</title>\n"
        f'<meta name="claude:search" content="{recherche}">\n'
        f"{icone}\n<style>\n{css}\n{APPLI_CSS}\n{perso.PERSO_CSS}\n{public.CONNEXION_CSS}\n{TEXTE_CSS}</style>\n</head>\n<body>\n{sprite}\n{c}\n{reglages()}\n{SCRIPT}\n</body>\n</html>\n"
    )
    for interdit in ("\u2014", "\u2013"):
        assert interdit not in html, f"tiret interdit : {interdit!r}"
    return html


if __name__ == "__main__":
    sortie = pathlib.Path(sys.argv[1])
    sortie.mkdir(parents=True, exist_ok=True)
    h = page()
    (sortie / "index.html").write_text(h, encoding="utf-8")
    print("index.html :", len(h) // 1024, "Ko")
