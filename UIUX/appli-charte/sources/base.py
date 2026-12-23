# Maquette « L'application Evoly dans la nouvelle charte » : les morceaux communs.
# Les styles et le sprite viennent tels quels de la planche validée (charte-situations.html, 16 décembre 2026) ;
# ce fichier n'ajoute que ce que l'application demande en plus (feuille APPLI_CSS), et les aides pour écrire les écrans.
# Les données des écrans sont celles de la base de démonstration (Les Nuits Mosanes), pour comparer au pixel plus tard.
import os
import pathlib
import re

ICI = pathlib.Path(__file__).resolve().parent
SP = ICI.parent
REF = pathlib.Path(os.environ.get("CHARTE", SP / "ref/charte-situations.html"))  # une copie de UIUX/charte-situations.html
NBSP, NNBSP = "\u00a0", "\u202f"


# ---------- Ce qui vient de la planche validée ----------
def charte():
    s = REF.read_text(encoding="utf-8")
    css = s[s.index("<style>") + len("<style>") : s.index("</style>")]
    i = s.index('<svg width="0" height="0"')
    j = s.index("</svg>", i) + len("</svg>")
    sprite = s[i:j]
    icone = re.search(r'<link rel="icon"[^>]*>', s).group(0)
    return css, sprite, icone


# Pictogrammes en plus, provisoires comme ceux de la planche (dessinés au trait de Hugeicons en attendant le paquet)
SYMBOLES = {
    # Boutique : un sac
    "i-shop": '<path d="M5.5 8h13l-1 11.5a2 2 0 0 1-2 1.5h-7a2 2 0 0 1-2-1.5z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" />',
    # Image : un cadre, une colline, un soleil
    "i-image": '<rect x="3" y="4.5" width="18" height="15" rx="3.5" /><circle cx="8.5" cy="9.5" r="1.75" /><path d="m3.5 17 5-4.5 4 3.5 3-2.5 5 4" />',
    # Télécharger
    "i-download": '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4.5 16.5v1a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-1" />',
    # Monter et descendre (l'ordre des sections)
    "i-up": '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />',
    "i-dn": '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5" />',
    # Copier
    # Poignée pour glisser : six points
    "i-drag": '<circle cx="9" cy="6.5" r="1.25" /><circle cx="15" cy="6.5" r="1.25" /><circle cx="9" cy="12" r="1.25" /><circle cx="15" cy="12" r="1.25" /><circle cx="9" cy="17.5" r="1.25" /><circle cx="15" cy="17.5" r="1.25" />',
    "i-copy": '<rect x="8.5" y="8.5" width="12" height="12" rx="3" /><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" />',
}


def symboles_en_plus():
    return "".join(f'<symbol id="{i}" viewBox="0 0 24 24">{c}</symbol>' for i, c in SYMBOLES.items())


# ---------- Typographie française (reprise du générateur de la charte) ----------
def typo(t):
    t = re.sub(r" ([;?!])", NNBSP + r"\1", t)
    t = re.sub(r" :(?=\s|$)", NBSP + ":", t)
    t = t.replace("« ", "«" + NBSP).replace(" »", NBSP + "»")
    t = re.sub(r"(\d) (%|€|px|mm|ms|minutes)(?!\w)", r"\1" + NBSP + r"\2", t)
    t = re.sub(r"(\d) (h|min|j)(?![\w’'])", r"\1" + NBSP + r"\2", t)
    t = re.sub(r"(\d) (?=[a-zà-ÿ])", r"\1" + NBSP, t)
    # « 19 h 30 » ne se coupe pas avant les minutes ; un code postal reste avec sa ville (« 5100 Wépion »)
    t = re.sub("(\\d" + NBSP + "h) (\\d{2})(?!\\d)", r"\1" + NBSP + r"\2", t)
    t = re.sub(r"(?<![\d,.])(\d{4,5}) (?=[A-ZÀ-Ý])", r"\1" + NBSP, t)
    t = re.sub(r"(?<![\d,])(\d{1,3}) (\d{3})(?!\d)", r"\1" + NNBSP + r"\2", t)
    t = re.sub(r"(?<![\d,])(\d{1,3}) (\d{3})(?!\d)", r"\1" + NNBSP + r"\2", t)
    return t


def typo_html(h):
    """Typographie de tout le texte ; un nombre et le mot qui le suit (« 14 seront », « 5 janvier ») et « e-mail » vont
    dans une balise qui ne se coupe jamais (.nb), sauf dans un SVG, une liste d'options ou une zone de texte, où une
    balise ajoutée ne s'afficherait pas. Devant « : ; ! ? », les trois dernières lettres du mot vont avec le signe
    dans la même balise : Chromium compte le signe dans le mot et laissait deux lettres seules (« préle- / vé : »).
    Trois et pas quatre : une césure qui tombe au bord de la balise perd son trait d'union (« événe / ment : »), et la
    césure garde déjà quatre lettres au moins sur la ligne suivante (hyphenate-limit-chars), jamais au bord."""
    out, sans = [], 0
    groupe = re.compile("(?<![\\d,.\u202f])(\\d(?:[\\d,.]|\u202f(?=\\d))*)" + NBSP + "([A-Za-zÀ-ÿ’']{2,})")
    ponct = re.compile("([A-Za-zÀ-ÿ]{1,3})([" + NBSP + NNBSP + "][:;!?])")
    for p in re.split(r"(<[^>]*>)", h):
        if p.startswith("<"):
            p = re.sub(r'((?:aria-label|alt|title|placeholder|value)=")([^"]*)(")', lambda m: m.group(1) + typo(m.group(2)) + m.group(3), p)
            m = re.match(r"<(/?)(svg|option|textarea)\b", p)
            if m and not p.endswith("/>"):
                sans += -1 if m.group(1) else 1
        else:
            p = typo(p)
            if not sans:
                p = groupe.sub(lambda m: '<span class="nb">' + m.group(1) + NBSP + m.group(2) + "</span>", p)
                p = re.sub(r"(?<![\w-])([Ee]-mails?)(?![\w-])", r'<span class="nb">\1</span>', p)
                p = ponct.sub(lambda m: '<span class="nb">' + m.group(1) + m.group(2) + "</span>", p)
        out.append(p)
    return "".join(out)


# ---------- QR code décoratif (celui de la planche : pas un vrai code) et logo ----------
def qr(n=25, cls="qr"):
    import random

    hasard = random.Random(1048)
    m = [[hasard.random() < 0.5 for _ in range(n)] for _ in range(n)]

    def repere(cx, cy):
        for dy in range(-1, 8):
            for dx in range(-1, 8):
                x, y = cx + dx, cy + dy
                if 0 <= x < n and 0 <= y < n:
                    bord = dx in (0, 6) or dy in (0, 6)
                    coeur = 2 <= dx <= 4 and 2 <= dy <= 4
                    m[y][x] = (0 <= dx <= 6 and 0 <= dy <= 6) and (bord or coeur)

    for cx, cy in ((0, 0), (n - 7, 0), (0, n - 7)):
        repere(cx, cy)
    for i in range(8, n - 8):
        m[6][i] = m[i][6] = i % 2 == 0
    d = "".join(f"M{x} {y}h1v1h-1z" for y in range(n) for x in range(n) if m[y][x])
    return f'<svg class="{cls}" viewBox="0 0 {n} {n}" shape-rendering="crispEdges" aria-hidden="true"><path d="{d}" /></svg>'


def logo(largeur="5rem"):
    return f'<svg class="logo" aria-hidden="true" style="width: {largeur}"><use href="#logo" /></svg>'


# ---------- Petits morceaux ----------
def ic(n, cls="ic"):
    return f'<svg class="{cls}" aria-hidden="true"><use href="#{n}" /></svg>'


def etat(texte, k=None, point=False):
    """Badge d'état A : texte en encre sur gris ; pastille pleine pour un résultat, point pour un état en cours ou neutre."""
    if k and not point:
        return f'<span class="state state-{k}"><svg class="state-ic" aria-hidden="true"><use href="#s-{k}" /></svg>{texte}</span>'
    cls = f"state state-{k}" if k else "state"
    return f'<span class="{cls}"><i class="state-pt" aria-hidden="true"></i>{texte}</span>'


def btn(texte, k="secondary", taille="md", icone=None, attrs=""):
    t = f" btn-{taille}" if taille else ""
    i = ic(icone) if icone else ""
    return f'<button class="btn btn-{k}{t}" type="button"{attrs}>{i}{texte}</button>'


def btn_ic(icone, label, k="ghost", taille="sm"):
    t = f" btn-{taille}" if taille else ""
    return f'<button class="btn btn-{k}{t} btn-icon" type="button" aria-label="{label}">{ic(icone)}</button>'


def lien(texte, cls="link small", label=None):
    a = f' aria-label="{label}"' if label else ""
    return f'<a class="{cls}" href="#"{a}>{texte}</a>'


def avatar(initiales, taille=None):
    s = f' style="--size: {taille}"' if taille else ""
    return f'<span class="avatar"{s}>{initiales}</span>'


ROSE = "#ff3d8b"


def marque_orga(initiales="NM", taille="2rem", couleur="var(--org-c)"):
    encre = "; color: var(--org-on)" if couleur == "var(--org-c)" else ""
    return f'<span class="org-mark" style="--c: {couleur}; --size: {taille}{encre}">{initiales}</span>'


def onglets(items, actif, label="Navigation"):
    """Des onglets qui mènent à d'autres pages : des liens, la page ouverte en aria-current, comme la barre latérale
    (relecture du 22 décembre : un onglet ARIA annonçait un panneau qui n'existe pas)."""
    out = []
    for it in items:
        nom, n = (it if isinstance(it, tuple) else (it, None))
        c = f'<span class="count">{n}</span>' if n is not None else ""
        cur = COURANT if nom == actif else ""
        out.append(f'<a class="tab" href="#"{cur}>{nom}{c}</a>')
    return f'<nav class="tabs" aria-label="{label}">{"".join(out)}</nav>'


def segmente(items, actif, label, taille=""):
    b = "".join(f'<button type="button" aria-pressed="{"true" if x == actif else "false"}">{x}</button>' for x in items)
    cls = f"segmented {taille}".strip()
    return f'<span class="{cls}" role="group" aria-label="{label}">{b}</span>'


def jauge(pct, rythme=None, fine=False, pleine=False, label=""):
    cls = "gauge" + (" is-thin" if fine else "") + (" is-full" if pleine else "")
    m = f'<i class="gauge-m" style="--m: {rythme}%"></i>' if rythme is not None else ""
    return f'<div class="{cls}" role="img" aria-label="{label}"><span style="--w: {pct}%"></span>{m}</div>'


def feuille(mois, jour, brouillon=False):
    """Feuille de date (la « DateLeaf » A3) : gris des surfaces, mois en petit, jour en titre."""
    cls = "dleaf is-draft" if brouillon else "dleaf"
    return f'<span class="{cls}" aria-hidden="true"><small>{mois}</small><b>{jour}</b></span><span class="sr">{jour} {mois}</span>'


def avis(texte, k=None, icone=None):
    s = f" state-{k}" if k else ""
    i = ic(icone) if icone else f'<svg class="state-ic" aria-hidden="true"><use href="#s-{k or "info"}" /></svg>'
    return f'<div class="notice{s}">{i}<p>{texte}</p></div>'


def champ(label, valeur="", id_="", aide=None, taille="is-m", type_="text", affix=None, opt=False, placeholder=""):
    v = f' value="{valeur}"' if valeur else ""
    p = f' placeholder="{placeholder}"' if placeholder else ""
    a = f'<p class="field-help">{aide}</p>' if aide else ""
    lab = f'<label for="{id_}">{label}</label>'
    if opt:
        lab = f'<div class="field-top">{lab}<span class="opt small">Facultatif</span></div>'
    inp = f'<input id="{id_}" type="{type_}"{v}{p} />'
    if affix:
        cote, contenu = affix
        if cote == "ic":
            inp = f'<span class="affix {taille}">{ic(contenu)}{inp}</span>'
        else:
            inp = f'<span class="affix {taille}">{inp}<span class="affix-t">{contenu}</span></span>'
    return f'<div class="field {taille}">{lab}{inp}{a}</div>'


def choix_liste(label, valeur, largeur=None, taille="is-m"):
    w = f' style="width: {largeur}"' if largeur else ""
    return f'<span class="select"{w}><select class="input {taille}" aria-label="{label}"><option>{valeur}</option></select></span>'


def recherche(placeholder, largeur="18rem", taille="is-m"):
    return (
        f'<span class="affix {taille}" style="width: {largeur}">{ic("i-search")}'
        f'<input type="search" placeholder="{placeholder}" aria-label="Rechercher" /></span>'
    )


def table(entetes, lignes, cls="table"):
    th = "".join(f'<th class="r">{h[1:]}</th>' if h.startswith(">") else f"<th>{h}</th>" for h in entetes)
    corps = []
    for ligne in lignes:
        tr_cls = ""
        if isinstance(ligne, tuple) and len(ligne) == 2 and isinstance(ligne[1], str) and ligne[1].startswith("tr:"):
            ligne, tr_cls = ligne[0], ligne[1][3:]
        tds = []
        for h, c in zip(entetes, ligne):
            if h.startswith(">"):
                tds.append(f'<td class="r">{c}</td>')
            elif h == "" and "btn-icon" in str(c):
                tds.append(f'<td class="w-act">{c}</td>')
            else:
                tds.append(f"<td>{c}</td>")
        tc = f' class="{tr_cls}"' if tr_cls else ""
        corps.append(f"<tr{tc}>{''.join(tds)}</tr>")
    return f'<div class="table-wrap"><table class="{cls}"><thead><tr>{th}</tr></thead><tbody>{"".join(corps)}</tbody></table></div>'


def stat(k, v, d=None, up=None):
    dd = ""
    if up or d:
        u = f'<span class="up">{up}</span> ' if up else ""
        dd = f'<p class="stat-d">{u}{d or ""}</p>'
    return f'<div class="stat"><p class="t-k">{k}</p><p class="stat-v">{v}</p>{dd}</div>'


def menu_actions(quoi=None):
    """Le bouton « … » d'une ligne : son nom dit de quelle ligne il s'agit (« Actions pour EVO-KQW8-WZ82 »)."""
    return btn_ic("i-more", f"Actions pour {quoi}" if quoi else "Actions", "ghost", "sm")


# ---------- Barres et cadres ----------
NAV = [
    ("Piloter", [("accueil", "i-home", "Accueil", None), ("evenements", "i-cal", "Événements", "5"), ("commandes", "i-order", "Commandes", None), ("revente", "i-resale", "Revente", None), ("boutique", "i-shop", "Boutique", None), ("finances", "i-card", "Finances", None)]),
    ("Développer", [("marketing", "i-share", "Marketing", None)]),
    ("Organisation", [("marque", "i-palette", "Marque", None), ("equipe", "i-team", "Équipe", None), ("parametres", "i-settings", "Paramètres", None)]),
]
ORGA = "Les Nuits Mosanes"
COURANT = ' aria-current="page"'


def compte(n):
    return f'<span class="count">{n}</span>' if n else ""
MOI = ("CD", "Camille Dupont", "Propriétaire")


def barre(courant, tiroir=False):
    groupes = []
    for titre, liens in NAV:
        a = "".join(
            f'<a href="#"{COURANT if k == courant else ""}>{ic(i)}{nom}{compte(n)}</a>'
            for k, i, nom, n in liens
        )
        groupes.append(f'<div class="side-g"><p class="side-k">{titre}</p>{a}</div>')
    fermer = btn_ic("i-close", "Fermer le menu", "ghost", "") if tiroir else ""
    return (
        f'<aside class="side{" is-drawer" if tiroir else ""}" data-theme="nuit" aria-label="Navigation de l’espace organisateur">'
        f'<div class="side-top"><a class="side-brand" href="#" aria-label="Evoly, accueil"><svg class="logo" aria-hidden="true"><use href="#logo" /></svg></a>{fermer}</div>'
        f'<button class="side-org" type="button" aria-haspopup="menu">{marque_orga()}'
        f"<span><b>{ORGA}</b><small>Organisation</small></span>{ic('i-down')}</button>"
        f'<nav class="side-nav" aria-label="Rubriques">{"".join(groupes)}</nav>'
        f'<div class="side-foot">{avatar(MOI[0])}<span><b>{MOI[1]}</b><small>{MOI[2]}</small></span></div>'
        "</aside>"
    )


def barre_etat(heure="9:41", reseau=True):
    wifi = "i-wifi" if reseau else "i-wifi-off"
    return (
        f'<p class="status" aria-hidden="true">{heure}<span><svg class="ic"><use href="#i-signal" /></svg>'
        f'<svg class="ic"><use href="#{wifi}" /></svg><svg class="ic"><use href="#i-battery" /></svg></span></p>'
    )


def cadre(contenu, w, h=None, k=None, cls="window", theme=True, nuit=False, extra=""):
    """Un écran à sa taille réelle. theme : suit le réglage Jour / Nuit ; nuit : toujours de nuit (le scanner)."""
    hh = f"; height: {h}px" if h else ""
    t = ' data-theme="nuit"' if nuit else (' data-suit data-theme="jour"' if theme else ' data-theme="jour"')
    titre = f'<p class="frame-k">{k}</p>' if k else ""
    return f'<div class="fit" style="--w: {w}px">{titre}<div class="frame {cls}" data-w="{w}"{t} style="--w: {w}px{hh}"{extra}>{contenu}</div></div>'


def appli(courant, main, h=None, k=None, vide=False):
    """vide : le premier jour, sans événement (la barre ne compte rien)."""
    nav = barre(courant)
    if vide:
        nav = re.sub(r'<span class="count">\d+</span>', "", nav)
    return cadre(f'{nav}<div class="app-main">{main}</div>', 1280, h, k, cls="window app")


def tete(titre, fil=None, infos=None, actions=None, badge=None, onglets_=None, sous=None):
    f = ""
    if fil:
        f = '<p class="crumbs">' + '<i aria-hidden="true">/</i>'.join(f'<a href="#">{x}</a>' for x in fil) + "</p>"
    b = f'<div class="cluster" style="--gap: 0.75rem"><h3 class="h-screen">{titre}</h3>{badge}</div>' if badge else f'<h3 class="h-screen">{titre}</h3>'
    i = f'<p class="t-k">{infos}</p>' if infos else ""
    gauche = f'<div class="stack" style="--gap: 0.5rem">{b}{i}</div>'
    a = f'<div class="cluster">{actions}</div>' if actions else ""
    corps = f'<div class="split" style="align-items: flex-start">{gauche}{a}</div>'
    return f'<header class="page-head">{f}{corps}{onglets_ or ""}{sous or ""}</header>'


def telephone(contenu, h=844, k=None, theme=True, nuit=False):
    return cadre(contenu, 390, h, k, cls="phone", theme=theme, nuit=nuit)


TAB_BAS = [("accueil", "i-home", "Accueil"), ("evenements", "i-cal", "Événements"), ("commandes", "i-order", "Commandes"), ("finances", "i-card", "Finances"), ("plus", "i-more", "Plus")]


def nav_tel(courant, titre_court=None):
    """Au téléphone, les onglets du bas, comme aujourd'hui (choix du porteur, 22 décembre 2026) : rien en haut."""
    bas = '<nav class="m-tabbar" aria-label="Rubriques">' + "".join(
        f'<a href="#"{COURANT if k == courant else ""}>{ic(i)}<span>{nom}</span></a>' for k, i, nom in TAB_BAS
    ) + "</nav>"
    return "", bas


# ---------- Ce que l'application ajoute à la planche ----------
APPLI_CSS = r"""
/* ===== Maquette de l'application : morceaux en plus de la planche ===== */
/* La couleur de l'organisation et de ses événements : celle d'un événement créé sans choisir (le bleu de la page d'accueil
   et de la planche, sa marque en #1E6BFF, sa lueur et son dégradé tels que la page de l'événement les montre) */
:root { --org-c: #1e6bff; --org-on: #ffffff; --org: #3b6dff; --org-from: #1a2a66; --org-to: #0b1230; }
/* Réglage de la maquette : un organisateur en bordeaux (teinte de la page d'accueil), boutons compris ou non */
main:is([data-org="bordeaux"], [data-org="boutons"]) { --org-c: #7a1f35; --org: #c4405f; --org-from: #4d1222; --org-to: #1d060c; }

/* Cadres larges de l'application : 1 280 px, comme les captures d'aujourd'hui (réduits à la largeur disponible) */
.frame.app { display: grid; grid-template-columns: 15.5rem minmax(0, 1fr); align-items: stretch; }
.frame.app > .side { min-height: 100%; }
/* La nuit, la barre et le contenu partagent l'encre : un filet les sépare */
.frame.app[data-theme="nuit"] > .side { box-shadow: inset -1px 0 0 var(--line); }
.side-top { display: flex; align-items: center; justify-content: space-between; }
.side .count { font-size: 0.8125rem; font-weight: 500; }

/* Feuille de date : la feuille A3, en gris des surfaces */
.dleaf { display: inline-grid; flex: none; place-content: center; justify-items: center; width: 2.75rem; height: 3rem;
  border-radius: var(--r-sm); corner-shape: var(--corner); background: var(--surface); line-height: 1; }
.dleaf small { font-size: 0.6875rem; font-weight: 500; color: var(--ink-soft); }
.dleaf b { margin-top: 0.1875rem; font-family: var(--font-display); font-size: 1.125rem; font-weight: 500; }
.dleaf.is-draft { background: transparent; box-shadow: inset 0 0 0 1px var(--line-strong); }
.evcell { display: flex; align-items: center; gap: var(--s-3); }
.evcell b, .evcell .t-k { display: block; }
.evcell b { font-weight: 500; }
.gcell { display: grid; gap: var(--s-2); min-width: 13rem; }
.gcell .split { font-size: 0.875rem; }
.slow { color: var(--warning-deep); }
.table td b.w5, .rows b.w5 { font-weight: 500; }

/* Mini graphique de l'accueil : barres grises, aujourd'hui en rose avec son chiffre */
.spark { display: flex; align-items: flex-end; gap: 3px; height: 4.5rem; padding-top: 1rem; position: relative; }
.spark i { flex: 1; min-width: 4px; height: var(--h); border-radius: 2px 2px 0 0; background: var(--chart-bar); }
.spark i.is-now { background: var(--chart-now); }
.spark b { position: absolute; top: 0; right: 0; font-size: 0.75rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.stats.with-spark { grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.3fr); }

/* L'encart « Prochain événement » : l'ancien bandeau rose, en encart gris */
.inset.next { display: grid; grid-template-columns: minmax(0, 1.2fr) 11rem minmax(0, 1fr); gap: var(--s-6); align-items: center; }
/* Le grand chiffre de l'encart du rythme garde la taille de la planche ; celui du prochain événement, 72 px */
.inset.next .figure { font-size: 4.5rem; margin-top: 0; }
.next-f { container-type: inline-size; }

/* Listes à filets : lignes de 56 px au moins (les tarifs et les commandes gardent la forme de la planche) */
.rows > li:not(.tier):not(.ord) { display: flex; align-items: center; gap: var(--s-3); min-height: 3.5rem; box-sizing: border-box; }
.rows > li:not(.tier) > div { flex: 1; min-width: 0; }
.rows > li .r { flex: none; text-align: right; }
.rows > li:not(.tier) > div > b, .rows > li:not(.tier) > div > span.t-k, .rows > li:not(.tier) > div > a { display: block; }
.rows > li > div > b { font-weight: 500; }
.todo .ic { color: var(--ink-soft); }

/* Téléphone : les onglets du bas */
.phone { display: flex; flex-direction: column; }
/* Le haut d'un écran ne rétrécit jamais : la barre d'état garde ses 44 px et le titre sa place d'un écran à l'autre ;
   ce qui dépasse se coupe en bas, comme une page qu'on fait défiler */
.frame > .status, .phone > :not(.m-scroll) { flex-shrink: 0; }
.m-tabbar { position: absolute; inset: auto 0 0; z-index: 3; display: grid; grid-template-columns: repeat(5, minmax(min-content, 1fr)); column-gap: var(--s-1);
  padding: 0.375rem 0.25rem 1.75rem; background: var(--bg); box-shadow: inset 0 1px 0 var(--line); container-type: inline-size; }
.m-tabbar a { display: grid; justify-items: center; gap: 0.25rem; padding-top: 0.375rem; font-size: 0.6875rem; font-weight: 500; color: var(--ink-soft); text-decoration: none; }
.m-tabbar a .ic { width: 1.5rem; height: 1.5rem; }
.m-tabbar a[aria-current] { color: var(--ink); }
.m-tabbar a[aria-current] span { font-weight: 600; }
/* Un libellé long élargit sa colonne au lieu de chevaucher son voisin (4 px au moins entre deux libellés) ; sous
   375 px, les libellés passent à 10 px, comme la barre d'onglets d'iOS. Une langue qui ne tient pas a sa clé courte */
@container (max-width: 23.4375rem) { .m-tabbar a { font-size: 0.625rem; } }
/* Texte très agrandi, ou page zoomée à 200 % : sous 16 rem (ce que demande l'allemand), les libellés ne tiennent plus
   côte à côte. La barre garde ses cinq cibles en icônes seules ; le libellé reste le nom du lien, lu par les lecteurs
   d'écran (la barre d'iOS ne grandit pas ses libellés non plus). Rien ne change au texte normal, même à 320 px */
@container (max-width: 16rem) {
  .m-tabbar a span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  /* Sans libellé, chaque cible garde 44 px de haut (en px : la taille d'un doigt ne suit pas celle du texte) */
  .m-tabbar a { min-height: 44px; }
}
.m-pad-bas { padding-top: var(--s-5); }
/* Onglets en liens ; barre du haut d'un sous-écran : le titre prend la place, l'action va au bord */
a.tab { text-decoration: none; }
/* « 1er » : l'exposant ne grandit pas la ligne */
sup { line-height: 0; }
/* Au téléphone, le titre d'un onglet est à la même hauteur d'un écran à l'autre, avec ou sans bouton à côté */
.m-pad-bas:not(.m-head) > :first-child { min-height: var(--h-m); }
.m-pad-bas:not(.m-head) > .h-screen:first-child { display: flex; align-items: center; }
.m-appbar.is-title > .h-block { flex: 1; min-width: 0; }
/* Un réglage qui ne change plus : sa valeur en texte, à la hauteur des listes voisines */
.field .ro-k { justify-self: start; font-weight: 500; font-size: 0.9375rem; }
.field .ro-v { display: flex; align-items: center; min-height: var(--h-m); margin: 0; }
.m-scroll { flex: 1; min-height: 0; overflow: hidden; }
.side.is-drawer { width: auto; height: 100%; padding: var(--s-4) 0.75rem var(--s-6); }
.side.is-drawer .side-brand .logo { width: 5.5rem; }
.m-plus { padding: var(--s-2) 1.25rem 6rem; }
.m-plus .side-g a { min-height: 3rem; font-size: 1rem; color: var(--ink); }
/* Les entrées du menu ne se coupent jamais d'un trait d'union (« Para-mètres », « Se décon-necter ») : au texte agrandi,
   « Se » et « déconnecter » passent l'un sous l'autre ; pour que chaque mot tienne en entier jusqu'à 320 px à 200 %, le
   menu garde des marges en pixels au texte agrandi (plus bas, dans le bloc du texte agrandi) */
.m-plus { hyphens: manual; }
/* Plancher de contraste (relecture du 22 décembre) : le gris pâle de la planche (#85858F) ne porte plus de texte sur fond
   clair ni sur le lien ouvert de la barre ; il garde les filets, les points et les pictogrammes */
.m-plus .side-k, .side-g a .count, .crumbs i { color: var(--ink-soft); }

/* Billetterie publique : la lueur prend la couleur de l'organisateur (réglage), la charte d'Evoly sinon */
main[data-org="boutons"] .pub { --btn-org: #7a1f35; --p-btn: #7a1f35; --p-btn-on: #ffffff; }
main[data-org="boutons"] .pub .btn-primary { background: var(--btn-org); color: #ffffff; }
main[data-org="boutons"] .pub .qty .btn-secondary:not(:disabled) { color: var(--btn-org); }
.cover, .pub-hero { background:
    radial-gradient(120% 90% at 85% 10%, var(--org) 0%, transparent 60%),
    linear-gradient(160deg, var(--org-from), var(--org-to)); }
.pub-top { display: flex; align-items: center; justify-content: space-between; gap: var(--s-4); min-height: 4rem; padding: 0 var(--s-7); box-shadow: inset 0 -1px 0 var(--line); }
.pub-top.is-m { min-height: 3.5rem; padding: 0 1.25rem; }
.pub-top .who { display: flex; align-items: center; gap: var(--s-3); font-weight: 500; }
.pub-top .by { display: flex; align-items: center; gap: var(--s-2); font-size: 0.8125rem; color: var(--ink-soft); }
.pub-top .by .logo { width: 3.5rem; }
.pub-hero { color: #ffffff; padding: var(--s-9) var(--s-7) var(--s-8); }
.pub-hero .t { margin: 0; max-width: 16ch; font-family: var(--font-display); font-size: 4rem; font-weight: 500; line-height: 0.95; letter-spacing: -0.02em; }
.pub-hero .s { margin-top: var(--s-4); color: rgba(255, 255, 255, 0.82); }
.pub-grid { display: grid; grid-template-columns: minmax(0, 1fr) 24rem; gap: var(--s-8); padding: var(--s-7) var(--s-7) var(--s-8); }
.facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s-6); }
.facts .t-k { margin-bottom: var(--s-2); }
.pub-foot { display: flex; justify-content: space-between; gap: var(--s-4); padding: var(--s-6) var(--s-7); border-top: 1px solid var(--line); font-size: 0.875rem; color: var(--ink-soft); }
.pub-foot.is-m { flex-direction: column; padding: var(--s-6) 1.25rem 6rem; }
.pub-foot b { font-weight: 500; color: var(--ink); }
.buy-col { display: grid; gap: var(--s-4); align-content: start; }
.buy-col .total { padding-top: var(--s-4); border-top: 1px solid var(--line); }
/* Un seul filet au-dessus du total, comme la planche */
.buy-col .rows > li:last-child { border-bottom: 0; }
.cards-ev { display: grid; gap: var(--s-5); }
.card-ev { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: var(--s-4); align-items: center; }
.card-ev .mini { aspect-ratio: 1; border-radius: var(--r-md); corner-shape: var(--corner); display: flex; align-items: flex-end; padding: 0.625rem;
  color: #ffffff; font-family: var(--font-display); font-size: 0.875rem; font-weight: 500; line-height: 1.05; }
.card-ev b { display: block; font-weight: 500; }
.next-big .cover { height: auto; min-height: 12rem; border-radius: var(--r-lg); corner-shape: var(--corner); }
/* Titres d'en-tête : la taille de chaque disposition passe par --ctr (en rem) ; au téléphone, --ct0 (la même taille en
   px, au texte normal) et --ctc (plafond en % de la largeur de l'écran) servent à la règle de TEXTE_CSS */
.cover .cover-t { font-size: var(--ctr, 3.25rem); }
.next-big .cover .cover-t { --ctr: 2.25rem; --ct0: 36px; --ctc: 13; }
.pub .rows.buy > li { min-height: 4rem; }
.wait { font-size: 0.875rem; }

/* Connexion et compte */
.auth-lang { font-size: 0.875rem; font-weight: 500; color: var(--ink-soft); }
.otp { letter-spacing: 0.5em; font-variant-numeric: tabular-nums; text-align: center; font-size: 1.25rem !important; }
.key { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 0.875rem; overflow-wrap: anywhere; }
.qr.is-s { width: 9rem; height: 9rem; }

/* Back-office */
.bo-head { display: flex; align-items: center; gap: var(--s-5); padding: var(--s-5) var(--s-7); box-shadow: inset 0 -1px 0 var(--line); }
.bo-head .logo { width: 5rem; }
.bo-head nav { display: flex; gap: var(--s-1); flex: 1; }
.bo-head nav a { display: inline-flex; align-items: center; min-height: var(--h-s); padding: 0 0.75rem; border-radius: 0.625rem; corner-shape: var(--corner);
  font-size: 0.875rem; font-weight: 500; color: var(--ink-soft); text-decoration: none; }
.bo-head nav a[aria-current] { background: var(--surface-2); color: var(--ink); font-weight: 600; }
.stats.is-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: var(--s-6); }

/* Marque : aperçu de la billetterie */
.swatches { display: flex; gap: var(--s-2); flex-wrap: wrap; }
.swatch { width: 2.625rem; height: 2.625rem; border-radius: var(--r-md); corner-shape: var(--corner); background: var(--sw); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08); }
.swatch[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ink); }
.preview-mini { border-radius: var(--r-lg); corner-shape: var(--corner); overflow: hidden; box-shadow: 0 0 0 1px var(--line); }

/* Réglages de la maquette : un bouton flottant, un panneau qu'on cache */
.tune-b { position: fixed; right: var(--s-4); bottom: var(--s-4); z-index: 40; box-shadow: 0 8px 24px rgb(18 18 22 / 0.16); }
.tune { box-sizing: border-box; max-height: calc(100dvh - 6rem); overflow-y: auto; position: fixed; right: var(--s-4); bottom: calc(var(--s-4) + 3.25rem); z-index: 40; width: min(24rem, calc(100vw - 2rem));
  max-height: calc(100vh - 6rem); overflow: auto; padding: var(--s-5); border-radius: var(--r-xl); corner-shape: var(--corner);
  background: var(--bg); box-shadow: var(--shadow-float, 0 16px 48px rgb(18 18 22 / 0.18)), 0 0 0 1px var(--line); }
.tune fieldset { margin: 0 0 var(--s-5); padding: 0; border: 0; }
.tune legend { margin-bottom: var(--s-2); padding: 0; font-size: 0.875rem; font-weight: 500; }
.tune .segmented { display: flex; flex-wrap: wrap; }
.tune .segmented button { white-space: normal; text-align: left; }
.tune .t-k { font-size: 0.8125rem; }
/* Au téléphone : « Réglages » dans le sommaire (le bouton flottant couvrait le sommaire), le panneau en bas, ses choix
   empilés sous 480 px ; une phrase dit d'agrandir les écrans d'ordinateur, réduits pour tenir */
.tune-t { display: none; font: inherit; cursor: pointer; background: transparent; }
.ds-hint { display: none; }
@media (max-width: 43.75rem) {
  .tune-b { display: none; }
  .ds-toc .tune-t { display: inline-flex; align-items: center; min-height: var(--h-s); padding: 0 0.875rem; border: 1px solid var(--line-strong); border-radius: var(--r-pill);
    corner-shape: var(--corner); font-size: 0.875rem; font-weight: 500; color: var(--ink); }
  .tune { bottom: var(--s-4); }
  .ds-hint { display: block; margin-top: var(--s-4); font-size: 0.875rem; color: var(--ink-soft); }
}
@media (max-width: 30rem) {
  .tune .segmented { display: flex; flex-direction: column; align-items: stretch; }
}

/* Écran d'aujourd'hui (réglage « Montrer ») */
.avant { display: none; width: 100%; height: auto; border-radius: var(--r-lg); corner-shape: var(--corner); box-shadow: 0 0 0 1px var(--line); }
main[data-voir="avant"] .fit:not([data-sans-avant]) > .frame { display: none; }
main[data-voir="avant"] .fit > .avant { display: block; }
.frames .avant { max-width: 24.375rem; }
main[data-voir="avant"] .fit[data-sans-avant]::after { content: "Écran nouveau : pas d’équivalent aujourd’hui"; display: block; margin-top: var(--s-2); font-size: 0.8125rem; color: var(--ink-soft); }
main[data-voir="avant"] .fit[data-sans-avant]:not([data-sans-avant=""])::after { content: attr(data-sans-avant); }


/* Chiffres : le grand chiffre rose en plus petit (un seul par écran), et son unité */
.figure.fig-m { margin: 0; font-size: 2.75rem; line-height: 1; letter-spacing: -0.03em; }
.figure.fig-s { margin: 0; font-size: 3rem; line-height: 0.85; }
.figure small { margin-left: 0.25rem; font-family: var(--font-text); font-size: 0.875rem; font-weight: 500; letter-spacing: 0; color: var(--ink-soft); }
.notice > .btn { flex: none; align-self: center; margin-left: auto; }
.rows.tickets > li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 8rem auto; gap: var(--s-5); align-items: center; }
.table tr.is-total td { border-top: 1px solid var(--line-strong); }
.brand-grid { display: grid; grid-template-columns: minmax(0, 1fr) 20rem; gap: var(--s-8); align-items: start; }
.brand-grid .set-sec:first-child { border-top: 0; padding-top: 0; }
.brand-prev { position: sticky; top: var(--s-6); }
.m-drawer { position: absolute; inset: 0; z-index: 4; display: flex; flex-direction: column; }
.m-drawer .side { flex: 1; }
.dialog-foot .dlg-more { margin-right: auto; align-self: center; }
.m-orders .r { display: grid; justify-items: end; gap: 0.25rem; }


.dialog > .fields { margin-top: var(--s-5); }
.segmented button { white-space: nowrap; }
.stats.is-6 > .stat:nth-child(3n + 1) { padding-left: 0; border-left: 0; }
.table.is-tight th, .table.is-tight td { padding-left: 0.5rem; padding-right: 0.5rem; }
.table td.nw, .table td .nw { white-space: nowrap; }
.two.is-top { align-items: start; }
.choices { display: grid; gap: var(--s-3); }

/* Liste de ce qui change */
.changes { display: grid; gap: 0; margin: var(--s-7) 0 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
.change { display: grid; grid-template-columns: 2.5rem minmax(0, 1fr) 13rem; gap: var(--s-5); padding: var(--s-5) 0; border-bottom: 1px solid var(--line); align-items: start; }
.change-n { font-family: var(--font-display); font-size: 1.25rem; font-weight: 500; line-height: 1.3; color: var(--ink-soft); }
.change h3 { margin: 0 0 var(--s-1); font-family: var(--font-display); font-size: 1.125rem; font-weight: 500; line-height: 1.3; }
.change p { color: var(--ink-soft); max-width: 62ch; }
.change-src { font-size: 0.8125rem; color: var(--ink-soft); text-align: right; }
@media (max-width: 40rem) {
  .change { grid-template-columns: 2rem minmax(0, 1fr); }
  .change-src { grid-column: 2; text-align: left; }
}

/* ===== Corrections de la relecture du 22 décembre ===== */
/* Les champs prennent la police du texte et l'encre, jamais la police du navigateur */
.affix input, .affix select { font: inherit; color: inherit; }
/* Champ de recherche : une indication trop longue pour le champ (« Nom, e-mail ou numéro » à 320 px et 200 %) finit
   par des points de suspension, au lieu d'une coupe qui ressemble à un mot coupé (« Nom, e- ») ; le champ garde son nom
   pour les lecteurs d'écran (« Rechercher une commande »). Seulement la recherche : ailleurs, une valeur qui touche le
   bord à un pixel près (« Automatique » dans la marque) se lirait « Automatiq… » */
.affix input[type="search"] { text-overflow: ellipsis; }
/* Onglets du bas : l'onglet actif se lit aussi par sa forme, un trait d'encre comme les onglets du haut */
.m-tabbar a { position: relative; }
/* L'anneau du focus d'un onglet est plus près de l'onglet que celui de la charte (1 px au lieu de 3) : la barre
   touche les bords de l'écran, et l'anneau du premier onglet en sortait d'un pixel. Il reste dehors : l'onglet n'a pas
   de retrait, un anneau tracé dedans passerait sur son libellé */
.m-tabbar a:focus-visible { outline-offset: 1px; }
.m-tabbar a[aria-current]::before { content: ""; position: absolute; top: 0; left: 50%; width: 1.5rem; height: 0.1875rem; margin-left: -0.75rem;
  border-radius: 0 0 0.1875rem 0.1875rem; background: var(--ink); }
/* La nuit, une fenêtre prend la surface de ce qui flotte (comme le menu), sur un voile plus dense */
[data-theme="nuit"] .dialog { background: var(--surface); box-shadow: 0 0 0 1px var(--line), var(--shadow-float); }
[data-theme="nuit"] .scrim { background: rgb(0 0 0 / 0.6); }
/* Dans la fenêtre de nuit, grise elle aussi, le gris d'un bouton secondaire monte d'un cran, comme dans un encart */
[data-theme="nuit"] .dialog :is(.btn-secondary, .state) { --state-bg: var(--surface-2); background: var(--surface-2); }
[data-theme="nuit"] .dialog .btn-secondary:hover { background: var(--line-strong); }
/* Clé de double authentification : la police du texte, chiffres tabulaires */
.key { font-family: var(--font-text); font-variant-numeric: tabular-nums; letter-spacing: 0.04em; }
/* Commandes au téléphone : le badge sous le nom, le montant seul à droite */
.m-orders .ord > div:first-child { display: flex; flex-direction: column; align-items: flex-start; gap: 0.25rem; }
.m-orders .ord > div:first-child .state { margin-top: 0.25rem; }
/* Texte agrandi : un badge plus large que sa colonne (« Remboursée en partie » à 200 %) passe à la ligne, sans sortir de l'écran */
.m-orders .ord .state { box-sizing: border-box; max-width: 100%; white-space: normal; }
.m-orders .ord { align-items: flex-start; }
.m-orders .ord > .r { flex: none; }
/* Encarts chiffrés du téléphone : 28 px comme la planche, réduits avec la largeur de l'encart sans jamais passer sous
   18 px, et sans séparer « € » de son nombre ; au-delà de cinq chiffres, l'application écrit la forme courte (123 k€,
   1,2 M€), le montant exact pour les lecteurs d'écran. Texte agrandi : sous 17,25 rem (360 px à 115 %), les deux
   encarts l'un sous l'autre ; 320 px au texte normal fait 17,5 rem et les garde côte à côte, comme la planche */
.m-stat { container-type: inline-size; }
.m-stat .stat-v { font-size: max(1.125rem, min(1.75rem, 23.6cqi)); white-space: normal; overflow-wrap: normal; }
.m-body:has(> .two > .m-stat) { container: stats / inline-size; }
@container (max-width: 17.25rem) { .two:has(> .m-stat) { grid-template-columns: minmax(0, 1fr); } }
/* Au téléphone, le chiffre ne rapetisse jamais quand le texte grandit. Côte à côte, il garde sa taille du texte normal
   (28 px, ou 23,6 % de l'encart, qui fait alors la moitié de l'écran moins 76 px) en plancher, quitte à prendre sur la
   marge intérieure de l'encart ; l'un sous l'autre, il grandit jusqu'à 23,6 % de l'encart à 200 % (l'écran moins
   176 px), le même plafond à toutes les tailles de texte */
.frame.phone .m-stat .stat-v { font-size: max(1.125rem, min(28px, calc(11.8 * var(--vw) - 17.936px)), min(1.75rem, 23.6cqi)); }
@container stats (max-width: 17.25rem) { .frame.phone .m-stat .stat-v { font-size: max(1.125rem, min(1.75rem, calc(23.6 * var(--vw) - 41.536px))); } }
/* Un badge dans une pile garde la taille de son texte */
.stack > .state { align-self: flex-start; }
/* Premier jour : l'état vide de l'accueil */
.first-empty { padding-block: var(--s-7); }
"""

# Texte agrandi au téléphone : émis en dernier (page.py), pour passer après les règles des polices et de la vente
TEXTE_CSS = r"""
/* ===== Texte agrandi au téléphone (réglage du système, jusqu'à 200 %) : rien ne sort de l'écran =====
   Les seuils sont en rem : ils ne jouent que quand le texte grandit, jamais au texte normal, même à 320 px.
   Un mot plus large que sa boîte (une adresse e-mail, « Retrouver » à 200 % sur 320 px) passe à la ligne ;
   break-word ne change rien tant que les mots tiennent. */
.frame.phone { container-name: tel; overflow-wrap: break-word; }
/* L'appareil ne grandit pas avec le texte : la barre d'état (44 px) et la zone de l'indicateur d'accueil (20 à 28 px)
   gardent leurs pixels, comme sur un iPhone. Au texte normal, rien ne change (2,75 rem font 44 px) */
.frame.phone .status { height: 44px; padding: 0 28px 0 32px; font-size: 15px; }
.frame.phone .status span { gap: 6px; }
.frame.phone .status .ic { width: 18px; height: 18px; }
/* Barre d'achat : collée en bas de l'écran, elle garde les marges du texte normal (16 px, et 15 px dans son bouton) ;
   seul son texte grandit, comme la barre d'état et la barre du bas. Avec des marges en rem, elle prenait 42 à 47 % de
   l'écran à 200 %. Le bas de l'écran garde ses 20 px */
.frame.phone .pv > .buybar { padding-top: 16px; padding-bottom: calc(16px + 20px); gap: 16px; }
.frame.phone .pv > .buybar .btn { min-height: 50px; padding-block: 15px; }
.frame.phone .m-tabbar { padding-bottom: 28px; }
/* Un avis garde son icône à côté du texte tant que le texte a 12 rem ; au-delà (texte très agrandi), l'icône passe
   au-dessus et le texte prend toute la largeur. Au texte normal, même à 320 px, il reste à côté */
.frame.phone .notice { flex-wrap: wrap; row-gap: var(--s-2); }
.frame.phone .notice > p { flex: 1 1 12rem; min-width: 0; }
/* Tarifs : le nom et le prix gardent au moins 8 rem ; sinon (texte très agrandi), le choix de la quantité ou l'état
   passe dessous, à gauche, comme les réglages d'iOS aux grandes tailles. Au texte normal, rien ne change, même à 320 px */
.frame.phone .rows.buy > li { flex-wrap: wrap; row-gap: var(--s-2); }
.frame.phone .rows.buy > li > div { flex: 1 1 8rem; min-width: 0; }
.frame.phone .rows.buy > li > div > .t-k { white-space: nowrap; }
/* Billet : le QR est une image, à sa taille du texte normal (192 px), jamais plus large que le billet */
.frame.phone .ticket-bot { grid-template-columns: minmax(0, 1fr); }
.frame.phone .ticket-bot > .qr { box-sizing: border-box; width: min(192px, 100%); height: auto; aspect-ratio: 1; padding: 12px; }
/* Un nombre et le mot qui le suit (« 14 seront », « 5 janvier ») et « e-mail » ne se coupent jamais, ni d’un trait
   d’union ni au leur. La balise est invisible : jamais de boîte (display: contents), et elle prend tout de son parent
   (all: inherit), même sous une règle « … span » qui donne une taille, une couleur ou un bloc à d’autres balises (le
   libellé d’un champ du billet, la ligne grise d’une notification) ; elle ne souligne rien elle-même */
.nb { all: inherit !important; display: contents !important; white-space: nowrap !important; hyphens: manual !important; text-decoration: none !important; }
/* 1 % de la largeur du téléphone, comme 1vw dans l'application : mesuré sur le cadre, jamais sur un bloc intérieur
   dont les marges grandissent avec le texte */
@property --vw { syntax: "<length>"; inherits: true; initial-value: 0px; }
.frame.phone > * { --vw: 1cqi; }
/* L'aperçu d'une page dans « Apparence » simule un téléphone de 390 px : sa page a sa propre unité (1 % de 390 px) */
.pv > * { --vw: 1cqi; }
/* Titres au téléphone : leur taille du texte normal en plancher (en px), ils grandissent avec le texte jusqu'à un
   plafond tiré de la largeur de l'écran, le même à toutes les tailles de texte : un titre ne rapetisse jamais quand
   le texte grandit. En-tête : 16 % de la largeur (62 px à 390 px), 12 % sur la photo du « Plein écran » pour tenir
   avec la barre d'achat, 13 % pour le prochain événement ; --ct0, --ctr et --ctc viennent de chaque disposition.
   Titres d'écran : 44 px au moins à 200 %. Slogans de connexion : plus grands que le texte courant à toute taille */
.frame.phone .cover .cover-t { font-size: max(var(--ct0, 52px), min(var(--ctr, 3.25rem), calc(var(--ctc, 16) * var(--vw)))); }
.frame.phone .h-screen { font-size: max(28px, 1.375rem, min(1.75rem, calc(11 * var(--vw)))); }
.frame.phone .lg-vis.is-m .lg-t { font-size: max(32px, 1.125rem, min(2rem, calc(9 * var(--vw)))); }
.frame.phone .lg-vis.is-m.is-b .lg-t { font-size: max(22px, 1.125rem, min(1.375rem, calc(7 * var(--vw)))); }
/* Adresse e-mail : entière sur la ligne suivante si elle y tient, sinon coupée après l'arobase */
.adr { display: inline-block; max-width: 100%; }
/* Page de l'organisation : la vignette de l'événement est une image, elle garde sa taille du texte normal (104 px, son
   titre en 14 px) quand le texte grandit ; la place va au texte */
.frame.phone .card-ev { grid-template-columns: 104px minmax(0, 1fr); }
.frame.phone .card-ev .mini { box-sizing: border-box; padding: 10px; font-size: 14px; }
.frame.phone .lg-vis.is-m { padding-top: calc(44px + 0.75rem); }
.frame.phone .btn-full { white-space: normal; }
/* Feuille du bas et choix de l'aperçu : leurs colonnes restent à la largeur de l'écran */
.tel-sheet > :is(.sheet-head, .sheet-body) { grid-template-columns: minmax(0, 1fr); }
.frame.phone .m-body > .segmented { grid-auto-columns: minmax(0, 1fr); }
.frame.phone .m-body > .segmented button { padding-inline: 0.25rem; }
/* Pièces jointes de l'e-mail : à la ligne plutôt que hors de l'écran */
.em-pj { flex-wrap: wrap; }
/* La barre du bas garde ses mots entiers (icônes seules sous 16 rem, base.py) : la règle générale de la césure, plus
   bas, est en :where() pour que cette exception l'emporte */
.m-tabbar { hyphens: manual; }
@container tel (max-width: 19rem) {
  /* Les mots se coupent avec un trait d'union, jamais ceux de moins de 8 lettres (un nom, « Martin ») ; un bouton
     peut passer à la ligne, avec des marges plus courtes */
  :where(.frame.phone) > * { hyphens: auto; hyphenate-limit-chars: 8 4 4; }
  .frame.phone .btn { white-space: normal; text-align: center; }
  .frame.phone .btn-full { padding: 0.5rem 0.75rem; }
  /* Un libellé de bouton tient en mots entiers jusqu'à 200 % à 320 px (« Continuer », « Télécharger le PDF ») : marges
     des côtés plus courtes (les boutons à icône gardent leur carré) */
  .frame.phone .btn:not(.btn-icon) { padding-inline: 0.75rem; }
  /* Barre du haut : l'action passe sous le titre, au bord droit */
  .frame.phone .m-appbar { flex-wrap: wrap; row-gap: var(--s-1); }
  .frame.phone .m-appbar > .h-block { flex: 1 1 8rem; min-width: 0; }
  .frame.phone .m-appbar > .h-block ~ * { margin-inline-start: auto; }
  /* Prénom et nom l'un sous l'autre, chacun sur toute la largeur ; le nom de l'organisation passe à la ligne au lieu
     d'être coupé par des points de suspension */
  .frame.phone .fields > .two { grid-template-columns: minmax(0, 1fr); }
  .frame.phone .pub-top .who > span:last-child { white-space: normal; text-overflow: clip; }
  /* Feuille du bas : le titre passe sur deux lignes à côté de la croix, plutôt que la croix seule sur une rangée ; la
     croix rétrécit avec la place, mais reste un carré (jamais une capsule au survol ni au focus), en haut à droite */
  .frame.phone .tel-sheet .split { flex-wrap: nowrap; column-gap: var(--s-3); }
  .frame.phone .tel-sheet .split > .h-block { flex: 1 1 auto; min-width: 0; }
  .frame.phone .tel-sheet .split > .btn-icon { min-height: 0; height: auto; aspect-ratio: 1; align-self: start; }
  /* Aperçu de l'e-mail : l'initiale et l'heure en haut, l'expéditeur dessous, sur toute la largeur */
  .frame.phone .em-from { display: grid; grid-template-columns: auto minmax(0, 1fr); row-gap: var(--s-2); }
  .frame.phone .em-from > div { grid-column: 1 / -1; grid-row: 2; }
  .frame.phone .em-from > .em-h { justify-self: end; }
  /* Page de l'organisation : la vignette de l'événement (une image, à sa taille du texte normal) au-dessus du texte,
     qui prend toute la largeur */
  .frame.phone .card-ev { grid-template-columns: minmax(0, 1fr); }
  .frame.phone .card-ev .mini { width: 104px; }
  /* « Plus » : les marges restent celles du texte normal, comme la barre d'achat, pour que les mots tiennent entiers ;
     le titre, la carte de l'organisation, les titres de section et les icônes sont sur un même bord, à 24 px */
  .frame.phone .m-plus { padding-inline: 20px; }
  .frame.phone .m-body:has(+ .m-plus) { padding-inline: 24px; }
  .frame.phone .m-plus :is(.side-g > a, .side-k) { padding-inline: 4px; }
  .frame.phone .m-plus .side-g > a { gap: 12px; }
  /* « Plus » : la marque et le chevron en haut, le nom de l'organisation dessous, sur toute la largeur */
  .frame.phone .m-org-card { display: grid; grid-template-columns: auto minmax(0, 1fr); row-gap: var(--s-2); }
  .frame.phone .m-org-card > span:not(.org-mark) { grid-column: 1 / -1; grid-row: 2; }
  .frame.phone .m-org-card > .ic { justify-self: end; }
  /* Commandes (liste et dernières commandes de l'accueil) : le montant passe sous la commande quand la place manque ;
     une somme ne se sépare pas de sa devise ; un badge passe à la ligne dans sa pastille */
  .frame.phone .ord { flex-wrap: wrap; row-gap: var(--s-1); }
  .frame.phone .ord > div:not(.r) { flex: 1 1 10rem; min-width: 0; }
  .frame.phone .ord > .r { flex: 0 1 auto; min-width: 0; margin-inline-start: auto; }
  .frame.phone .ord .num { white-space: nowrap; }
  .frame.phone .split > .state { box-sizing: border-box; max-width: 100%; white-space: normal; }
  /* Les encarts ne doublent pas leur marge intérieure avec le texte : 24 px, la place va au texte */
  .frame.phone .inset { --pad: 24px !important; }
  /* Barre d'achat : le total au-dessus, le bouton sur toute la largeur */
  .frame.phone .buybar { flex-wrap: wrap; }
  .frame.phone .buybar > p { flex: 1 1 100%; min-width: 0; }
  .frame.phone .buybar .btn { flex: 1 1 100%; max-width: none; }
  /* Connexion : le bandeau grandit avec son texte au lieu de le couper, le slogan tient dans l'écran sans trait
     d'union, le bouton pause passe sous le texte */
  .frame.phone .lg-m-band { height: auto; min-height: 13.5rem; }
  .frame.phone .lg-vis.is-m { position: relative; inset: auto; box-sizing: border-box; min-height: 13.5rem; padding-bottom: calc(var(--h-s) + 2rem); }
  .frame.phone .lg-vis.is-m .lg-t { hyphens: manual; }
  /* Les notifications de la scène B (décor, cachées aux lecteurs d'écran) ne tiennent plus dans le bandeau : elles
     s'effacent, l'iPhone incliné reste */
  .frame.phone .lg-scene.is-m .lg-notifs { display: none; }
  /* Scanner : ce qui sert à l'étape passe d'abord, lisible dès l'arrivée : après un scan, le résultat (le viseur s'est
     effacé, voir plus bas) ; sans réseau, le viseur, puis l'avis. L'icône du résultat passe au-dessus du texte quand
     la carte est étroite ; les coins du viseur ne se touchent jamais */
  .frame.phone > .scan-body { padding-top: var(--s-4); }
  .frame.phone .scan-body > .scan-res { flex-wrap: wrap; row-gap: var(--s-2); padding: var(--s-4); }
  .frame.phone .scan-body:not(:has(> .scan-res)) > .viewfinder { order: -1; }
  .frame.phone .scan-res .state-ic { width: 1.75rem; height: 1.75rem; margin-top: 0; }
  /* Le fondu au-dessus de l'action garde ses 16 px : il ne cache pas une ligne de plus quand le texte grandit */
  .frame.phone .scan-body > .scan-act { box-shadow: 0 -16px 16px var(--bg); }
  .frame.phone .scan-res > .stack { flex: 1 1 10rem; }
  .frame.phone .viewfinder i { background-size: min(2.25rem, 30%) 4px, 4px min(2.25rem, 30%), min(2.25rem, 30%) 4px, 4px min(2.25rem, 30%),
    min(2.25rem, 30%) 4px, 4px min(2.25rem, 30%), min(2.25rem, 30%) 4px, 4px min(2.25rem, 30%); }
  /* En-tête du scanner : la croix et le compteur en haut, le nom de l'événement dessous, sur toute la largeur, aligné
     sur le texte de l'écran */
  .frame.phone .scan-bar { flex-wrap: wrap; row-gap: var(--s-1); padding-bottom: var(--s-2); }
  .frame.phone .scan-bar > div { order: 1; flex: 1 1 100%; padding-inline-start: 0.75rem; }
  .frame.phone .scan-bar > .scan-count { margin-inline-start: auto; }
}
/* Scanner, quand la hauteur manque (texte agrandi, petit écran) : après un scan, le viseur s'efface au lieu de
   rétrécir, et le résultat prend sa place, au même endroit d'un résultat à l'autre ; « Scanner le suivant » le rend.
   Le seuil est une hauteur : au texte normal, la zone sous l'en-tête fait 44,5 rem, rien n'y change */
.frame.phone > .scan-body { container: scan / size; }
@container scan (max-height: 43rem) { .scan-body:has(> .scan-res) > .viewfinder { display: none; } }
/* Choix de l'aperçu (Page, E-mail, Billet, Wallet) : deux par ligne quand quatre ne tiennent plus */
@container tel (max-width: 17rem) {
  .frame.phone .m-body > .segmented { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
"""
