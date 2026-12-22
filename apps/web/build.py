"""Le site vitrine d'Evoly (evoly.me), construit à partir des maquettes validées (nouveau site, 22 décembre 2026).

    python3 apps/web/build.py               le site dans apps/web/dist (ops/deploy.sh le lance à chaque déploiement)
    python3 apps/web/build.py --apercu DIR  un aperçu dans DIR : les mêmes pages, avec les données personnelles des
                                            pages légales masquées (pour un artefact ou un aperçu servi en local)

Python 3.9 sans dépendance : le Mac du porteur a Python 3.9, le serveur un Python récent.

Les sources sont dans apps/web/sources (tools/importer.py les a tirées des maquettes) : le contenu de chaque page
(pages/), les styles (styles/), les scripts (scripts/) et le cadre commun (cadre/ : symboles, calendrier, réglages).
Chaque page reçoit, dans un seul <style>, les règles qu'elle peut utiliser : celles dont les classes et les
identifiants se trouvent dans la page ou dans ses scripts. Polices, images et scripts sont des fichiers servis par
evoly.me, nommés d'après leur contenu.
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

SOURCES = ICI / "sources"
STATIC = ICI / "static"
DIST = ICI / "dist"

# Le parcours de création rapide : dans l'app jusqu'à ce que evoly.me/start le serve (dernier lot du nouveau site)
START = plan.APP + "/start"
LOGIN = plan.APP + "/login"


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
        start=START,
    )


# Les colonnes du pied de page (le cadre des pages du 21 décembre 2026 : quatre colonnes qui portent le plan du site)
PIED = [
    ("Découvrir", [("Créer une billetterie gratuite", "guide"), ("Fonctionnalités", "fonctionnalites"),
                   ("Tarifs", "tarifs"), ("Associations", "associations"), ("À propos", "apropos")]),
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

    navs = "".join(
        f'<nav aria-labelledby="ft{i + 1}"><h2 class="foot-h" id="ft{i + 1}">{t}</h2><ul>'
        + "".join(f'<li><a href="{lien(c)}">{n}</a></li>' for n, c in items)
        + "</ul></nav>"
        for i, (t, items) in enumerate(PIED)
    )
    langs = []
    for lg in plan.LANGUES:
        url = plan.chemin(cle, lg) or plan.chemin("accueil", lg)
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
# Une page


def _bloc_pied_css(pages_css):
    """Les règles du pied à quatre colonnes, prises dans pages.css pour l'accueil et Fonctionnalités."""
    i = pages_css.index("/* Le pied de page des nouvelles pages")
    j = pages_css.index("/*", i + 2)
    return pages_css[i:j]


class Site:
    def __init__(self, apercu=False):
        self.apercu = apercu
        self.maquettes = json.loads(lire("maquettes.json"))
        self.fichiers = Fichiers()
        self.js = {}

    def script(self, nom, texte):
        texte = texte.replace('const CIBLE = "creation-rapide-tour-2-1.html";', f"const CIBLE = {json.dumps(START)};")
        texte = texte.replace('a[href="https://app.evoly.me/start"]', f'a[href="{START}"]')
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
        return "\n".join(parts)

    def sections_js(self, cle):
        m = self.maquettes[cle]
        parts = [lire("scripts/sections/sx.js")]
        parts += [lire(f"scripts/sections/{k}.js") for k in m["sujets_js"]]
        parts += [lire(f"scripts/pages/{b}.js") for b in m["scripts"]]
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
        contenu = self.contenu(cle, langue)
        contenu = contenu.replace('href="/start"', f'href="{START}"').replace('action="/start"', f'action="{START}"')
        js = {
            "commun": self.script("commun", lire("scripts/commun.js")),
            "haut": self.script("haut", lire("scripts/haut.js")),
            "sections": self.script("sections", self.sections_js(cle)),
            "liaison": self.script("liaison", lire("scripts/liaison.js")),
        }
        fin = ""
        if m["clavier"]:
            fin += f'  <script src="{self.script("clavier", lire("scripts/clavier.js"))}"></script>\n'
        if m["barre"]:
            fin += f'  <script src="{self.script("barre", lire("scripts/barre.js"))}"></script>\n'
        couleurs = ""
        if not m["styles"]:
            c = lire("cadre/couleurs.html").rstrip("\n")
            if cle != "accueil":
                c = c.replace('href="#marque"', f'href="{plan.chemin("accueil", langue)}#marque"')
            couleurs = "\n    " + c
        corps = f"""  <body>
    <a class="skip" href="#contenu">Aller au contenu</a>

    {lire("cadre/symboles.html").rstrip(chr(10)).replace(chr(10), chr(10) + "    ", 1)}

    {nav(cle, langue)}

    <main id="contenu">{contenu}</main>

    <div class="sx-slot" data-topic="O" id="pied">
{pied(cle, langue)}
</div>

    <script src="{js["commun"]}"></script>
  {lire("cadre/calendrier.html").rstrip(chr(10))}{couleurs}
    <script type="application/json" id="hx-conf">{lire("cadre/themes.json").strip()}</script>
    <script src="{js["haut"]}"></script>

    <script type="application/json" id="sx-conf">{lire(f"cadre/sx-conf-{m['sx_conf']}.json").strip()}</script>
    <script src="{js["sections"]}"></script>
  <script src="{js["liaison"]}"></script>
{fin}  </body>
</html>
"""
        # Les styles de la page : ceux que son HTML et ses scripts peuvent utiliser
        textes_js = [self.fichiers.contenus[u].decode("utf-8") for u in js.values()]
        if m["clavier"]:
            textes_js.append(lire("scripts/clavier.js"))
        if m["barre"]:
            textes_js.append(lire("scripts/barre.js"))
        presents = Presents(corps, lire("scripts/tete.js"), *textes_js)
        if os.environ.get("EVOLY_CSS_BRUT"):  # vérification : les styles entiers, tels que dans les maquettes
            css = self.styles(cle)
        else:
            noeuds, _ = css_lire(self.styles(cle))
            gardes = css_trier(noeuds, presents)
            gardes = _sans_keyframes_inutiles(gardes, _animations(gardes, set()) | presents.mots)
            css = css_ecrire(gardes)
        css = polices_en_fichiers(images_en_fichiers(css, self.fichiers), self.fichiers)
        tete = self.tete(cle, langue, css)
        return f"""<!doctype html>
<html lang="{langue}">
{tete}
{corps}"""

    def tete(self, cle, langue, css):
        m = self.maquettes[cle]
        titre, desc = m["title"], m["description"]
        lignes = [
            '<meta charset="utf-8" />',
            '<meta name="viewport" content="width=device-width, initial-scale=1" />',
            f"<title>{titre}</title>",
            f'<meta name="description" content="{desc}" />',
            '<link rel="icon" href="/favicon.ico" sizes="32x32" />',
            '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
            '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
            '<meta name="color-scheme" content="light" />',
            '<meta name="theme-color" content="#ffffff" />',
            f"<script>\n{lire('scripts/tete.js').rstrip()}\n    </script>",
            f"<style>{css}</style>",
        ]
        canon = plan.adresse(cle, langue)
        lignes.append(f'<link rel="canonical" href="{canon}" />')
        if len(plan.langues(cle)) > 1:
            for lg in plan.langues(cle):
                lignes.append(f'<link rel="alternate" hreflang="{lg}" href="{plan.adresse(cle, lg)}" />')
            lignes.append(
                f'<link rel="alternate" hreflang="x-default" href="{plan.adresse(cle, plan.X_DEFAULT)}" />')
        lignes += [
            '<meta property="og:type" content="website" />',
            f'<meta property="og:title" content="{titre}" />',
            f'<meta property="og:description" content="{desc}" />',
            f'<meta property="og:url" content="{canon}" />',
            f'<meta property="og:locale" content="{plan.OG[langue]}" />',
            '<meta property="og:site_name" content="Evoly" />',
        ]
        for ld in m["jsonld"]:
            texte = json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")
            lignes.append(f'<script type="application/ld+json">{texte}</script>')
        return "  <head>\n" + "".join(f"    {x}\n" for x in lignes) + "  </head>"


# ---------------------------------------------------------------------------------------------------------------
# Construction


def construire(sortie, apercu=False, cles=None):
    site = Site(apercu=apercu)
    pages = {}
    for cle in cles or plan.CODEES:
        for lg in ["fr"]:
            pages[plan.fichier(cle, lg)] = site.page(cle, lg)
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
        for nom in ("favicon.ico", "favicon.svg", "apple-touch-icon.png", "bimi-evoly.svg", "robots.txt", "llms.txt"):
            if (STATIC / nom).exists():
                shutil.copy(STATIC / nom, tmp / nom)
        # une partie des pages seulement (--pages) : les autres pages déjà construites restent
        synchroniser(tmp, sortie, retirer=cles is None)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return pages


def synchroniser(source, cible, retirer=True):
    """Copie le site construit dans cible sans jamais supprimer cible elle-même (Caddy la monte telle quelle) : les
    fichiers changés sont remplacés, ceux qui ne sont plus produits retirés (sauf avec retirer=False)."""
    cible.mkdir(parents=True, exist_ok=True)
    voulus = set()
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
    a = ap.parse_args(argv)
    sortie = pathlib.Path(a.apercu).resolve() if a.apercu else DIST
    cles = a.pages.split(",") if a.pages else None
    pages = construire(sortie, apercu=bool(a.apercu), cles=cles)
    print(f"{len(pages)} pages dans {sortie}")


if __name__ == "__main__":
    main()
