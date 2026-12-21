"""Import des maquettes validées du nouveau site dans apps/web/sources/ (22 décembre 2026).

Les maquettes du dossier UIUX (hors du dépôt) sont des pages autonomes : polices, styles et scripts y sont écrits en
entier. Cet outil les découpe une fois pour toutes en sources du site, sans rien changer à ce qui s'affiche :

- les polices Stack Sans deviennent des fichiers (static/fonts) ;
- les styles : la base du système, les styles des sections de l'accueil (un fichier par sujet), le cadre des pages et
  les styles propres à chaque famille de pages ;
- les scripts : le commun, le haut de page, les sections (le système et un fichier par sujet), le départ vers le
  parcours de création, le clavier, la barre de création et le code propre à chaque page ;
- le cadre : les symboles, le calendrier, la fenêtre des couleurs, le lien d'évitement ;
- le contenu de chaque page (l'intérieur de <main>), où les liens entre maquettes deviennent les adresses du site.

Le titre, la description et les données structurées de chaque maquette sont écrits dans sources/maquettes.json : plan.py
s'en sert de référence. Les pages légales ne sont pas importées : leur texte vient de legal/*.md à chaque construction.

    python3 -I apps/web/tools/importer.py <dossier UIUX>

Les sources des maquettes de l'accueil (page-accueil-final-sources.zip) servent à séparer les sujets ; l'outil vérifie
que chaque morceau se retrouve tel quel dans les maquettes, et s'arrête sinon.
"""

import base64
import hashlib
import json
import pathlib
import re
import sys
import zipfile

WEB = pathlib.Path(__file__).resolve().parent.parent
SOURCES = WEB / "sources"
STATIC = WEB / "static"

# Maquette → clé de la page (UIUX/charte/gabarits-sources.zip, cadre.py, FICHIERS)
MAQUETTES = {
    "accueil": "page-accueil.html",
    "fonctionnalites": "fonctionnalites.html",
    "guide": "gabarit-guide-1.html",
    "tarifs": "gabarit-tarifs-2.html",
    "scanner": "gabarit-fonction.html",
    "eventbrite": "gabarit-comparatif.html",
    "associations": "gabarit-public.html",
    "apropos": "gabarit-texte.html",
    "ouverture": "page-ouverture-des-ventes.html",
    "prix-dynamiques": "page-prix-dynamiques.html",
    "plan-de-salle": "page-plan-de-salle.html",
    "marque": "page-votre-marque.html",
    "site": "page-billetterie-sur-votre-site.html",
    "cercles": "page-billetterie-cercles-et-td.html",
    "souper": "page-billetterie-souper-asbl.html",
    "rheto": "page-billetterie-bal-de-rheto.html",
    "gala": "page-billetterie-gala-etudiant.html",
    "comparatifs": "page-comparatifs.html",
    "weezevent": "page-evoly-ou-weezevent.html",
    "billetweb": "page-evoly-ou-billetweb.html",
    "helloasso": "page-evoly-ou-helloasso.html",
    "aide": "page-aide.html",
    "cgu": "page-cgu.html",
    "conditions-de-vente": "page-conditions-de-vente.html",
    "privacy": "page-privacy.html",
    "cookies": "page-cookies.html",
    "legal": "page-legal.html",
    "sous-traitance": "page-sous-traitance.html",
}
LEGALES = ["cgu", "conditions-de-vente", "privacy", "cookies", "legal", "sous-traitance"]

# Adresse en français de chaque page (plan du site, docs/SEO.md)
ADRESSES = {
    "accueil": "/",
    "fonctionnalites": "/fonctionnalites/",
    "guide": "/creer-une-billetterie-gratuite/",
    "tarifs": "/tarifs/",
    "scanner": "/scanner-de-billets/",
    "eventbrite": "/evoly-ou-eventbrite/",
    "associations": "/associations/",
    "apropos": "/a-propos/",
    "ouverture": "/ouverture-des-ventes/",
    "prix-dynamiques": "/prix-dynamiques/",
    "plan-de-salle": "/plan-de-salle/",
    "marque": "/votre-marque/",
    "site": "/billetterie-sur-votre-site/",
    "cercles": "/billetterie-cercles-et-td/",
    "souper": "/billetterie-souper-asbl/",
    "rheto": "/billetterie-bal-de-rheto/",
    "gala": "/billetterie-gala-etudiant/",
    "comparatifs": "/comparatifs/",
    "weezevent": "/evoly-ou-weezevent/",
    "billetweb": "/evoly-ou-billetweb/",
    "helloasso": "/evoly-ou-helloasso/",
    "aide": "/aide/",
    "cgu": "/cgu/",
    "conditions-de-vente": "/conditions-de-vente/",
    "privacy": "/privacy/",
    "cookies": "/cookies/",
    "legal": "/legal/",
    "sous-traitance": "/sous-traitance/",
}

POLICES = {"Stack Sans Headline": "stack-sans-headline", "Stack Sans Text": "stack-sans-text",
           "Stack Sans Notch": "stack-sans-notch"}


def h8(s):
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:8]


def ecrire(chemin, texte):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(texte, encoding="utf-8")


def lire(uiux, f):
    s = (uiux / f).read_text(encoding="utf-8")
    i = s.index("<body")
    return s[:i], s[i:]


def styles(tete):
    return re.findall(r"<style[^>]*>(.*?)</style>", tete, re.S)


def scripts(corps):
    return [(a, b) for a, b in re.findall(r"<script([^>]*)>(.*?)</script>", corps, re.S)]


def une(motif, texte, flags=re.S):
    m = list(re.finditer(motif, texte, flags))
    assert len(m) == 1, (motif, len(m))
    return m[0].group(0)


def liens(html):
    """Les liens entre maquettes deviennent les adresses du site, les adresses absolues d'evoly.me des liens
    relatifs ; la création rapide et la connexion gardent leur adresse dans l'app (build.py les règle)."""
    par_fichier = {f: ADRESSES[c] for c, f in MAQUETTES.items()}

    def remplace(m):
        attr, url = m.group(1), m.group(2)
        page, _, ancre = url.partition("#")
        if page in par_fichier:
            base = par_fichier[page]
            return f'{attr}="{base}{"#" + ancre if ancre else ""}"'
        if page.startswith("creation-rapide"):
            return f'{attr}="/start"'
        if url.startswith("https://evoly.me/"):
            return f'{attr}="{url[len("https://evoly.me"):]}"'
        if url == "https://app.evoly.me/start":
            return f'{attr}="/start"'
        return m.group(0)

    html = re.sub(r'\b(href|action)="([^"]*)"', remplace, html)
    restes = set(re.findall(r'\b(?:href|action|src)="([^"#][^"]*\.html[^"]*)"', html))
    assert not restes, restes
    return html


def main():
    uiux = pathlib.Path(sys.argv[1]).resolve()
    zsrc = zipfile.ZipFile(uiux / "charte" / "page-accueil-final-sources.zip")
    zgab = zipfile.ZipFile(uiux / "charte" / "gabarits-sources.zip")
    lz = lambda z, n: z.read(n).decode("utf-8")
    sujets_css = {pathlib.PurePath(n).stem: lz(zsrc, n) for n in zsrc.namelist()
                  if n.startswith("sujets/") and n.endswith(".css")}
    sujets_js = {pathlib.PurePath(n).stem: lz(zsrc, n) for n in zsrc.namelist()
                 if n.startswith("sujets/") and n.endswith(".js")}
    sx_css, sx_js = lz(zsrc, "sx.css"), lz(zsrc, "sx.js")
    pages_css = lz(zgab, "pages.css")
    barre_js = lz(zgab, "barre.js")

    tetes, corps = {}, {}
    for cle, f in MAQUETTES.items():
        tetes[cle], corps[cle] = lire(uiux, f)

    # ------------------------------------------------------------------ styles
    acc_css = styles(tetes["accueil"])[0]
    fon_css = styles(tetes["fonctionnalites"])[0]
    i = acc_css.index(sx_css)
    base = acc_css[:i]
    assert fon_css.startswith(base + sx_css), "la base du système diffère entre l'accueil et Fonctionnalités"
    # chaque page : base + sx.css + sujets (ordre alphabétique), séparés par un saut de ligne
    sujets_css_page = {}
    for nom, css in (("accueil", acc_css), ("fonctionnalites", fon_css)):
        reste = css[len(base) + len(sx_css):]
        for k in sorted(sujets_css):
            if sujets_css[k] in reste:
                reste = reste.replace(sujets_css[k], "", 1)
                sujets_css_page.setdefault(nom, []).append(k)
        assert not reste.strip(), (nom, reste[:200])
    for cle in MAQUETTES:
        if cle not in ("accueil", "fonctionnalites"):
            assert styles(tetes[cle])[0] == acc_css, f"{cle} : styles du système différents"
    # polices en fichiers
    def police(m):
        bloc = m.group(0)
        fam = re.search(r'font-family:\s*"([^"]+)"', bloc).group(1)
        data = base64.b64decode(re.search(r"base64,([A-Za-z0-9+/=]+)", bloc).group(1))
        nom = POLICES[fam] + ".woff2"
        (STATIC / "fonts").mkdir(parents=True, exist_ok=True)
        (STATIC / "fonts" / nom).write_bytes(data)
        return re.sub(r'url\("data:font/woff2;base64,[A-Za-z0-9+/=]+"\)', f'url("/fonts/{nom}")', bloc)
    base = re.sub(r"@font-face\s*{[^}]*}", police, base)
    ecrire(SOURCES / "styles" / "base.css", base.rstrip("\n") + "\n")
    ecrire(SOURCES / "styles" / "sections.css", sx_css)
    for k, css in sujets_css.items():
        ecrire(SOURCES / "styles" / "sujets" / f"{k}.css", css)
    liaison_css = {styles(tetes[c])[1] for c in MAQUETTES}
    assert len(liaison_css) == 1
    ecrire(SOURCES / "styles" / "liaison.css", liaison_css.pop())
    ecrire(SOURCES / "styles" / "pages.css", pages_css)
    # styles propres à chaque page : pages.css + "\n" + css de la page (cadre.batir)
    familles = {}
    for cle in MAQUETTES:
        st = styles(tetes[cle])
        if len(st) < 3:
            continue
        # <style>\n{pages.css}\n{css de la page}\n</style> (cadre.batir)
        assert st[2].startswith("\n" + pages_css + "\n"), f"{cle} : cadre des pages"
        propre = st[2][len(pages_css) + 2:]
        familles.setdefault(h8(propre), (cle, propre, []))[2].append(cle)
    styles_page = {}
    for _, (premier, propre, cles) in familles.items():
        nom = premier if len(cles) == 1 else {
            "ouverture": "fonctions", "marque": "marque-site", "cercles": "evenements", "comparatifs": "comparatifs",
            "cgu": "legales"}[premier]
        ecrire(SOURCES / "styles" / "pages" / f"{nom}.css", propre.strip("\n") + "\n")
        for c in cles:
            styles_page[c] = nom

    # ------------------------------------------------------------------ scripts
    attendus = {}
    for cle in MAQUETTES:
        sc = scripts(corps[cle])
        tete_js = [b for a, b in re.findall(r"<script([^>]*)>(.*?)</script>", tetes[cle], re.S) if "type=" not in a]
        attendus.setdefault("tete", set()).update(tete_js)
        for a, b in sc:
            if "hx-conf" in a:
                attendus.setdefault("themes", set()).add(b)
            elif "sx-conf" in a:
                attendus.setdefault("sx-conf:" + cle, set()).add(b)
            elif "ld+json" in a:
                pass
            elif "SX.start();" in b:
                attendus.setdefault("sections:" + cle, set()).add(b)
            elif "Codes QR décoratifs (jamais lisibles" in b:
                attendus.setdefault("commun", set()).add(b)
            elif "Haut de page final (17 décembre 2026)" in b:
                attendus.setdefault("haut", set()).add(b)
            elif "Liaison avec le parcours de création" in b:
                attendus.setdefault("liaison", set()).add(b)
            elif b.strip() == barre_js.strip():
                attendus.setdefault("barre", set()).add(b)
            elif 'r.dataset.kbd = ""' in b and len(b) < 800:
                attendus.setdefault("clavier", set()).add(b)
            else:
                raise SystemExit(f"{cle} : script inconnu {b[:80]!r}")
    for nom in ("tete", "themes", "commun", "haut", "liaison", "barre", "clavier"):
        assert len(attendus[nom]) == 1, (nom, len(attendus[nom]))
    sc_dir = SOURCES / "scripts"
    ecrire(sc_dir / "tete.js", attendus["tete"].pop().strip() + "\n")
    ecrire(SOURCES / "cadre" / "themes.json", attendus["themes"].pop().strip() + "\n")
    ecrire(sc_dir / "commun.js", attendus["commun"].pop().strip("\n") + "\n")
    ecrire(sc_dir / "haut.js", attendus["haut"].pop().strip("\n") + "\n")
    ecrire(sc_dir / "liaison.js", attendus["liaison"].pop().strip("\n") + "\n")
    ecrire(sc_dir / "barre.js", barre_js)
    ecrire(sc_dir / "clavier.js", attendus["clavier"].pop().strip() + "\n")
    ecrire(sc_dir / "sections" / "sx.js", sx_js)
    for k, js in sujets_js.items():
        ecrire(sc_dir / "sections" / f"{k}.js", js)
    # le script des sections de chaque page : sx.js + sujets + code de la page + SX.start()
    code_page, conf, sujets_js_page = {}, {}, {}
    for cle in MAQUETTES:
        (sx,) = attendus["sections:" + cle]
        # <script>\n{sx.js}\n{sujets}\n{code de la page}\nSX.start();\n    </script> (sections.py, cadre.batir)
        assert sx.startswith("\n" + sx_js), cle
        reste = sx[len(sx_js) + 1:]
        for k in sorted(sujets_js):
            if sujets_js[k] in reste:
                reste = reste.replace(sujets_js[k], "", 1)
                sujets_js_page.setdefault(cle, []).append(k)
        k = reste.rindex("SX.start();")
        propre = reste[:k].strip("\n")
        assert not reste[k + len("SX.start();"):].strip(), cle
        if propre:
            code_page[cle] = propre
        conf[cle] = attendus["sx-conf:" + cle].pop().strip()
    # le code propre aux pages : quelques blocs (la scène du haut, le signe de vie, les démonstrations, le sommaire
    # des pages de texte), repris par plusieurs pages ; build.py les assemble dans l'ordre de chaque page
    def nom_bloc(b):
        if 'SX.def("pg-haut"' in b:
            return "scene-evenement" if "Pages par type d'événement" in b else "scene"
        for d, n in (('SX.def("pg-essai"', "essai"), ('SX.def("pg-forme"', "forme"), ('SX.def("pg-texte"', "texte")):
            if d in b:
                return n
        if 'document.querySelector(".pg-scene")' in b and "data-vers" in b:
            return "vie"
        raise SystemExit("bloc inconnu : " + b[:80])
    blocs, scripts_page = {}, {}
    for cle, code in code_page.items():
        parts = re.split(r"\n(?=SX\.def\(|\(\(\) => \{|/\* )", code)
        fusion = []
        for part in parts:
            if fusion and fusion[-1].lstrip().startswith("/*") and fusion[-1].rstrip().endswith("*/"):
                fusion[-1] += "\n" + part
            else:
                fusion.append(part)
        noms = []
        for b in fusion:
            b = b.strip("\n")
            n = nom_bloc(b)
            assert blocs.setdefault(n, b) == b, f"bloc {n} différent selon les pages"
            noms.append(n)
        serre = lambda x: re.sub(r"\n+", "\n", x)
        assert serre("\n".join(blocs[n] for n in noms)) == serre(code), cle
        scripts_page[cle] = noms
    for n, b in blocs.items():
        ecrire(sc_dir / "pages" / f"{n}.js", b.strip("\n") + "\n")
    confs = {}
    for cle, c in conf.items():
        confs.setdefault(c, []).append(cle)
    noms_conf = {}
    for c, cles in confs.items():
        nom = "fonctionnalites" if cles == ["fonctionnalites"] else "accueil"
        ecrire(SOURCES / "cadre" / f"sx-conf-{nom}.json", c + "\n")
        for k in cles:
            noms_conf[k] = nom

    # ------------------------------------------------------------------ cadre
    sprites = {une(r'<svg width="0" height="0"[^>]*>\s*<symbol.*?</svg>', corps[c]) for c in MAQUETTES}
    sprite_acc = une(r'<svg width="0" height="0"[^>]*>\s*<symbol.*?</svg>', corps["accueil"])
    sprite_fon = une(r'<svg width="0" height="0"[^>]*>\s*<symbol.*?</svg>', corps["fonctionnalites"])
    assert sprites == {sprite_acc, sprite_fon}, len(sprites)
    ids_acc = re.findall(r'<symbol id="([^"]+)"', sprite_acc)
    ids_fon = re.findall(r'<symbol id="([^"]+)"', sprite_fon)
    en_plus = [i for i in ids_fon if i not in ids_acc]
    # un seul jeu de symboles : celui de l'accueil, plus ceux que seule la page Fonctionnalités dessine
    if en_plus:
        bloc = "".join(re.search(rf'<symbol id="{re.escape(i)}".*?</symbol>', sprite_fon, re.S).group(0) for i in en_plus)
        assert sprite_acc.endswith("</svg>")
        sprite = sprite_acc[: -len("</svg>")] + bloc + "</svg>"
    else:
        sprite = sprite_acc
    for i in ids_acc:
        if i in ids_fon:
            a = re.search(rf'<symbol id="{re.escape(i)}".*?</symbol>', sprite_acc, re.S).group(0)
            b = re.search(rf'<symbol id="{re.escape(i)}".*?</symbol>', sprite_fon, re.S).group(0)
            assert a == b, f"symbole {i} différent"
    commentaire = une(r"<!-- Icônes :.*?-->", corps["accueil"])
    ecrire(SOURCES / "cadre" / "symboles.html", commentaire + "\n" + sprite + "\n")
    dps = {une(r'<dialog class="dp" id="dp".*?</dialog>', corps[c]) for c in MAQUETTES}
    assert len(dps) == 1
    ecrire(SOURCES / "cadre" / "calendrier.html", dps.pop() + "\n")
    ecrire(SOURCES / "cadre" / "couleurs.html",
           liens(une(r'<dialog class="cp" id="cp".*?</dialog>', corps["accueil"])) + "\n")
    skips = {une(r'<a class="skip"[^>]*>.*?</a>', corps[c]) for c in MAQUETTES}
    assert len(skips) == 1

    # ------------------------------------------------------------------ pages
    meta = {}
    for cle in MAQUETTES:
        t = tetes[cle]
        titre = re.search(r"<title>(.*?)</title>", t, re.S).group(1)
        desc = re.search(r'<meta\s+name="description"\s+content="([^"]*)"', t).group(1)
        ld = [json.loads(b) for a, b in re.findall(r"<script([^>]*)>(.*?)</script>", corps[cle] + t, re.S)
              if "ld+json" in a]
        meta[cle] = dict(maquette=MAQUETTES[cle], chemin=ADRESSES[cle], title=titre, description=desc, jsonld=ld,
                         sujets_css=sujets_css_page.get(cle, sujets_css_page["accueil"]),
                         sujets_js=sujets_js_page.get(cle, []),
                         styles=styles_page.get(cle), scripts=scripts_page.get(cle, []), sx_conf=noms_conf[cle],
                         barre="data-gbar" in corps[cle], clavier=any('r.dataset.kbd = ""' in b and len(b) < 800
                                                                       for _, b in scripts(corps[cle])))
        if cle in LEGALES:
            continue
        b = corps[cle]
        contenu = b[b.index('<main id="contenu">') + len('<main id="contenu">'):b.index("</main>")]
        ecrire(SOURCES / "pages" / f"{cle}.html", liens(contenu.strip("\n")) + "\n")
    # le modèle des pages légales : le contenu de la page des conditions, pour comparer la mise en page
    ecrire(SOURCES / "maquettes.json", json.dumps(meta, ensure_ascii=False, indent=1) + "\n")
    # la barre du site et le pied de page : gabarits de build.py, à partir de ceux des maquettes
    nav_fon = une(r'<header class="nav" data-nav>.*?</header>', corps["fonctionnalites"])
    nav_acc = une(r'<header class="nav" data-nav>.*?</header>', corps["accueil"])
    ecrire(SOURCES / "cadre" / "maquette-nav-accueil.html", liens(nav_acc) + "\n")
    ecrire(SOURCES / "cadre" / "maquette-nav-pages.html", liens(nav_fon) + "\n")
    pied = une(r'<div class="sx-slot" data-topic="O" id="pied">.*?</footer>\s*</div>', corps["guide"])
    ecrire(SOURCES / "cadre" / "maquette-pied.html", liens(pied) + "\n")
    print("pages :", len(MAQUETTES), "styles de pages :", sorted(set(styles_page.values())),
          "blocs des pages :", sorted(blocs), "symboles en plus :", en_plus)


if __name__ == "__main__":
    main()
