# Maquette : les écrans de l'espace organisateur et du back-office, dans la nouvelle charte.
from base import (
    appli, avatar, avis, barre, barre_etat, btn, btn_ic, cadre, champ, choix_liste, etat, feuille, ic, jauge, lien,
    marque_orga, menu_actions, nav_tel, onglets, recherche, segmente, stat, table, telephone, tete, COURANT, MOI, ORGA,
)

EV = "Bal folk des Rois"
EV_INFOS = "Mardi 5 janvier 2027, 20 h · Salle des fêtes, Wépion"
EV_TABS = ["Vue d’ensemble", "Billetterie", ("Participants", "312"), "Apparence", "Vente", "Jour J", "Réglages"]


def tete_ev(onglet):
    return tete(
        EV,
        fil=["Événements"],
        infos=EV_INFOS,
        badge=etat("En vente", "ok", point=True),
        actions=btn("Voir la page", "secondary", "md", "i-open") + btn("Copier le lien", "primary", "md", "i-link"),
        onglets_=onglets(EV_TABS, onglet, "Navigation de l’événement"),
    )


def evcell(mois, jour, titre, lieu, brouillon=False):
    return f'<div class="evcell">{feuille(mois, jour, brouillon)}<div><b>{titre}</b><span class="t-k">{lieu}</span></div></div>'


def quand(a, b):
    return f"<b class=\"w5\">{a}</b><span class=\"t-k\">{b}</span>"


def ventes(texte, rythme_txt, pct, rythme=None, lent=False, pleine=False, label=""):
    r = f'<span class="{"slow" if lent else "t-k"}">{rythme_txt}</span>' if rythme_txt else ""
    return f'<div class="gcell"><p class="split"><span class="num">{texte}</span>{r}</p>{jauge(pct, rythme, fine=True, pleine=pleine, label=label or texte)}</div>'


def section_titre(titre, lien_txt=None):
    l = lien(lien_txt) if lien_txt else ""
    return f'<div class="split"><p class="h-block">{titre}</p>{l}</div>'


def ord_li(nom, detail, montant, quand_, ini=None):
    a = avatar(ini) if ini else ""
    return f'<li class="ord">{a}<div><b>{nom}</b><span class="t-k">{detail}</span></div><div class="r"><b class="num">{montant}</b><span class="t-k">{quand_}</span></div></li>'


# ---------- Accueil ----------
AUJ = ' class="is-now"'
SPARK = [v + (2 if i % 2 else 1) for i, v in enumerate([6, 9, 4, 11, 8, 13, 7, 10, 15, 9, 12, 17, 8, 14, 18, 11, 16, 9, 13, 19, 12, 21, 15, 10, 18, 22, 14, 20, 17, 23])]  # 446 en 30 jours, comme aux finances


def spark():
    mx = max(SPARK)
    barres = "".join(f'<i{AUJ if i == len(SPARK) - 1 else ""} style="--h: {round(v / mx * 100)}%"></i>' for i, v in enumerate(SPARK))
    return f'<div class="spark" role="img" aria-label="Billets vendus par jour sur 30 jours ; aujourd’hui, {SPARK[-1]}">{barres}<b>{SPARK[-1]}</b></div>'


def accueil():
    # Premier tour : Mollie à relier ; une organisation qui a vendu a forcément relié Mollie (l'avis est dans le premier jour)
    avis_mollie = (
        '<div class="notice">' '<svg class="state-ic" aria-hidden="true"><use href="#s-info" /></svg>'
        "<p><b>Reliez Mollie pour vendre des billets payants.</b> Les événements gratuits sont déjà possibles. L’argent des billets payants "
        "arrive sur votre propre compte Mollie, qui le verse sur votre compte bancaire.</p>"
        f'{btn("Relier Mollie", "primary", "sm")}</div>'
    )
    chiffres = (
        '<div class="stats with-spark">'
        + stat("Encaissé, 30 jours", "6 666 €", "sur la période d’avant", up="+1 247 €")
        + stat("Billets vendus, 30 jours", "446", "sur la période d’avant", up="+112")
        + stat("Événements en vente", "3", "1 programmé, 1 brouillon")
        + f'<div class="stat"><p class="t-k">Billets vendus par jour, 30 jours</p>{spark()}</div>'
        + "</div>"
    )
    prochain = (
        '<div class="inset next">'
        '<div class="stack" style="--gap: 0.5rem"><p class="t-k">Prochain événement</p>'
        f'<p class="h-block">{EV}</p><p class="muted small">Mardi 5 janvier, 20 h, Salle des fêtes, Wépion</p></div>'
        '<div class="next-f"><p class="figure">14</p><p class="t-k">jours avant les portes</p></div>'
        '<div class="stack" style="--gap: 1.25rem"><div class="stack" style="--gap: 0.75rem">'
        f'<p class="split small"><span><b class="ink">312 sur 400</b>, 4 998 €</span>{etat("En avance", "ok", point=True)}</p>'
        f'{jauge(78, 74, label="312 places vendues sur 400 ; le rythme prévu en est à 74 %")}</div>'
        f'<div class="cluster">{btn("Copier le lien", "secondary", "md", "i-link")}{btn("Ouvrir", "secondary", "md", "i-open")}</div></div>'
        "</div>"
    )
    a_venir = section_titre("À venir", "Tous les événements") + table(
        ["Événement", "Date", "Ventes", ">Encaissé", "Statut"],
        [
            [evcell("janv.", "19", "Les Marées en concert", "Le Belvédère, Namur"), quand("dans 28 jours", "mardi"), ventes("128 sur 250", "dans le rythme", 51, 47), "2 304,00 €", etat("En vente", "ok", point=True)],
            [evcell("janv.", "23", "Nuit du Quai", "Lieu à préciser", True), quand("dans 32 jours", "samedi"), '<span class="t-k">Pas encore en vente</span>', "-", etat("Brouillon", point=True)],
            [evcell("janv.", "26", "Marché d’hiver nocturne", "Place d’Armes, Namur"), quand("dans 35 jours", "mardi"), ventes("44 sur 600", "un peu lent", 7, 15, lent=True), "Gratuit", etat("En vente", "ok", point=True)],
            [evcell("mars", "2", "Cabaret d’hiver", "Théâtre de Namur, Namur"), quand("dans 70 jours", "mardi"), ventes("0 sur 180", "ventes le 24 déc.", 0), "-", etat("Programmé", point=True)],
        ],
    )
    commandes = (
        '<div class="stack" style="--gap: 0.75rem">' + section_titre("Dernières commandes", "Toutes les commandes") + '<ul class="rows">'
        + ord_li("Léa Martin", "2 billets, Bal folk des Rois", "36,00 €", "il y a 7 min")
        + ord_li("Thomas Renard", "4 billets, Bal folk des Rois", "72,00 €", "il y a 22 min")
        + ord_li("Inès Dubois", "1 billet, Les Marées en concert", "18,00 €", "il y a 41 min")
        + ord_li("Hugo Lambert", "1 invitation, Bal folk des Rois", "Offert", "il y a 1 h")
        + ord_li("Sarah Peeters", "3 billets, Marché d’hiver nocturne", "Gratuit", "il y a 2 h")
        + "</ul></div>"
    )
    a_faire = (
        '<div class="stack" style="--gap: 0.75rem">' + section_titre("À faire") + '<ul class="rows todo">'
        f'<li>{ic("i-image")}<div>4 événements à venir sans image</div>{lien("Ajouter", label="Ajouter des images")}</li>'
        f'<li>{ic("i-pin")}<div>Nuit du Quai : lieu à préciser</div>{lien("Compléter", label="Compléter la Nuit du Quai")}</li>'
        "</ul></div>"
    )
    main = (
        tete("Accueil", actions=btn("Créer un événement", "primary", "md", "i-plus"))
        + '<div class="app-content stack" style="--gap: 3rem">'
        + chiffres
        + prochain
        + f'<div class="stack" style="--gap: 0.75rem">{a_venir}</div>'
        + f'<div class="cols-2">{commandes}{a_faire}</div>'
        + "</div>"
    )
    return appli("accueil", main, k="Accueil")


def accueil_premier_jour():
    """Le premier jour d'un organisateur : aucun événement, Mollie à relier (un lien dans l'avis, comme la planche)."""
    main = (
        tete("Accueil", actions=btn("Créer un événement", "primary", "md", "i-plus"))
        + '<div class="app-content stack" style="--gap: 3rem">'
        + avis("<b>Pour vendre des billets payants, reliez votre compte Mollie.</b> Les événements gratuits sont déjà possibles, "
               "et votre page peut être en ligne avant. <a class=\"link\" href=\"#\">Relier Mollie</a>")
        + '<div class="empty first-empty"><span class="tile tile-quiet" aria-hidden="true">' + ic("i-cal") + "</span>"
        + '<p class="h-block">Aucun événement pour l’instant</p>'
        + "<p>Un nom, une date, un lieu et vos tarifs : votre page de vente est prête en deux minutes.</p></div>"
        + "</div>"
    )
    return appli("accueil", main, h=760, k="Le premier jour : rien encore", vide=True)


def commandes_vides():
    """L'état vide des commandes, repris de la planche (« Rien encore »)."""
    corps = (
        '<div class="empty"><span class="tile tile-quiet" aria-hidden="true">' + ic("i-ticket") + "</span>"
        '<p class="h-block">Aucune commande pour l’instant</p>'
        "<p>Les commandes apparaissent ici dès la première vente. Partagez le lien de votre billetterie pour la lancer.</p>"
        + btn("Copier le lien", "primary", "md", "i-link") + "</div>"
    )
    return cadre(corps, 588, 400, "Commandes, rien encore")


def commandes_chargement():
    """Le chargement des commandes, repris de la planche."""
    sk = lambda w, extra="": f'<i class="skel" style="width: {w}{extra}"></i>'
    ligne = lambda a, b, c, d: f"<tr><td>{sk(a)}</td><td>{sk(b)}</td><td>{sk(c, '; margin-left: auto')}</td><td>{sk(d)}</td></tr>"
    corps = (
        '<div class="app-content stack" style="--gap: 1.5rem" aria-busy="true" aria-label="Chargement des commandes">'
        f'<div class="cluster">{sk("12rem", "; height: 2.625rem; border-radius: 0.75rem")}{sk("8rem", "; height: 2.625rem; border-radius: 0.75rem")}</div>'
        '<table class="table"><thead><tr>'
        f'<th>{sk("4rem", "; height: 0.5rem")}</th><th>{sk("4rem", "; height: 0.5rem")}</th><th>{sk("3rem", "; height: 0.5rem; margin-left: auto")}</th><th>{sk("3rem", "; height: 0.5rem")}</th>'
        "</tr></thead><tbody>"
        + ligne("4rem", "9rem", "4rem", "5rem") + ligne("4rem", "7rem", "3.5rem", "5rem") + ligne("4rem", "8rem", "4rem", "5rem")
        + "</tbody></table></div>"
    )
    return cadre(corps, 588, 400, "Commandes, chargement")


def commandes_erreur():
    """Le chargement raté : l'état vide de la planche, qui dit ce qui s'est passé et quoi faire."""
    corps = (
        '<div class="empty" role="alert"><span class="tile tile-quiet" aria-hidden="true">' + ic("i-wifi-off") + "</span>"
        '<p class="h-block">Les commandes n’ont pas pu se charger</p>'
        "<p>Vérifiez votre connexion, puis réessayez. Rien n’est perdu.</p>"
        + btn("Réessayer", "secondary", "md") + "</div>"
    )
    return cadre(corps, 588, 400, "Commandes, chargement raté")


# ---------- Événements ----------
def evenements():
    lignes = [
        [evcell("janv.", "5", EV, "Salle des fêtes, Wépion"), quand("dans 14 jours", "mardi, 20 h"), ventes("312 sur 400", "en avance", 78, 74), "4 998,00 €", etat("En vente", "ok", point=True), menu_actions(EV)],
        [evcell("janv.", "19", "Les Marées en concert", "Le Belvédère, Namur"), quand("dans 28 jours", "mardi, 20 h 30"), ventes("128 sur 250", "dans le rythme", 51, 47), "2 304,00 €", etat("En vente", "ok", point=True), menu_actions("Les Marées en concert")],
        [evcell("janv.", "23", "Nuit du Quai", "Lieu à préciser", True), quand("dans 32 jours", "samedi"), '<span class="t-k">Pas encore en vente</span>', "-", etat("Brouillon", point=True), menu_actions("Nuit du Quai")],
        [evcell("janv.", "26", "Marché d’hiver nocturne", "Place d’Armes, Namur"), quand("dans 35 jours", "mardi, 17 h"), ventes("44 sur 600", "un peu lent", 7, 15, lent=True), "Gratuit", etat("En vente", "ok", point=True), menu_actions("Marché d’hiver nocturne")],
        [evcell("mars", "2", "Cabaret d’hiver", "Théâtre de Namur, Namur"), quand("dans 70 jours", "mardi, 19 h 30"), ventes("0 sur 180", "ventes le 24 déc.", 0), "-", etat("Programmé", point=True), menu_actions("Cabaret d’hiver")],
    ]
    passes = table(
        ["Événement", "Date", "Bilan", ">Encaissé", "Statut"],
        [
            [evcell("déc.", "8", "Soirée jeux de société", "La Ludothèque, Jambes"), '<span class="t-k">il y a 14 jours</span>', "86 sur 90 vendus, 83 entrées", "1 032,00 €", etat("Terminé", point=True)],
            [evcell("nov.", "24", "Concert de la Sainte-Cécile", "Le Belvédère, Namur"), '<span class="t-k">il y a 28 jours</span>', "250 sur 250, complet, 236 entrées", "4 500,00 €", etat("Terminé", point=True)],
        ],
    )
    main = (
        tete("Événements", actions=btn("Créer un événement", "primary", "md", "i-plus"),
             onglets_=onglets([("À venir", "5"), ("Passés", "2"), ("Brouillons", "1"), "Archivés"], "À venir", "Événements"))
        + '<div class="app-content stack" style="--gap: 3rem"><div class="stack" style="--gap: 1.5rem">'
        + f'<div class="split">{recherche("Rechercher un événement")}<p class="t-k">5 événements</p></div>'
        + table(["Événement", "Date", "Ventes", ">Encaissé", "Statut", ""], lignes)
        + "</div>"
        + f'<div class="stack" style="--gap: 0.75rem">{section_titre("Récemment passés", "Tous les événements passés")}{passes}</div>'
        + "</div>"
    )
    return appli("evenements", main, k="Événements")


# ---------- Un événement : vue d'ensemble ----------
def tier(nom, detail, prix, vendus, pct, complet=False):
    b = f'<span class="cluster" style="--gap: 0.5rem"><b>{nom}</b>{etat("Épuisé", "ok")}</span>' if complet else f"<b>{nom}</b>"
    return (
        f'<li class="tier"><div class="split">{b}<span class="num">{prix}</span></div>'
        f'<div class="split t-k"><span>{detail}</span><span class="num">{vendus}</span></div>'
        f"{jauge(pct, fine=True, pleine=complet, label=vendus)}</li>"
    )


# Billets vendus par jour pour le Bal folk des Rois, du 9 au 22 décembre (aujourd'hui) : 71 sur les 7 derniers jours
JOURS = [(9, 6), (10, 4), (11, 9), (12, 12), (13, 5), (14, 7), (15, 8), (16, 9), (17, 6), (18, 11), (19, 14), (20, 8), (21, 10), (22, 13)]


def graphe():
    """Le graphique de la planche (« Billets vendus par jour ») : barres par jour, aujourd'hui en rose, un tableau pour les
    lecteurs d'écran. Mêmes mesures que la planche : 872 × 214, une colonne de 60 par jour."""
    haut, bas, gauche, pas, maxi = 26, 186, 32, 60, 15
    y = lambda v: bas - v / maxi * (bas - haut)
    grille = "".join(f'<line x1="{gauche}" x2="872" y1="{y(t):.1f}" y2="{y(t):.1f}" />' for t in (5, 10, 15))
    axes = "".join(f'<text x="22" y="{y(t) + 4:.1f}" text-anchor="end">{t}</text>' for t in (0, 5, 10, 15))
    barres = ""
    for i, (j, v) in enumerate(JOURS):
        x0 = gauche + i * pas
        bx, by = x0 + 18, y(v)
        now = i == len(JOURS) - 1
        titre = f"{v} billets le {j} décembre" + (" (aujourd’hui)" if now else "")
        barres += (
            f'<g class="b"><title>{titre}</title><rect x="{x0}" y="{haut}" width="{pas}" height="{bas - haut}" fill="transparent" />'
            f'<path class="bar{" is-now" if now else ""}" d="M{bx} {bas}V{by + 4:.1f}A4 4 0 0 1 {bx + 4} {by:.1f}H{bx + 20}A4 4 0 0 1 {bx + 24} {by + 4:.1f}V{bas}Z" /></g>'
        )
        if now:
            # Le dernier jour est au bord : « aujourd’hui » s'aligne à droite pour ne pas sortir du graphique
            barres += f'<text class="v" x="{x0 + 30}" y="{by - 8:.1f}" text-anchor="middle">{v}</text><text class="now" x="872" y="208" text-anchor="end">aujourd’hui</text>'
        elif i % 2 == 0 and i < len(JOURS) - 2:
            barres += f'<text x="{x0 + 30}" y="208" text-anchor="middle">{j} déc.</text>'
    total = sum(v for _, v in JOURS)
    lignes = "".join(f"<tr><td>{j} décembre</td><td>{v}</td></tr>" for j, v in JOURS)
    return (
        f'<svg class="chart" viewBox="0 0 872 214" role="img" aria-label="Billets vendus par jour, du 9 au 22 décembre : {total} au total ; aujourd’hui, {JOURS[-1][1]}.">'
        f'<g class="grid">{grille}</g>{axes}{barres}<line class="base" x1="{gauche}" x2="872" y1="{bas}" y2="{bas}" /></svg>'
        f'<table class="sr"><caption>Billets vendus par jour, du 9 au 22 décembre 2026</caption><tr><th>Jour</th><th>Billets</th></tr>{lignes}</table>'
    )


def evenement():
    rythme = (
        '<div class="inset pace">'
        f'<div class="stack" style="--gap: 0.5rem">{etat("En avance sur le rythme", "ok", point=True)}'
        '<p class="h-block">Complet vers le 2 janvier</p><p class="muted small">À ce train, trois jours avant la soirée. Pensez à ouvrir la liste d’attente.</p></div>'
        '<div class="pace-f"><p class="figure">14</p><p class="t-k">jours avant les portes</p></div>'
        '<div class="stack" style="--gap: 1.5rem"><div class="stack" style="--gap: 0.75rem">'
        '<p class="small"><b class="ink">312 sur 400</b>, il reste 88 places</p>'
        f'<div class="gauge-row">{jauge(78, 74, label="312 places vendues sur 400 ; le rythme prévu en est à 74 %")}<span class="num muted small">78 %</span></div>'
        '<p class="t-k">Le trait rose marque le rythme prévu à ce jour.</p></div>'
        + btn("Ouvrir la liste d’attente", "secondary", "md", attrs=' style="align-self: flex-start"') + "</div>"
        "</div>"
    )
    chiffres = (
        '<div class="stack" style="--gap: 2rem"><div class="stats" style="--n: 3">'
        + stat("Encaissé", "4 998 €", "en 7 jours", up="+1 260 €")
        + stat("Billets vendus", "312", "sur 400 places")
        + stat("Commandes", "133", "Panier moyen : 37,58 €")
        + "</div>"
        + '<div class="stack" style="--gap: 1rem"><div class="split"><p class="h-block">Billets vendus par jour</p>'
        + segmente(["7 j", "14 j", "Tout"], "14 j", "Période")
        + "</div>" + graphe() + "</div></div>"
    )
    tarifs = (
        '<div class="stack" style="--gap: 0.75rem">' + section_titre("Tarifs", "Gérer les tarifs") + '<ul class="rows">'
        + tier("Prévente", "jusqu’au 1<sup>er</sup> décembre", "14,00 €", "120 sur 120", 100, complet=True)
        + tier("Normal", "jusqu’au 5 janvier", "18,00 €", "172 sur 240", 72)
        + tier("Tarif réduit", "étudiants, demandeurs d’emploi", "12,00 €", "20 sur 40", 50)
        + "</ul></div>"
    )
    commandes = (
        '<div class="stack" style="--gap: 0.75rem">' + section_titre("Dernières commandes", "Toutes les commandes") + '<ul class="rows">'
        + ord_li("Léa Martin", "2 billets Normal", "36,00 €", "il y a 7 min")
        + ord_li("Thomas Renard", "4 billets Normal", "72,00 €", "il y a 22 min")
        + ord_li("Hugo Lambert", "1 invitation", "Offert", "il y a 1 h")
        + "</ul></div>"
    )
    main = (
        tete_ev("Vue d’ensemble")
        + '<div class="app-content stack" style="--gap: 3rem">'
        + rythme + chiffres + f'<div class="cols-2">{tarifs}{commandes}</div>'
        + "</div>"
    )
    return appli("evenements", main, k="Un événement, vue d’ensemble")


# ---------- Billetterie : tarifs, et la fenêtre « Nouveau tarif » ----------
def tarifs_page(fenetre=False):
    sous = segmente(["Tarifs", "Billets offerts", "Questions", "Options", "Tables", "Plan de salle"], "Tarifs", "Billetterie", "is-m")
    lignes = [
        ['<b class="w5">Prévente</b><span class="t-k">120 places</span>', "14,00 €", ventes("120 sur 120", "", 100, pleine=True), "jusqu’au 1<sup>er</sup> décembre", etat("Épuisé", "ok"), menu_actions("le tarif Prévente")],
        ['<b class="w5">Normal</b><span class="t-k">240 places</span>', "18,00 €", ventes("172 sur 240", "", 72), "jusqu’au 5 janvier", etat("En vente", "ok", point=True), menu_actions("le tarif Normal")],
        ['<b class="w5 nw">Tarif réduit</b><span class="t-k nw">40 places, sur justificatif</span>', "12,00 €", ventes("20 sur 40", "", 50), "Toujours", etat("En vente", "ok", point=True), menu_actions("le Tarif réduit")],
    ]
    contenu = (
        '<div class="app-content stack" style="--gap: 1.5rem">'
        f'<div class="split">{sous}{btn("Nouveau tarif", "secondary", "md", "i-plus")}</div>'
        + table(["Tarif", ">Prix", "Ventes", "Période de vente", "Statut", ""], lignes)
        + "</div>"
    )
    dlg = ""
    if fenetre:
        dlg = (
            '<div class="scrim over" aria-hidden="true"></div><div class="over center">'
            '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="nt-t">'
            '<p class="h-block" id="nt-t">Nouveau tarif</p>'
            f'<button class="btn btn-ghost btn-sm btn-icon dialog-x" type="button" aria-label="Fermer">{ic("i-close")}</button>'
            '<div class="fields">'
            '<div class="field is-m"><label for="nt-nom">Nom du tarif</label><input id="nt-nom" class="is-focus" type="text" placeholder="Par exemple « Normal »" /></div>'
            '<div class="two">'
            '<div class="field is-m"><label for="nt-prix">Prix</label><span class="affix is-m"><input id="nt-prix" type="text" inputmode="decimal" /><span class="affix-t">€</span></span></div>'
            '<div class="field is-m"><label for="nt-pl">Nombre de places</label><input id="nt-pl" type="text" placeholder="Illimitée" /></div>'
            "</div>"
            '<div class="two">'
            '<div class="field is-m"><label for="nt-d">Début des ventes</label><span class="affix is-m">' + ic("i-cal") + '<input id="nt-d" type="text" /></span></div>'
            '<div class="field is-m"><label for="nt-f">Fin des ventes</label><span class="affix is-m">' + ic("i-cal") + '<input id="nt-f" type="text" /></span></div>'
            "</div>"
            '<label class="set-row"><span><b>Limiter par personne</b><small>Toutes commandes confondues. Sans limite tant que l’interrupteur est éteint.</small></span><input class="switch" type="checkbox" role="switch" /></label>'
            "</div>"
            '<div class="dialog-foot"><a class="link small dlg-more" href="#">Plus d’options</a>'
            f'{btn("Annuler", "secondary", "md")}{btn("Créer le tarif", "primary", "md")}</div>'
            "</div></div>"
        )
    main = tete_ev("Billetterie") + contenu
    k = "Billetterie, la fenêtre « Nouveau tarif »" if fenetre else "Billetterie, les tarifs"
    return appli("evenements", main + dlg, h=860 if fenetre else None, k=k)


# ---------- Commandes ----------
CMD = [
    ("EVO-KQW8-WZ82", "Léa Martin", EV, "2", "36,00 €", "En ligne", ("Payée", "ok"), "aujourd’hui,\u00a09:34"),
    ("EVO-6VFN-7THQ", "Thomas Renard", EV, "4", "72,00 €", "En ligne", ("Payée", "ok"), "aujourd’hui,\u00a09:19"),
    ("EVO-H3V9-AZVA", "Inès Dubois", "Les Marées en concert", "1", "18,00 €", "En ligne", ("Payée", "ok"), "aujourd’hui,\u00a09:00"),
    ("EVO-C2C6-FY3Y", "Hugo Lambert", EV, "1", "Offert", "Invitation", ("Envoyée", "ok"), "aujourd’hui,\u00a08:37"),
    ("EVO-KSH4-GVS4", "Sarah Peeters", "Marché d’hiver nocturne", "3", "Gratuit", "En ligne", ("Confirmée", "ok"), "aujourd’hui,\u00a07:37"),
    ("EVO-S9R5-AK97", "Julien Collard", EV, "2", "36,00 €<span class=\"t-k nw\">18,00 € remboursés</span>", "En ligne", ("Remboursée en partie", "warn"), "aujourd’hui,\u00a07:12"),
    ("EVO-WYV6-TADR", "Manon Leroy", "Les Marées en concert", "2", "36,00 €", "En ligne", ("Payée", "ok"), "aujourd’hui,\u00a06:52"),
    ("EVO-4RJ2-8YER", "Nicolas Henry", EV, "3", "54,00 €", "En ligne", ("Annulée", None), "aujourd’hui,\u00a00:48"),
]


def commandes():
    lignes = []
    for i, (n, a, e, b, m, c, (s, k), d) in enumerate(CMD):
        badge = etat(s, k) if k else etat(s, point=True)
        bt = (
            f'<button class="btn btn-secondary btn-sm btn-icon" type="button" aria-label="Actions pour {n}" aria-expanded="true" aria-haspopup="menu">' + ic("i-more") + "</button>"
            if i == 1 else menu_actions(n)
        )
        ligne = [f'<b class="num w5 nw">{n}</b><span class="t-k">{d}</span>', f'<b class="w5">{a}</b><span class="t-k nw">{e}</span>', b, m, f'<span class="nw">{c}</span>', badge, bt]
        lignes.append((ligne, "tr:is-hover") if i == 1 else ligne)
    menu = (
        '<ul class="menu row-menu" role="menu" aria-label="Actions pour EVO-6VFN-7THQ" style="top: 9.25rem">'
        '<li role="none"><a class="menu-item is-hover" role="menuitem" href="#">Voir la commande</a></li>'
        '<li role="none"><button class="menu-item" role="menuitem" type="button">Renvoyer les billets</button></li>'
        '<li role="none"><button class="menu-item" role="menuitem" type="button">Télécharger les billets</button></li>'
        '<li class="menu-sep" role="separator"></li>'
        '<li role="none"><button class="menu-item is-danger" role="menuitem" type="button">Rembourser…</button></li></ul>'
    )
    filtres = (
        '<div class="cluster">'
        + recherche("Nom, e-mail ou numéro", "15rem")
        + choix_liste("Événement", "Tous les événements")
        + choix_liste("Canal", "Tous les canaux")
        + choix_liste("Statut", "Tous les statuts")
        + "</div>"
    )
    main = (
        tete("Commandes", infos="362 commandes, tous événements confondus", actions=btn("Exporter", "secondary", "md", "i-download"),
             onglets_=onglets(["Commandes", "Personnes bloquées"], "Commandes", "Commandes"))
        + '<div class="app-content stack" style="--gap: 1.5rem">'
        + filtres
        + '<div style="position: relative">'
        + table(["Commande", "Acheteur", ">Billets", ">Montant", "Canal", "Statut", ""], lignes)
        + menu + "</div>"
        + '<div class="pager"><span>1 à 8 sur 362</span><span class="cluster" style="--gap: 0.5rem">'
        + '<button class="btn btn-secondary btn-sm btn-icon" type="button" aria-label="Page précédente" disabled>' + ic("i-back") + "</button>"
        + '<button class="btn btn-secondary btn-sm btn-icon" type="button" aria-label="Page suivante">' + ic("i-fwd") + "</button></span></div>"
        + "</div>"
    )
    return appli("commandes", main, k="Commandes")


def commande():
    billet = lambda code: (
        '<li class="tk-row"><div><b>Normal</b><span class="t-k num">' + code + "</span></div>"
        "<div><b>Léa Martin</b><span class=\"t-k\">Titulaire</span></div>"
        + etat("Valide", "ok")
        + btn("Modifier le titulaire", "ghost", "sm", attrs=f' aria-label="Modifier le titulaire du billet {code}"')
        + "</li>"
    )
    main = (
        tete("Léa Martin", fil=["Commandes", "EVO-KQW8-WZ82"], infos=f"{EV}, le 22 déc. 2026 à 9:34, 36,00 €",
             badge=etat("Payée", "ok"), actions=btn("Renvoyer les billets", "secondary", "md", "i-mail"),
             onglets_=onglets([("Billets", "2"), "Acheteur", "Paiement", "E-mails"], "Billets", "Commande"))
        + '<div class="app-content stack" style="--gap: 1.5rem">'
        + '<div class="split"><p class="h-block">2 billets</p>' + btn("Rembourser des billets", "secondary", "md") + "</div>"
        + '<ul class="rows tickets">' + billet("7HMC R2XV") + billet("AJ3U HJJ3") + "</ul>"
        + "</div>"
    )
    return appli("commandes", main, k="Une commande")


# ---------- Finances ----------
def finances():
    filtres = (
        '<div class="split"><div class="cluster">'
        + choix_liste("Événement", "Tous les événements")
        + choix_liste("Période", "Les 30 derniers jours")
        + "</div>" + btn("Exporter les commandes", "secondary", "md", "i-download") + "</div>"
    )
    lignes = [
        [evcell("janv.", "5", EV, "en vente"), "213", "3 630,00 €", "−18,00 €", "<b class=\"w5\">3 612,00 €</b>"],
        [evcell("janv.", "19", "Les Marées en concert", "en vente"), "115", "2 070,00 €", "0,00 €", "<b class=\"w5\">2 070,00 €</b>"],
        [evcell("déc.", "8", "Soirée jeux de société", "terminé"), "58", "696,00 €", "0,00 €", "<b class=\"w5\">696,00 €</b>"],
        [evcell("nov.", "24", "Concert de la Sainte-Cécile", "terminé"), "16", "288,00 €", "0,00 €", "<b class=\"w5\">288,00 €</b>"],
        [evcell("janv.", "26", "Marché d’hiver nocturne", "gratuit"), "44", "-", "-", "-"],
        (["<b class=\"w5\">Total de la période</b>", "<b class=\"w5\">446</b>", "<b class=\"w5\">6 684,00 €</b>", "<b class=\"w5\">−18,00 €</b>", "<b class=\"w5\">6 666,00 €</b>"], "tr:is-total"),
    ]
    main = (
        tete("Finances")
        + '<div class="app-content stack" style="--gap: 3rem"><div class="stack" style="--gap: 2rem">'
        + filtres
        + '<div class="stats" style="--n: 3">'
        + stat("Ventes", "6 684 €", "188 commandes")
        + stat("Remboursements", "−18 €", "1 commande")
        + '<div class="stat"><p class="t-k">Total</p><p class="figure fig-m">6 666 €</p><p class="stat-d"><span class="up">+1 247 €</span> sur la période d’avant</p></div>'
        + "</div></div>"
        + f'<div class="stack" style="--gap: 0.75rem"><div class="split"><p class="h-block">Par événement</p>{btn("Exporter les billets", "ghost", "sm", "i-download")}</div>'
        + table(["Événement", ">Billets", ">Ventes", ">Remboursements", ">Total"], lignes) + "</div>"
        # Mollie, une note en petit sous le tableau, jamais une section (règle du porteur du 21 décembre)
        + '<p class="t-k" style="max-width: 44rem">Vos ventes arrivent sur votre compte Mollie (Les Nuits Mosanes ASBL), qui vous verse '
        + 'selon son calendrier : Evoly ne garde aucun argent. <a class="link" href="#">Ouvrir Mollie</a></p>'
        + "</div>"
    )
    return appli("finances", main, k="Finances")


# ---------- Marketing ----------
CONTACTS = [
    ("LM", "Léa Martin", "lea.martin@exemple.be", True, "22 déc. 2026", "1", "2", "36,00 €"),
    ("TR", "Thomas Renard", "thomas.renard@exemple.be", True, "22 déc. 2026", "1", "4", "72,00 €"),
    ("ID", "Inès Dubois", "ines.dubois@exemple.be", True, "22 déc. 2026", "1", "1", "18,00 €"),
    ("JH", "Justine Henry", "justine.henry105@exemple.be", True, "21 déc. 2026", "2", "5", "90,00 €"),
    ("CJ", "Charlotte Jacobs", "charlotte.jacobs107@exemple.be", True, "21 déc. 2026", "4", "8", "90,00 €"),
    ("JL", "Julien Laurent", "julien.laurent173@exemple.be", False, "20 déc. 2026", "2", "5", "18,00 €"),
]


def marketing():
    lignes = []
    for ini, nom, mail, ok, date, cmd, bil, dep in CONTACTS:
        c = f'<div class="ord"><div><b>{nom}</b><span class="t-k">{mail}</span></div></div>'
        cons = etat("Accepte les actualités", "ok", point=True) + f'<span class="t-k">depuis le {date}</span>' if ok else '<span class="t-k">Sans consentement marketing</span>'
        lignes.append([c, cons, cmd, bil, dep, f'<span class="t-k">{date}</span>'])
    main = (
        tete("Marketing", actions=btn("Modèles", "secondary", "md") + btn("Nouvelle campagne", "primary", "md", "i-plus"),
             onglets_=onglets(["Contacts", "Campagnes", "Automatisations"], "Contacts", "Marketing"))
        + '<div class="app-content stack" style="--gap: 3rem">'
        + '<div class="stats" style="--n: 3">'
        + stat("Contacts", "199", "en 30 jours", up="+112")
        + stat("Acceptent les actualités", "156", "78 % des contacts")
        + stat("Désinscrits", "0", "0 %")
        + "</div>"
        + '<div class="stack" style="--gap: 1.5rem">'
        + f'<div class="split"><div class="cluster">{recherche("Nom ou adresse e-mail")}{choix_liste("Filtre", "Tous les contacts")}</div>{btn("Importer des contacts", "secondary", "md", "i-upload")}</div>'
        + table(["Contact", "Consentement", ">Commandes", ">Billets", ">Dépenses", "Dernière commande"], lignes, cls="table is-tight")
        + "</div></div>"
    )
    return appli("marketing", main, k="Marketing")


# ---------- Équipe ----------
def equipe():
    def role(v):
        return choix_liste("Rôle", v, None, "is-s")

    lignes = [
        [f'<div class="ord">{avatar("LM")}<div><b>Lucas Martin</b><span class="t-k">lucas.martin@exemple.be</span></div></div>', role("Gestion des événements"), "Tous", '<span class="t-k">11 nov. 2026</span>', btn("Retirer", "ghost", "sm", attrs=' aria-label="Retirer Lucas Martin"')],
        [f'<div class="ord">{avatar("NG")}<div><b>Nora Gilson</b><span class="t-k">nora.gilson@exemple.be</span></div></div>', role("Contrôle des entrées"), "Tous", '<span class="t-k">11 nov. 2026</span>', btn("Retirer", "ghost", "sm", attrs=' aria-label="Retirer Nora Gilson"')],
        [f'<div class="ord">{avatar("CD")}<div><b>Camille Dupont <span class="t-k" style="display: inline">(vous)</span></b><span class="t-k">camille.dupont@exemple.be</span></div></div>', "Propriétaire", "Tous", '<span class="t-k">3 sept. 2026</span>', ""],
    ]
    main = (
        tete("Équipe", actions=btn("Inviter un membre", "primary", "md", "i-plus"), onglets_=onglets(["Membres", "Rôles"], "Membres", "Équipe"))
        + '<div class="app-content stack" style="--gap: 3rem">'
        + '<div class="stack" style="--gap: 0.75rem"><p class="t-k">3 membres</p>'
        + table(["Membre", "Rôle", "Événements", "Arrivée", ""], lignes) + "</div>"
        + '<div class="set-sec with-side" style="--side: 15rem"><div><p class="h-block">Transférer la propriété</p><p>Il y a toujours un seul propriétaire.</p></div>'
        + '<div class="set-fields"><p class="muted">Le nouveau propriétaire aura tous les droits, et vous deviendrez administrateur.</p>'
        + f'<div>{btn("Choisir le nouveau propriétaire", "secondary", "md")}</div></div></div>'
        + "</div>"
    )
    return appli("equipe", main, k="Équipe")


# ---------- Paramètres ----------
def parametres():
    sec = lambda titre, texte, champs: (
        f'<div class="set-sec with-side" style="--side: 15rem"><div><p class="h-block">{titre}</p><p>{texte}</p></div>'
        f'<div class="set-fields">{champs}</div></div>'
    )
    identite = (
        champ("Nom", ORGA, "p-nom", "Affiché sur vos pages et vos e-mails.")
        + champ("Raison sociale", "Les Nuits Mosanes ASBL", "p-rs", "Figure sur les documents émis à votre nom.")
        + '<fieldset class="field is-m fs"><legend>Type d’organisation</legend><div class="choices">'
        + '<label class="choice"><input class="radio" type="radio" name="p-type" checked /><span>Association</span></label>'
        + '<label class="choice"><input class="radio" type="radio" name="p-type" /><span>Entreprise</span></label>'
        + '<label class="choice"><input class="radio" type="radio" name="p-type" /><span>Particulier ou indépendant</span></label>'
        + '<label class="choice"><input class="radio" type="radio" name="p-type" /><span>Organisme public</span></label>'
        + "</div></fieldset>"
        + champ("Site web", "", "p-site", opt=True, placeholder="https://")
    )
    contact = champ("E-mail de contact", "contact@nuits-mosanes.be", "p-mail", "Affiché aux participants et utilisé comme adresse de réponse.", type_="email") + champ("Téléphone", "", "p-tel", opt=True)
    region = (
        '<div class="two is-top">'
        + f'<div class="field is-m"><label>Pays</label>{choix_liste("Pays", "Belgique")}</div>'
        + '<div class="field is-m"><p class="ro-k">Devise</p><p class="ro-v">Euro (EUR)</p><p class="field-help">Fixée depuis la première vente.</p></div>'
        + "</div><div class=\"two is-top\">"
        + f'<div class="field is-m"><label>Langue</label>{choix_liste("Langue", "Français")}<p class="field-help">Langue par défaut des e-mails et des pages.</p></div>'
        + f'<div class="field is-m"><label>Fuseau horaire</label>{choix_liste("Fuseau horaire", "Bruxelles (UTC+1)")}</div>'
        + "</div>"
    )
    main = (
        tete("Paramètres", onglets_=onglets(["Général", "Paiements", "Avancé"], "Général", "Paramètres"))
        + '<form class="app-content set-form" action="#">'
        + sec("Identité", "Le nom et la forme de votre organisation.", identite)
        + sec("Contact", "Comment vos participants vous joignent.", contact)
        + sec("Région et langue", "Pour les montants, les dates et les e-mails.", region)
        + "</form>"
        + '<div class="savebar app-save"><p><i class="dot" style="--c: var(--warning)" aria-hidden="true"></i>Modifications non enregistrées</p>'
        + f'<div class="cluster">{btn("Annuler", "secondary", "md")}{btn("Enregistrer", "primary", "md")}</div></div>'
    )
    return appli("parametres", main, k="Paramètres")


def tel_accueil():
    haut, bas = nav_tel("accueil")
    corps = (
        barre_etat() + haut
        + '<div class="m-body m-pad-bas stack" style="--gap: 0.5rem"><div class="split"><h3 class="h-screen">Accueil</h3>'
        + '<button class="btn btn-primary btn-md btn-icon" type="button" aria-label="Créer un événement">' + ic("i-plus") + "</button></div></div>"
        + '<div class="m-body stack" style="--gap: 1rem; padding-top: 0.5rem">'
        + '<div class="two">'
        + '<div class="inset stack m-stat" style="--pad: 1.5rem; --gap: 0.25rem"><p class="t-k">Encaissé, 30 jours</p><p class="stat-v">6 666 €</p><p class="stat-d"><span class="up">+1 247 €</span> sur la période d’avant</p></div>'
        + '<div class="inset stack m-stat" style="--pad: 1.5rem; --gap: 0.25rem"><p class="t-k">Billets vendus, 30 jours</p><p class="stat-v">446</p><p class="stat-d"><span class="up">+112</span> sur la période d’avant</p></div>'
        + "</div>"
        + '<div class="inset stack" style="--pad: 1.5rem; --gap: 0.75rem"><p class="t-k">Prochain événement</p>'
        + f'<div class="split" style="align-items: flex-end"><div><p class="h-block">{EV}</p><p class="t-k">Mardi 5 janvier, 20 h</p></div><p class="figure fig-s">14<small>jours</small></p></div>'
        + f'<p class="split small"><span><b class="ink">312 sur 400</b></span>{etat("En avance", "ok", point=True)}</p>{jauge(78, 74, label="312 places vendues sur 400, en avance sur le rythme")}'
        + "</div>"
        + '<div class="stack" style="--gap: 0.5rem"><p class="h-block">Dernières commandes</p><ul class="rows">'
        + ord_li("Léa Martin", "2 billets, Bal folk des Rois", "36,00 €", "il y a 7 min")
        + ord_li("Thomas Renard", "4 billets, Bal folk des Rois", "72,00 €", "il y a 22 min")
        + "</ul></div></div>"
        + bas
    )
    return telephone(corps, 844, "Accueil")


def tel_evenement():
    haut, bas = nav_tel("evenements")
    corps = (
        barre_etat() + haut
        + '<div class="m-body m-head m-pad-bas stack" style="--gap: 0.5rem">'
        + '<p class="crumbs"><a href="#">Événements</a></p>'
        + f'<div class="cluster" style="--gap: 0.75rem"><h3 class="h-screen">{EV}</h3>{etat("En vente", "ok", point=True)}</div>'
        + '<p class="t-k">Mardi 5 janvier 2027, 20 h</p></div>'
        + '<div class="m-tabs">' + onglets(["Vue d’ensemble", "Billetterie", "Participants", "Apparence", "Vente", "Jour J", "Réglages"], "Vue d’ensemble", "Navigation de l’événement") + "</div>"
        # La vue d'ensemble de la planche au téléphone (#barres) : les deux chiffres, puis l'encart titré par la prévision
        + '<div class="m-body stack" style="--gap: 1rem">'
        + '<div class="two">'
        + '<div class="inset stack m-stat" style="--pad: 1.5rem; --gap: 0.25rem"><p class="t-k">Encaissé</p><p class="stat-v">4 998 €</p><p class="stat-d"><span class="up">+1 260 €</span> en 7 jours</p></div>'
        + '<div class="inset stack m-stat" style="--pad: 1.5rem; --gap: 0.25rem"><p class="t-k">Billets vendus</p><p class="stat-v">312</p><p class="stat-d">sur 400</p></div>'
        + "</div>"
        + '<div class="inset stack" style="--pad: 1.5rem; --gap: 0.75rem">'
        + f'<p class="split small"><span><b style="font-weight: 500">Complet vers le 2 janvier</b></span>{etat("En avance", "ok", point=True)}</p>'
        + jauge(78, 74, label="312 places vendues sur 400, en avance sur le rythme")
        + '<p class="t-k">312 sur 400, il reste 88 places.</p></div>'
        + '<div class="stack" style="--gap: 0.25rem"><p class="h-block">Tarifs</p><ul class="rows">'
        + tier("Prévente", "jusqu’au 1<sup>er</sup> décembre", "14,00 €", "120 sur 120", 100, complet=True)
        + tier("Normal", "jusqu’au 5 janvier", "18,00 €", "172 sur 240", 72)
        + "</ul></div></div>"
        + bas
    )
    return telephone(corps, 844, "Un événement")


def tel_commandes():
    haut, bas = nav_tel("commandes")
    li = "".join(
        f'<li class="ord"><div><b>{a}</b><span class="t-k">{n}, {d}</span>'
        + (etat(s, k) if k else etat(s, point=True)) + f'</div><div class="r"><b class="num">{m.split("<")[0]}</b></div></li>'
        for (n, a, e, b, m, c, (s, k), d) in CMD[:6]
    )
    corps = (
        barre_etat() + haut
        + '<div class="m-body m-pad-bas stack" style="--gap: 1rem"><div class="split"><h3 class="h-screen">Commandes</h3>'
        + btn_ic("i-download", "Exporter", "secondary", "md") + "</div>"
        + '<span class="affix">' + ic("i-search") + '<input type="search" placeholder="Nom, e-mail ou numéro" aria-label="Rechercher une commande" /></span>'
        + f'<ul class="rows m-orders">{li}</ul></div>'
        + bas
    )
    return telephone(corps, 844, "Commandes")


def tel_menu():
    """« Plus » : l'organisation (pour en changer), les autres rubriques par groupes, le compte."""
    haut, bas = nav_tel("plus")
    corps = (
        barre_etat()
        + '<div class="m-body m-pad-bas stack" style="--gap: 1.5rem"><h3 class="h-screen">Plus</h3>'
        + f'<button class="side-org m-org-card" type="button" aria-haspopup="menu">{marque_orga()}'
        + f"<span><b>{ORGA}</b><small>Changer d’organisation</small></span>{ic('i-down')}</button></div>"
        + '<div class="m-plus side-nav">'
        + '<div class="side-g"><p class="side-k">Piloter</p>'
        + f'<a href="#">{ic("i-resale")}Revente</a><a href="#">{ic("i-shop")}Boutique</a></div>'
        + f'<div class="side-g"><p class="side-k">Développer</p><a href="#">{ic("i-share")}Marketing</a></div>'
        + f'<div class="side-g"><p class="side-k">Organisation</p><a href="#">{ic("i-palette")}Marque</a><a href="#">{ic("i-team")}Équipe</a><a href="#">{ic("i-settings")}Paramètres</a></div>'
        + f'<div class="side-g"><p class="side-k">Compte</p><a href="#">{avatar(MOI[0], "1.5rem")}{MOI[1]}</a><a href="#">{ic("i-logout")}Se déconnecter</a></div>'
        + "</div>"
        + bas
    )
    return telephone(corps, 844, "« Plus »")


# ---------- Back-office ----------
def back_office():
    liens = ["Tableau de bord", "Organisations", "Acquisition", "Prospection", "Frais de service", "Base de données"]
    nav = "".join(f'<a href="#"{COURANT if i == 0 else ""}>{x}</a>' for i, x in enumerate(liens))
    corps = (
        f'<header class="bo-head"><svg class="logo" aria-hidden="true"><use href="#logo" /></svg><nav aria-label="Back-office">{nav}</nav>'
        f'<span class="cluster" style="--gap: 0.5rem">{avatar("EM")}<span class="small">Élise Morel · Admin</span></span></header>'
        + '<div class="app-content stack" style="--gap: 3rem">'
        + '<div class="stack" style="--gap: 0.5rem"><h3 class="h-screen">Back-office Evoly</h3><p class="t-k">Recherche, indicateurs et signaux de risque, toutes organisations confondues.</p></div>'
        + '<form class="cluster" action="#">' + recherche("Organisation, e-mail, événement, commande, billet, revente", "34rem") + btn("Rechercher", "primary", "md") + "</form>"
        + '<div class="stats is-6" style="--n: 3">'
        + stat("Ventes (30 j)", "48 912 €") + stat("Frais de service (30 j)", "1 874 €", "payés par les acheteurs, TVA comprise")
        + stat("Organisations actives", "37") + stat("Mollie relié", "29 sur 37")
        + stat("Taux de litiges (90 j)", "0,1 %") + stat("Taux de remboursements (90 j)", "1,8 %")
        + "</div>"
        + '<div class="stack" style="--gap: 0.75rem"><p class="h-block">Signaux de risque</p><ul class="rows">'
        + f'<li>{marque_orga("KP", "2rem", "#7a1f35")}<div><b>Kot à projet Namur</b><span class="t-k">Remboursements élevés, première vente il y a moins de 7 jours</span></div>{lien("Ouvrir", label="Ouvrir Kot à projet Namur")}</li>'
        + f'<li>{marque_orga("SD", "2rem", "#1e6bff")}<div><b>Soirées du Dimanche</b><span class="t-k">Événement à forte jauge sans compte de paiement vérifié</span></div>{lien("Ouvrir", label="Ouvrir Soirées du Dimanche")}</li>'
        + "</ul></div></div>"
    )
    return cadre(corps, 1280, None, "Back-office", cls="window")
