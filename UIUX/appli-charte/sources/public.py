# Maquette : connexion et compte, billetterie publique et achat, scanner, dans la nouvelle charte.
# La page de l'événement et la page de vente reprennent celles de la planche validée (charte-situations.html), avec les
# données de la base de démonstration ; ce qui manquait (ordinateur, bas de page, site de l'organisateur) suit leur modèle.
import math
import random

from base import barre_etat, btn, btn_ic, cadre, choix_liste, etat, ic, lien, logo, marque_orga, qr, telephone, ORGA
import perso

EV = "Bal folk des Rois"


def m_top(droite=""):
    return f'<div class="m-top split"><span class="brand">{logo()}</span>{droite}</div>'


def qty(nom, n, moins_off=False):
    d = " disabled" if moins_off else ""
    return (
        f'<span class="qty"><button class="btn btn-secondary btn-md btn-icon" type="button" aria-label="Un billet {nom} de moins"{d}>{ic("i-minus")}</button>'
        f'<output aria-live="polite">{n}</output><button class="btn btn-secondary btn-md btn-icon" type="button" aria-label="Un billet {nom} de plus">{ic("i-plus")}</button></span>'
    )


# ---------- Connexion et compte ----------
# Le nuage de « + » de la charte (fond D, forme 1, retenu le 16 décembre 2026) : des « + » roses, grands au cœur,
# de plus en plus fins vers le bord, sur le bloc de nuit. Deux moitiés qui scintillent l'une après l'autre.
GALET = ((2, 0.09, 0.5), (3, 0.06, 2.3), (5, 0.025, 1.1))


def nuage_plus(W, H, cx, cy, rx, ry, pas=16):
    def lisse(a, b, x):
        t = min(1.0, max(0.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)

    def contour(t):
        return 1 + sum(a * math.cos(m * t + ph) for m, a, ph in GALET)

    moities = ([], [])
    for j in range(int(H // pas) + 1):
        for i in range(int(W // pas) + 1):
            x, y = i * pas + pas / 2, j * pas + pas / 2
            u, v = (x - cx) / rx, (y - cy) / ry
            q = math.hypot(u, v) / contour(math.atan2(v, u))
            pp = 1 - lisse(0.38, 1.0, q)
            if pp < 0.06:
                continue
            a = 1.4 + 2.6 * pp**1.1
            moities[(i + j) % 2].append(
                f'<path d="M{x - a:.1f} {y:.1f}H{x + a:.1f}M{x:.1f} {y - a:.1f}V{y + a:.1f}" stroke-opacity="{0.3 + 0.7 * pp:.2f}"/>'
            )
    return (
        f'<svg class="lg-plus" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
        '<g fill="none" stroke="#ff3d8b" stroke-width="1.7" stroke-linecap="round">'
        f'<g class="p1">{"".join(moities[0])}</g><g class="p2">{"".join(moities[1])}</g></g></svg>'
    )


ACCROCHES = {
    "a": 'Votre prochain souvenir <span>vous attend</span>.',
    "b": "Votre prochaine soirée se remplit.",
    "c": "Bienvenue dans les coulisses.",
}
NOTIFS = [
    ("2 billets vendus", "Bal folk des Rois, tarif Normal"),
    ("1 billet vendu", "Bal folk des Rois, tarif Étudiant"),
    ("4 billets vendus", "Bal folk des Rois, tarif Normal"),
]
# La page de vente d'Evoly, sans réglage, avec la lueur bleue de la planche
STYLE_BAL = {"dispo": "sans", "police": "evoly", "couleurs": "evoly", "fond": "aucun", "galerie": "non"}


def scene(tel=False):
    """La scène de la page d'accueil (validée le 17 décembre) : l'iPhone incliné avec une page de vente, le pass devant,
    les ventes qui arrivent en notification."""
    notifs = "".join(
        f'<div class="lg-notif" style="--i: {i}"><svg class="lg-app" aria-hidden="true"><use href="#symbole" /></svg>'
        f'<p><b>{t}</b><span>{d}</span></p><small>maintenant</small></div>'
        for i, (t, d) in enumerate(NOTIFS)
    )
    return (
        f'<div class="lg-scene{" is-m" if tel else ""}" aria-hidden="true" inert>'
        f'<div class="lg-phone"><i class="lg-island"></i><div class="lg-screen pz" {perso.attrs(STYLE_BAL)}>'
        f'<div class="pv-box">{perso.page_vente("bal", bouton="Réserver")}</div></div></div>'
        f'<div class="lg-pass pz" {perso.attrs(STYLE_BAL)}>{perso.wallet("bal")}</div>'
        f'<div class="lg-notifs">{notifs}</div></div>'
    )


def mur():
    """Le mur des billetteries : des pages de vente d'organisateurs, à leurs couleurs, qui défilent lentement."""
    page = lambda ev, r: f'<div class="lg-tile pz" {perso.attrs(r)}><div class="pv-box">{perso.page_vente(ev, status=False, bouton=perso.EVS[ev]["bouton"])}</div></div>'
    aff = lambda ev: f'<div class="lg-tile is-aff">{perso.affiche(ev)}</div>'
    ex = {ev: r for ev, r, _ in perso.EXEMPLES}
    colonnes = [
        [page("bal", ex["bal"]), aff("nuit"), page("gala", ex["gala"])],
        [aff("bal"), page("nuit", ex["nuit"]), aff("quartier")],
        [page("quartier", ex["quartier"]), aff("gala"), page("bal", {**ex["bal"], "dispo": "sans", "couleurs": "nuit", "police": "evoly"})],
    ]
    cols = "".join(f'<div class="lg-col" style="--k: {k}"><div class="lg-run">{"".join(c)}{"".join(c)}</div></div>' for k, c in enumerate(colonnes))
    return f'<div class="lg-wall" aria-hidden="true" inert>{cols}</div>'


def visuel(v, tel=False):
    t = ACCROCHES[v]
    marque = f'<a class="brand lg-logo" href="https://evoly.me" aria-label="Evoly">{logo("6.5rem" if not tel else "5.5rem")}</a>'
    fond = {
        "a": nuage_plus(390, 360, 270, 120, 230, 200) if tel else nuage_plus(600, 760, 380, 250, 300, 250),
        "b": scene(tel),
        "c": mur(),
    }[v]
    pause = (
        '<button class="lg-pause" type="button" aria-label="Mettre en pause l’animation">'
        f'{ic("i-pause", "ic i-pause")}{ic("i-play", "ic i-play")}</button>'
    )
    return f'<div class="lg-vis is-{v}{" is-m" if tel else ""}">{fond}{marque}<p class="lg-t">{t}</p>{pause}</div>'


def formulaire(k, tel=False, bas=""):
    sociaux = ("Apple", "Google") if tel else ("Google", "Apple")  # Apple d'abord sur iPhone, iPad et Safari (décision du 20 décembre)
    soc = "".join(f'<button class="btn btn-secondary btn-full" type="button">Continuer avec {x}</button>' for x in sociaux)
    titre = (
        '<div class="split"><h3 class="h-block lg-m-h">Connexion</h3><a class="link small lg-m-new" href="#">Créer mon compte</a></div>' if tel else
        '<div class="stack" style="--gap: 0.5rem"><h3 class="h-screen">Connexion</h3><p class="muted">Retrouvez vos événements et vos ventes.</p></div>'
    )
    return (
        f'<form class="auth stack" style="--gap: 2rem" action="#">{titre}'
        f'<div class="stack" style="--gap: 0.75rem">{soc}</div><p class="or">ou</p>'
        '<div class="fields">'
        f'<div class="field"><label for="c-mail-{k}">Adresse e-mail</label><input id="c-mail-{k}" type="email" value="camille.dupont@exemple.be" autocomplete="email webauthn" /></div>'
        f'<div class="field"><div class="field-top"><label for="c-mdp-{k}">Mot de passe</label><a class="link small" href="#">Mot de passe oublié ?</a></div>'
        f'<span class="affix"><input id="c-mdp-{k}" type="password" value="motdepasse12" autocomplete="current-password" /><button class="affix-btn" type="button">Afficher</button></span></div>'
        "</div>"
        '<div class="stack" style="--gap: 1rem"><button class="btn btn-primary btn-full" type="submit">Se connecter</button>'
        '<p class="t-k lg-alt">Sans mot de passe ? <button class="link" type="button">Recevoir un code par e-mail</button></p>'
        f"{bas}</div></form>"
    )


def connexion(v="a"):
    haut = (
        f'<div class="lg-top">{choix_liste("Langue", "Français", None, "is-s")}<span class="lg-sp"></span><span class="t-k">Pas encore de compte ?</span>'
        '<a class="btn btn-secondary btn-sm" href="#">Créer mon compte</a></div>'
    )
    corps = f'<div class="lg">{visuel(v)}<div class="lg-main">{haut}{formulaire(v)}</div></div>'
    noms = {"a": "A. Le nuage de « + », de nuit", "b": "B. La scène de la page d’accueil", "c": "C. Le mur des billetteries"}
    return cadre(corps, 1280, 800, noms[v])


def connexion_tel(v="a"):
    corps = (
        f'<div class="lg-m-band">{barre_etat()}{visuel(v, tel=True)}</div>'
        f'<div class="m-body lg-m-form">{formulaire(v + "m", tel=True)}</div>'
    )
    return cadre(corps, 390, 844, {"a": "A, au téléphone", "b": "B, au téléphone", "c": "C, au téléphone"}[v], cls="phone")


def inscription():
    corps = (
        barre_etat() + m_top('<a class="link small" href="#">Se connecter</a>')
        + '<form class="m-body stack" style="--gap: 2rem" action="#">'
        '<div class="stack" style="--gap: 0.5rem"><h3 class="h-screen">Créer un compte</h3>'
        '<p class="muted">Gratuit, sans carte bancaire. Votre premier événement peut être en ligne dans une minute.</p></div>'
        '<div class="fields">'
        '<div class="field"><label for="n-nom">Votre nom</label><input id="n-nom" type="text" value="Camille Dupont" /></div>'
        '<div class="field"><label for="n-mail">Adresse e-mail</label><input id="n-mail" type="email" value="camille.dupont@exemple.be" /></div>'
        '<div class="field"><label for="n-mdp">Mot de passe</label><span class="affix"><input id="n-mdp" type="password" value="" /><button class="affix-btn" type="button">Afficher</button></span>'
        '<p class="field-help">Au moins 10 caractères.</p></div>'
        "</div>"
        '<button class="btn btn-primary btn-full" type="submit">Créer mon compte</button>'
        "</form>"
    )
    return telephone(corps, 844, "Créer un compte")


def double_auth():
    corps = (
        barre_etat() + m_top()
        + '<form class="m-body stack" style="--gap: 2rem" action="#">'
        f'<div class="stack" style="--gap: 1rem"><span class="tile tile-quiet" aria-hidden="true" style="--tile: 3.5rem">{ic("i-lock")}</span>'
        '<h3 class="h-screen">Double authentification</h3>'
        '<p class="muted">Saisissez le code à 6 chiffres de votre application d’authentification.</p></div>'
        '<div class="field"><label for="tf-code">Code ou code de secours</label>'
        '<input id="tf-code" class="otp is-focus" type="text" inputmode="numeric" autocomplete="one-time-code" value="482 913" />'
        '<p class="field-help">Téléphone indisponible ? Saisissez un de vos codes de secours.</p></div>'
        '<button class="btn btn-primary btn-full" type="submit">Valider</button>'
        "</form>"
    )
    return telephone(corps, 844, "Double authentification")


def securite():
    corps = (
        '<div class="split auth-top">'
        f'<a class="link small cluster" style="--gap: 0.25rem" href="#">{ic("i-back", "ic ic-sm")}Retour</a>'
        f"{logo('5.5rem')}<span></span></div>"
        '<div class="auth stack" style="--gap: 2rem; width: min(100%, 32rem)">'
        '<div class="stack" style="--gap: 0.5rem"><h3 class="h-screen">Sécurité du compte</h3>'
        '<p class="muted">Protégez votre compte : à chaque connexion, un code à 6 chiffres de votre application d’authentification '
        "(Google Authenticator, 1Password, Authy…) vous sera demandé. Scannez ce QR code, puis saisissez le code affiché.</p></div>"
        f'<div class="inset cluster" style="--pad: 1.5rem; --gap: 1.5rem; align-items: center">{qr(cls="qr is-s")}'
        '<div class="stack" style="--gap: 0.5rem; flex: 1; min-width: 12rem"><p class="t-k">Clé à saisir à la main :</p>'
        '<p class="key">JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP</p></div></div>'
        '<div class="field"><label for="s-code">Code</label><input id="s-code" class="otp" type="text" inputmode="numeric" placeholder="123 456" /></div>'
        '<button class="btn btn-primary btn-full" type="button">Activer la double authentification</button>'
        "</div>"
    )
    return cadre(corps, 1280, 860, "Sécurité du compte")


# ---------- Billetterie publique ----------
def pub_top(m=True):
    cls = "pub-top is-m" if m else "pub-top"
    return (
        f'<div class="{cls}"><span class="who">{marque_orga(taille="1.75rem")}<span>{ORGA}</span></span></div>'
    )


def pub_foot(m=True):
    cls = "pub-foot is-m" if m else "pub-foot"
    return f'<div class="{cls}"><span>© 2026 {ORGA}</span><b>Billetterie propulsée par Evoly</b></div>'


def cover(titre_html, sous, hauteur=None, status=True):
    h = f' style="height: {hauteur}"' if hauteur else ""
    s = barre_etat() if status else ""
    return f'<div class="cover"{h} aria-hidden="true">{s}<p class="cover-t">{titre_html}</p><p class="cover-s">{sous}</p></div>'


def site_orga():
    contenu = f'<div class="pz" {perso.attrs(SANS_REGLAGE)} style="height: 100%">{perso.page_orga("bal")}</div>'
    return cadre(contenu, 390, 844, "La page de l’organisation, sans réglage", cls="phone pub")


SANS_REGLAGE = {"dispo": "sans", "police": "evoly", "couleurs": "evoly", "fond": "aucun", "galerie": "oui"}


def page_evenement_tel():
    contenu = f'<div class="pz" {perso.attrs(SANS_REGLAGE)} style="height: 100%">{perso.page_vente("bal")}</div>'
    return cadre(contenu, 390, 844, "Page de vente, allégée", cls="phone pub")


def page_evenement_bas():
    contenu = f'<div class="pz" {perso.attrs(SANS_REGLAGE)} style="height: 100%">{perso.page_vente_bas("bal")}</div>'
    return cadre(contenu, 390, 844, "Plus bas sur la même page", cls="phone pub")


def page_evenement_ordi():
    contenu = f'<div class="pz" {perso.attrs(SANS_REGLAGE)}>{perso.page_vente_ordi("bal")}</div>'
    return cadre(contenu, 1280, None, "Sur ordinateur", cls="window pub")


def coordonnees(refus=False):
    k = "r" if refus else "c"
    notice = (
        f'<div class="notice state-ko" role="alert" id="co-refus-{k}"><svg class="state-ic" aria-hidden="true"><use href="#s-ko" /></svg>'
        "<p><b>Paiement refusé par votre banque.</b> Rien n’a été prélevé : réessayez, ou payez avec une autre carte. "
        "Vos places restent réservées pendant <b class=\"num\">6 min</b>.</p></div>"
        if refus else ""
    )
    frais = (
        '<span class="cluster" style="--gap: 0.125rem">Frais de service<button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="À propos des frais de service">'
        + ic("i-info") + "</button></span>"
    )
    conditions = f'<p class="t-k">{perso.REMBOURSEMENT} En payant, vous acceptez les conditions de vente de l’organisateur et les conditions d’utilisation d’Evoly.</p>'
    bouton = (
        f'<button class="btn btn-primary btn-full" type="submit" aria-describedby="co-refus-{k}">{ic("i-lock")}Payer 38,06 €</button>' + conditions
        if refus else
        '<button class="btn btn-primary btn-full is-busy" type="submit" aria-busy="true"><span class="spin" aria-hidden="true"></span>Paiement en cours</button>' + conditions
    )
    corps = (
        barre_etat()
        + f'<div class="m-appbar is-title">{btn_ic("i-back", "Retour", "ghost", "")}<p class="h-block">Vos coordonnées</p></div>'
        + '<form class="m-body stack" style="--gap: 1.5rem" action="#">' + notice
        + '<div class="fields"><div class="two">'
        + f'<div class="field"><label for="co-pre-{k}">Prénom</label><input id="co-pre-{k}" type="text" value="Léa" autocomplete="given-name" /></div>'
        + f'<div class="field"><label for="co-nom-{k}">Nom</label><input id="co-nom-{k}" type="text" value="Martin" autocomplete="family-name" /></div></div>'
        + f'<div class="field"><label for="co-mail-{k}">Adresse e-mail</label><input id="co-mail-{k}" type="email" value="lea.martin@exemple.be" autocomplete="email" aria-describedby="co-mail-h-{k}" />'
        + f'<p class="field-help" id="co-mail-h-{k}">Vos billets y seront envoyés.</p></div>'
        + f'<label class="choice"><input class="check" type="checkbox" /><span>Recevoir les actualités de l’organisateur</span></label>'
        + "</div>"
        + '<div class="inset recap" style="--pad: 1rem 1.25rem">'
        + '<p class="split"><span>2 × Normal</span><span class="num">36,00 €</span></p>'
        + f'<p class="split">{frais}<span class="num">2,06 €</span></p>'
        + '<p class="split total"><b>Total</b><b class="num">38,06 €</b></p>'
        + '<a class="link small" href="#">Ajouter un code promo</a></div>'
        + f'<div class="stack" style="--gap: 0.75rem">{bouton}</div>'
        + "</form>"
    )
    return cadre(corps, 390, 844, "Paiement refusé" if refus else "Paiement en cours", cls="phone pub")


def billet():
    corps = (
        barre_etat()
        + '<div class="m-body stack" style="--gap: 1.5rem; padding-top: 1.5rem">'
        + '<div class="stack" style="--gap: 0.5rem"><p class="cluster" style="--gap: 0.5rem"><svg class="state-ic state-ok" aria-hidden="true" style="--state-c: var(--positive); width: 1.5rem; height: 1.5rem"><use href="#s-ok" /></svg><span class="h-screen">C’est réservé</span></p>'
        + '<p class="muted">Vos billets ont été envoyés à <span class="adr">lea.martin@<wbr>exemple.be.</span></p></div>'
        + '<div class="ticket"><div class="ticket-top stack" style="--gap: 0.25rem"><p class="t-k">Billet 1 sur 2 · Normal</p>'
        + f'<p class="h-block">{EV}</p><p class="t-k">Mardi 5 janvier 2027, 20 h · Salle des fêtes, Wépion</p></div>'
        + '<div class="ticket-cut" aria-hidden="true"></div>'
        + f'<div class="ticket-bot">{qr()}<p class="ticket-who"><b>Léa Martin</b><span class="t-k num">7HMC R2XV</span></p></div></div>'
        + '<div class="tk-pager">'
        + f'<button class="btn btn-secondary btn-md btn-icon" type="button" aria-label="Billet précédent" disabled>{ic("i-back")}</button>'
        + '<p class="t-k num" aria-live="polite">Billet 1 sur 2</p>'
        + f'<button class="btn btn-secondary btn-md btn-icon" type="button" aria-label="Billet suivant">{ic("i-fwd")}</button></div>'
        + f'<div class="stack tk-actions" style="--gap: 0.75rem">{btn("Ajouter à Apple Wallet", "secondary", "md")}{btn("Télécharger le PDF", "secondary", "md")}</div>'
        + "</div>"
    )
    return cadre(corps, 390, 844, "Billet", cls="phone pub")


def retrouver():
    corps = (
        barre_etat() + pub_top()
        + '<form class="m-body stack" style="--gap: 2rem; padding-top: 2.5rem" action="#">'
        + '<div class="stack" style="--gap: 0.5rem"><h3 class="h-screen">Retrouver mes billets</h3>'
        + '<p class="muted">Indiquez l’adresse e-mail utilisée lors de l’achat : vous recevrez un lien vers vos billets pour chaque événement à venir.</p></div>'
        + '<div class="field"><label for="r-mail">Adresse e-mail</label><input id="r-mail" type="email" value="lea.martin@exemple.be" autocomplete="email" /></div>'
        + '<button class="btn btn-primary btn-full" type="submit">Recevoir mes liens</button></form>'
        + '<div style="margin-top: auto">' + pub_foot() + "</div>"
    )
    return cadre(corps, 390, 844, "Retrouver mes billets", cls="phone pub")


def mes_billets():
    corps = (
        barre_etat() + m_top()
        + '<form class="m-body stack" style="--gap: 2rem; padding-top: 2.5rem" action="#">'
        + '<div class="stack" style="--gap: 0.5rem"><h3 class="h-screen">Mes billets</h3>'
        + '<p class="muted">Retrouvez tous vos billets Evoly, quel que soit l’organisateur : saisissez l’adresse utilisée pour vos achats, vous recevrez un lien de connexion.</p></div>'
        + '<div class="field"><label for="mb-mail">Adresse e-mail</label><input id="mb-mail" type="email" placeholder="vous@exemple.be" autocomplete="email" /></div>'
        + '<button class="btn btn-primary btn-full" type="submit">Recevoir mon lien</button></form>'
    )
    return telephone(corps, 844, "Mes billets, tous organisateurs")


# ---------- Scanner (toujours de nuit) ----------
def haut_scan(hors_ligne=False):
    return (
        barre_etat("21:07", not hors_ligne)
        + '<div class="m-appbar scan-bar">'
        + btn_ic("i-close", "Quitter le scanner", "ghost", "")
        + f'<div><p class="h-block">{EV}</p><p class="t-k">Entrée principale</p></div>'
        + '<p class="scan-count"><b class="num">213</b><span class="t-k">sur 312</span></p></div>'
    )


def scanner_accueil():
    corps = (
        barre_etat()
        + '<div class="m-body m-center stack" style="--gap: 2rem">'
        + f'<div class="stack" style="--gap: 1rem; align-items: center"><span class="tile tile-quiet" aria-hidden="true" style="--tile: 3.5rem">{ic("i-scan")}</span>'
        + '<h3 class="h-screen">Scanner Evoly</h3><p class="muted">Ouvrez le lien que l’organisateur vous a envoyé pour commencer à scanner les billets.</p></div>'
        + '<button class="btn btn-secondary btn-full" type="button">Me connecter pour scanner</button></div>'
    )
    return cadre(corps, 390, 844, "Scanner, sans lien", cls="phone", nuit=True)


def scan(etat_, titre, lignes, actions, k):
    vf = {"ok": "is-ok", "warn": "is-warn", "ko": "is-ko"}[etat_]
    role = "alert" if etat_ == "ko" else "status"
    corps = (
        haut_scan()
        + '<div class="m-body stack scan-body" style="--gap: 1.5rem">'
        + f'<div class="viewfinder {vf}" aria-hidden="true"><i></i></div>'
        + f'<div class="scan-res state-{etat_}" role="{role}"><svg class="state-ic" aria-hidden="true"><use href="#s-{etat_}" /></svg>'
        + f'<div class="stack" style="--gap: 0.25rem"><p class="h-screen">{titre}</p>{lignes}</div></div>'
        + actions + "</div>"
    )
    return cadre(corps, 390, 844, k, cls="phone", nuit=True)


def scanner_etats():
    suivant = '<div class="scan-act"><button class="btn btn-primary btn-full" type="button">Scanner le suivant</button></div>'
    return [
        scan("ok", "Billet valide", '<p class="muted nom">Léa Martin · Normal</p><p class="t-k">Billet 1 sur 2</p>', suivant, "Billet valide"),
        scan("warn", "Déjà scanné", '<p class="muted nom">Thomas Renard · Normal</p><p class="t-k">Scanné à 20:42, entrée principale</p>',
             '<div class="stack scan-act" style="--gap: 0.75rem"><button class="btn btn-secondary btn-full" type="button">Voir le billet</button>'
             '<button class="btn btn-primary btn-full" type="button">Scanner le suivant</button></div>', "Déjà scanné"),
        scan("ko", "Billet désactivé", '<p class="muted">Revendu : ce billet ne permet plus d’entrer.</p><p class="t-k nom">Noah Delvaux · Normal</p>', suivant, "Billet désactivé · Revendu"),
        scan("ko", "Autre événement", '<p class="muted">Ce billet est pour un autre événement : Les Marées en concert, mardi 19 janvier. Ne laissez pas entrer.</p>', suivant, "Autre événement"),
        scan("ko", "Billet inconnu", '<p class="muted">Ce QR code ne correspond à aucun billet. Ne laissez pas entrer.</p>', suivant, "Billet inconnu"),
        sans_reseau(),
    ]


def sans_reseau():
    """Sans réseau, rien ne s'arrête : l'avis le dit, sans bloquer (repris de la planche)."""
    corps = (
        haut_scan(hors_ligne=True)
        + '<div class="m-body stack scan-body" style="--gap: 1.5rem">'
        + f'<div class="notice state-warn" role="status">{ic("i-wifi-off")}<p><b>Hors ligne.</b> Les scans continuent : 14 seront envoyés au retour du réseau.</p></div>'
        + '<div class="viewfinder" aria-hidden="true"><i></i></div>'
        + '<p class="t-k" style="text-align: center">Placez le QR code dans le cadre.</p>'
        + '<div class="scan-act"><button class="btn btn-secondary btn-full" type="button">Chercher un nom</button></div></div>'
    )
    return cadre(corps, 390, 844, "Sans réseau", cls="phone", nuit=True)


CONNEXION_CSS = r"""
/* ===== Deuxième tour : la connexion, plus vivante (retour du porteur du 22 décembre) ===== */
.lg { display: grid; grid-template-columns: 37.5rem minmax(0, 1fr); height: 100%; }
.lg-vis { position: relative; display: flex; flex-direction: column; justify-content: space-between; gap: 2rem; overflow: hidden; isolation: isolate; padding: 2.5rem 3rem 3rem; }
.lg-vis > * { position: relative; z-index: 2; }
.lg-vis .lg-plus, .lg-vis .lg-scene, .lg-vis .lg-wall { position: absolute; z-index: 0; }
.lg-logo { align-self: flex-start; margin-right: 0; }
/* Cibles de 24 px au moins sans rien déplacer : la zone cliquable déborde, une marge négative la compense */
.lg-logo { display: inline-flex; align-items: center; min-height: 1.5rem; margin-block: -0.1375rem; }
.frame.phone .lg-logo { margin-block: -0.234375rem; }
.auth :is(.field-top, .lg-alt) .link { display: inline-flex; align-items: center; min-height: 1.5rem; margin-block: -0.125rem; }
.lg-t { margin: 0; max-width: 11ch; font-family: var(--font-display); font-size: 4.25rem; font-weight: 400; line-height: 1; letter-spacing: -0.02em; text-wrap: balance; }
.lg-vis.is-a, .lg-vis.is-c { background: var(--encre); color: #ffffff; }
.lg-vis.is-a .brand, .lg-vis.is-c .brand { color: #ffffff; }
.lg-vis.is-a .lg-t span { color: #85858f; }
.lg-main { display: flex; flex-direction: column; padding: 1.5rem 2.5rem 2.5rem; }
.lg-main .auth { margin: auto; width: min(100%, 25rem); }
.lg-top { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; }
.lg-top .select { width: auto; }
.lg-sp { flex: 1; }
.lg-alt { margin: 0; text-align: center; }
button.link { padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
button.link.small { font-size: 0.875rem; line-height: 1.45; }
/* Scanner : quand la hauteur manque, le viseur (carré de la planche) cède la place d'abord (après un scan, il
   s'efface : voir TEXTE_CSS) ; si le résultat ne tient toujours pas, il défile sous « Scanner le suivant », qui reste
   en bas de l'écran, sous le pouce. La marge du bas est portée par l'action, sur
   son fond plein : rien ne passe sous le bouton. Les noms du résultat ne se coupent jamais d'un trait d'union ; le
   titre et les phrases en prennent un quand le texte très agrandi rend la carte étroite (moins de 14 rem), plutôt
   qu'une coupure brute (« correspon / d »).
   Rien ne change au texte normal, même à 320 px ; au texte agrandi, voir TEXTE_CSS (base.py) */
.frame.phone > .scan-body { flex-shrink: 1; min-height: 0; overflow-y: auto; padding-bottom: 0; }
.scan-body > .viewfinder { flex: 0 1 auto; min-height: 6rem; }
.scan-body > :not(.viewfinder) { flex-shrink: 0; }
.scan-body > .scan-act { position: sticky; bottom: 0; padding-bottom: var(--s-5); background: var(--bg); box-shadow: 0 calc(-1 * var(--s-4)) var(--s-4) var(--bg); }
.scan-res { container-type: inline-size; }
.scan-res > .stack { flex: 1; min-width: 0; overflow-wrap: anywhere; hyphens: manual; }
@container (max-width: 14rem) { .scan-res :is(.h-screen, .stack > p:not(.nom)) { hyphens: auto; hyphenate-limit-chars: 8 4 4; } }
/* Le focus reste visible sur les panneaux d'encre : un anneau blanc */
.lg-vis.is-a, .lg-vis.is-c { --focus: #ffffff; }
/* Rien ne bouge plus de 5 secondes sans bouton pause (décision du 18 décembre) */
.lg-pause { position: absolute; right: 1.5rem; bottom: 1.5rem; z-index: 3; display: inline-grid; place-items: center; width: var(--h-s); height: var(--h-s); padding: 0;
  border: 0; border-radius: 0.75rem; corner-shape: var(--corner); background: rgb(255 255 255 / 0.14); color: #ffffff; cursor: pointer; }
.lg-pause:hover { background: rgb(255 255 255 / 0.22); }
.lg-vis.is-b .lg-pause { background: var(--surface-2); color: var(--ink); }
.lg-pause .ic { width: 1rem; height: 1rem; }
.lg-pause .i-play, .lg-vis.is-paused .lg-pause .i-pause { display: none; }
.lg-vis.is-paused .lg-pause .i-play { display: block; }
.lg-vis.is-paused, .lg-vis.is-paused * { animation-play-state: paused !important; }
.lg-vis.is-m .lg-pause { right: 1rem; bottom: 1rem; }
.lg-top .t-k { margin: 0; }

/* A : le nuage de « + » qui scintille */
.lg-plus { inset: 0; width: 100%; height: 100%; animation: lg-derive 16s ease-in-out infinite alternate; }
.lg-plus .p1 { animation: lg-scint 4.5s ease-in-out infinite alternate; }
.lg-plus .p2 { animation: lg-scint 4.5s ease-in-out -2.25s infinite alternate; }
@keyframes lg-scint { from { opacity: 1; } to { opacity: 0.35; } }
@keyframes lg-derive { from { transform: translate(0, 0); } to { transform: translate(-12px, 8px); } }

/* B : la scène de la page d'accueil, les ventes en notification */
.lg-vis.is-b { justify-content: flex-start; color: var(--encre); background: radial-gradient(60% 48% at 64% 64%, #ffffff 0%, rgb(255 255 255 / 0) 72%), #efeff2; }
.lg-vis.is-b .lg-t { font-size: 3.25rem; max-width: 12ch; }
.lg-scene { inset: 0; }
.lg-phone { position: absolute; left: 19rem; top: 14.5rem; box-sizing: border-box; width: 246px; height: 511px; padding: 9px; border-radius: 40px; background: #0b0b0e;
  box-shadow: inset 0 0 0 1.5px #3a3a40, 0 40px 80px -30px rgb(18 18 22 / 0.45), 0 18px 36px -18px rgb(18 18 22 / 0.35);
  transform: perspective(1600px) rotateY(-20deg) rotateX(8deg) rotateZ(5deg); transform-origin: 50% 60%; animation: lg-flotte 7s ease-in-out infinite alternate; }
.lg-screen { position: relative; width: 228px; height: 493px; overflow: hidden; border-radius: 31px; background: #ffffff; }
.lg-screen .pv-box { zoom: 0.5846; border-radius: 0; box-shadow: none; }
.lg-island { position: absolute; z-index: 3; top: 18px; left: 50%; width: 64px; height: 18px; margin-left: -32px; border-radius: 999px; background: #000000; }
.lg-pass { position: absolute; left: 4.5rem; top: 27rem; width: 21.4375rem; height: 29.375rem; transform-origin: 0 0;
  filter: drop-shadow(0 22px 26px rgb(18 18 22 / 0.4)); transform: perspective(1200px) rotateY(14deg) rotateZ(-7deg) scale(0.56); animation: lg-flotte 8s ease-in-out -2s infinite alternate; }
.lg-notifs { position: absolute; left: 2.5rem; top: 13.5rem; z-index: 2; width: 19rem; height: 4.5rem; }
.lg-notif { position: absolute; inset: 0; display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 0.875rem; border-radius: 1.125rem;
  background: rgb(255 255 255 / 0.94); color: var(--encre); box-shadow: 0 12px 32px -12px rgb(18 18 22 / 0.3), 0 0 0 1px rgb(18 18 22 / 0.06);
  opacity: 0; animation: lg-notif 9s var(--ease-out) infinite; animation-delay: calc(var(--i) * 3s); }
.lg-notif p { flex: 1; min-width: 0; margin: 0; font-size: 0.8125rem; line-height: 1.3; }
.lg-notif b { display: block; font-weight: 600; } .lg-notif span { color: #55555f; }
.lg-notif small { align-self: flex-start; font-size: 0.6875rem; color: #85858f; }
.lg-app { flex: none; box-sizing: border-box; width: 2.25rem; height: 2.25rem; padding: 0.4375rem; border-radius: 0.625rem; background: var(--encre); fill: var(--rose); color: var(--rose); }
@keyframes lg-notif { 0% { opacity: 0; transform: translateY(-12px) scale(0.98); } 4%, 30% { opacity: 1; transform: none; } 34%, 100% { opacity: 0; transform: translateY(6px) scale(0.98); } }
@keyframes lg-flotte { from { translate: 0 0; } to { translate: 0 -10px; } }

[data-theme="nuit"] .lg-vis.is-b { color: #f4f4f6; background: radial-gradient(60% 48% at 64% 64%, #2c2c33 0%, rgb(44 44 51 / 0) 72%), #18181c; }

/* C : le mur des billetteries */
.lg-wall { inset: -35% -30% -35% -25%; display: grid; grid-template-columns: repeat(3, 10.25rem); justify-content: center; align-content: start; gap: 1rem; transform: rotate(-9deg); }
.lg-run { display: grid; gap: 1rem; animation: lg-defile 70s linear infinite; }
.lg-col:nth-child(2) .lg-run { animation-direction: reverse; margin-top: -8rem; }
@keyframes lg-defile { from { transform: translateY(0); } to { transform: translateY(calc(-50% - 0.5rem)); } }
.lg-tile { width: 10.25rem; height: 355px; overflow: hidden; border-radius: 1rem; box-shadow: 0 12px 30px -12px rgb(0 0 0 / 0.6); }
.lg-tile .pv-box { zoom: 0.4205; border-radius: 0; box-shadow: none; }
.lg-tile.is-aff { height: 205px; }
.lg-tile.is-aff .aff { zoom: 0.488; width: calc(21 * var(--u)); height: calc(26.25 * var(--u)); }
.lg-vis.is-c::after { content: ""; position: absolute; inset: 0; z-index: 1;
  background: linear-gradient(180deg, rgb(18 18 22 / 0.9) 0%, rgb(18 18 22 / 0.78) 14%, rgb(18 18 22 / 0.28) 34%, rgb(18 18 22 / 0.3) 55%, rgb(18 18 22 / 0.94) 84%); }
/* Au téléphone, le mur passe sous un voile égal : le logo, la phrase et la barre d'état y restent lisibles à tout instant */
.lg-vis.is-m.is-c::after { background: rgb(18 18 22 / 0.74); }

/* Au téléphone : le panneau en haut, le formulaire dessous */
.lg-m-band { position: relative; flex: none; height: 13.5rem; overflow: hidden; }
.lg-m-band > .status { position: absolute; inset: 0 0 auto; z-index: 3; }
.lg-m-band:has(.is-a) > .status, .lg-m-band:has(.is-c) > .status { color: #ffffff; }
.lg-m-band:has(.is-b) > .status { color: var(--encre); }
[data-theme="nuit"] .lg-m-band:has(.is-b) > .status { color: #f4f4f6; }
.lg-vis.is-m { position: absolute; inset: 0; gap: 1rem; padding: 3.5rem 1.25rem 1.5rem; }
.lg-vis.is-m .lg-t { font-size: 2rem; max-width: 13ch; }
.lg-vis.is-m.is-b .lg-t { font-size: 1.375rem; max-width: 11rem; }
/* Au téléphone, la scène tient dans le bandeau : l'iPhone à droite, coupé par le bas, la vente qui arrive à gauche */
.lg-scene.is-m .lg-phone { left: 14.75rem; top: 3.25rem; transform-origin: 0 0; transform: perspective(1600px) rotateY(-20deg) rotateX(8deg) rotateZ(5deg) scale(0.5); }
.lg-scene.is-m .lg-pass { display: none; }
.lg-scene.is-m .lg-notifs { left: 1.25rem; top: 9.75rem; width: 13.5rem; height: 3.5rem; }
.lg-scene.is-m .lg-notif { padding: 0.625rem 0.75rem; }
.lg-scene.is-m .lg-notif small { display: none; }
.lg-m-form { display: flex; flex-direction: column; padding-top: 1.5rem; }
.lg-m-form .auth { margin: 0; }
.lg-m-new { display: inline-flex; align-items: center; min-height: 1.5rem; }
.lg-m-h { font-size: 1.375rem; }
@media (prefers-reduced-motion: reduce) {
  .lg-plus, .lg-plus g, .lg-phone, .lg-pass, .lg-run { animation: none !important; }
  .lg-notif { animation: none; }
  .lg-notif:first-child { opacity: 1; }
  .lg-pause { display: none; }
}
"""
