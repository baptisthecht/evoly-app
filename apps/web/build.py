"""Le site vitrine d'Evoly (evoly.me), construit à partir des maquettes validées (nouveau site, 22 décembre 2026).

    python3 apps/web/build.py               le site dans apps/web/dist (ops/deploy.sh le lance à chaque déploiement)
    python3 apps/web/build.py --apercu DIR  un aperçu dans DIR : les mêmes pages, avec les données personnelles des
                                            pages légales masquées (pour un artefact ou un aperçu servi en local)
    python3 apps/web/build.py --apercu DIR --site http://127.0.0.1:8081
                                            un aperçu servi à cette adresse : https://evoly.me y est remplacée dans les
                                            pages, le plan du site et les fichiers texte (pour Lighthouse, dont l'audit
                                            des adresses canoniques refuse une canonique sur un autre domaine)
    python3 apps/web/build.py --catalogue   i18n/source.json : les textes français à traduire, avec leur contexte

Python 3.9 sans dépendance : le Mac du porteur a Python 3.9, le serveur un Python récent.

Les sources sont dans apps/web/sources (tools/importer.py les a tirées des maquettes) : le contenu de chaque page
(pages/), les styles (styles/), les scripts (scripts/) et le cadre commun (cadre/ : symboles, calendrier, réglages).
Chaque page reçoit, dans un seul <style>, les règles qu'elle peut utiliser : celles dont les classes et les
identifiants se trouvent dans la page ou dans ses scripts. Polices, images et scripts sont des fichiers servis par
evoly.me, nommés d'après leur contenu.

Les autres langues partent de la page française : ses textes sont remplacés par ceux de i18n/<langue>.json (repérés
par traduction.py, chacun par un identifiant tiré du français), ses liens mènent aux pages de la langue, et ce qui
mène à une page sans version dans la langue est retiré (Evoly ou HelloAsso, en français seulement).
"""

import argparse
import base64
import hashlib
import html
import json
import os
import pathlib
import re
import shutil
import sys
import tempfile

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import legal  # noqa: E402
import plan  # noqa: E402
import sitemap  # noqa: E402
import traduction  # noqa: E402

SOURCES = ICI / "sources"
STATIC = ICI / "static"
DIST = ICI / "dist"
I18N = ICI / "i18n"


# Le parcours de création rapide (evoly.me/start, docs/DECISIONS.md, 19 et 20 décembre 2026) : une page dans chaque
# langue, hors du plan du site et des moteurs ; elle appelle l'app (app.evoly.me) pour le compte et l'événement
def start_de(langue="fr"):
    return "/start/" if langue == "fr" else f"/{langue}/start/"


START = start_de("fr")
LOGIN = plan.APP + "/login"

# L'éditeur dans les données structurées (docs/SEO.md, « Données structurées ») : ses comptes sur les réseaux, et le
# symbole rose, carré, comme logo (au moins 112 px)
RESEAUX = ["https://www.linkedin.com/company/evoly-tickets/", "https://www.instagram.com/evoly.me/"]
LOGO = {"@type": "ImageObject", "url": f"{plan.SITE}/logo.png", "width": 512, "height": 512}
# Le site lui-même, sur l'accueil seulement (Google ne lit le nom d'un site que sur la racine du domaine)
SITE_WEB = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": f"{plan.SITE}/#site",
    "name": "Evoly",
    "alternateName": ["Evoly Solutions", "evoly.me"],
    "url": f"{plan.SITE}/",
    "inLanguage": list(plan.OG),
    "publisher": {"@id": f"{plan.SITE}/#organisation"},
}
# Les polices du haut des pages, préchargées : les titres et le texte (Stack Sans Notch ne sert que plus bas)
PRECHARGEES = ["stack-sans-headline", "stack-sans-text"]
# Les fichiers de static/ copiés tels quels à la racine du site (la clé IndexNow : voir tools/indexnow.py)
RACINE = ["favicon.ico", "favicon.svg", "apple-touch-icon.png", "logo.png", "bimi-evoly.svg", "robots.txt", "llms.txt"]

# Mesure d'audience et publicité (docs/TRACKING.md, tracking.js) : les identifiants publics de l'app (EVOLY_IDS de
# Analytics.tsx, EVOLY_POSTHOG_KEY de lib/posthog.ts), utilisés seulement sur evoly.me ; les variables
# d'environnement les remplacent (vides : l'outil n'est pas chargé). Les textes du bandeau sont ceux de l'app.
POSTHOG = "phc_y65LjoKyaH87k3eWaPuEy657i4K3a4xewW7ts3bfUw5j"
SUIVI = {
    "ga": os.environ.get("EVOLY_GA_ID", "G-CCC58XTQ4D"),
    "ads": os.environ.get("EVOLY_GOOGLE_ADS_ID", "AW-18525196474"),
    "posthog": os.environ.get("EVOLY_POSTHOG_KEY", POSTHOG),
    "base": os.environ.get("EVOLY_BASE_DOMAIN", "evoly.me"),
    # les deux conversions de Google Ads, transmises depuis /start/ quand l'app les confirme
    "etiquettes": {
        "sign_up": os.environ.get("EVOLY_GOOGLE_ADS_SIGNUP_LABEL", "G9UICOXg0KQdELqhwIFF"),
        "organization_created": os.environ.get("EVOLY_GOOGLE_ADS_ORG_LABEL", "xRrGCOLg0KQdELqhwIFF"),
    },
}
MESSAGES = ICI.parent.parent / "packages" / "i18n" / "messages"


def suivi_textes(langue):
    """Les textes du bandeau dans la langue : le bloc « consent » de packages/i18n, celui de l'app (un seul texte pour
    le site et l'app)."""
    return json.loads((MESSAGES / f"{langue}.json").read_text(encoding="utf-8"))["consent"]


def suivi_poser(corps, langue, legale=False):
    """Ce que tracking.js lit dans #suivi-conf (les identifiants et les textes du bandeau) et le texte de « Gérer les
    cookies », posés après la traduction : ils sont déjà dans la langue. Sur une page légale, le bandeau ne vient pas de
    lui-même : la politique cookies se lit avant de répondre. Sur la page d'une adresse qui n'existe pas non plus."""
    textes = suivi_textes(langue)
    conf = dict(SUIVI, textes=textes, **({"legale": True} if legale else {}))
    conf = json.dumps(conf, ensure_ascii=False).replace("</", "<\\/")
    corps = corps.replace("<!--suivi:gerer-->", html.escape(textes["manage"], quote=False))
    return corps.replace("<!--suivi:conf-->", f'<script type="application/json" id="suivi-conf">{conf}</script>')


# La page d'une adresse qui n'existe pas (404.html, en/404.html…) : hors du plan du site et des moteurs
INTROUVABLE = "introuvable"
PAGES_LD = ("WebPage", "AboutPage", "CollectionPage", "FAQPage")


def donnees_structurees(maquettes):
    """Les données structurées de chaque page ({clé: [objets]}) : celles de sa maquette, l'organisation partout la
    même (avec son logo et ses réseaux), et ce que les maquettes n'ont pas : l'organisation et le logiciel sur
    l'accueil, le fil d'Ariane de Fonctionnalités."""
    org = next(o for o in maquettes["apropos"]["jsonld"] if o.get("@type") == "Organization")
    org = dict(org, logo=LOGO, sameAs=RESEAUX)
    logiciel = next(o for o in maquettes["tarifs"]["jsonld"] if o.get("@type") == "SoftwareApplication")
    out = {cle: [org if o.get("@type") == "Organization" else o for o in m["jsonld"]] for cle, m in maquettes.items()}
    # la description d'une page, dans ses données, est celle de sa tête
    for cle, desc in DESCRIPTIONS.items():
        out[cle] = [dict(o, description=desc) if o.get("@type") in PAGES_LD and "description" in o else o
                    for o in out[cle]]
    out["accueil"] = out["accueil"] + [org, logiciel]
    ariane = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Accueil", "item": f"{plan.SITE}/"},
            {"@type": "ListItem", "position": 2, "name": "Fonctionnalités", "item": plan.adresse("fonctionnalites")},
        ],
    }
    out["fonctionnalites"] = [ariane] + out["fonctionnalites"]
    return out


def lire(chemin):
    return (SOURCES / chemin).read_text(encoding="utf-8")


def empreinte(donnees):
    if isinstance(donnees, str):
        donnees = donnees.encode("utf-8")
    return hashlib.sha256(donnees).hexdigest()[:10]


# ---------------------------------------------------------------------------------------------------------------
# Feuilles de style : lecture, tri des règles utiles à une page, écriture compacte

_SAUT = re.compile(r'/\*.*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', re.S)
_GROUPES = ("@media", "@supports", "@container", "@layer", "@document", "@scope")


def _fin_bloc(s, i):
    """L'indice de l'accolade qui ferme le bloc ouvert juste avant i (chaînes et commentaires sautés)."""
    prof = 1
    n = len(s)
    while i < n:
        c = s[i]
        if c == "/" and s.startswith("/*", i):
            j = s.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in "\"'":
            m = _SAUT.match(s, i)
            i = m.end() if m else i + 1
            continue
        if c == "{":
            prof += 1
        elif c == "}":
            prof -= 1
            if prof == 0:
                return i
        i += 1
    raise ValueError("accolade non fermée")


def css_lire(s, i=0):
    """Les blocs d'une feuille : ("com", texte), ("regle", selecteurs, corps), ("groupe", prelude, enfants),
    ("at", prelude, corps) pour @font-face, @keyframes, @property, ("ligne", texte) pour @import et @charset."""
    noeuds, debut, n = [], i, len(s)
    while i < n:
        c = s[i]
        if c == "/" and s.startswith("/*", i):
            j = s.find("*/", i + 2)
            j = n if j < 0 else j + 2
            if not s[debut:i].strip():
                noeuds.append(("com", s[i:j]))
                debut = j
            i = j
            continue
        if c in "\"'":
            m = _SAUT.match(s, i)
            i = m.end() if m else i + 1
            continue
        if c == "{":
            prelude = re.sub(r"/\*.*?\*/", "", s[debut:i], flags=re.S).strip()
            if prelude.startswith(_GROUPES):
                enfants, i = css_lire(s, i + 1)
                noeuds.append(("groupe", prelude, enfants))
            else:
                j = _fin_bloc(s, i + 1)
                noeuds.append(("at" if prelude.startswith("@") else "regle", prelude, s[i + 1:j]))
                i = j + 1
            debut = i
            continue
        if c == "}":
            return noeuds, i + 1
        if c == ";" and s[debut:i].strip().startswith("@"):
            noeuds.append(("ligne", s[debut:i + 1].strip()))
            debut = i + 1
        i += 1
    return noeuds, i


def _decouper(sel):
    """Les sélecteurs d'une liste, coupés aux virgules de premier niveau."""
    out, prof, cur, i = [], 0, [], 0
    while i < len(sel):
        c = sel[i]
        if c in "\"'":
            m = _SAUT.match(sel, i)
            j = m.end() if m else i + 1
            cur.append(sel[i:j])
            i = j
            continue
        if c in "([":
            prof += 1
        elif c in ")]":
            prof -= 1
        if c == "," and prof == 0:
            out.append("".join(cur))
            cur = []
        else:
            cur.append(c)
        i += 1
    out.append("".join(cur))
    return [x.strip() for x in out if x.strip()]


_JETON = re.compile(r"[A-Za-z0-9_-]+")


class Presents:
    """Les noms qu'une page peut porter : mots de son HTML et de ses scripts. Un nom fabriqué par un script
    (« is- » + état, `d1-pal-${c}`, "b" + n + "-on") compte s'il commence par un morceau finissant par un tiret ou se
    termine par un morceau commençant par un tiret : le tri garde trop plutôt que pas assez."""

    def __init__(self, *textes):
        self.mots = set()
        for t in textes:
            self.mots.update(_JETON.findall(t))
        self.debuts = {m for m in self.mots if len(m) >= 2 and m[-1] in "-_"}
        self.fins = {m for m in self.mots if len(m) >= 2 and m[0] == "-"}

    def __contains__(self, nom):
        if nom in self.mots:
            return True
        for k, c in enumerate(nom):
            if c in "-_" and (nom[: k + 1] in self.debuts or (c == "-" and nom[k:] in self.fins)):
                return True
        return False


_FONCTIONS = re.compile(r":(?:not|is|where|has|matches|-webkit-any|nth-[a-z-]+|host|host-context|dir|lang)\(")


def _sans_fonctions(sel):
    """Le sélecteur sans le contenu de :not(), :is(), :has()… ni les attributs : ce qu'ils exigent n'est pas compté."""
    out, i = [], 0
    while i < len(sel):
        m = _FONCTIONS.search(sel, i)
        if not m:
            out.append(sel[i:])
            break
        out.append(sel[i:m.start()])
        prof, j = 1, m.end()
        while j < len(sel) and prof:
            prof += {"(": 1, ")": -1}.get(sel[j], 0)
            j += 1
        i = j
    return re.sub(r"\[[^\]]*\]", "", "".join(out))


def selecteur_possible(sel, presents):
    s = _sans_fonctions(sel)
    for nom in re.findall(r"[.#]((?:[A-Za-z0-9_-]|\\.)+)", s):
        if nom.replace("\\", "") not in presents:
            return False
    return True


def css_trier(noeuds, presents):
    """Les règles qu'une page peut utiliser ; les groupes vides disparaissent."""
    out = []
    for nd in noeuds:
        if nd[0] == "regle":
            if any(selecteur_possible(x, presents) for x in _decouper(nd[1])):
                out.append(nd)
        elif nd[0] == "groupe":
            enfants = css_trier(nd[2], presents)
            if enfants:
                out.append(("groupe", nd[1], enfants))
        elif nd[0] == "com":
            if re.search(r"licen[cs]e|copyright", nd[1], re.I):
                out.append(nd)
        else:
            out.append(nd)
    return out


def _animations(noeuds, out):
    for nd in noeuds:
        if nd[0] == "regle":
            out.update(_JETON.findall(nd[2]))
        elif nd[0] == "groupe":
            _animations(nd[2], out)
    return out


def _sans_keyframes_inutiles(noeuds, gardees):
    """@keyframes sans règle ni script qui s'en serve : retirées."""
    out = []
    for nd in noeuds:
        if nd[0] == "at" and nd[1].startswith(("@keyframes", "@-webkit-keyframes")):
            if nd[1].split()[-1] not in gardees:
                continue
        if nd[0] == "groupe":
            nd = ("groupe", nd[1], _sans_keyframes_inutiles(nd[2], gardees))
        out.append(nd)
    return out


def _serrer(s):
    """Espaces réduits hors des chaînes : une suite d'espaces devient un espace, rien autour de { } ; et :."""
    out, i = [], 0
    for m in _SAUT.finditer(s):
        out.append(("t", s[i:m.start()]))
        out.append(("c" if m.group(0)[0] != "/" else "x", m.group(0)))
        i = m.end()
    out.append(("t", s[i:]))
    res = []
    for k, v in out:
        if k == "x":
            continue
        if k == "t":
            v = re.sub(r"\s+", " ", v)
            v = re.sub(r"\s*([{};])\s*", r"\1", v)
        res.append(v)
    return "".join(res).strip()


def css_ecrire(noeuds):
    out = []
    for nd in noeuds:
        if nd[0] == "com":
            out.append(nd[1])
        elif nd[0] == "ligne":
            out.append(nd[1])
        elif nd[0] == "regle":
            corps = _serrer(nd[2]).rstrip(";")
            out.append(f"{_serrer(nd[1])}{{{corps}}}")
        elif nd[0] == "groupe":
            out.append(f"{_serrer(nd[1])}{{{css_ecrire(nd[2])}}}")
        else:
            out.append(f"{_serrer(nd[1])}{{{_serrer(nd[2]).rstrip(';')}}}")
    return "\n".join(out)


# ---------------------------------------------------------------------------------------------------------------
# Les écrans dessinés dans Safari
#
# Les téléphones, les billets et les cartes dessinés sont mesurés en rem, puis ramenés à leur place par `zoom`. Safari
# réduit alors une largeur, une marge ou un texte, mais ni un écart (gap), ni une grille, ni un déplacement (transform,
# translate) écrits en rem : sur iPhone, l'heure et la batterie du téléphone étaient coupées, ses rangées débordaient.
# Il réduit en revanche une propriété déclarée comme une longueur. La construction écrit donc « 3rem » comme
# calc(3*var(--rem)) à ces endroits-là, et déclare --rem et les espacements --s-1 à --s-10. Ailleurs, rien ne change.
# Sur Mac, et pas sur iPhone, son moteur remonte aussi à 9 px un petit texte réduit par `zoom` : `scale` quand il doit tenir.

_REM = re.compile(r"(?<![\w.#-])(-?\d*\.?\d+)rem\b")
_NON_REDUITES = r"(?:row-|column-)?gap|grid(?:-(?:template|auto)(?:-[a-z]+)?)?|transform|translate"
_ESPACEMENT = re.compile(r"(--s-\d+)\s*:\s*(\d*\.?\d+)rem\b")


def longueurs_reduites(css, corps):
    """Les styles et le corps d'une page, avec leurs écarts, leurs grilles et leurs déplacements que Safari réduit aussi."""

    def declaration(m):
        return m.group(1) + m.group(2) + _REM.sub(r"calc(\1*var(--rem))", m.group(3))

    def declarations(noms):
        return re.compile(r"(?<![\w-])(" + "|".join([_NON_REDUITES] + noms) + r")(\s*:\s*)([^;{}\"]*)")

    # les propriétés de la page (--gap, --tx…) que ces déclarations lisent s'écrivent de la même façon
    lues = {n for m in declarations([]).finditer(css) for n in re.findall(r"var\((--[\w-]+)", m.group(3))}
    espacements = dict(_ESPACEMENT.findall(css))
    motif = declarations(sorted(re.escape(n) for n in lues - set(espacements)))
    declarees = "".join(f'@property {n}{{syntax:"<length>";inherits:true;initial-value:{float(v) * 16:g}px}}\n'
                        for n, v in [("--rem", "1"), *espacements.items()])
    corps = re.sub(r'(\sstyle=")([^"]*)(")', lambda m: m.group(1) + motif.sub(declaration, m.group(2)) + m.group(3), corps)
    return declarees + ":root{--rem:1rem}\n" + motif.sub(declaration, css), corps


# ---------------------------------------------------------------------------------------------------------------
# Fichiers servis : polices, images et scripts, nommés d'après leur contenu


class Fichiers:
    def __init__(self):
        self.contenus = {}

    def ajouter(self, dossier, nom, donnees, ext):
        if isinstance(donnees, str):
            donnees = donnees.encode("utf-8")
        chemin = f"/{dossier}/{nom}.{empreinte(donnees)}.{ext}"
        self.contenus[chemin] = donnees
        return chemin


def images_en_fichiers(css, fichiers):
    """Les images en base64 des styles (logos des moyens de paiement) deviennent des fichiers."""

    def rempl(m):
        type_, data = m.group(1), m.group(2)
        ext = {"image/svg+xml": "svg", "image/png": "png", "image/webp": "webp"}[type_]
        brut = base64.b64decode(data)
        return f'url("{fichiers.ajouter("img", "image", brut, ext)}")'

    return re.sub(r'url\("data:(image/[a-z+]+);base64,([A-Za-z0-9+/=]+)"\)', rempl, css)


def polices_en_fichiers(css, fichiers):
    def rempl(m):
        nom = m.group(1)
        return f'url("{fichiers.ajouter("fonts", nom, (STATIC / "fonts" / (nom + ".woff2")).read_bytes(), "woff2")}")'

    return re.sub(r'url\("/fonts/([a-z-]+)\.woff2"\)', rempl, css)


# ---------------------------------------------------------------------------------------------------------------
# Le cadre : barre du site, pied de page

NAV = """<header class="nav" data-nav>
      <div class="nav-in">
        <a class="brand" href="{marque}" aria-label="{marque_label}"
          ><svg class="logo" aria-hidden="true"><use href="#logo" /></svg
        ></a>
        <nav class="nav-links" aria-label="Sections de la page">
          <a href="{acc}#comment">Comment ça marche</a>
          <a href="{acc}#jour-j">Le jour J</a>
          <a href="{fon}"{cur}>Fonctionnalités</a>
          <a href="{acc}#questions">Questions</a>
        </nav>
        <a class="nav-login" href="{login}">Se connecter</a>
        <a class="btn btn-primary btn-sm nav-cta" href="{start}">Créer mon événement</a>
        <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" data-menu-btn>
          <svg class="ic ic-menu" aria-hidden="true"><use href="#i-menu" /></svg>
          <svg class="ic ic-close" aria-hidden="true"><use href="#i-close" /></svg>
          <span class="sr-only">Menu</span>
        </button>
      </div>
      <div class="nav-menu" id="menu" hidden>
        <ul class="m-links">
          <li><a href="{acc}#comment">Comment ça marche<svg class="ic" aria-hidden="true"><use href="#i-fwd" /></svg></a></li>
          <li><a href="{acc}#jour-j">Le jour J<svg class="ic" aria-hidden="true"><use href="#i-fwd" /></svg></a></li>
          <li><a href="{fon}"{cur}>Fonctionnalités<svg class="ic" aria-hidden="true"><use href="#i-fwd" /></svg></a></li>
          <li><a href="{acc}#questions">Questions<svg class="ic" aria-hidden="true"><use href="#i-fwd" /></svg></a></li>
        </ul>
        <div class="stack" style="--gap: 0.75rem">
          <a class="btn btn-primary btn-full" href="{start}">Créer mon événement</a>
          <a class="btn btn-secondary btn-full" href="{login}">Se connecter</a>
        </div>
      </div>
    </header>"""


def nav(cle, langue="fr"):
    accueil = cle == "accueil"
    return NAV.format(
        marque="#haut" if accueil else plan.chemin("accueil", langue),
        marque_label="Evoly, haut de page" if accueil else "Evoly, accueil",
        acc="" if accueil else plan.chemin("accueil", langue),
        fon=plan.chemin("fonctionnalites", langue),
        cur=' aria-current="page"' if cle == "fonctionnalites" else "",
        login=LOGIN,
        start=start_de(langue),
    )


# Les colonnes du pied de page (le cadre des pages du 21 décembre 2026 : quatre colonnes qui portent le plan du site). Une
# page qui n'existe qu'en français (Concerts et spectacles, les deux guides, Evoly ou HelloAsso) n'y est qu'en français
PIED = [
    ("Découvrir", [("Créer une billetterie gratuite", "guide"), ("Fonctionnalités", "fonctionnalites"),
                   ("Tarifs", "tarifs"), ("Associations", "associations"), ("Concerts et spectacles", "concerts"),
                   ("Organiser un concert", "organiser-concert"), ("Organiser un tournoi", "organiser-tournoi"),
                   ("À propos", "apropos")]),
    ("Fonctions", [("Ouverture des ventes", "ouverture"), ("Prix dynamiques", "prix-dynamiques"),
                   ("Votre marque", "marque"), ("Plan de salle", "plan-de-salle"), ("Scanner de billets", "scanner"),
                   ("Billetterie sur votre site", "site")]),
    ("Comparer", [("Tous les comparatifs", "comparatifs"), ("Evoly ou Eventbrite", "eventbrite"),
                  ("Evoly ou Weezevent", "weezevent"), ("Evoly ou Billetweb", "billetweb"),
                  ("Evoly ou HelloAsso", "helloasso")]),
    ("Aide et informations", [("Aide", "aide"), ("Conditions d’utilisation", "cgu"),
                              ("Conditions de vente", "conditions-de-vente"), ("Confidentialité", "privacy"),
                              ("Cookies", "cookies"), ("Mentions légales", "legal")]),
]


def pied(cle, langue="fr"):
    def lien(c):
        return plan.chemin(c, langue) or plan.chemin(c, "fr")

    def entree(n, c):
        li = f'<li><a href="{lien(c)}">{n}</a></li>'
        if c == "cookies":  # le choix se change à tout moment (RG-RGPD-04) : le bouton rouvre le bandeau (tracking.js)
            li += '<li class="foot-js"><button type="button" data-evoly-cookies><!--suivi:gerer--></button></li>'
        return li

    navs = "".join(
        f'<nav aria-labelledby="ft{i + 1}"><h2 class="foot-h" id="ft{i + 1}">{t}</h2><ul>'
        + "".join(entree(n, c) for n, c in items if plan.chemin(c, langue) or c in plan.LEGALES)
        + "</ul></nav>"
        for i, (t, items) in enumerate(PIED)
    )
    langs = []
    for lg in plan.LANGUES:
        url = (cle in plan.SLUGS and plan.chemin(cle, lg)) or plan.chemin("accueil", lg)
        cur = ' aria-current="page"' if lg == langue else ""
        langs.append(f'<a href="{url}" hreflang="{lg}" lang="{lg}"{cur}>{plan.NOMS[lg]}</a>')
    if cle == "accueil":
        marque = '<a class="brand" href="#haut" aria-label="Evoly, haut de page">'
    else:
        marque = f'<a class="brand" href="{plan.chemin("accueil", langue)}" aria-label="Evoly, accueil">'
    return (
        '<footer data-v="O0" class="foot" data-final>'
        '<div class="wrap foot-grid pg-foot"><div class="foot-brand">'
        f'{marque}<svg class="logo" aria-hidden="true"><use href="#logo" /></svg></a>'
        '<p>Billetterie en ligne en <span class="sx-nw">libre-service</span>, gratuite pour les organisateurs.</p></div>'
        f"{navs}</div>"
        f'<div class="wrap foot-bottom"><nav class="langs" aria-label="Langues">{"".join(langs)}</nav>'
        "<p>© 2026 Evoly. Paiements par Mollie. Données hébergées dans l’Union européenne.</p></div>"
        '<div class="foot-mark" aria-hidden="true"><svg class="logo"><use href="#logo" /></svg></div></footer>'
    )


# ---------------------------------------------------------------------------------------------------------------
# Les langues

# Ce que le référencement change aux titles et descriptions des maquettes (docs/SEO.md, « Titres, extraits » et
# « Contenu et promesse ») : sur les comparatifs, les mots cherchés (frais, commission du concurrent, alternative) dans
# le title et le tarif du concurrent, tel que sourcé dans la page, en tête de la description ; le prix dans la
# description de chaque page commerciale (« sans abonnement ni commission »), et une description propre à
# Fonctionnalités (sa maquette reprenait celle de l'accueil). Les mots des clients (29 décembre 2026, accord du porteur) :
# « logiciel de billetterie » sur Fonctionnalités, « billetterie en ligne » sur Associations, et ce qu'on organise en
# tête de la description de l'accueil, qui sert aussi à l'aperçu des liens partagés
TITRES = {
    "fonctionnalites": "Logiciel de billetterie en ligne, complet et gratuit | Evoly",
    "associations": "Billetterie en ligne gratuite pour association | Evoly",
    "eventbrite": "Eventbrite\u00a0: frais, tarifs et alternative gratuite | Evoly",
    "weezevent": "Weezevent\u00a0: frais, commission, alternative gratuite | Evoly",
    "billetweb": "Billetweb\u00a0: frais, commission, alternative gratuite | Evoly",
    "helloasso": "HelloAsso\u00a0: frais de billetterie et alternative | Evoly",
}
DESCRIPTIONS = {
    "accueil": "Concert, spectacle, match ou festival\u00a0: votre billetterie en ligne en 2\u00a0minutes. 100\u00a0% gratuit, "
               "sans CB\u00a0: Evoly ne facture ni abonnement ni commission.",
    "fonctionnalites": "Un logiciel de billetterie complet, gratuit pour l’organisateur\u00a0: tarifs, codes promo, plan de "
                       "salle, liste d’attente, scanner. Sans abonnement ni commission.",
    "scanner": "Scannez les billets QR code dans le navigateur d’un téléphone\u00a0: un lien pour votre équipe, sans "
               "application, même sans réseau. Sans abonnement ni commission.",
    "plan-de-salle": "Vendez des places numérotées sur votre plan de salle\u00a0: l’acheteur choisit sa place ou Evoly "
                     "l’attribue. Tables comprises, sans abonnement ni commission.",
    "site": "Un bouton ou un module sur votre site\u00a0: vos acheteurs choisissent leurs billets et paient sans quitter "
            "votre page. Sans abonnement ni commission.",
    "eventbrite": "Frais d’Eventbrite\u00a0: dès 3,5\u00a0% + 0,49\u00a0€ par billet payant (grille pour la "
                  "France). Evoly est gratuit pour l’organisateur\u00a0: ni abonnement ni commission.",
    "weezevent": "Frais de Weezevent\u00a0: 2,5\u00a0% par billet en ligne (0,99\u00a0€ minimum), frais bancaires "
                 "inclus. Evoly est gratuit pour l’organisateur\u00a0: ni abonnement ni commission.",
    "billetweb": "Frais de Billetweb\u00a0: 0,29\u00a0€ + 1\u00a0% par billet acheté, frais de paiement compris. "
                 "Evoly est gratuit pour l’organisateur\u00a0: ni abonnement ni commission.",
    "helloasso": "HelloAsso annonce 0\u00a0frais, 0\u00a0commission pour l’association et vit de contributions "
                 "volontaires. Evoly est aussi gratuit pour elle\u00a0: ni abonnement ni commission.",
    "comparatifs": "Evoly, sans abonnement ni commission, face à Eventbrite, Weezevent, Billetweb et HelloAsso\u00a0: ce "
                   "qui change, quand choisir l’autre billetterie, nos sources.",
    "aide": "Les réponses aux questions des organisateurs\u00a0: créer un événement, tarifs et codes promo, ventes, "
            "entrées, équipe. Evoly ne facture ni abonnement ni commission.",
    "ouverture": "Programmez l’ouverture et la fermeture des ventes, pour l’événement ou un tarif\u00a0: aucune "
                 "survente, puis liste d’attente. Sans abonnement ni commission.",
    "prix-dynamiques": "Prévente, normal, jour J\u00a0: des paliers de prix qui changent seuls à la date ou au nombre de "
                       "billets choisis. Sans abonnement ni commission.",
    "marque": "Votre logo et vos couleurs sur la page de vente, les e-mails, les billets et les pass Wallet, à votre "
              "adresse. Sans abonnement ni commission.",
}

# Le chemin de chaque page française, vers sa clé (pour les liens écrits dans les pages)
CHEMINS_FR = {plan.chemin(k): k for k in plan.SLUGS}
# Des noms qui ne se traduisent pas (l'éditeur de la page À propos : rempli à la construction, voir editeur())
MARQUES = {"Evoly", "Evoly Solutions", "[Prénom Nom]", "PN"}
# La personne de la page À propos, telle que dans la maquette (le nom n'est écrit dans aucun fichier du site)
PERSONNE = '<span class="avatar " aria-hidden="true">PN</span><p><b>[Prénom Nom]</b>'


def editeur(page):
    """La page À propos avec le nom de l'éditeur (celui des mentions légales, legal/legal.md) et ses initiales."""
    nom = legal._editeur()[0]
    initiales = "".join(w[0] for w in nom.split()[:2]).upper()
    if page.count(PERSONNE) != 1:
        raise SystemExit("À propos : la personne de la maquette n'est plus trouvée, revoir build.py (PERSONNE)")
    return page.replace(PERSONNE, f'<span class="avatar " aria-hidden="true">{html.escape(initiales)}</span>'
                                  f'<p><b>{html.escape(nom)}</b>')


def tables():
    """Les traductions de chaque langue : {langue: {texte français: traduction}} (i18n/source.json et <langue>.json)."""
    source = json.loads((I18N / "source.json").read_text(encoding="utf-8")) if (I18N / "source.json").exists() else {}
    out = {}
    for lg in plan.LANGUES[1:]:
        f = I18N / f"{lg}.json"
        trad = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        out[lg] = {cle_source(source[i]): t for i, t in trad.items() if i in source}
    return out


def cle_source(e):
    """La clé d'une traduction pour une entrée de i18n/source.json : son texte, et son sens s'il en a un."""
    return e["fr"] + (traduction.SENS + e["sens"] if "sens" in e else "")


class Langue:
    """Ce qui change une page française en page d'une autre langue : ses textes, ses liens, ses données structurées.
    Un texte sans traduction reste en français et s'ajoute à `manques` : (genre, texte, où)."""

    def __init__(self, langue, table):
        self.langue, self.table, self.manques = langue, table, []

    def _manque(self, genre, texte, ou):
        self.manques.append((genre, texte, ou))

    def texte(self, t, genre, ou=""):
        if t in MARQUES or not traduction.a_traduire(t):
            return t
        r = self.table.get(t)
        if r is None:
            self._manque(genre, t, ou)
            return t
        return traduction.nombres(r, self.langue)

    def html(self, fragment):
        m = []
        out = traduction.traduire(fragment, self.table, m, garder=MARQUES)
        for x in m:
            self._manque(*x)
        return traduction.nombres(out, self.langue)

    def js(self, texte, nom):
        m = []
        out = traduction.traduire_js(texte, self.table, plan.LOCALES[self.langue], m)
        for _, t in m:
            self._manque("js", t, nom)
        return out

    def json(self, texte, cles, ou):
        """Un réglage en JSON (themes.json) : les textes de ses clés `cles` traduits."""
        def walk(o, k=None):
            if isinstance(o, dict):
                return {kk: walk(v, kk) for kk, v in o.items()}
            if isinstance(o, list):
                return [walk(v, k) for v in o]
            if isinstance(o, str) and k in cles:
                return self.texte(o, "json", f"{ou}, {k}")
            return o
        return json.dumps(walk(json.loads(texte)), ensure_ascii=False).replace("</", "<\\/")

    def absente(self, url):
        """Une adresse de page française sans version dans la langue (les pages légales, en français partout, non)."""
        if not url:
            return False
        chemin = url[len(plan.SITE):] if url.startswith(plan.SITE) else url
        cle = CHEMINS_FR.get(chemin.split("#")[0].split("?")[0])
        return cle is not None and cle not in plan.LEGALES and plan.chemin(cle, self.langue) is None

    def adresse(self, chemin):
        """Le chemin d'une page française dans la langue (le même s'il n'y en a pas)."""
        base, sep, suite = re.match(r"([^#?]*)([#?]?)(.*)", chemin).groups()
        cle = CHEMINS_FR.get(base)
        nouveau = plan.chemin(cle, self.langue) if cle else None
        return chemin if nouveau is None else nouveau + sep + suite

    def liens(self, fragment):
        """Les liens vers les pages françaises mènent à la même page dans la langue (sauf ceux du sélecteur de langue,
        qui portent hreflang) ; ceux d'une page en français seulement (les pages légales) le disent par hreflang."""
        def balise(m):
            t = m.group(0)
            h = re.search(r'\shref="(/[^"]*)"', t)
            if "hreflang=" in t or not h:
                return t
            nouveau = self.adresse(h.group(1))
            t = t[:h.start(1)] + nouveau + t[h.end(1):]
            if CHEMINS_FR.get(re.split(r"[#?]", nouveau)[0]) not in (None, "accueil"):
                t = t[:-1] + ' hreflang="fr">'
            return t

        return re.sub(r"<a\b[^>]*>", balise, fragment)

    def sans_pages_absentes(self, fragment):
        """Les éléments de liste qui mènent à une page sans version dans la langue sont retirés, puis les sources que
        plus rien ne cite."""
        racine = traduction.lire(fragment)

        def nettoyer(el):
            garde = []
            for c in el.enfants:
                if isinstance(c, traduction.Element) and c.nom == "li":
                    a = next((x for x in [c] + traduction.descendants(c) if x.nom == "a"), None)
                    h = re.search(r'\shref="([^"]*)"', a.debut) if a is not None else None
                    if h and self.absente(h.group(1)):
                        continue
                if isinstance(c, traduction.Element):
                    nettoyer(c)
                garde.append(c)
            el.enfants = garde

        nettoyer(racine)
        out = racine.html()
        cites = set(re.findall(r'href="#(source-\d+)"', out))
        racine = traduction.lire(out)

        def sources(el):
            el.enfants = [c for c in el.enfants if not (
                isinstance(c, traduction.Element) and c.nom == "li"
                and (re.search(r'\sid="(source-\d+)"', c.debut) or [None, None])[1] not in cites | {None})]
            for c in el.enfants:
                if isinstance(c, traduction.Element):
                    sources(c)

        sources(racine)
        return racine.html()

    def jsonld(self, ld):
        def url(u, fixe=False):
            if fixe or not u.startswith(plan.SITE):
                return u
            return plan.SITE + self.adresse(u[len(plan.SITE):])

        def walk(o, k=None, fixe=False):
            if isinstance(o, dict):
                fixe_ici = o.get("@type") in ("Organization", "WebSite")
                out = {}
                for kk, v in o.items():
                    if kk == "hasPart" and isinstance(v, list):
                        v = [x for x in v if not (isinstance(x, dict) and self.absente(x.get("url")))]
                    out[kk] = walk(v, kk, fixe_ici)
                return out
            if isinstance(o, list):
                return [walk(v, k, fixe) for v in o]
            if isinstance(o, str):
                if k == "@id":  # le site et l'organisation sont les mêmes dans toutes les langues
                    return o if o.endswith(("#site", "#organisation")) else url(o)
                if k in ("url", "item"):
                    return url(o, fixe)
                if k == "inLanguage":
                    return self.langue
                if k in ("name", "description"):
                    return self.texte(o, "jsonld", k)
            return o

        return walk(ld)


# ---------------------------------------------------------------------------------------------------------------
# Une page


def _bloc_pied_css(pages_css):
    """Les règles du pied à quatre colonnes, prises dans pages.css pour l'accueil et Fonctionnalités."""
    i = pages_css.index("/* Le pied de page des nouvelles pages")
    j = pages_css.index("/*", i + 2)
    return pages_css[i:j]


def en_ligne(nom):
    """Un petit script écrit dans la page même, sans ses commentaires ni ses retraits : il voyage avec le haut de page."""
    texte = re.sub(r"/\*.*?\*/", "", lire(f"scripts/{nom}.js"), flags=re.S)
    return re.sub(r"\n\s*", "\n", texte).strip()


def apres_le_premier_affichage(scripts):
    """Les scripts d'une page, dans leur ordre : le navigateur les demande dès qu'il lit la fin de la page, et
    scripts/apres.js les lance une fois le haut de page à l'écran (30 décembre 2026). Pas la création rapide : son arrivée
    prolonge celle de l'accueil, son script passe avant le premier affichage."""
    annonces = "".join(f'    <link rel="preload" href="{x}" as="script" />\n' for x in scripts)
    return f"{annonces}    <script>{en_ligne('apres')}</script>"


class Site:
    def __init__(self, apercu=False, tables_langues=None, purger=True):
        self.apercu = apercu
        self.maquettes = json.loads(lire("maquettes.json"))
        self.donnees = donnees_structurees(self.maquettes)
        self.fichiers = Fichiers()
        self.js = {}
        self.tables = tables() if tables_langues is None else tables_langues
        self.purger = purger  # sans purge des styles : pour le catalogue, qui ne lit que les textes
        self.manques = {}  # {langue: [(genre, texte, où, page)]}
        self.starts = {}  # {langue: la page /start}, faite une fois : les autres pages préchargent ses fichiers
        self.prets = {}  # {langue: ce que /start charge en plus des pages du site}

    def script(self, nom, texte, langue="fr"):
        cible = start_de(langue)
        texte = texte.replace('const CIBLE = "creation-rapide-tour-2-1.html";', f"const CIBLE = {json.dumps(cible)};")
        texte = texte.replace('a[href="https://app.evoly.me/start"]', f'a[href="{cible}"]')
        return self.fichiers.ajouter("js", nom, texte, "js")

    def styles(self, cle):
        m = self.maquettes[cle]
        parts = [lire("styles/base.css"), lire("styles/sections.css")]
        parts += [lire(f"styles/sujets/{k}.css") for k in m["sujets_css"]]
        parts.append(lire("styles/liaison.css"))
        pages_css = lire("styles/pages.css")
        if m["styles"]:
            parts += [pages_css, lire(f"styles/pages/{m['styles']}.css")]
        else:
            parts.append(_bloc_pied_css(pages_css))
        parts.append(lire("styles/suivi.css"))
        return "\n".join(parts)

    def sections_js(self, cle, lg=None):
        m = self.maquettes[cle]
        noms = ["sections/sx.js"] + [f"sections/{k}.js" for k in m["sujets_js"]] + [f"pages/{b}.js" for b in m["scripts"]]
        parts = [lg.js(lire(f"scripts/{n}"), n) if lg else lire(f"scripts/{n}") for n in noms]
        parts.append("SX.start();\n")
        return "\n".join(parts)

    def appel(self):
        """L'appel final de l'accueil (N4), tel qu'il est au bas des autres pages."""
        m = re.search(r'<div class="sx-slot" data-topic="N" id="commencer">.*?</section>\s*</div>',
                      lire("pages/fonctionnalites.html"), re.S)
        return m.group(0)

    def contenu(self, cle, langue):
        if cle in plan.LEGALES:
            return legal.contenu(cle, lambda k: plan.chemin(k, langue) or plan.chemin(k, "fr"), self.appel(),
                                 masque=self.apercu)
        return lire(f"pages/{cle}.html").rstrip("\n")

    def page(self, cle, langue="fr"):
        m = self.maquettes[cle]
        lg = None if langue == "fr" else Langue(langue, self.tables.get(langue, {}))
        contenu = self.contenu(cle, langue)
        start = start_de(langue)
        contenu = contenu.replace('href="/start"', f'href="{start}"').replace('action="/start"', f'action="{start}"')
        if lg:
            contenu = lg.sans_pages_absentes(contenu)

        def script(nom, texte):
            return self.script(nom, lg.js(texte, f"{nom}.js") if lg else texte, langue)

        js = {"commun": script("commun", lire("scripts/commun.js")), "haut": script("haut", lire("scripts/haut.js")),
              "sections": self.script("sections", self.sections_js(cle, lg), langue),
              "liaison": script("liaison", lire("scripts/liaison.js")),
              "suivi": self.script("suivi", (ICI / "tracking.js").read_text(encoding="utf-8"), langue),
              "pret": script("pret", lire("scripts/pret.js"))}
        fin = []
        if m["clavier"]:
            fin.append(script("clavier", lire("scripts/clavier.js")))
        if m["barre"]:
            fin.append(script("barre", lire("scripts/barre.js")))
        themes = lire("cadre/themes.json").strip()
        if lg:
            themes = lg.json(themes, ("n", "nom", "cover"), "themes.json")
        couleurs = ""
        if not m["styles"]:
            c = lire("cadre/couleurs.html").rstrip("\n")
            if cle != "accueil":  # le lien français : liens() le mène ensuite à l'accueil de la langue
                c = c.replace('href="#marque"', f'href="{plan.chemin("accueil")}#marque"')
            couleurs = "\n    " + c
        corps = f"""  <body>
    <a class="skip" href="#contenu">Aller au contenu</a>

    {lire("cadre/symboles.html").rstrip(chr(10)).replace(chr(10), chr(10) + "    ", 1)}

    {nav(cle, langue)}

    <main id="contenu">{contenu}</main>

    <div class="sx-slot" data-topic="O" id="pied">
{pied(cle, langue)}
</div>

  {lire("cadre/calendrier.html").rstrip(chr(10))}{couleurs}
    <script type="application/json" id="hx-conf">{themes}</script>
    <script type="application/json" id="sx-conf">{lire(f"cadre/sx-conf-{m['sx_conf']}.json").strip()}</script>
    {self.modele_prets(langue)}
    <!--suivi:conf-->
{apres_le_premier_affichage([*(js[x] for x in ("commun", "haut", "sections", "liaison", "suivi")), *fin, js["pret"]])}
  </body>
</html>
"""
        if lg:
            corps = lg.liens(lg.html(corps))
        corps = suivi_poser(corps, langue, legale=cle in plan.LEGALES + [INTROUVABLE])
        if cle == "apropos" and not self.apercu:
            corps = editeur(corps)
        # Les styles de la page : ceux que son HTML et ses scripts peuvent utiliser
        textes_js = [self.fichiers.contenus[u].decode("utf-8") for u in js.values()]
        if m["clavier"]:
            textes_js.append(lire("scripts/clavier.js"))
        if m["barre"]:
            textes_js.append(lire("scripts/barre.js"))
        presents = Presents(corps, lire("scripts/tete.js"), *textes_js)
        if not self.purger:
            css = ""
        elif os.environ.get("EVOLY_CSS_BRUT"):  # vérification : les styles entiers, tels que dans les maquettes
            css = self.styles(cle)
        else:
            noeuds, _ = css_lire(self.styles(cle))
            gardes = css_trier(noeuds, presents)
            gardes = _sans_keyframes_inutiles(gardes, _animations(gardes, set()) | presents.mots)
            css = css_ecrire(gardes)
        css = polices_en_fichiers(images_en_fichiers(css, self.fichiers), self.fichiers)
        css, corps = longueurs_reduites(css, corps)
        tete = self.tete(cle, langue, css, lg)
        if lg:
            self.manques.setdefault(langue, []).extend(x + (cle,) for x in lg.manques)
        return f"""<!doctype html>
<html lang="{langue}">
{tete}
{corps}"""

    def titre_et_description(self, cle, lg=None):
        m = self.maquettes[cle]
        titre, desc = TITRES.get(cle, m["title"]), DESCRIPTIONS.get(cle, m["description"])
        return (lg.texte(titre, "title"), lg.texte(desc, "description")) if lg else (titre, desc)

    def partage(self, langue, titre, desc, url):
        """L'aperçu du lien collé sur Facebook, WhatsApp ou LinkedIn (Open Graph) : le titre, la description et l'image de
        partage de la langue (tools/og.mjs)."""
        lignes = [
            '<meta property="og:type" content="website" />',
            f'<meta property="og:title" content="{titre}" />',
            f'<meta property="og:description" content="{desc}" />',
            f'<meta property="og:url" content="{url}" />',
            f'<meta property="og:locale" content="{plan.OG[langue]}" />',
            '<meta property="og:site_name" content="Evoly" />',
        ]
        image = STATIC / "og" / f"{langue}.jpg"
        if image.exists():
            chemin = self.fichiers.ajouter("img", f"og-{langue}", image.read_bytes(), "jpg")
            lignes += [
                f'<meta property="og:image" content="{plan.SITE}{chemin}" />',
                '<meta property="og:image:type" content="image/jpeg" />',
                '<meta property="og:image:width" content="1200" />',
                '<meta property="og:image:height" content="630" />',
                '<meta name="twitter:card" content="summary_large_image" />',
            ]
        return lignes

    def tete(self, cle, langue, css, lg=None):
        titre, desc = self.titre_et_description(cle, lg)
        lignes = [
            '<meta charset="utf-8" />',
            '<meta name="viewport" content="width=device-width, initial-scale=1" />',
        ]
        for nom in PRECHARGEES:
            police = self.fichiers.ajouter("fonts", nom, (STATIC / "fonts" / f"{nom}.woff2").read_bytes(), "woff2")
            lignes.append(f'<link rel="preload" href="{police}" as="font" type="font/woff2" crossorigin />')
        lignes += [
            f"<title>{titre}</title>",
            '<meta name="robots" content="noindex" />' if cle == INTROUVABLE
            else f'<meta name="description" content="{desc}" />',
            '<link rel="icon" href="/favicon.ico" sizes="32x32" />',
            '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
            '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
            '<meta name="color-scheme" content="light" />',
            '<meta name="theme-color" content="#ffffff" />',
            f"<script>{en_ligne('tete')}</script>",
            f"<style>{css}</style>",
        ]
        if cle == INTROUVABLE:  # elle répond à n'importe quelle adresse : ni la sienne, ni autre langue, ni aperçu
            return "  <head>\n" + "".join(f"    {x}\n" for x in lignes) + "  </head>"
        canon = plan.adresse(cle, langue)
        lignes.append(f'<link rel="canonical" href="{canon}" />')
        # les mêmes liens que dans sitemap.xml, tirés de la même fonction
        for autre, url in sitemap.alternates(cle):
            lignes.append(f'<link rel="alternate" hreflang="{autre}" href="{url}" />')
        lignes += self.partage(langue, titre, desc, canon)
        donnees = self.donnees[cle]
        if cle == "accueil" and langue == "fr":
            donnees = [SITE_WEB] + donnees
        for ld in donnees:
            if lg:
                ld = lg.jsonld(ld)
            texte = json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")
            lignes.append(f'<script type="application/ld+json">{texte}</script>')
        return "  <head>\n" + "".join(f"    {x}\n" for x in lignes) + "  </head>"

    # -----------------------------------------------------------------------------------------------------------
    # La création rapide : la maquette du parcours 2 (UIUX/creation-rapide-tour-2-1.html), sans ses réglages ni ce
    # qui attend le lot suivant (sources/start/corps.html) ; ni barre ni pied du site, comme dans la maquette

    def styles_start(self):
        """Ceux de la maquette : le premier style de l'accueil (base, sections, sujets), puis celui du parcours."""
        parts = [lire("styles/base.css"), lire("styles/sections.css")]
        parts += [lire(f"styles/sujets/{k}.css") for k in self.maquettes["accueil"]["sujets_css"]]
        parts += [lire("styles/start.css"), lire("styles/suivi.css")]
        return "\n".join(parts)

    def modele_prets(self, langue):
        """Le parcours prêt avant le clic (proposition retenue le 20 décembre 2026) : ce que /start charge en plus des
        pages du site (son script, ses images, sa police), dans un modèle inerte que scripts/liaison.js pose dans la page
        dès que le visiteur s'approche de la barre ou d'un « Créer mon événement ». La page /start elle-même n'y est
        qu'indiquée (data-page) : seul Chrome la précharge, pour toutes ses adresses (No-Vary-Search, ops/Caddyfile)."""
        self.page_start(langue)
        liens = [f'<link rel="prefetch" data-page href="{start_de(langue)}" />']
        for u in self.prets[langue]:
            if u.endswith(".js"):
                liens.append(f'<link rel="prefetch" href="{u}" as="script" />')
            elif u.endswith(".woff2"):
                liens.append(f'<link rel="prefetch" href="{u}" as="font" type="font/woff2" crossorigin />')
            else:
                liens.append(f'<link rel="prefetch" href="{u}" as="image" />')
        return '<template id="start-prets">' + "".join(liens) + "</template>"

    def page_start(self, langue="fr"):
        if langue not in self.starts:
            self.starts[langue] = self._page_start(langue)
        return self.starts[langue]

    def _page_start(self, langue):
        lg = None if langue == "fr" else Langue(langue, self.tables.get(langue, {}))
        texte = lire("scripts/start.js")
        js = {"start": self.script("start", lg.js(texte, "start.js") if lg else texte, langue),
              "suivi": self.script("suivi", (ICI / "tracking.js").read_text(encoding="utf-8"), langue)}
        # ce que le script lit : l'app qu'il appelle, la langue de la page, le domaine des pages des événements et
        # les couleurs de l'aperçu de l'accueil (sans leurs noms, que la page n'affiche pas)
        themes = [{k: t[k] for k in ("c", "glow", "from", "to")} for t in json.loads(lire("cadre/themes.json"))["themes"]]
        conf = json.dumps({"app": plan.APP, "langue": langue, "base": "evoly.me", "themes": themes},
                          ensure_ascii=False).replace("</", "<\\/")
        etapes = lire("start/corps.html").rstrip("\n").replace('action="/start"', f'action="{start_de(langue)}"')
        corps = f"""  <body class="pf" data-p="2">
{etapes}

    <script type="application/json" id="pf-conf">{conf}</script>
    <script src="{js["start"]}"></script>
    <!--suivi:conf-->
    <script src="{js["suivi"]}"></script>
  </body>
</html>
"""
        if lg:
            corps = lg.liens(lg.html(corps))
            # L'espace insécable devant « ? ! : ; » est une habitude du français : hors de toute phrase traduite, il
            # reste le « ? » qui suit l'adresse proposée (« Vouliez-vous dire … ? »)
            corps = re.sub(r"(?:\u00a0|\u202f|&nbsp;|&#8239;)([?!:;])", r"\1", corps)
            # L'euro devant le montant (anglais, néerlandais) : devant le champ du prix aussi
            if traduction.FORMATS[langue][3].startswith("€"):
                corps = re.sub(r'(<input [^>]*/>)(<span class="(?:affix-t|t-k)"[^>]*>€</span>)', r"\2\1", corps)
        corps = suivi_poser(corps, langue)
        textes_js = [self.fichiers.contenus[u].decode("utf-8") for u in js.values()]
        presents = Presents(corps, lire("scripts/start-tete.js"), *textes_js)
        if not self.purger:
            css = ""
        elif os.environ.get("EVOLY_CSS_BRUT"):
            css = self.styles_start()
        else:
            noeuds, _ = css_lire(self.styles_start())
            gardes = css_trier(noeuds, presents)
            gardes = _sans_keyframes_inutiles(gardes, _animations(gardes, set()) | presents.mots)
            css = css_ecrire(gardes)
        css = polices_en_fichiers(images_en_fichiers(css, self.fichiers), self.fichiers)
        css, corps = longueurs_reduites(css, corps)
        deja = tuple(f"/fonts/{nom}." for nom in PRECHARGEES)  # dans toutes les pages du site
        fichiers = dict.fromkeys(re.findall(r'url\("(/(?:img|fonts)/[^"]+)"\)', css))
        self.prets[langue] = [js["start"]] + [u for u in fichiers if not u.startswith(deja)]
        titre = "Créer mon événement"
        titre = (lg.texte(titre, "title") if lg else titre) + " | Evoly"
        lignes = ['<meta charset="utf-8" />', '<meta name="viewport" content="width=device-width, initial-scale=1" />']
        for nom in PRECHARGEES:
            police = self.fichiers.ajouter("fonts", nom, (STATIC / "fonts" / f"{nom}.woff2").read_bytes(), "woff2")
            lignes.append(f'<link rel="preload" href="{police}" as="font" type="font/woff2" crossorigin />')
        lignes += [
            f"<title>{titre}</title>",
            # une étape du parcours, pas une page à trouver dans un moteur (docs/SEO.md)
            '<meta name="robots" content="noindex" />',
            '<link rel="icon" href="/favicon.ico" sizes="32x32" />',
            '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
            '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
            '<meta name="color-scheme" content="light" />',
            '<meta name="theme-color" content="#ffffff" />',
            f"<script>\n{lire('scripts/start-tete.js').rstrip()}\n    </script>",
            f"<style>{css}</style>",
            # nos liens sur les réseaux mènent ici : collés, ils montrent la promesse et l'image de l'accueil
            *self.partage(langue, *self.titre_et_description("accueil", lg), plan.SITE + start_de(langue)),
        ]
        if lg:
            self.manques.setdefault(langue, []).extend(x + ("start",) for x in lg.manques)
        tete = "  <head>\n" + "".join(f"    {x}\n" for x in lignes) + "  </head>"
        return f"""<!doctype html>
<html lang="{langue}">
{tete}
{corps}"""


# ---------------------------------------------------------------------------------------------------------------
# Construction


# Les pages construites : celles du plan du site, puis la création rapide et la page d'une adresse qui n'existe pas
# (dans toutes les langues)
PAGES = plan.CODEES + ["start", INTROUVABLE]


def langues_de(cle):
    return plan.langues(cle) if cle in plan.SLUGS else plan.LANGUES


def fichier_de(cle, langue="fr"):
    if cle == "start":
        return start_de(langue).lstrip("/") + "index.html"
    if cle == INTROUVABLE:  # ops/Caddyfile (handle_errors) la sert avec le statut 404, dans la langue de l'adresse
        return ("" if langue == "fr" else f"{langue}/") + "404.html"
    return plan.fichier(cle, langue)


def catalogue():
    """Les textes à traduire : ceux des pages qui existent dans d'autres langues, dans l'ordre du plan du site, avec
    leur genre, l'endroit où on les lit et les pages qui les portent ({identifiant: {...}})."""
    site = Site(tables_langues={}, purger=False)
    for cle in PAGES:
        for lg in langues_de(cle)[1:]:
            site.page_start(lg) if cle == "start" else site.page(cle, lg)
    # dans chaque page : son titre et sa description, ses textes dans l'ordre de lecture, puis ses données et scripts
    rang = {"title": 0, "description": 1, "jsonld": 3, "json": 4, "js": 5}
    entrees = {}
    for manques in site.manques.values():
        manques = sorted(manques, key=lambda x: (PAGES.index(x[3]), rang.get(x[0], 2)))
        for genre, texte, ou, cle in manques:
            i = traduction.ident(texte)
            e = entrees.get(i)
            if e is None:
                fr, _, sens = texte.partition(traduction.SENS)
                entrees[i] = e = {"fr": fr, "genre": genre, "ou": ou or {"title": "balise title",
                                                                          "description": "meta description"}[genre],
                                  "pages": []}
                if sens:
                    e["sens"] = sens
            elif cle_source(e) != texte:
                raise ValueError(f"deux textes français pour l'identifiant {i} : {e['fr'][:60]!r}, {texte[:60]!r}")
            if cle not in e["pages"]:
                e["pages"].append(cle)
    return entrees


def ecrire_json(chemin, donnees):
    chemin.write_text(json.dumps(donnees, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


class Incomplet(Exception):
    """Une langue a des textes sans traduction : la construire mettrait du français dans ses pages."""


def construire(sortie, apercu=False, cles=None, langues=None, adresse=None, app=None):
    site = Site(apercu=apercu)
    pages = {}
    for cle in cles or PAGES:
        for lg in langues_de(cle):
            if langues is None or lg in langues:
                pages[fichier_de(cle, lg)] = site.page_start(lg) if cle == "start" else site.page(cle, lg)
    n = {lg: len({t for _, t, _, _ in x}) for lg, x in site.manques.items() if x}
    if n:
        raise Incomplet("textes sans traduction : " + ", ".join(f"{lg} {k}" for lg, k in n.items())
                        + " (python3 apps/web/build.py --catalogue, puis i18n/<langue>.json)")
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="evoly-site-"))
    try:
        for nom, texte in pages.items():
            p = tmp / nom
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(texte, encoding="utf-8")
        for chemin, donnees in site.fichiers.contenus.items():
            p = tmp / chemin.lstrip("/")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(donnees)
        for nom in RACINE + [p.name for p in STATIC.glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}\.txt", p.name)]:
            if (STATIC / nom).exists():
                shutil.copy(STATIC / nom, tmp / nom)
        # le plan du site pour les moteurs, avec la date de la dernière modification du contenu de chaque page
        (tmp / "sitemap.xml").write_text(sitemap.sitemap(sitemap.dates()), encoding="utf-8")
        # un aperçu servi à une autre adresse (--site) : les adresses absolues du site y mènent
        if adresse:
            for p in tmp.rglob("*"):
                if p.suffix in (".html", ".xml", ".txt"):
                    p.write_text(p.read_text(encoding="utf-8").replace(plan.SITE, adresse), encoding="utf-8")
        # un aperçu relié à une autre app (--app) : la création rapide, la connexion et le relais de mesure y mènent
        if app:
            for p in tmp.rglob("*.html"):
                p.write_text(p.read_text(encoding="utf-8").replace(plan.APP, app), encoding="utf-8")
        # une partie des pages seulement (--pages) : les autres pages déjà construites restent
        synchroniser(tmp, sortie, retirer=cles is None)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return pages


# un fichier nommé d'après son contenu, gardé un an par les navigateurs (ops/Caddyfile)
EMPREINTE = re.compile(r"/[\w./-]+\.[0-9a-f]{10}\.(?:js|woff2|svg|png|jpg|webp|avif)\b")


def fichiers_cites(dossier):
    """Les fichiers à empreinte dont les pages d'un site déjà construit ont besoin : cités par elles, ou par leurs scripts."""
    cites, a_lire = set(), sorted(dossier.rglob("*.html"))
    while a_lire:
        for chemin in EMPREINTE.findall(a_lire.pop().read_text(encoding="utf-8")):
            p = dossier / re.sub(r"^//[^/]+/|^/", "", chemin)  # avec ou sans le nom du site (images de partage)
            if p in cites or not p.is_file():
                continue
            cites.add(p)
            if p.suffix == ".js":
                a_lire.append(p)
    return {p.relative_to(dossier) for p in cites}


def synchroniser(source, cible, retirer=True):
    """Copie le site construit dans cible sans jamais supprimer cible elle-même (Caddy la monte telle quelle) : les
    fichiers changés sont remplacés, ceux qui ne sont plus produits retirés (sauf avec retirer=False). Les scripts, polices
    et images de la version d'avant restent jusqu'à la suivante : une page déjà reçue, valable cinq minutes, les demande
    encore quand elle s'ouvre."""
    cible.mkdir(parents=True, exist_ok=True)
    voulus = fichiers_cites(cible) if retirer else set()
    voulus |= {dossier for rel in voulus for dossier in rel.parents}
    for p in sorted(source.rglob("*")):
        rel = p.relative_to(source)
        voulus.add(rel)
        q = cible / rel
        if p.is_dir():
            if q.exists() and not q.is_dir():
                q.unlink()
            q.mkdir(exist_ok=True)
        elif not q.exists() or q.read_bytes() != p.read_bytes():
            if q.is_dir():
                shutil.rmtree(q)
            tmpq = q.with_name(q.name + ".tmp")
            shutil.copyfile(p, tmpq)
            os.replace(tmpq, q)
    for q in sorted(cible.rglob("*"), key=lambda x: -len(x.parts)) if retirer else []:
        if q.relative_to(cible) not in voulus:
            if q.is_dir() and not q.is_symlink():
                shutil.rmtree(q, ignore_errors=True)
            elif q.exists() or q.is_symlink():
                q.unlink()


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--apercu", metavar="DOSSIER", help="un aperçu, données personnelles des pages légales masquées")
    ap.add_argument("--pages", help="clés des pages à construire, séparées par des virgules (toutes par défaut)")
    ap.add_argument("--langues", help="langues à construire, séparées par des virgules (toutes par défaut)")
    ap.add_argument("--site", metavar="ADRESSE", help="avec --apercu : l'adresse où l'aperçu est servi")
    ap.add_argument("--app", metavar="ADRESSE", help="avec --apercu : l'adresse de l'app que l'aperçu appelle")
    ap.add_argument("--catalogue", action="store_true", help="écrire i18n/source.json, les textes à traduire")
    a = ap.parse_args(argv)
    if a.site and not (a.apercu and re.fullmatch(r"https?://[^/\s]+", a.site)):
        ap.error("--site ne sert qu'à un aperçu (--apercu DOSSIER), avec une adresse sans chemin (http://127.0.0.1:8081)")
    if a.app and not (a.apercu and re.fullmatch(r"https?://[^/\s]+", a.app)):
        ap.error("--app ne sert qu'à un aperçu (--apercu DOSSIER), avec une adresse sans chemin (http://localhost:3002)")
    if a.catalogue:
        entrees = catalogue()
        ecrire_json(I18N / "source.json", entrees)
        mots = sum(len(traduction.texte_brut(e["fr"]).split()) for e in entrees.values())
        print(f"{len(entrees)} textes, {mots} mots dans {I18N / 'source.json'}")
        return
    sortie = pathlib.Path(a.apercu).resolve() if a.apercu else DIST
    cles = a.pages.split(",") if a.pages else None
    langues = a.langues.split(",") if a.langues else None
    try:
        pages = construire(sortie, apercu=bool(a.apercu), cles=cles, langues=langues, adresse=a.site, app=a.app)
    except Incomplet as e:
        raise SystemExit(f"Site non construit : {e}")
    print(f"{len(pages)} pages dans {sortie}")


if __name__ == "__main__":
    main()
