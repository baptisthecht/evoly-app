# Maquette, deuxième tour (22 décembre 2026), revue le jour même après le retour du porteur : « jamais le combo automne
# et élégant par défaut, toujours Evoly ; même la personnalisation doit être conforme à desaign ».
# Un seul jeu de réglages (classe .pz et ses attributs data-*) habille la page de vente, la page de l'organisation,
# l'e-mail de commande, le billet PDF et le pass Wallet. Sans réglage, la page de vente est celle de la planche validée
# (charte-situations.html, « L'achat, au téléphone »), au pixel : mêmes composants (.cover, .rows.buy, .qty, .buybar).
# Les réglages ne changent que des variables : polices, couleurs, coins, place de l'image.
# Les exemples (organisateurs, affiches, photos) sont inventés ; leurs couleurs sont bâties en OKLCH et mesurées avec
# l'outil de desaign (contrastes et signaux), leurs polices prises hors de la liste des polices les plus produites.
from base import (
    appli, barre_etat, btn, btn_ic, cadre, etat, ic, lien, logo, marque_orga, nav_tel, onglets, qr, segmente, tete,
)
from orga import tete_ev
import billets

# ---------- Les réglages ----------
DISPOS = [("sans", "En-tête de couleur"), ("banniere", "Bannière"), ("affiche", "Affiche"), ("plein", "Plein écran")]
POLICES = [
    ("evoly", "Stack Sans", "La police d’Evoly"),
    ("young", "Young Serif", "À empattements, chaleureuse"),
    ("shoulders", "Big Shoulders", "Étroite, pour les affiches"),
    ("gloock", "Gloock", "Contrastée, avec Crimson Pro pour le texte"),
    ("park", "National Park", "Lettres de panneau, pour le plein air"),
]
# (clé, nom, fond, boutons) : les deux pastilles montrées dans les réglages
COULEURS = [
    ("evoly", "Evoly", "#ffffff", "#121216"),
    ("nuit", "Nuit", "#121216", "#f4f4f6"),
    ("cobalt", "Cobalt", "#ffffff", "#0056bc"),
    ("jaune", "Jaune", "#fce260", "#121216"),
    ("vin", "Lie-de-vin", "#ffffff", "#7d1e3a"),
    ("ciel", "Ciel", "#ddf2ff", "#121216"),
]
# Les coins des images et des boutons ; « Arrondi » est celui d'Evoly
FORMES = [("carre", "Carré"), ("leger", "Léger"), ("moyen", "Moyen"), ("arrondi", "Arrondi")]
FONDS = [("aucun", "Aucune"), ("photo", "La photo, floutée")]
# Par défaut, toujours Evoly : la page de la planche, sa police, ses couleurs, ses coins
DEFAUT = {"dispo": "sans", "police": "evoly", "couleurs": "evoly", "formes": "arrondi", "fond": "aucun", "galerie": "non"}

# ---------- Les événements des exemples (organisateurs imaginaires) ----------
EVS = {
    "bal": dict(
        titre="Bal folk des Rois", titre_br="Bal folk<br />des Rois", orga="Les Nuits Mosanes", ini="NM",
        jour_court="5 janvier 2027", ligne="Mardi 5 janvier à 20 h, Wépion", des="Dès 12,00 €", heure="20:00", ou="Wépion",
        date="Mardi 5 janvier 2027, 20 h", lieu="Salle des fêtes, Wépion", jour="5", mois="janv.", img="img/bal.jpg",
        tarifs=[("Prévente", "14,00 €", None), ("Normal", "18,00 €", 2), ("Étudiant", "12,00 €", 0)],
        total="38,06 €", n="2 billets", bouton="Réserver", tarif=("Normal", "18,00 €"),
        apropos="Le bal des Rois, avec Les Tisserands et La Bourrée de Meuse. Initiation aux danses à 19 h 30, puis bal jusqu’à 1 h. Galette offerte à l’entracte.",
        galerie=["img/bal-musiciens.jpg", "img/bal-galette.jpg", "img/bal.jpg"], encore=0,
        adresse=("Salle des fêtes", "Chaussée de Dinant 1150, 5100 Wépion"),
    ),
    "nuit": dict(
        titre="Nuit électrique", titre_br="Nuit<br />électrique", orga="Collectif Basse Fréquence", ini="BF",
        jour_court="13 février 2027", ligne="Samedi 13 février à 23 h, Liège", des="Dès 16,00 €", heure="23:00", ou="Liège",
        date="Samedi 13 février 2027, 23 h", lieu="La Halle, Liège", jour="13", mois="févr.", img="img/nuit.jpg",
        tarifs=[("Prévente", "12,00 €", None), ("Normal", "16,00 €", 2), ("Groupe de 5", "70,00 €", 0)],
        total="33,94 €", n="2 billets", bouton="Je prends ma place", tarif=("Normal", "16,00 €"),
        apropos="Six heures de techno et d’électro, quatre artistes, deux salles. Bar ouvert toute la nuit, vestiaire gratuit.",
        galerie=["img/nuit.jpg"], encore=0, adresse=("La Halle", "Rue de la Halle 12, 4000 Liège"),
    ),
    "gala": dict(
        titre="Gala des sciences", titre_br="Gala<br />des sciences", orga="Cercle des sciences", ini="CS",
        jour_court="6 mars 2027", ligne="Samedi 6 mars à 19 h 30, Namur", des="Dès 15,00 €", heure="19:30", ou="Namur",
        date="Samedi 6 mars 2027, 19 h 30", lieu="Château de la Plante, Namur", jour="6", mois="mars", img="img/gala.jpg",
        tarifs=[("Gala", "45,00 €", 2), ("Gala et souper", "75,00 €", 0), ("Soirée dansante", "15,00 €", 0)],
        total="92,98 €", n="2 billets", bouton="Réserver", tarif=("Gala", "45,00 €"),
        apropos="Tenue de soirée. Accueil au champagne, souper assis, puis soirée dansante jusqu’à 3 h.",
        galerie=["img/gala.jpg"], encore=0, adresse=("Château de la Plante", "Chemin de la Plante 2, 5000 Namur"),
    ),
    "quartier": dict(
        titre="Fête de la Saint-Jean", titre_br="Fête de la<br />Saint-Jean", orga="Comité du Vieux-Moulin", ini="VM",
        jour_court="26 juin 2027", ligne="Samedi 26 juin dès 15 h, Tournai", des="Gratuit", heure="15:00", ou="Tournai",
        date="Samedi 26 juin 2027, 15 h", lieu="Place du Vieux-Moulin, Tournai", jour="26", mois="juin", img="img/quartier.jpg",
        tarifs=[("Entrée", "Gratuit", 2), ("Repas du soir", "12,00 €", 0), ("Repas enfant", "6,00 €", 0)],
        total="Gratuit", n="2 places", bouton="Je viens", tarif=("Entrée", "Gratuit"),
        apropos="Jeux pour les enfants l’après-midi, concert à 19 h, grand feu à la tombée de la nuit.",
        galerie=["img/quartier.jpg"], encore=0, adresse=("Place du Vieux-Moulin", "7500 Tournai"),
    ),
}


# La règle de remboursement de l'exemple (texte de l'application, policy_ON_REQUEST)
REMBOURSEMENT = "Remboursement sur demande, étudiée par l’organisateur."


def attrs(r):
    return " ".join(f'data-{k}="{v}"' for k, v in r.items())


def sous_total(e):
    """Sous le total : les frais de service ne s'ajoutent qu'aux billets payants (gratuit : sans frais)."""
    return e["n"] if e["total"] == "Gratuit" else f'{e["n"]}, frais de service compris'


def img_var(ev):
    return f"--p-img: url({EVS[ev]['img']})"


# ---------- Les affiches : des images de l'organisateur, avec leur propre texte ----------
FANIONS = ["#0056bc", "#fce260", "#ffffff", "#7d1e3a", "#121216"]


def affiche(ev):
    """Quatre affiches inventées, chacune dans le style de son événement (pas d'étiquette en capitales, pas de mot en
    italique ni en couleur dans le titre)."""
    if ev == "bal":
        dessin = '<svg class="aff-couronne" viewBox="0 0 120 64" aria-hidden="true"><path d="M4 62V18l27 21L60 3l29 36 27-21v44z" fill="#f2c94c"/></svg>'
        k, t, l, d1, d2 = "Les Nuits Mosanes présentent", "Bal folk des Rois", "Les Tisserands et La Bourrée de Meuse", "Mardi 5 janvier, 20 h", "Salle des fêtes de Wépion"
    elif ev == "nuit":
        dessin = '<svg class="aff-onde" viewBox="0 0 300 44" aria-hidden="true"><path d="M0 22h96l10-18 14 36 14-30 12 24 8-12h146" fill="none" stroke="#121216" stroke-width="5" stroke-linejoin="round"/></svg>'
        k, t, l, d1, d2 = "Collectif Basse Fréquence", "Nuit électrique", "Quatre artistes, deux salles", "Samedi 13 février, 23 h", "La Halle, Liège"
    elif ev == "gala":
        dessin = '<i class="aff-filet" aria-hidden="true"></i>'
        k, t, l, d1, d2 = "Cercle des sciences", "Gala des sciences", "Souper et soirée dansante, tenue de soirée", "Samedi 6 mars, 19 h 30", "Château de la Plante, Namur"
    else:
        tri = "".join(f'<path d="M{i * 28} 0h28l-14 26z" fill="{FANIONS[i % len(FANIONS)]}"/>' for i in range(12))
        dessin = f'<svg class="aff-fanions" viewBox="0 0 336 30" aria-hidden="true"><path d="M0 0h336" stroke="#121216" stroke-width="2"/>{tri}</svg>'
        k, t, l, d1, d2 = "Comité du Vieux-Moulin", "Fête de la Saint-Jean", "Jeux, concert et grand feu, entrée libre", "Samedi 26 juin, dès 15 h", "Place du Vieux-Moulin, Tournai"
    return (
        f'<div class="aff aff-{ev}" aria-hidden="true">{dessin}<p class="aff-k">{k}</p><p class="aff-t">{t}</p>'
        f'<p class="aff-l">{l}</p><p class="aff-d"><b>{d1}</b><span>{d2}</span></p></div>'
    )


# ---------- La page de vente (téléphone) : celle de la planche, à l'identique sans réglage ----------
def qty(nom, n):
    moins = " disabled" if not n else ""
    return (
        f'<span class="qty"><button class="btn btn-secondary btn-md btn-icon" type="button" aria-label="Un billet {nom} de moins"{moins}>{ic("i-minus")}</button>'
        f'<output aria-live="polite">{n}</output><button class="btn btn-secondary btn-md btn-icon" type="button" aria-label="Un billet {nom} de plus">{ic("i-plus")}</button></span>'
    )


def tier(nom, prix, n):
    if n is None:
        return (
            f'<li><div><b>{nom}</b><span class="t-k">{prix}</span>'
            f'<a class="link small pv-wait" href="#" aria-label="Rejoindre la liste d’attente du tarif {nom}">Rejoindre la liste d’attente</a></div>'
            '<span class="state"><i class="state-pt" aria-hidden="true"></i>Épuisé</span></li>'
        )
    return f'<li><div><b>{nom}</b><span class="t-k">{prix}</span></div>{qty(nom, n)}</li>'


def vignettes(ev):
    e = EVS[ev]
    v = "".join(f'<i style="background-image: url({g})"></i>' for g in (e["galerie"] * 3)[:3])
    if e["encore"]:
        v += f'<i class="more" style="background-image: url({e["galerie"][0]})"><b>+{e["encore"]}</b></i>'
    return v


def page_vente(ev="bal", status=True, bouton=None):
    """Le titre n'est écrit qu'une fois : dans l'en-tête (« En-tête de couleur », « Plein écran »), ou sous l'image
    (« Bannière », « Affiche »). Dessous, l'organisateur seul ; la date, puis le lieu, qui mène à la section « Lieu »."""
    e = EVS[ev]
    st = barre_etat() if status else ""
    tarifs = "".join(tier(*t) for t in e["tarifs"])
    return (
        f'<div class="pv" style="{img_var(ev)}"><div class="pv-fond" aria-hidden="true"></div><div class="pv-scroll">'
        f'<div class="cover">{st}<div class="cover-txt"><p class="cover-t">{e["titre_br"]}</p><p class="cover-s">{e["orga"]}</p></div></div>'
        f'<div class="pv-aff">{st}<div class="pv-poster">{affiche(ev)}</div></div>'
        '<div class="m-body stack" style="--gap: 1.5rem">'
        f'<div class="stack" style="--gap: 0.75rem"><div class="pv-titre stack" style="--gap: 0.25rem"><p class="h-screen">{e["titre"]}</p><p class="t-k">{e["orga"]}</p></div>'
        f'<p class="cluster" style="--gap: 0.5rem">{ic("i-cal", "ic ic-m")}{e["date"]}</p>'
        f'<a class="cluster pv-lieu" href="#" style="--gap: 0.5rem">{ic("i-pin", "ic ic-m")}<span>{e["lieu"]}</span></a></div>'
        f'<div class="stack" style="--gap: 0.75rem"><p class="h-block">Billets</p><ul class="rows buy">{tarifs}</ul></div>'
        "</div></div>"
        f'<div class="buybar"><p><b class="num">{e["total"]}</b><span class="t-k">{sous_total(e)}</span></p>'
        f'<button class="btn btn-primary" type="button">{bouton or "Continuer"}</button></div></div>'
    )


def pied(orga, m=True):
    """Le pied de page du premier tour (site de l'organisateur)."""
    return f'<div class="pub-foot{" is-m" if m else ""}"><span>© 2026 {orga}</span><b>Billetterie propulsée par Evoly</b></div>'


def page_vente_bas(ev="bal"):
    """Plus bas sur la même page : la description, les photos, le lieu, le pied de page."""
    e = EVS[ev]
    nom, adr = e["adresse"]
    big = "".join(f'<i style="background-image: url({g})"></i>' for g in (e["galerie"] * 3)[:3])
    return (
        f'<div class="pv is-bas" style="{img_var(ev)}"><div class="pv-fond" aria-hidden="true"></div>'
        + barre_etat()
        + '<div class="pv-scroll"><div class="m-body stack" style="--gap: 2rem">'
        f'<div class="stack" style="--gap: 0.75rem"><p class="h-block">À propos</p><p class="pv-txt">{e["apropos"]}</p></div>'
        f'<div class="stack pv-gal-b" style="--gap: 0.75rem"><p class="h-block">Photos</p><div class="pv-gal is-big">{big}</div></div>'
        f'<div class="stack" style="--gap: 0.75rem"><p class="h-block">Lieu</p><div class="split" style="align-items: flex-end">'
        f'<p class="pv-place"><b>{nom}</b><span class="t-k">{adr}</span></p><a class="link small" href="#">Itinéraire</a></div></div>'
        f'<div class="stack" style="--gap: 0.75rem"><p class="h-block">Remboursement</p><p class="pv-txt">{REMBOURSEMENT}</p></div>'
        "</div>"
        + pied(e["orga"])
        + "</div>"
        f'<div class="buybar"><p><b class="num">{e["total"]}</b><span class="t-k">{sous_total(e)}</span></p>'
        '<button class="btn btn-primary" type="button">Continuer</button></div></div>'
    )


def page_vente_ordi(ev="bal", bouton=None):
    e = EVS[ev]
    tarifs = "".join(tier(*t) for t in e["tarifs"])
    nom, adr = e["adresse"]
    return (
        f'<div class="pv pvd" style="{img_var(ev)}"><div class="pv-fond" aria-hidden="true"></div>'
        f'<div class="pub-top"><span class="who">{marque_orga(e["ini"], "1.75rem", "var(--p-mark)")}<span>{e["orga"]}</span></span></div>'
        f'<div class="pub-hero"><div class="cover-txt"><p class="t">{e["titre"]}</p></div></div>'
        '<div class="pub-grid"><div class="stack pvd-main" style="--gap: 2rem">'
        f'<div class="pvd-tete"><div class="pvd-aff">{affiche(ev)}</div><div class="pvd-info">'
        f'<div class="pvd-titre"><p class="h-screen">{e["titre"]}</p></div>'
        f'<div class="facts"><div><p class="t-k">Date</p><p>{e["date"]}</p></div>'
        f'<div><p class="t-k">Lieu</p><p>{nom}</p><p class="t-k">{adr}</p><a class="link small" href="#">Itinéraire</a></div></div>'
        "</div></div>"
        f'<div class="stack" style="--gap: 0.75rem"><p class="h-block">À propos</p><p class="pv-txt">{e["apropos"]}</p></div>'
        f'<div class="stack pv-gal-b" style="--gap: 0.75rem"><p class="h-block">Photos</p><div class="pv-gal">{vignettes(ev)}</div></div>'
        "</div>"
        f'<aside class="buy-col"><p class="h-block">Billets</p><ul class="rows buy">{tarifs}</ul>'
        f'<p class="split total"><span><b>Total</b><span class="t-k">{sous_total(e)}</span></span><b class="num">{e["total"]}</b></p>'
        f'<button class="btn btn-primary btn-full" type="button">{bouton or "Continuer"}</button></aside></div>'
        + pied(e["orga"], False)
        + "</div>"
    )


def page_orga(ev="bal", status=True):
    """La page de l'organisation : celle du premier tour (site de l'organisateur), avec les mêmes réglages."""
    e = EVS[ev]
    carte = lambda titre, date, info: (
        f'<li class="card-ev"><span class="mini" aria-hidden="true">{titre}</span>'
        f'<div class="stack" style="--gap: 0.25rem"><p class="t-k">{date}</p><b>{titre}</b><p class="t-k">{info}</p></div></li>'
    )
    return (
        f'<div class="pv po" style="{img_var(ev)}"><div class="pv-fond" aria-hidden="true"></div>'
        + (barre_etat() if status else "")
        + '<div class="pv-scroll">'
        f'<div class="pub-top is-m"><span class="who">{marque_orga(e["ini"], "1.75rem", "var(--p-mark)")}<span>{e["orga"]}</span></span></div>'
        '<div class="m-body stack" style="--gap: 2rem; padding-top: 2rem">'
        f'<div class="stack" style="--gap: 0.75rem">{marque_orga(e["ini"], "3.5rem", "var(--p-mark)")}<p class="h-screen">{e["orga"]}</p>'
        '<p class="muted">Soirées, concerts et bals à Namur et alentours.</p><p class="t-k">4 dates à venir</p></div>'
        '<div class="next-big stack" style="--gap: 1rem">'
        f'<div class="cover" aria-hidden="true"><div class="cover-txt"><p class="cover-t">{e["titre_br"]}</p><p class="cover-s">Dans 14 jours</p></div></div>'
        f'<div class="split" style="align-items: flex-end"><div><b class="w5">{e["titre"]}</b><p class="t-k">{e["ligne"]}</p><p class="t-k">{e["des"]}</p></div>'
        f'<a class="btn btn-primary btn-md" href="#">{e["bouton"]}</a></div></div>'
        '<div class="stack" style="--gap: 1rem"><p class="h-block">À l’affiche</p><ul class="cards-ev" style="list-style: none; margin: 0; padding: 0">'
        + carte("Les Marées en concert", "mar. 19 janv.", "20 h 30, dès 18,00 €")
        + carte("Veillée contes et chansons", "mar. 26 janv.", "19 h, gratuit")
        + carte("Cabaret d’hiver", "mar. 2 mars", "19 h 30, dès 22,00 €")
        + "</ul></div></div>"
        + pied(e["orga"])
        + "</div></div>"
    )


# ---------- L'e-mail de commande, le billet PDF, le pass Wallet : les mêmes réglages ----------
def mail(ev="bal"):
    e = EVS[ev]
    return (
        f'<div class="em" style="{img_var(ev)}">'
        + barre_etat()
        + f'<div class="em-app"><p class="em-subj">Vos billets pour {e["titre"]}</p>'
        f'<div class="em-from">{marque_orga(e["ini"], "2rem", "var(--p-mark)")}<div><b>{e["orga"]}</b><span>Répondre à : <span class="adr">billetterie@<wbr>exemple.be</span></span></div><span class="em-h">21:14</span></div>'
        '<div class="em-pj"><span>billets-EVO-KQW8.pdf</span><span>evenement.ics</span></div></div>'
        '<div class="em-body">'
        f'<p class="em-org">{marque_orga(e["ini"], "1.75rem", "var(--p-mark)")}{e["orga"]}</p>'
        f'<div class="em-ban"><p>{e["titre"]}</p></div>'
        f'<h4 class="em-t">Vos billets pour {e["titre"]}</h4>'
        "<p>Bonjour Léa,</p><p>Merci pour votre commande. Vos 2 billets sont joints à cet e-mail, en PDF, et vous attendent aussi en ligne.</p>"
        '<span class="em-btn">Voir mes billets</span>'
        f'<div class="em-ev"><span class="em-poster">{affiche(ev)}</span><div><b>{e["titre"]}</b><span>{e["date"]}</span><span>{e["lieu"]}</span></div></div>'
        "</div></div>"
    )


def billet_pdf(ev="bal"):
    """Le billet PDF validé (maquette des billets), réduit à 420 px de large : la page A4 entière."""
    return f'<div class="tk-sheet" style="{img_var(ev)}">{billets.billet(ev, EVS[ev], REMBOURSEMENT)}</div>'


def wallet(ev="bal"):
    """Le pass Apple Wallet validé (maquette des billets) : sans bandeau, la grande date garde sa place."""
    return f'<div class="wl-pass" style="{img_var(ev)}">{billets.pass_apple(ev, EVS[ev])}</div>'


# ---------- L'atelier : on essaie les réglages, les quatre supports suivent ----------
def options(cle, items, rendu):
    return "".join(
        f'<button class="chip chip-sm at-opt" type="button" data-v="{v}" aria-pressed="{"true" if v == DEFAUT[cle] else "false"}">{rendu(v, *rest)}</button>'
        for v, *rest in items
    )


def pastilles(fond, boutons):
    return f'<span class="sws" aria-hidden="true"><i class="sw" style="background: {fond}"></i><i class="sw" style="background: {boutons}"></i></span>'


def atelier():
    simple = lambda v, nom, *_: nom
    police = lambda v, nom, detail: f'<span class="aa" data-f="{v}" aria-hidden="true">Aa</span>{nom}'
    couleur = lambda v, nom, fond, acc: pastilles(fond, acc) + nom
    groupes = [
        ("dispo", "Disposition", DISPOS, simple),
        ("police", "Police", POLICES, police),
        ("couleurs", "Couleurs", COULEURS, couleur),
        ("formes", "Formes", FORMES, simple),
        ("fond", "Derrière la page", FONDS, simple),
    ]
    ctrl = "".join(
        f'<fieldset data-a="{k}"><legend>{titre}</legend><div class="at-opts">{options(k, items, rendu)}</div></fieldset>'
        for k, titre, items, rendu in groupes
    )
    fig = lambda contenu, w, h, titre, sous, cls: (
        f'<figure><div class="fit" style="--w: {w}px"><div class="frame {cls}" data-w="{w}" data-zmin="0.3" data-suit data-theme="jour" style="--w: {w}px; height: {h}px">{contenu}</div></div>'
        f"<figcaption><b>{titre}</b>{sous}</figcaption></figure>"
    )
    prev = (
        fig(page_vente("bal"), 390, 844, "Page de vente", "Tous les réglages.", "phone")
        + fig(mail("bal"), 390, 844, "E-mail de commande", "Image, couleurs, police des titres.", "phone")
        + fig(billet_pdf("bal"), 420, 594, "Billet PDF", "La photo ou la couleur en haut, la police du nom.", "window")
        + fig(wallet("bal"), 343, 470, "Apple Wallet", "La couleur, ou la photo floutée par l’iPhone.", "is-pass")
    )
    return (
        f'<div class="atelier" id="atelier"><div class="at-ctrl" role="group" aria-label="Réglages de l’exemple">{ctrl}</div>'
        f'<div class="at-prev pz" {attrs(DEFAUT)}>{prev}</div></div>'
    )


def vues(z_page, z_tk, z_wl, status=True, bouton=None):
    return (
        f'<div class="vue is-on" data-vue="Page"><div class="pv-box" style="zoom: {z_page}">{page_vente("bal", status=status, bouton=bouton)}</div></div>'
        f'<div class="vue" data-vue="E-mail"><div class="pv-box" style="zoom: {z_page}">{mail("bal")}</div></div>'
        f'<div class="vue" data-vue="Billet"><div class="tk-box" style="zoom: {z_tk}">{billet_pdf("bal")}</div></div>'
        f'<div class="vue" data-vue="Wallet"><div class="wl-box" style="zoom: {z_wl}">{wallet("bal")}</div></div>'
    )


# ---------- L'écran « Apparence » de l'événement, sur ordinateur ----------
def vignette_dispo(v):
    """Petit schéma de chaque disposition : l'image en gris foncé, le texte en traits."""
    img = 'fill="currentColor" fill-opacity=".38"'
    trait = 'fill="currentColor" fill-opacity=".18"'
    lignes = lambda y: f'<rect x="8" y="{y}" width="40" height="4" rx="2" {trait}/><rect x="8" y="{y + 8}" width="28" height="3" rx="1.5" {trait}/><rect x="8" y="{y + 16}" width="48" height="10" rx="3" {trait}/>'
    corps = {
        "sans": f'<rect x="0" y="0" width="64" height="34" {img}/><rect x="8" y="20" width="30" height="5" rx="2.5" fill="#fff"/>' + lignes(42),
        "banniere": f'<rect x="0" y="0" width="64" height="34" {img}/>' + lignes(42),
        "affiche": f'<rect x="12" y="6" width="40" height="44" rx="4" {img}/>' + lignes(56),
        "plein": f'<rect x="0" y="0" width="64" height="60" {img}/><rect x="8" y="44" width="40" height="5" rx="2.5" fill="#fff"/>' + lignes(66),
    }[v]
    return f'<svg class="dv" viewBox="0 0 64 96" aria-hidden="true">{corps}</svg>'


SECTIONS = [
    ("Description", "Trois lignes, puis « Lire la suite »", True),
    ("Photos", "3 photos", True),
    ("Lieu et accès", "Adresse et itinéraire", True),
    ("Questions fréquentes", "3 questions", True),
    ("Organisateur", "Votre nom et vos réseaux", False),
]


def apparence(orga=False):
    """L'onglet « Apparence » d'un événement (ou la marque de l'organisation, orga=True). Sur l'événement, ce qui suit la
    marque le dit (« Comme la marque ») ; ici, un seul changement, pas encore enregistré : le texte du bouton."""
    suffixe = "-o" if orga else ""
    bouton = "" if orga else "Réserver"
    # Sans affiche, « Affiche » ne se choisit pas encore : la carte dit quoi faire d'abord
    sans_aff = lambda v: v == "affiche" and not orga
    dispo = "".join(
        f'<label class="dv-card{" is-off" if sans_aff(v) else ""}"><input class="radio" type="radio" name="ap-dispo{suffixe}"'
        f'{" checked" if v == "sans" else ""}{" disabled" if sans_aff(v) else ""} />{vignette_dispo(v)}<span>{nom}</span>'
        + ('<span class="t-k dv-note">Ajoutez d’abord une affiche</span>' if sans_aff(v) else "")
        + ('<span class="t-k dv-note">Sans affiche : l’en-tête de couleur</span>' if v == "affiche" and orga else "")
        + "</label>"
        for v, nom in DISPOS
    )
    presets = "".join(
        f'<button class="chip chip-sm" type="button" aria-pressed="{"true" if v == "evoly" else "false"}">{pastilles(f, a)}{nom}</button>'
        for v, nom, f, a in COULEURS
    )
    fleche = lambda i, nom, sens: (
        f'<button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="{"Monter" if sens == "up" else "Descendre"} : {nom}"'
        + (" disabled" if (sens == "up" and i == 0) or (sens == "dn" and i == len(SECTIONS) - 1) else "")
        + f'>{ic("i-" + sens)}</button>'
    )
    sections = "".join(
        f'<li><span class="drag" aria-hidden="true">{ic("i-drag")}</span><div><b>{nom}</b><span class="t-k">{detail}</span></div>'
        f'<span class="ap-move">{fleche(i, nom, "up")}{fleche(i, nom, "dn")}</span>'
        f'<input class="switch" type="checkbox" aria-label="Montrer : {nom}"{" checked" if on else ""} /></li>'
        for i, (nom, detail, on) in enumerate(SECTIONS)
    )
    herite = "" if orga else f'<p class="ap-herite">{etat("Comme la marque")}</p>'
    sec = lambda titre, texte, champs, h="": (
        f'<div class="set-sec with-side" style="--side: 13rem"><div><p class="h-block">{titre}</p><p>{texte}</p>{h}</div>'
        f'<div class="set-fields">{champs}</div></div>'
    )
    vign = lambda src: f'<i class="ap-img" style="background-image: url({src})"></i>'
    actions = f'<div class="cluster" style="--gap: 0.5rem; margin-top: 0.75rem">{btn("Remplacer", "secondary", "sm")}{btn("Retirer", "ghost", "sm")}</div>'
    images = sec(
        "Images", "JPEG, PNG ou WebP, 10 Mo au plus. Elles servent aussi à l’e-mail, au billet et au pass Wallet.",
        f'<div class="ap-line"><div class="ap-media">{vign("img/bal.jpg")}</div><div><b>Photo de l’événement</b><span class="t-k">Pour la bannière, le plein écran et le fond flouté</span>{actions}</div></div>'
        f'<div class="ap-line"><div class="ap-media is-poster is-empty" aria-hidden="true">{ic("i-plus")}</div><div><b>Affiche</b><span class="t-k">Montrée en entier, sans recadrage</span>'
        f'<div class="cluster" style="--gap: 0.5rem; margin-top: 0.75rem">{btn("Ajouter une affiche", "secondary", "sm", "i-upload")}</div></div></div>'
        '<div class="ap-line is-col"><div class="split"><b>Photos en plus</b><span class="t-k">3 sur 12</span></div><div class="ap-gal">'
        + vign("img/bal-musiciens.jpg") + vign("img/bal-galette.jpg") + vign("img/bal.jpg")
        + f'<button class="ap-add" type="button">{ic("i-plus")}<span>Ajouter</span></button></div></div>'
        '<div class="ap-line is-col"><b>Derrière la page</b>'
        + segmente(["Aucune image", "La photo, floutée"], "Aucune image", "Derrière la page", "is-m") + "</div>",
    )
    auto = lambda a, b: f'<i class="sw-in is-auto" style="--a: {a}; --b: {b}"></i>'
    couleurs = (
        f'<div class="at-opts">{presets}</div>'
        f'<div class="three"><div class="field is-m"><label for="ap-cf{suffixe}">Fond</label><span class="affix is-m">{auto("#ffffff", "#121216")}<input id="ap-cf{suffixe}" type="text" value="Automatique" /></span></div>'
        f'<div class="field is-m"><label for="ap-cb{suffixe}">Boutons</label><span class="affix is-m">{auto("#121216", "#f4f4f6")}<input id="ap-cb{suffixe}" type="text" value="Automatique" /></span></div>'
        f'<div class="field is-m"><label for="ap-ce{suffixe}">En-tête</label><span class="affix is-m"><i class="sw-in" style="background: #1e6bff"></i><input id="ap-ce{suffixe}" type="text" value="#1E6BFF" /></span></div></div>'
        '<p class="t-k">Automatique : blanc de jour, encre de nuit, selon l’appareil de l’acheteur. Les autres styles gardent leurs couleurs '
        "de jour comme de nuit. Contraste du texte : 4,5 pour 1 au moins.</p>"
    )
    compteur = f"{len(bouton)} sur 24"
    gauche = (
        '<form class="set-form" action="#">'
        + (sec("Logo et nom", "Sur la page de l’organisation, sur chaque page de vente, dans les e-mails et sur les billets.",
               '<div class="ap-line"><div class="ap-media is-logo">' + marque_orga("NM", "4rem") + '</div><div><b>Logo</b><span class="t-k">PNG, JPEG, WebP ou SVG, 2 Mo au plus</span>'
               + actions + '</div></div>'
               + '<div class="field is-m ap-nom"><label for="ap-nom">Nom affiché</label><input id="ap-nom" type="text" value="Les Nuits Mosanes" /></div>') if orga else "")
        + sec("Disposition", "Celle de chaque nouvel événement, en haut de sa page." if orga else "La place de l’image et du titre, en haut de la page.",
              f'<div class="dv-grid" role="radiogroup" aria-label="Disposition">{dispo}</div>', herite)
        + ("" if orga else images)
        + sec("Police", "Pour les titres et pour le texte. La vôtre, si vous en avez une.",
              f'<div class="two"><div class="field is-m"><label for="ap-pt{suffixe}">Titres</label><span class="select"><select id="ap-pt{suffixe}" class="input is-m"><option>Stack Sans (Evoly)</option></select></span></div>'
              f'<div class="field is-m"><label for="ap-pb{suffixe}">Texte</label><span class="select"><select id="ap-pb{suffixe}" class="input is-m"><option>Stack Sans (Evoly)</option></select></span></div></div>'
              f'<div class="cluster ap-import" style="--gap: 0.5rem 0.75rem">{btn("Importer une police", "secondary", "sm", "i-upload")}<span class="t-k">WOFF2, OTF ou TTF, que vous avez le droit d’utiliser sur le web.</span></div>',
              herite)
        + sec("Couleurs", "Un style prêt, ou vos couleurs. Le texte s’adapte pour rester lisible.", couleurs, herite)
        + sec("Formes", "Les coins des images et des boutons.",
              segmente(["Carré", "Léger", "Moyen", "Arrondi"], "Arrondi", "Coins", "is-m"), herite)
        + sec("Sections", "L’ordre et ce que la page montre, sous les billets. Glissez une rangée, ou utilisez ses flèches.",
              f'<ul class="rows ap-sec">{sections}</ul>', herite)
        + sec("Bouton d’achat", "Son texte, si « Continuer » ne vous convient pas.",
              f'<div class="field is-m"><label for="ap-bt{suffixe}" class="sr">Texte du bouton d’achat</label>'
              f'<input id="ap-bt{suffixe}" class="input is-m" type="text" placeholder="Continuer" value="{bouton}" maxlength="24" aria-describedby="ap-bt-h{suffixe}" />'
              f'<p class="field-help" id="ap-bt-h{suffixe}"><span>24 signes au plus.</span><span class="num">{compteur}</span></p></div>',
              "" if orga else f'<p class="ap-herite">{etat("Modifié pour cet événement")}</p><button class="link small ap-reset" type="button">Revenir à la marque</button>')
        + "</form>"
    )
    note = "Aperçu de vos changements, pas encore en ligne." if not orga else "Aperçu en direct."
    apercu = (
        '<div class="stack ap-prev" data-vues style="--gap: 0.75rem">'
        + segmente(["Page", "E-mail", "Billet", "Wallet"], "Page", "Aperçu", "")
        + f'<div class="pz ap-box" {attrs(DEFAUT)}>{vues(0.8, 0.743, 0.9, bouton=bouton or None)}</div>'
        + f'<p class="t-k">{note} {lien("Ouvrir la page en ligne")}</p></div>'
    )
    entete = (
        tete("Marque", onglets_=onglets(["Apparence", "Page de l’organisation", "E-mails", "Adresse et domaines"], "Apparence", "Marque"))
        if orga else tete_ev("Apparence")
    )
    barre = (
        ""
        if orga else
        '<div class="savebar app-save"><p><i class="dot" style="--c: var(--warning)" aria-hidden="true"></i>Modifications non enregistrées</p>'
        f'<div class="cluster">{btn("Annuler", "secondary", "md")}{btn("Enregistrer", "primary", "md")}</div></div>'
    )
    main = entete + f'<div class="app-content brand-grid ap-grid">{gauche}{apercu}</div>' + barre
    if orga:
        return appli("marque", main, k="La marque : les réglages de tous vos événements et de votre page, ici ceux d’Evoly")
    return appli("evenements", main, k="Apparence de l’événement : la page d’Evoly, un seul changement à enregistrer (le texte du bouton)")


# ---------- La même chose au téléphone ----------
def tel_apparence():
    haut, bas = nav_tel("evenements")
    rangs = [
        ("Disposition", "En-tête de couleur", None, True),
        ("Images", "Une photo et 3 en plus", None, False),
        ("Police", "Stack Sans (Evoly)", None, True),
        ("Couleurs", "Evoly", ["#ffffff", "#121216"], True),
        ("Formes", "Arrondi", None, True),
        ("Sections", "4 sur 5", None, True),
        ("Bouton d’achat", "Réserver", None, "Modifié"),
    ]
    li = "".join(
        f'<li><div><b>{nom}</b>'
        + (f'<span class="t-k tel-val">{pastilles(*sw)}{val}</span>' if sw else f'<span class="t-k">{val}</span>')
        + "</div>"
        + (etat(marque if isinstance(marque, str) else "Comme la marque") if marque else "")
        + f'{ic("i-fwd", "ic ic-m chev")}</li>'
        for nom, val, sw, marque in rangs
    )
    corps = (
        barre_etat() + haut
        + f'<div class="m-appbar is-title">{btn_ic("i-back", "Retour", "ghost", "")}<p class="h-block">Apparence</p>{btn("Voir la page", "secondary", "sm", "i-open")}</div>'
        + '<div class="m-body stack" data-vues style="--gap: 1rem; padding-top: 0.5rem">'
        + f'<div class="pz tel-prev" {attrs(DEFAUT)}>{vues(0.5, 0.42, 0.52, status=False)}</div>'
        + segmente(["Page", "E-mail", "Billet", "Wallet"], "Page", "Aperçu", "is-m")
        + f'<ul class="rows tel-set">{li}</ul></div>'
        + bas
    )
    return cadre(corps, 390, 844, "Au téléphone, l’aperçu en haut", cls="phone")


TEL_POLICES = [
    ("evoly", "Stack Sans", "La police d’Evoly", True),
    ("young", "Young Serif", "À empattements, chaleureuse", False),
    ("shoulders", "Big Shoulders", "Étroite, pour les affiches", False),
    ("gloock", "Gloock", "Contrastée, pour un gala", False),
    ("park", "National Park", "Lettres de panneau, pour le plein air", False),
    ("crimson", "Crimson Pro", "Classique, faite pour être lue", False),
]


def tel_police():
    """La feuille laisse voir l'aperçu : le choix s'y voit tout de suite. Ici, on essaie Big Shoulders."""
    haut, bas = nav_tel("evenements")
    li = "".join(
        f'<li><label class="choice"><input class="radio" type="radio" name="tp"{" checked" if v == "shoulders" else ""} />'
        f'<span><b class="tp-name" data-f="{v}">{nom}</b><small>{detail}</small></span></label></li>'
        for v, nom, detail, _ in TEL_POLICES
    )
    essai = {**DEFAUT, "police": "shoulders"}
    corps = (
        barre_etat() + haut
        + f'<div class="m-appbar is-title">{btn_ic("i-back", "Retour", "ghost", "")}<p class="h-block">Apparence</p></div>'
        + f'<div class="m-body" style="padding-top: 0.5rem"><div class="pz tel-prev is-court" {attrs(essai)}>{vues(0.5, 0.42, 0.52, status=False)}</div></div>'
        + '<div class="tel-sheet is-half" role="dialog" aria-label="Police des titres"><div class="sheet-head"><span class="grab" aria-hidden="true"></span>'
        + f'<div class="split"><p class="h-block">Police des titres</p>{btn_ic("i-close", "Fermer", "ghost", "")}</div></div>'
        + f'<div class="sheet-body"><ul class="rows tp-list">{li}</ul>'
        + f'{btn("Importer une police", "secondary", "md", "i-upload")}</div></div>'
        + bas
    )
    return cadre(corps, 390, 844, "Choisir une police : l’aperçu reste visible", cls="phone")


# ---------- Quatre organisateurs, quatre pages ----------
EXEMPLES = [
    ("bal", {"dispo": "affiche", "police": "young", "couleurs": "cobalt", "formes": "moyen", "fond": "aucun", "galerie": "oui"}, "Affiche, Young Serif, cobalt"),
    ("nuit", {"dispo": "plein", "police": "shoulders", "couleurs": "jaune", "formes": "carre", "fond": "aucun", "galerie": "non"}, "Plein écran, Big Shoulders, jaune"),
    ("gala", {"dispo": "sans", "police": "gloock", "couleurs": "vin", "formes": "leger", "fond": "aucun", "galerie": "non"}, "En-tête de couleur, Gloock, lie-de-vin"),
    ("quartier", {"dispo": "banniere", "police": "park", "couleurs": "ciel", "formes": "arrondi", "fond": "aucun", "galerie": "non"}, "Bannière, National Park, ciel"),
]


def exemple(ev, r, k):
    e = EVS[ev]
    return cadre(f'<div class="pz" {attrs(r)} style="height: 100%">{page_vente(ev, bouton=e["bouton"])}</div>', 390, 844, k, cls="phone", theme=False)


def galerie():
    return [exemple(ev, r, k) for ev, r, k in EXEMPLES]


def ordi_exemple():
    r = EXEMPLES[0][1]
    return cadre(f'<div class="pz" {attrs(r)}>{page_vente_ordi("bal", bouton=EVS["bal"]["bouton"])}</div>', 1280, None, "Sur ordinateur : l’affiche à gauche, les billets à droite", cls="window", theme=False)


def ou_va():
    items = [
        ("La page de vente et la page de l’organisation", "Tous les réglages : disposition, images, police, couleurs, formes, sections, bouton."),
        ("Les e-mails aux acheteurs", "L’image en bandeau (l’affiche en vignette), les couleurs du bouton, la police des titres. Gmail et Outlook ne chargent pas les polices : ils prennent une police proche."),
        ("Le billet PDF", "Le billet validé, avec la photo de l’événement en haut (ou sa couleur), la police de son nom et la marque."),
        ("Apple Wallet et Google Wallet", "La couleur et la marque ; sur l’iPhone, la photo en fond, floutée par l’iPhone, la grande date gardant sa place. Apple et Google imposent leur police."),
        ("Ce qui ne bouge jamais", "Le texte reste lisible (contraste vérifié à chaque réglage), le code QR reste noir sur blanc, le paiement et les mentions légales restent ceux d’Evoly."),
    ]
    li = "".join(f'<li class="change"><span class="change-n">{i}</span><div><h3>{t}</h3><p>{p}</p></div><p class="change-src"></p></li>' for i, (t, p) in enumerate(items, 1))
    return f'<ol class="changes ou-va">{li}</ol>'


PERSO_CSS = r"""
/* ===== La personnalisation (page de vente, page de l'organisation, e-mail, billet, pass) ===== */
/* Polices des exemples : licence SIL Open Font License, fichiers dans polices/ (voir LICENCES.md) */
@font-face { font-family: "Young Serif"; src: url("polices/YoungSerif-Regular.ttf") format("truetype"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Big Shoulders"; src: url("polices/BigShoulders-Bold.ttf") format("truetype"); font-weight: 700; font-display: swap; }
@font-face { font-family: "Gloock"; src: url("polices/Gloock-Regular.ttf") format("truetype"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Crimson Pro"; src: url("polices/CrimsonPro-Regular.ttf") format("truetype"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Crimson Pro"; src: url("polices/CrimsonPro-Bold.ttf") format("truetype"); font-weight: 700; font-display: swap; }
@font-face { font-family: "National Park"; src: url("polices/NationalPark-Bold.ttf") format("truetype"); font-weight: 700; font-display: swap; }

/* Les réglages, en variables. Sans réglage : ceux d'Evoly, qui suivent le thème de l'appareil */
.pz { --p-ft: var(--font-display); --p-fb: var(--font-text); --p-mark: var(--org-c); --p-mark-on: var(--org-on); }
.pz[data-couleurs="nuit"] { --p-bg: #121216; --p-surface: #1b1b20; --p-surface-2: #242429; --p-line: rgba(255, 255, 255, 0.1); --p-line-strong: rgba(255, 255, 255, 0.2);
  --p-ink: #f4f4f6; --p-soft: #a6a6b0; --p-mute: #85858f; --p-btn: #f4f4f6; --p-btn-on: #121216; --p-scheme: dark; }
.pz[data-couleurs="cobalt"] { --p-bg: #ffffff; --p-surface: #f5f5f7; --p-surface-2: #ececf0; --p-line: #e4e4e9; --p-line-strong: #d0d0d7; --p-ink: #121216; --p-soft: #55555f; --p-mute: #85858f;
  --p-btn: #0056bc; --p-btn-on: #ffffff; --p-mark: #0056bc; --p-mark-on: #ffffff; }
.pz[data-couleurs="jaune"] { --p-bg: #fce260; --p-surface: #eed04c; --p-surface-2: #e3c43c; --p-line: rgba(18, 18, 22, 0.16); --p-line-strong: rgba(18, 18, 22, 0.32); --p-ink: #121216; --p-soft: #504727; --p-mute: #5f5530;
  --p-btn: #121216; --p-btn-on: #fce260; --p-mark: #121216; --p-mark-on: #fce260; }
.pz[data-couleurs="vin"] { --p-bg: #ffffff; --p-surface: #f5f5f7; --p-surface-2: #ececf0; --p-line: #e4e4e9; --p-line-strong: #d0d0d7; --p-ink: #121216; --p-soft: #55555f; --p-mute: #85858f;
  --p-btn: #7d1e3a; --p-btn-on: #ffffff; --p-mark: #7d1e3a; --p-mark-on: #ffffff; }
.pz[data-couleurs="ciel"] { --p-bg: #ddf2ff; --p-surface: #ffffff; --p-surface-2: #eef8ff; --p-line: #bcd3e4; --p-line-strong: #98b6cc; --p-ink: #121216; --p-soft: #485765; --p-mute: #55636f;
  --p-btn: #121216; --p-btn-on: #ffffff; --p-mark: #121216; --p-mark-on: #ddf2ff; }
/* Les formes : les coins des images (--p-r) et des boutons (--p-rb) ; « Arrondi » garde ceux de la planche */
.pz[data-formes="carre"] { --p-rb: 0; --p-r: 0; }
.pz[data-formes="leger"] { --p-rb: 0.375rem; --p-r: 0.25rem; }
.pz[data-formes="moyen"] { --p-rb: 0.75rem; --p-r: 0.5rem; }
/* Un style prêt remplace les jetons de la planche dans la page ; Evoly les laisse suivre le thème */
.pz:not([data-couleurs="evoly"]) :is(.pv, .po) { --bg: var(--p-bg); --surface: var(--p-surface); --surface-2: var(--p-surface-2); --line: var(--p-line); --line-strong: var(--p-line-strong);
  --ink: var(--p-ink); --ink-hover: var(--p-ink); --ink-soft: var(--p-soft); --ink-mute: var(--p-mute); --state-bg: var(--p-surface); --btn-glint: none; color-scheme: var(--p-scheme, light); }
/* La teinte de l'événement (billets.py : --tg, --tf, --tt) colore l'en-tête, le bandeau de l'e-mail, le billet et le pass */
.pz :is(.pv, .po) { --org: var(--tg); --org-from: var(--tf); --org-to: var(--tt); }
.pz:not([data-couleurs="evoly"]) :is(.pv, .po) .btn-primary { background: var(--p-btn); color: var(--p-btn-on); }
.pz :is(.pv, .po) .btn { border-radius: var(--p-rb, var(--r-pill)); }
/* Les polices : celle des titres, et celle du texte quand elle change */
.pz[data-police="young"] { --p-ft: "Young Serif", Georgia, serif; --p-tw: 400; --p-tls: -0.01em; }
.pz[data-police="shoulders"] { --p-ft: "Big Shoulders", "Arial Narrow", sans-serif; --p-tw: 700; --p-tls: 0; }
.pz[data-police="gloock"] { --p-ft: "Gloock", Georgia, serif; --p-fb: "Crimson Pro", Georgia, serif; --p-tw: 400; --p-tls: 0; }
.pz[data-police="park"] { --p-ft: "National Park", "Stack Sans Headline", sans-serif; --p-tw: 700; --p-tls: -0.01em; }
.pz:not([data-police="evoly"]) :is(.pv, .po) { --font-display: var(--p-ft); --font-text: var(--p-fb); }
.pz:not([data-police="evoly"]) :is(.pv, .po) :is(.cover-t, .h-screen, .h-block, .pub-hero .t) { font-weight: var(--p-tw); letter-spacing: var(--p-tls); }
.pz[data-police="shoulders"] :is(.pv, .po) .cover-t { --ctr: 3.5rem; --ct0: 56px; line-height: 1; }
.pz[data-police="shoulders"] :is(.pv, .po) .h-screen { font-size: 2.25rem; line-height: 1; }
.pz[data-police="shoulders"] :is(.pv, .po) .h-block { font-size: 1.375rem; line-height: 1.1; }
.pz[data-police="shoulders"] .pvd .pub-hero .t { font-size: 5.5rem; line-height: 1; }
/* Un accent de capitale en tête de ligne (« Miss / Étudiante ») garde de l'air sous la ligne du dessus */
.pz:is([data-police="young"], [data-police="gloock"], [data-police="park"]) :is(.pv .cover-t, .po .cover-t, .pvd .pub-hero .t) { line-height: 1.04; }
.pz[data-police="gloock"] :is(.pv, .po) { font-size: 1.125rem; }
.pz[data-police="gloock"] :is(.pv, .po) .t-k { font-size: 1rem; }
/* Crimson Pro n'a que le 400 et le 700 : le gras du texte passe en 700, jamais en gras simulé */
.pz[data-police="gloock"] :is(.pv, .po) :is(b, .btn) { font-weight: 700; }
.aa[data-f="young"], .tp-name[data-f="young"] { font-family: "Young Serif", serif; font-weight: 400; }
.aa[data-f="shoulders"], .tp-name[data-f="shoulders"] { font-family: "Big Shoulders", sans-serif; font-weight: 700; }
.aa[data-f="gloock"], .tp-name[data-f="gloock"] { font-family: "Gloock", serif; font-weight: 400; }
.aa[data-f="park"], .tp-name[data-f="park"] { font-family: "National Park", sans-serif; font-weight: 700; }
.aa[data-f="crimson"], .tp-name[data-f="crimson"] { font-family: "Crimson Pro", serif; font-weight: 400; }
.aa[data-f="evoly"], .tp-name[data-f="evoly"] { font-family: var(--font-display); font-weight: 500; }

/* ---------- La page de vente : la planche, dans un conteneur qui prend les réglages ---------- */
.pv { position: relative; display: flex; flex-direction: column; height: 100%; overflow: hidden; background: var(--bg); color: var(--ink); font-family: var(--font-text); }
.pv-fond { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
.pv-scroll { position: relative; z-index: 1; flex: 1; min-height: 0; overflow: hidden; }
.pv > .buybar { position: relative; z-index: 2; flex: none; padding-bottom: calc(var(--s-4) + 1.25rem); }
.pv .rows.buy > li { min-height: 4rem; }
.pv-titre, .pv-aff, .pv-gal-b { display: none; }
/* Le lieu mène à la section « Lieu », plus bas */
.pv-lieu { color: inherit; text-decoration: none; }
.pv-lieu span { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.28em; text-decoration-color: var(--line-strong); }
/* Les liens seuls sur leur ligne ont une cible de 24 px de haut au moins */
.pv .rows.buy > li > div > a.pv-wait, .facts .link { display: inline-flex; align-items: center; justify-self: start; align-self: flex-start; width: auto; min-height: 1.5rem; }
/* L'en-tête grandit avec un titre long au lieu de le couper ; sous 360 px de large (en px : la marche ne dépend pas de
   la taille du texte), le titre de l'en-tête d'un cran plus petit ; celui du prochain événement garde sa taille */
.pv { container-type: inline-size; }
.pv .cover { height: auto; min-height: 15rem; }
@container (max-width: 360px) { :is(.pv, .po) .pv-scroll > .cover .cover-t { --ctr: 2.625rem; --ct0: 42px; } .pz[data-police="shoulders"] :is(.pv, .po) .pv-scroll > .cover .cover-t { --ctr: 3rem; --ct0: 48px; } }
/* Le total garde sa place ; un texte de bouton long passe à la ligne */
.pv > .buybar > p { flex: 1 1 auto; min-width: 7.5rem; }
.pv > .buybar .btn { flex: none; max-width: calc(100% - 8.5rem); white-space: normal; text-align: center; }
.pv-poster { container-type: inline-size; margin: var(--s-2) 1.25rem 0; aspect-ratio: 4 / 5; overflow: hidden; border-radius: var(--p-r, var(--r-lg)); corner-shape: var(--corner); }
.pv-gal { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s-2); }
.pv-gal i { position: relative; aspect-ratio: 1; overflow: hidden; border-radius: var(--p-r, var(--r-md)); corner-shape: var(--corner); background: center / cover; }
.pv-gal i.more b { position: absolute; inset: 0; display: grid; place-items: center; background: rgb(18 18 22 / 0.62); color: #ffffff; font-style: normal; font-weight: 500; }
.pv-gal.is-big { grid-template-columns: repeat(2, minmax(0, 1fr)); }
/* Apparence : la carte « Affiche » sans affiche, et le retour à la marque, une cible de 24 px */
.dv-card.is-off { cursor: default; }
.dv-card.is-off svg { opacity: 0.45; }
.dv-card .dv-note { text-align: center; }
.ap-reset { display: inline-flex; align-items: center; min-height: 1.5rem; margin-top: var(--s-2); }
.pv-gal.is-big i:first-child { grid-column: 1 / -1; aspect-ratio: 16 / 10; }
.pz[data-galerie="oui"] .pv-gal-b { display: flex; }
.pv-txt { margin: 0; }
.pv-place { margin: 0; } .pv-place b { display: block; font-weight: 500; }
.pv .pub-foot.is-m { margin-top: var(--s-6); }
.pv-box { width: 390px; height: 844px; border-radius: 2.25rem; overflow: hidden; box-shadow: 0 0 0 1px var(--line), var(--shadow-window); }

/* Les dispositions : la place de l'image en haut de la page (la couverture de la page, pas la carte de la page de l'organisation) */
.cover-txt { display: contents; }
/* Bannière et Plein écran : comme dans Safari, la photo commence sous la barre d'état, posée sur le fond de la page (l'heure reste lisible sur toute photo) */
.pz:is([data-dispo="banniere"], [data-dispo="plein"]) .pv-scroll > .cover { background: linear-gradient(var(--bg), var(--bg)) top / 100% 44px no-repeat, var(--p-img) center / cover; }
.pz:is([data-dispo="banniere"], [data-dispo="plein"]) .pv-scroll > .cover > .status { color: var(--ink); }
.pz[data-dispo="banniere"] .pv-scroll > .cover > .cover-txt { visibility: hidden; }
/* La bannière est une image : 240 px de haut (barre d'état comprise) à toutes les tailles de texte, comme l'en-tête au
   texte normal ; le titre, dessous, reste au-dessus de la barre d'achat quand le texte grandit */
.pz[data-dispo="banniere"] .pv-scroll > .cover { height: 240px; min-height: 0; overflow: hidden; }
/* Plein écran : l'en-tête fait 27 rem, jamais plus que la partie visible de la page (au texte agrandi, le titre reste
   au-dessus de la barre d'achat). Le voile suit le bloc du titre, quel que soit son nombre de lignes. Il commence
   48 px au-dessus de la première ligne et atteint 50 % de noir 16 px plus bas, avant les accents des capitales (titre
   blanc à 3,95:1 au moins sur une photo blanche, accents compris), puis 70 % sous l'organisateur */
.pz[data-dispo="plein"] .pv-scroll > .cover { min-height: min(27rem, 100%); }
.pz[data-dispo="plein"] .pv-scroll > .cover .cover-t { --ctc: 12; }
.pz[data-dispo="plein"] :is(.pv-scroll, .next-big) > .cover > .cover-txt { display: flow-root; margin-top: auto; padding-top: 3rem;
  background: linear-gradient(rgb(0 0 0 / 0), rgb(0 0 0 / 0.5) 2rem, rgb(0 0 0 / 0.7) calc(100% - 3.5rem), rgb(0 0 0 / 0.72)); }
.pz[data-dispo="affiche"] .pv-scroll > .cover { display: none; }
.pz[data-dispo="affiche"] .pv-aff { display: block; }
.pv-poster > .aff { --u: calc(100cqi / 21.875); }
.pz:is([data-dispo="banniere"], [data-dispo="affiche"]) .pv-titre { display: flex; }
.pz[data-fond="photo"] .pv-fond { inset: -2rem; background: var(--p-img) center / cover; filter: blur(24px) saturate(1.1); }
.pz[data-fond="photo"] .pv-fond::after { content: ""; position: absolute; inset: 0; background: var(--bg); opacity: 0.86; }
.pz[data-fond="photo"] .pv > .buybar { background: color-mix(in srgb, var(--bg) 92%, transparent); }


/* ---------- La page de l'organisation ---------- */
/* La carte du prochain événement : sa couleur (En-tête de couleur), sinon la photo ; son titre n'y est écrit qu'en Plein
   écran, sous le voile du titre (en Bannière et en Affiche, le titre est sous la carte) */
.pz:not([data-dispo="sans"]) .po .next-big > .cover { background: var(--p-img) center / cover; }
.pz:is([data-dispo="banniere"], [data-dispo="affiche"]) .po .next-big > .cover > .cover-txt { visibility: hidden; }
.pz[data-police="shoulders"] .po .next-big .cover-t { --ctr: 2.75rem; --ct0: 44px; }
.po .card-ev .mini { background: radial-gradient(120% 90% at 85% 10%, var(--org) 0%, transparent 60%), linear-gradient(160deg, var(--org-from), var(--org-to)); }
.pz .org-mark { color: var(--p-mark-on); }
/* Un nom d'organisation long tient sur une ligne dans la barre du haut */
.pub-top .who { min-width: 0; }
.pub-top .who > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ---------- La page de vente sur ordinateur ---------- */
.pvd { height: auto; }
.pvd :is(.pub-top, .pub-hero, .pub-grid, .pub-foot) { position: relative; z-index: 1; }
.pvd-aff, .pvd-titre { display: none; }
.pz[data-dispo="banniere"] .pvd .pub-hero { min-height: 22rem; box-sizing: border-box; background: var(--p-img) center / cover; }
.pz[data-dispo="banniere"] .pvd .pub-hero > * { visibility: hidden; }
.pz[data-dispo="plein"] .pvd .pub-hero { display: flex; flex-direction: column; justify-content: flex-end; min-height: min(32rem, 100svh - 4rem); box-sizing: border-box; padding: 0;
  background: var(--p-img) center / cover; }
/* Le voile suit le titre, comme au téléphone */
.pz[data-dispo="plein"] .pvd .pub-hero > .cover-txt { display: flow-root; padding: 3rem var(--s-7) var(--s-8);
  background: linear-gradient(rgb(0 0 0 / 0), rgb(0 0 0 / 0.5) 2rem, rgb(0 0 0 / 0.6)); }
.pz[data-dispo="affiche"] .pvd .pub-hero { display: none; }
/* L'en-tête de la colonne : l'affiche, puis le titre, la date et le lieu. Sans affiche, ses deux enveloppes ne dessinent
   rien : le titre et les faits suivent la colonne, comme avant */
.pvd-tete, .pvd-info { display: contents; }
/* « Affiche » : le titre, la date et le lieu à droite de l'affiche, depuis son haut, pour qu'aucun vide ne reste à côté
   d'elle et que « À propos » remonte. L'affiche prend de 15 à 20 rem, le texte au moins 12 rem ; quand la place manque
   pour les deux (texte agrandi vers 130 %), le texte passe sous l'affiche */
.pz[data-dispo="affiche"] .pvd-tete { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--s-6); }
.pz[data-dispo="affiche"] .pvd-aff { display: block; container-type: inline-size; flex: 1 1 15rem; max-width: 20rem; aspect-ratio: 4 / 5; overflow: hidden; border-radius: var(--p-r, var(--r-lg)); corner-shape: var(--corner); }
/* L'affiche est une image : elle se réduit avec sa boîte, comme au téléphone (à 20 rem au texte normal, son unité vaut
   16 px, comme avant) */
.pvd-aff > .aff { --u: calc(100cqi / 20); }
.pz[data-dispo="affiche"] .pvd-info { display: flex; flex-direction: column; flex: 1 1 12rem; min-width: 0; gap: var(--s-6); }
.pz[data-dispo="affiche"] .pvd-info .facts { grid-template-columns: minmax(0, 1fr); gap: var(--s-5); }
.pz:is([data-dispo="banniere"], [data-dispo="affiche"]) .pvd-titre { display: flex; }
/* Un titre d'un seul mot long (néerlandais, allemand) dans la colonne étroite : coupé, comme au téléphone */
.pvd-titre > .h-screen { min-width: 0; overflow-wrap: break-word; hyphens: auto; hyphenate-limit-chars: 8 4 4; }
.pvd .pv-txt { max-width: 36rem; }
.pvd .pv-gal { grid-template-columns: repeat(4, minmax(0, 8rem)); }
.pvd .buy-col .total > span b { display: block; font-weight: 500; }
.pvd .buy-col .total > b { font-size: 1.125rem; font-weight: 600; }
/* Grand écran : le contenu garde la largeur d'un écran de 1280 px (74 rem), les fonds vont jusqu'aux bords */
@container (min-width: 56.0625rem) {
  .pvd :is(.pub-top, .pub-grid, .pub-foot),
  .pz:not([data-dispo="plein"]) .pvd .pub-hero,
  .pz[data-dispo="plein"] .pvd .pub-hero > .cover-txt { padding-inline: max(var(--s-7), (100% - 74rem) / 2); }
}
/* Étroite (fenêtre réduite, zoom à 200 %) : une colonne, comme au téléphone ; les billets juste après la date et le lieu */
@container (max-width: 56rem) {
  .pvd .pub-top { padding: 0 1.25rem; }
  .pvd .pub-hero { padding: var(--s-8) 1.25rem var(--s-6); }
  .pvd .pub-hero .t { font-size: 3rem; }
  .pz[data-police="shoulders"] .pvd .pub-hero .t { font-size: 3.5rem; }
  .pz[data-dispo="plein"] .pvd .pub-hero > .cover-txt { padding: 3rem 1.25rem var(--s-6); }
  .pvd .pub-grid { display: flex; flex-direction: column; gap: var(--s-6); padding: var(--s-6) 1.25rem var(--s-7); }
  .pvd .pvd-main { display: contents; }
  .pvd .pvd-main > * { order: 3; }
  .pvd :is(.pvd-tete, .pvd-titre, .facts) { order: 1; }
  .pvd .buy-col { order: 2; }
  .pvd .facts { grid-template-columns: minmax(0, 1fr); gap: var(--s-4); }
  .pvd .pv-gal { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .pvd .pub-foot { flex-direction: column; padding: var(--s-6) 1.25rem; }
}

/* ---------- Les affiches inventées des exemples (des images : leurs polices ne suivent pas les réglages) ---------- */
/* L'affiche est une image envoyée par l'organisateur : ses mesures suivent sa propre unité (--u, 16 px), jamais la
   taille du texte ; au téléphone, elle se réduit avec sa boîte, comme une image (voir .pv-poster) */
.aff { --u: 16px; position: relative; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; padding: calc(1.75 * var(--u)) calc(1.5 * var(--u)) calc(1.5 * var(--u)); overflow: hidden; font-family: var(--font-text); }
.aff p { position: relative; margin: 0; }
.aff-k { font-size: calc(0.875 * var(--u)); font-weight: 500; }
.aff-t { margin-top: auto !important; text-wrap: balance; }
.aff-l { margin-top: calc(0.75 * var(--u)) !important; font-size: calc(1 * var(--u)); line-height: 1.3; }
.aff-d { display: grid; gap: calc(0.125 * var(--u)); margin-top: calc(1.25 * var(--u)) !important; padding-top: calc(0.875 * var(--u)); border-top: 2px solid currentColor; font-size: calc(0.875 * var(--u)); }
.aff-d b { font-weight: 600; }
.aff-bal { background: #0056bc; color: #ffffff; }
.aff-bal .aff-t { font-family: "Young Serif", serif; font-size: calc(3.5 * var(--u)); line-height: 0.98; letter-spacing: -0.01em; }
.aff-couronne { position: absolute; top: calc(4.25 * var(--u)); right: calc(1.5 * var(--u)); width: calc(7 * var(--u)); }
.aff-nuit { background: #fce260; color: #121216; }
.aff-nuit .aff-t { font-family: "Big Shoulders", sans-serif; font-weight: 700; font-size: calc(5.25 * var(--u)); line-height: 0.86; }
.aff-onde { position: relative; order: 3; width: 100%; margin-top: calc(1 * var(--u)); }
.aff-nuit .aff-l { order: 4; } .aff-nuit .aff-d { order: 5; }
.aff-gala { background: #7d1e3a; color: #ffffff; text-align: center; align-items: center; }
.aff-gala .aff-t { font-family: "Gloock", serif; font-size: calc(3.6 * var(--u)); line-height: 1; }
.aff-gala .aff-l, .aff-gala .aff-d { font-family: "Crimson Pro", serif; font-size: calc(1.0625 * var(--u)); }
.aff-gala .aff-d { justify-items: center; align-self: stretch; }
.aff-filet { position: absolute; inset: calc(0.875 * var(--u)); border: 1px solid rgb(255 255 255 / 0.55); }
.aff-quartier { background: #ddf2ff; color: #121216; padding-top: calc(3.25 * var(--u)); }
.aff-quartier .aff-t { font-family: "National Park", sans-serif; font-weight: 700; font-size: calc(3.4 * var(--u)); line-height: 0.98; }
.aff-fanions { position: absolute; top: calc(0.75 * var(--u)); left: 0; width: 100%; }

/* ---------- L'e-mail de commande ---------- */
.em { display: flex; flex-direction: column; height: 100%; background: #ffffff; color: #121216; font-family: var(--font-text); }
.em > .status { color: #121216; }
.em-app { padding: 0 1.25rem 0.75rem; border-bottom: 1px solid #e4e4e9; }
.em-subj { margin: 0.25rem 0 0.75rem; font-family: var(--font-display); font-size: 1.25rem; font-weight: 500; line-height: 1.2; }
.em-from { display: flex; align-items: center; gap: 0.75rem; font-size: 0.8125rem; }
.em-from > div { flex: 1; min-width: 0; } .em-from b { display: block; font-weight: 600; } .em-from span { color: #55555f; }
.em-pj { display: flex; gap: 0.5rem; margin-top: 0.75rem; }
.em-pj span { padding: 0.25rem 0.5rem; border-radius: 0.5rem; background: #f5f5f7; font-size: 0.75rem; font-weight: 500; }
.em-body { flex: 1; min-height: 0; overflow: hidden; display: grid; align-content: start; gap: 1rem; padding: 1rem 1.25rem; font-size: 0.9375rem; line-height: 1.45; }
.em-body > p { margin: 0; }
.em-org { display: flex; align-items: center; gap: 0.75rem; font-weight: 500; }
.em-ban { display: flex; align-items: flex-end; height: 8rem; border-radius: var(--p-r, 0.75rem); background: var(--p-img) center / cover; }
.em-ban p { display: none; margin: 0; padding: 1rem; color: #fff; font-family: var(--p-ft); font-weight: var(--p-tw, 500); font-size: 1.5rem; line-height: 1; letter-spacing: var(--p-tls, -0.02em); }
.pz[data-dispo="sans"] .em-ban { background: radial-gradient(120% 90% at 85% 10%, var(--tg) 0%, transparent 60%), linear-gradient(160deg, var(--tf), var(--tt)); }
.pz[data-dispo="sans"] .em-ban p { display: block; }
.pz[data-dispo="affiche"] .em-ban { display: none; }
.em-t { margin: 0; font-family: var(--p-ft); font-weight: var(--p-tw, 500); font-size: 1.5rem; line-height: 1.1; letter-spacing: var(--p-tls, -0.02em); }
.pz[data-police="shoulders"] :is(.em-t, .em-ban p, .tkp-t) { font-size: 2rem; line-height: 0.95; }
.em-btn { justify-self: start; display: inline-flex; align-items: center; min-height: 2.625rem; padding: 0 1.25rem; border-radius: var(--p-rb, 1.125rem); corner-shape: var(--corner);
  background: var(--p-btn, #121216); color: var(--p-btn-on, #ffffff); font-weight: 500; }
.pz[data-couleurs="nuit"] .em-btn { background: #121216; color: #ffffff; }
.em-ev { display: flex; gap: 0.75rem; align-items: center; padding-top: 1rem; border-top: 1px solid #e4e4e9; font-size: 0.8125rem; }
.em-ev b, .em-ev span { display: block; } .em-ev b { font-weight: 600; } .em-ev div span { color: #55555f; }
.em-poster { display: none !important; flex: none; width: 64px; height: 80px; border-radius: 0.375rem; overflow: hidden; }
.em-poster .aff { width: calc(21 * var(--u)); height: calc(26.25 * var(--u)); zoom: 0.1905; }
.pz[data-dispo="affiche"] .em-poster { display: block !important; }

/* ---------- Le billet PDF et le pass : styles de billets.py ; ici, leur taille dans les aperçus ---------- */
.tk-sheet { width: 420px; height: 594px; overflow: hidden; }
.tk-sheet > .tkv { zoom: 0.52897; }
.frame.is-pass { overflow: visible; background: transparent; border-radius: 0; box-shadow: none;
  filter: drop-shadow(rgb(0 0 0 / 0.16) 0 12px 22px) drop-shadow(rgb(0 0 0 / 0.12) 0 1px 2px); }

.vue:not(.is-on) { display: none; }
.tk-box { width: 420px; height: 594px; overflow: hidden; border-radius: 0.5rem; background: #ffffff; box-shadow: 0 0 0 1px var(--line), var(--shadow-window); }
.wl-box { width: 21.4375rem; height: 29.375rem; filter: drop-shadow(rgb(0 0 0 / 0.16) 0 12px 22px) drop-shadow(rgb(0 0 0 / 0.12) 0 1px 2px); }

/* ---------- L'atelier ---------- */
.atelier { display: grid; gap: var(--s-6); margin-top: var(--s-7); }
.at-ctrl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: var(--s-5) var(--s-6); padding: var(--s-5); border-radius: var(--r-xl); corner-shape: var(--corner); background: var(--surface); }
.at-ctrl fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
.at-ctrl legend { margin-bottom: var(--s-2); padding: 0; font-size: 0.875rem; font-weight: 500; }
.at-opts { display: flex; flex-wrap: wrap; gap: var(--s-2); }
.at-ctrl .chip:not([aria-pressed="true"]) { background: var(--bg); }
.chip .aa { font-size: 1.0625rem; line-height: 1; }
/* Deux pastilles accolées : le fond, puis les boutons, dans un même contour */
.sws { display: inline-flex; flex: none; overflow: hidden; border: 1px solid var(--line-strong); border-radius: var(--r-pill); }
.sw { display: block; width: 0.625rem; height: 0.875rem; }
.at-prev { display: flex; gap: var(--s-5); overflow-x: auto; scroll-snap-type: x mandatory; padding: var(--s-1) var(--s-1) var(--s-3); margin: 0 calc(-1 * var(--s-1)); }
.at-prev > figure { flex: none; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-3); align-content: start; width: max(13rem, calc((100% - 3 * var(--s-5)) / 4)); margin: 0; scroll-snap-align: start; }
.at-prev .fit { margin-top: 0; min-width: 0; }
.at-prev figcaption { font-size: 0.875rem; color: var(--ink-soft); }
.at-prev figcaption b { display: block; color: var(--ink); font-weight: 500; }

/* ---------- L'écran « Apparence » ---------- */
.ap-grid { grid-template-columns: minmax(0, 1fr) 19.5rem; }
.ap-box { width: 19.5rem; }
.ap-prev .segmented { align-self: flex-start; }
/* Au téléphone, le choix de l'aperçu prend la largeur de l'aperçu, en parts égales */
.frame.phone .m-body > .segmented { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; }
/* L'aperçu reste à l'écran pendant qu'on fait défiler les réglages */
.ap-prev { position: sticky; top: var(--s-5); align-self: start; }
/* Repliée, la description reste à 16 px de ses champs */
.set-form .set-sec.with-side { row-gap: var(--s-4); }
.ap-herite { margin-top: var(--s-3) !important; }
.ap-move { display: inline-flex; gap: var(--s-1); }
.ap-move .btn:disabled { opacity: 0.4; }
.dv-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s-3); }
.dv-card { position: relative; display: grid; justify-items: center; align-content: start; gap: var(--s-2); padding: var(--s-3) var(--s-2); border-radius: var(--r-lg); corner-shape: var(--corner);
  box-shadow: inset 0 0 0 1px var(--line-strong); font-size: 0.875rem; font-weight: 500; text-align: center; cursor: pointer; }
.dv-card:has(:checked) { box-shadow: inset 0 0 0 2px var(--ink); }
.dv-card .radio { position: absolute; top: var(--s-2); left: var(--s-2); }
.dv { width: 3.25rem; height: 4.875rem; border-radius: var(--r-sm); color: var(--ink); background: var(--surface); overflow: hidden; }
.ap-line { display: flex; gap: var(--s-4); align-items: flex-start; }
.ap-line + .ap-line { margin-top: var(--s-5); }
.ap-line.is-col { display: grid; gap: var(--s-3); }
.ap-line b { display: block; font-weight: 500; }
.ap-media { flex: none; display: grid; place-items: center; width: 5rem; height: 5rem; border-radius: var(--r-md); corner-shape: var(--corner); overflow: hidden; }
.ap-media.is-poster { height: 6.25rem; }
.ap-media.is-empty { color: var(--ink-soft); box-shadow: inset 0 0 0 1px var(--line-strong); }
.ap-media.is-logo { background: var(--surface); }
.ap-img { display: block; width: 100%; height: 100%; background: center / cover; border-radius: var(--r-md); corner-shape: var(--corner); }
.ap-gal { display: grid; grid-template-columns: repeat(4, 4.5rem); gap: var(--s-2); }
.ap-gal .ap-img { width: 4.5rem; height: 4.5rem; }
.ap-add { display: grid; place-items: center; align-content: center; gap: var(--s-1); width: 4.5rem; height: 4.5rem; border: 0; border-radius: var(--r-md); corner-shape: var(--corner);
  background: var(--surface); color: var(--ink-soft); font: 500 0.75rem/1 var(--font-text); }
.ap-nom { margin-top: var(--s-4); }
.ap-import { margin-top: var(--s-4); }
.ap-sec > li { gap: var(--s-3) !important; }
.ap-sec .drag { display: inline-grid; color: var(--ink-mute); cursor: grab; }
.sw-in { flex: none; width: 1.25rem; height: 1.25rem; margin-left: var(--s-3); border-radius: var(--r-sm); box-shadow: inset 0 0 0 1px var(--line-strong); }
.sw-in.is-auto { background: linear-gradient(135deg, var(--a) 50%, var(--b) 50%); }
.set-fields .segmented + .segmented { margin-top: var(--s-3); }
.set-fields > .segmented { justify-self: start; }
.set-fields > .at-opts + .three { margin-top: var(--s-4); }
.set-fields > .three + .t-k { margin-top: var(--s-3); }
.three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s-4); }

/* Au téléphone */
.tel-prev { display: grid; place-items: start center; height: 17.5rem; overflow: hidden; border-radius: var(--r-xl); corner-shape: var(--corner); background: var(--surface); padding-top: var(--s-4); }
.tel-set > li { min-height: 3.5rem !important; }
.tel-set .chev { color: var(--ink-mute); }
.tel-set > li > div { flex: 1; min-width: 0; }
/* Rangée étroite (320 px, texte agrandi) : le badge passe sous la valeur, la place va au nom du réglage */
.tel-set { container-type: inline-size; }
@container (max-width: 21.5rem) {
  .rows.tel-set > li:not(.tier) { flex-wrap: wrap; row-gap: var(--s-1); padding-block: var(--s-3); }
  .rows.tel-set > li:not(.tier) > div { flex: 1 1 calc(100% - 3rem); }
  .rows.tel-set > li:not(.tier) > .state { order: 3; }
}
.rows.tel-set > li > div > span.t-k.tel-val { display: flex; align-items: center; gap: var(--s-2); }
/* Texte agrandi : un badge plus large que sa rangée (« Comme la marque » à 200 %) passe à la ligne, dans la rangée */
.rows.tel-set > li > .state { box-sizing: border-box; max-width: 100%; white-space: normal; }
.tel-scrim { position: absolute; inset: 0; z-index: 3; }
/* La feuille du bas ne dépasse jamais l'écran : au texte agrandi, elle s'arrête sous la barre d'état. Comme une
   feuille d'iOS, son en-tête (poignée, titre, croix) reste en place et seul son corps (la liste et le bouton) défile :
   un choix qui reçoit le focus défile dans le corps, jamais sous l'en-tête. Au texte normal, elle tient en entier */
.tel-sheet { position: absolute; left: 0; right: 0; bottom: 0; z-index: 4; display: flex; flex-direction: column; gap: var(--s-4); padding: var(--s-2) 1.25rem 0; border-radius: 1.75rem 1.75rem 0 0;
  box-sizing: border-box; max-height: calc(100% - 44px - var(--s-3));
  background: var(--bg); box-shadow: 0 -12px 40px rgb(0 0 0 / 0.2); }
.tel-sheet .grab { justify-self: center; width: 2.5rem; height: 0.3125rem; border-radius: 999px; background: var(--line-strong); }
.tel-sheet > .sheet-head { flex: none; display: grid; gap: inherit; }
/* Avec des barres de défilement toujours visibles (un ordinateur), l'en-tête réserve la même gouttière que le corps :
   la croix reste au bord de la liste. Ses marges et ses retraits gardent l'anneau de la croix entier */
.tel-sheet > :is(.sheet-head, .sheet-body) { scrollbar-gutter: stable; }
.tel-sheet > .sheet-head { overflow: hidden; margin: 0 -1.25rem -6px; padding: 0 1.25rem 6px; }
/* Le corps défile sur toute la largeur de la feuille : l'anneau du focus a la place de s'afficher dans la marge, et
   un choix qui reçoit le focus garde un écart au bord. Ses rangées gardent la hauteur de leur contenu, même quand il
   défile (sinon le bouton resterait à sa hauteur minimale, son libellé sur trois lignes en dépasserait) */
.tel-sheet > .sheet-body { display: grid; grid-auto-rows: max-content; gap: inherit; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
  margin-inline: -1.25rem; padding: 0 1.25rem var(--s-6); scroll-padding-block: var(--s-3); }
/* Le filet du haut de la liste reste en haut du corps : au repos, c'est le filet de la liste ; quand la liste défile,
   il la sépare de l'en-tête. Tracé dans la liste, il s'arrête au bord des rangées, même à côté d'une barre de
   défilement toujours visible */
.tel-sheet > .sheet-body > .rows:first-child { border-top: 0; }
.tel-sheet > .sheet-body > .rows:first-child::before { content: ""; display: block; position: sticky; top: 0; z-index: 1; height: 1px; background: var(--line); }
/* À mi-hauteur : l'aperçu reste visible au-dessus, la liste défile */
.tel-prev.is-court { height: 13.5rem; }
.tel-sheet.is-half { gap: var(--s-3); }
.tel-sheet.is-half > .sheet-body { padding-bottom: var(--s-5); }
.tel-sheet.is-half .tp-list > li { min-height: 3.25rem !important; padding-block: var(--s-2); }
.tp-list > li { min-height: 3.5rem !important; }
.tp-name { font-size: 1.25rem; line-height: 1.15; }
.tp-name[data-f="shoulders"] { font-size: 1.5rem; }
.ou-va .change { grid-template-columns: 2.5rem minmax(0, 1fr); }
.ou-va .change-src { display: none; }
""" + billets.BILLETS_CSS
