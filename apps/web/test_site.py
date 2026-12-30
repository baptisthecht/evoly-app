"""Tests du nouveau site vitrine (Python 3.9, sans dépendance) :

    python3 -I apps/web/test_site.py
"""

import datetime
import html
import json
import math
import pathlib
import re
import shutil
import sys
import tempfile
import unittest

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import build  # noqa: E402
import legal  # noqa: E402
import plan  # noqa: E402
import sitemap  # noqa: E402
import traduction  # noqa: E402

CADRE = ICI / "sources" / "cadre"
_SITE = {}


def site():
    """Le site construit une fois pour tous les tests, dans toutes les langues : (dossier, {fichier: page})."""
    if not _SITE:
        dossier = pathlib.Path(tempfile.mkdtemp(prefix="evoly-test-site-"))
        _SITE["site"] = (dossier, build.construire(dossier))
    return _SITE["site"]


def pages_traduites(pages):
    """Les pages des 6 autres langues, celles du plan du site et la création rapide : (nom, langue, page)."""
    for cle in build.PAGES:
        for lg in build.langues_de(cle)[1:]:
            yield f"{cle} ({lg})", lg, pages[build.fichier_de(cle, lg)]


# Les pages construites hors du plan du site
HORS_PLAN = ["start", build.INTROUVABLE]


def langue_du_fichier(nom):
    """La langue d'une page construite, d'après son fichier (« en/features/index.html » : en)."""
    tete = nom.split("/")[0]
    return tete if tete in plan.LANGUES[1:] else "fr"


def scripts_de(h):
    """Les scripts d'une page, dans leur ordre : annoncés en fin de page (scripts/apres.js), ou lancés tels quels."""
    return re.findall(r'<(?:script src|link rel="preload" href)="(/js/[^"]+)"', h)


def tearDownModule():
    if _SITE:
        shutil.rmtree(_SITE["site"][0], ignore_errors=True)


class Cadre(unittest.TestCase):
    """La barre du site et le pied de page sont ceux des maquettes (références tirées par tools/importer.py)."""

    def test_barre_du_site(self):
        for cle, ref in (("accueil", "maquette-nav-accueil.html"), ("fonctionnalites", "maquette-nav-pages.html")):
            fait = build.nav(cle).replace(build.START, "/start")
            self.assertEqual(fait, (CADRE / ref).read_text(encoding="utf-8").strip(), cle)
        # les autres pages : la barre de Fonctionnalités, sans page courante
        ref = (CADRE / "maquette-nav-pages.html").read_text(encoding="utf-8").strip().replace(' aria-current="page"', "")
        self.assertEqual(build.nav("guide").replace(build.START, "/start"), ref)

    def test_pied_de_page(self):
        # celui de la maquette, avec deux écarts écrits dans docs/DECISIONS.md : « Gérer les cookies » sous « Cookies » (le
        # choix des cookies se change à tout moment, RG-RGPD-04), et les pages Concerts et tournois sous « Associations »
        ref = re.search(r"<footer.*?</footer>", (CADRE / "maquette-pied.html").read_text(encoding="utf-8"), re.S).group(0)
        cookies = '<li><a href="/cookies/">Cookies</a></li>'
        gerer = '<li class="foot-js"><button type="button" data-evoly-cookies><!--suivi:gerer--></button></li>'
        associations = '<li><a href="/associations/">Associations</a></li>'
        nouvelles = "".join(f'<li><a href="{plan.chemin(c)}">{n}</a></li>' for n, c in (
            ("Concerts et spectacles", "concerts"), ("Organiser un concert", "organiser-concert"),
            ("Organiser un tournoi", "organiser-tournoi")))
        for repere, ajout in ((cookies, gerer), (associations, nouvelles)):
            self.assertEqual(ref.count(repere), 1)
            ref = ref.replace(repere, repere + ajout)
        self.assertEqual(build.pied("guide"), ref)
        # en français seulement : aucune autre langue ne mène à une page qu'elle n'a pas
        for lg in plan.LANGUES[1:]:
            self.assertNotIn("organiser-un-", build.pied("guide", lg), lg)

    def test_pied_de_l_accueil(self):
        p = build.pied("accueil")
        self.assertIn('<a class="brand" href="#haut" aria-label="Evoly, haut de page">', p)
        self.assertIn('<a href="/" hreflang="fr" lang="fr" aria-current="page">Français</a>', p)
        self.assertIn('<a href="/en/" hreflang="en" lang="en">English</a>', p)

    def test_pied_d_une_page_en_francais_seulement(self):
        # une page sans version dans une langue mène à l'accueil de cette langue
        self.assertIn('<a href="/nl/" hreflang="nl" lang="nl">Nederlands</a>', build.pied("cercles"))


class Guides(unittest.TestCase):
    """Les guides « Organiser un concert » et « Organiser un tournoi » : sans script, l'exemple écrit dans la page est celui
    que les scripts calculeraient (rebours.js, matchs.js), et chaque partie qui donne une règle cite ses sources."""

    MOIS = ("janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc.")
    # Forfait réduit de la Sacem (hors taxes) pour un concert payant : {dépenses: {prix du billet: forfait}}, barème 2027 cité dans
    # la page. Un nouveau barème se recopie ici ; le test dit alors quelles cases de la page changer
    SACEM = {1000: {8: 79.13, 12: 124.78, 16: 188.30, 20: 188.30}, 2000: {8: 173.48, 12: 237.39, 16: 316.52, 20: 316.52},
             3000: {8: 292.94, 12: 346.19, 16: 434.07, 20: 434.07}, 5000: {8: 487.01, 12: 519.30, 16: 599.03, 20: 599.03}}

    @staticmethod
    def guide(cle):
        return build.lire(f"pages/{cle}.html")

    @staticmethod
    def texte(fragment):
        return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment)).replace("\u00a0", " ").replace("\u202f", " ")).strip()

    @staticmethod
    def delai(jour, regle):
        n, mois = int(regle[1:]), jour.year * 12 + jour.month - 1

        def le(m, j):  # le jour j du mois m, ou le dernier de ce mois
            suivant = datetime.date((m + 1) // 12, (m + 1) % 12 + 1, 1)
            return datetime.date(m // 12, m % 12 + 1, min(j, (suivant - datetime.timedelta(1)).day))

        if regle[0] == "j":
            return jour + datetime.timedelta(n)
        if regle[0] == "f":
            return le(mois + n, 31)
        if regle[0] == "t":
            return le(mois - mois % 3 + 3, n)
        return le(mois + n, jour.day)

    def test_delais_de_l_exemple(self):
        for cle in ("organiser-concert", "organiser-tournoi"):
            page = self.guide(cle)
            jour = datetime.date.fromisoformat(re.search(r'data-rb-jour="([^"]+)"', page).group(1))
            self.assertIn(f'data-ex="{jour}"', page, f"{cle} : la barre et le calendrier partent de la même date")
            tuiles = re.findall(r'<time class="or-t[^"]*" datetime="([^"]*)" data-rb="([^"]*)"><b>(\d+)</b><span>([^<]*)</span>'
                                r'<small>([^<]*)</small></time>(.*?)</li>', page, re.S)
            self.assertEqual(len(tuiles), page.count("data-rb=\""), cle)
            self.assertGreaterEqual(len(tuiles), 6, cle)
            for iso, regle, j, m, an, suite in tuiles:
                y = self.delai(jour, regle)
                ou = f"{cle}, {regle}"
                self.assertEqual((iso, int(j), m), (str(y), y.day, self.MOIS[y.month - 1]), ou)
                self.assertEqual(an, "" if y.year == jour.year else str(y.year), ou)
                # « Au moins 2 mois avant » compte bien deux mois
                dit = re.search(r"(\d+) (jours|mois) avant", self.texte(suite))
                if regle[1] == "-":
                    self.assertEqual((dit.group(1), dit.group(2)), (regle[2:], {"j": "jours", "m": "mois"}[regle[0]]), ou)

    def test_billets_a_vendre(self):
        def seuil(depenses, prix):
            """Le premier nombre de billets qui paie les dépenses, le forfait de la Sacem et la taxe sur les spectacles (3,5 %,
            due à partir de 80 € par an)."""
            n = 1
            while n * prix * (1 - (0.035 if 0.035 * n * prix >= 80 else 0)) < depenses + self.SACEM[depenses][prix]:
                n += 1
            return n

        page = self.guide("organiser-concert")
        table = re.search(r'<table class="table pg-table".*?</table>', page, re.S).group(0)
        prix = [int(self.texte(x).split()[0]) for x in re.findall(r'<th scope="col" class="r">(.*?)</th>', table)]
        lignes = re.findall(r'<tr><th scope="row">(.*?)</th>(.*?)</tr>', table)
        self.assertEqual([int(self.texte(d).replace(" ", "").rstrip("€")) for d, _ in lignes], list(self.SACEM))
        for (depenses, _), (_, cases) in zip(self.SACEM.items(), lignes):
            self.assertEqual([int(x) for x in re.findall(r"<td[^>]*>(\d+)</td>", cases)], [seuil(depenses, p) for p in prix], depenses)
        texte = self.texte(page)
        self.assertIn(f"coûte 2 000 €, avec un billet à 12 €, il faut {seuil(2000, 12)} entrées payantes", texte)
        self.assertIn(f"il est de {self.SACEM[2000][12]:.2f} € hors taxes".replace(".", ","), texte)

    def test_duree_des_matchs(self):
        def finales(n, t):  # créneaux d'un tableau final ; la petite finale se joue avec la finale s'il y a deux terrains
            creneaux = math.ceil(2 / t)
            while n > 2:
                creneaux, n = creneaux + math.ceil(n / 2 / t), n // 2
            return creneaux

        def poules(n, t):  # poules de quatre : six matchs en trois tours au moins, deux équipes qualifiées
            return max(3, math.ceil(6 * (n // 4) / t)) + finales(n // 2, t)

        def dire(minutes):
            h, m = divmod(minutes, 60)
            return (f"{h} h" if h else "") + (f" {m:02d}" if h and m else f"{m} min" if m else "")

        page = self.guide("organiser-tournoi")
        table = re.search(r'<table class="table pg-table or-parts".*?</table>', page, re.S).group(0)
        corps = re.findall(r"<tbody>(.*?)</tbody>", table, re.S)
        self.assertEqual(len(corps), 2)
        for groupe, compte, matchs in zip(corps, (poules, finales), (2, 1)):
            lignes = re.findall(r'<tr><th scope="row">(\d+)</th><td class="r num">(\d+)</td>(.*?)</tr>', groupe)
            self.assertEqual([int(n) for n, _, _ in lignes], [8, 16, 32])
            for n, m, cases in lignes:
                n = int(n)
                self.assertEqual(int(m), matchs * n, n)
                attendu = [(compte(n, t), dire(30 * compte(n, t)), 30 * compte(n, t) > 600) for t in (1, 2, 4)]
                vu = [(int(k), self.texte(d), "is-long" in c) for c, k, d in
                      re.findall(r'<td class="([^"]*)" data-cr="(\d+)">(.*?)</td>', cases)]
                self.assertEqual(vu, attendu, n)
        self.assertRegex(page, r'<input type="radio" name="rythme" value="30" checked />')
        self.assertIn(f"Avec 16 équipes, 2 terrains et un match toutes les 30 minutes, les poules et les finales prennent "
                      f"{poules(16, 2) // 2} heures", self.texte(page))

    def test_sources_et_date(self):
        for cle in ("organiser-concert", "organiser-tournoi"):
            page = self.guide(cle)
            sources = re.findall(r'<p class="or-src">(.*?)</p>', page, re.S)
            self.assertGreaterEqual(len(sources), 4, cle)
            dates = {re.search(r"lues? le (.*?) :", self.texte(s)).group(1) for s in sources}
            self.assertEqual(len(dates), 1, f"{cle} : une seule date de lecture")
            self.assertRegex(self.texte(page), rf"vérifiés le {dates.pop()}\.", cle)
            for s in sources:
                for url in re.findall(r'href="([^"]+)"', s):
                    self.assertTrue(url.startswith("https://"), f"{cle} : {url}")


class Styles(unittest.TestCase):
    def test_noms_fabriques_par_un_script(self):
        p = build.Presents('el.classList.add("is-" + s); `d1-pal-${c}`; "b" + n + "-on"; x.className = "hx-bar"')
        for nom in ("is-on", "d1-pal-o", "b1-on", "hx-bar"):
            self.assertIn(nom, p)
        self.assertNotIn("zz-absent", p)

    def test_selecteurs(self):
        p = build.Presents('<div class="a b"><span id="x"></span></div>')
        self.assertTrue(build.selecteur_possible(".a .b > span", p))
        self.assertTrue(build.selecteur_possible("#x:hover", p))
        self.assertTrue(build.selecteur_possible(".a:not(.absent)", p))
        self.assertTrue(build.selecteur_possible('.a[data-absent="1"]', p))
        self.assertTrue(build.selecteur_possible("dialog[open] .a::before", p))
        self.assertFalse(build.selecteur_possible(".a .absent", p))
        self.assertFalse(build.selecteur_possible("#absent", p))

    def test_tri_et_ecriture(self):
        css = """/* commentaire */
.a { content: "{ ; }"; color: red; }
.absent, .b:hover { margin: 0  auto ; }
.absent { color: blue; }
@media (width >= 62.5em) { .absent { color: blue; } .a { top: calc(100% - 2rem); } }
@keyframes vue { from { opacity: 0; } }
@keyframes perdue { from { opacity: 0; } }
.b { animation: vue 1s; }
"""
        noeuds, _ = build.css_lire(css)
        p = build.Presents('class="a b"')
        gardes = build.css_trier(noeuds, p)
        gardes = build._sans_keyframes_inutiles(gardes, build._animations(gardes, set()) | p.mots)
        out = build.css_ecrire(gardes)
        self.assertIn('.a{content: "{ ; }";color: red}', out)
        self.assertIn(".absent, .b:hover{margin: 0 auto}", out)
        self.assertNotIn("blue", out)
        self.assertIn("@media (width >= 62.5em){.a{top: calc(100% - 2rem)}}", out)
        self.assertIn("@keyframes vue", out)
        self.assertNotIn("perdue", out)
        self.assertNotIn("commentaire", out)

    def test_longueurs_que_safari_ne_reduit_pas(self):
        # un écart, une grille ou un déplacement en rem s'écrit avec --rem ; une largeur, une marge et un texte, non
        css, corps = build.longueurs_reduites(
            ":root{--s-2: 0.5rem;--g: 1.25rem;--h: 2rem}"
            ".a{gap: var(--g) 2rem;margin: 3rem var(--h);transform: translate(-.5rem, var(--s-2))}",
            '<p class="a" style="--g:3rem;width:2rem">1rem</p>')
        self.assertIn('@property --rem{syntax:"<length>";inherits:true;initial-value:16px}', css)
        self.assertIn('@property --s-2{syntax:"<length>";inherits:true;initial-value:8px}', css)
        self.assertIn(":root{--rem:1rem}", css)
        self.assertIn("--s-2: 0.5rem;--g: calc(1.25*var(--rem));--h: 2rem", css)
        self.assertIn("gap: var(--g) calc(2*var(--rem));margin: 3rem var(--h);", css)
        self.assertIn("transform: translate(calc(-.5*var(--rem)), var(--s-2))", css)
        self.assertEqual(corps, '<p class="a" style="--g:calc(3*var(--rem));width:2rem">1rem</p>')


class Pages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()

    def test_pages_codees(self):
        attendu = [plan.fichier(c, lg) for c in plan.CODEES for lg in plan.langues(c)]
        attendu += [build.fichier_de(cle, lg) for cle in HORS_PLAN for lg in plan.LANGUES]
        self.assertEqual(sorted(self.pages), sorted(attendu))
        # 17 pages dans les 7 langues ; les pages par type, les guides « Organiser », HelloAsso et les pages légales en
        # français seulement ; hors du plan du site, la création rapide (/start) et la page d'une adresse qui n'existe pas,
        # dans les 7 langues
        self.assertEqual(len(attendu), 17 * 7 + 14 + 2 * 7)

    def test_poids_et_fichiers(self):
        for nom, html_ in self.pages.items():
            # Googlebot ne lit que les 2 premiers Mo ; la liste de contrôle demande moins de 500 Ko (docs/SEO.md)
            self.assertLess(len(html_.encode("utf-8")), 500_000, nom)
            self.assertNotIn(";base64,", html_, nom)
            for url in re.findall(r'(?:src|href)="(/(?:js|fonts|img)/[^"]+)"', html_):
                self.assertTrue((self.dossier / url.lstrip("/")).is_file(), f"{nom} : {url}")

    def test_les_ecrans_dessines_dans_safari(self):
        # Safari ne réduit pas avec le reste un écart, une grille ou un déplacement écrits en rem (build.py) : ni les
        # styles, ni le corps, ni les scripts d'une page n'en gardent un
        rem = re.compile(r"(?<![\w-])(?:(?:row-|column-)?gap|grid(?:-template|-auto)?(?:-[a-z]+)?|transform|translate)"
                         r"\s*:[^;{}\"]*\d\s*rem\b")
        for nom, html_ in self.pages.items():
            self.assertIn('@property --rem{syntax:"<length>"', html_, nom)
            reste = rem.search(html_)
            self.assertIsNone(reste, f"{nom} : {reste.group(0) if reste else ''}")
        for js in (self.dossier / "js").iterdir():
            self.assertNotRegex(js.read_text(encoding="utf-8"), r"--t[xy]\"[^;]*\drem\b", js.name)

    def test_html_sans_les_defauts_vus_par_html_validate(self):
        # tools/html.mjs passe html-validate (il faut les outils de tools/package.json) ; ces défauts déjà corrigés
        # sont aussi vérifiés ici : guillemets simples, gestionnaire d'événement écrit dans la page, « & » brut
        for nom, html_ in self.pages.items():
            sans_code = re.sub(r"<(script|style)\b.*?</\1>", "", html_, flags=re.S)
            self.assertIsNone(re.search(r"\s[\w:-]+='", sans_code), nom)
            self.assertIsNone(re.search(r"\son[a-z]+=", sans_code), nom)
            brut = re.search(r"&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)", sans_code)
            self.assertIsNone(brut, f"{nom} : {sans_code[brut.start() - 40:brut.end() + 20] if brut else ''}")

    def test_liens(self):
        starts = {build.fichier_de("start", lg) for lg in plan.LANGUES}
        for nom, html_ in self.pages.items():
            # aucun lien vers le fichier d'une maquette (les sources citées, sur d'autres sites, gardent leur adresse)
            self.assertNotRegex(html_, r'(?:href|action|src)="(?!https://)[^"#]*\.html', nom)
            self.assertNotRegex(html_, re.escape(plan.SITE) + r'/[^"#\s]*\.html', nom)
            if nom not in starts:
                # le bouton de la barre mène à la création rapide de la langue de la page
                cta = f'<a class="btn btn-primary btn-sm nav-cta" href="{build.start_de(langue_du_fichier(nom))}">'
                self.assertIn(cta, html_, nom)
        for js in (self.dossier / "js").iterdir():
            texte = js.read_text(encoding="utf-8")
            self.assertNotIn("creation-rapide", texte, js.name)
            self.assertNotIn('a[href="https://app.evoly.me/start"]', texte.replace(build.START, "START"), js.name)

    def test_tete(self):
        for cle in plan.CODEES:
            for lg in plan.langues(cle):
                nom = f"{cle} ({lg})"
                h = self.pages[plan.fichier(cle, lg)]
                tete = h[: h.index("</head>")]
                self.assertIn(f'<html lang="{lg}">', h, nom)
                self.assertIn(f'<link rel="canonical" href="{plan.adresse(cle, lg)}" />', tete, nom)
                self.assertIn(f'<meta property="og:url" content="{plan.adresse(cle, lg)}" />', tete, nom)
                self.assertIn(f'<meta property="og:locale" content="{plan.OG[lg]}" />', tete, nom)
                self.assertEqual(h.count("<h1"), 1, nom)
                if len(plan.langues(cle)) == 1:
                    # une page dans une seule langue : sa seule canonical, sans hreflang (docs/SEO.md)
                    self.assertNotIn("hreflang", tete, nom)
                    continue
                # hreflang : toutes les langues, la page elle-même et x-default compris, dans chaque langue (jusqu'au 20
                # décembre 2026, le lien « fr » des pages traduites de l'ancien site menait à la page elle-même)
                for autre in plan.langues(cle):
                    self.assertIn(f'<link rel="alternate" hreflang="{autre}" href="{plan.adresse(cle, autre)}" />',
                                  tete, nom)
                self.assertIn(f'<link rel="alternate" hreflang="x-default" href="{plan.adresse(cle, "en")}" />', tete,
                              nom)
                self.assertEqual(tete.count('rel="alternate" hreflang='), len(plan.langues(cle)) + 1, nom)

    def test_titres_et_descriptions(self):
        titres, descriptions = {}, {}
        hors_plan = {build.fichier_de(cle, lg) for cle in HORS_PLAN for lg in plan.LANGUES}
        for nom, h in self.pages.items():
            if nom in hors_plan:
                continue  # sans description, à ne pas trouver dans un moteur (classes Start et Introuvable)
            t = traduction.texte_brut(re.search(r"<title>(.*?)</title>", h).group(1))
            d = traduction.texte_brut(re.search(r'<meta name="description" content="([^"]*)"', h).group(1))
            self.assertTrue(t.endswith(" | Evoly"), nom)
            self.assertNotIn(t, titres, f"{nom} : même title que {titres.get(t)}")
            self.assertNotIn(d, descriptions, f"{nom} : même description que {descriptions.get(d)}")
            titres[t], descriptions[d] = nom, nom

    def test_le_haut_n_attend_pas_les_scripts(self):
        # le titre et le chapeau d'une page intérieure apparaissent en CSS seul, comme sur l'accueil : cachés jusqu'à ce
        # qu'un script les montre (is-in), ils manquaient une seconde sur un téléphone lent (sections.css)
        for nom, h in self.pages.items():
            if nom.endswith("start/index.html") or nom in {plan.fichier("accueil", lg) for lg in plan.LANGUES}:
                continue
            haut = re.search(r'<main id="contenu">.*?(<section\b[^>]*>)', h, re.S).group(1)
            gabarit = re.search(r'class="[^"]*\b(pg-top|d4-page)\b', haut)
            self.assertTrue(gabarit, f"{nom} : {haut}")
            css = re.search(r"<style>(.*?)</style>", h, re.S).group(1)
            visibles = next(r for r in re.findall(r"([^{}]+)\{opacity: 1;\s*filter: none;[^{}]*transition: none\}", css))
            sous = "" if gabarit.group(1) == "pg-top" else ".sx-head "
            for quoi in (".sx-fold .sx-w", ".sx-fade"):
                self.assertIn(f".js .{gabarit.group(1)} {sous}{quoi}", visibles, nom)
            for animation in ("hx-w", "sx-fondu"):
                self.assertIn(f"@keyframes {animation}", css, nom)

    def test_meme_resultat_a_chaque_construction(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(build.construire(pathlib.Path(d)), self.pages)


class Traduction(unittest.TestCase):
    """Le repérage des textes et leur remplacement ne changent rien d'autre que les textes."""

    def test_le_francais_ne_depend_pas_des_traductions(self):
        avec, sans = build.Site(), build.Site(tables_langues={})
        for cle in plan.CODEES:
            self.assertEqual(avec.page(cle, "fr"), sans.page(cle, "fr"), cle)

    def test_chaque_texte_traduit_par_lui_meme_redonne_la_page(self):
        espaces = re.compile(r"[ \t\r\n]+")
        for cle in plan.CODEES:
            if cle in plan.LEGALES:
                continue
            s = (build.SOURCES / "pages" / f"{cle}.html").read_text(encoding="utf-8")
            table = {u.cle: u.francais for u in traduction.unites(traduction.lire(s))}
            self.assertEqual(espaces.sub(" ", traduction.traduire(s, table)), espaces.sub(" ", s), cle)

    def test_attributs_d_une_phrase_traduits(self):
        s = '<p>Voir <a href="/x/" aria-label="Lire la page">la page</a> ici.</p>'
        table = {"Voir <a href=\"/x/\" aria-label=\"Lire la page\">la page</a> ici.":
                 "See <a href=\"/x/\" aria-label=\"Lire la page\">the page</a> here.", "Lire la page": "Read the page"}
        self.assertEqual(traduction.traduire(s, table),
                         '<p>See <a href="/x/" aria-label="Read the page">the page</a> here.</p>')

    def test_nombres_au_format_de_la_langue(self):
        # un prix, un pourcentage ou un grand nombre seul n'a pas de traduction : la construction l'écrit comme
        # Intl.NumberFormat dans la langue (les scripts aussi) ; une année, un script et un style ne changent pas
        nb = "\u00a0"
        s = (f'<b>18,00{nb}€</b> <i>+2\u202f816{nb}€</i> −15{nb}% 12\u202f345 <span aria-label="Total 4&nbsp;084&nbsp;€">'
             f'en 2027</span><script>"1,00{nb}€"</script><p style="width:50%">7700 Mouscron</p>')
        fin = f'<script>"1,00{nb}€"</script><p style="width:50%">7700 Mouscron</p>'
        attendus = {
            "en": f'<b>€18.00</b> <i>+€2,816</i> −15% 12,345 <span aria-label="Total €4,084">en 2027</span>',
            "nl": f'<b>€{nb}18,00</b> <i>+€{nb}2.816</i> −15% 12.345 <span aria-label="Total €&nbsp;4.084">en 2027</span>',
            "de": f'<b>18,00{nb}€</b> <i>+2.816{nb}€</i> −15{nb}% 12.345 <span aria-label="Total 4.084&nbsp;€">en 2027</span>',
            "es": f'<b>18,00{nb}€</b> <i>+2816{nb}€</i> −15{nb}% 12.345 <span aria-label="Total 4084&nbsp;€">en 2027</span>',
            "it": f'<b>18,00{nb}€</b> <i>+2816{nb}€</i> −15% 12.345 <span aria-label="Total 4084&nbsp;€">en 2027</span>',
            "pt": f'<b>18,00{nb}€</b> <i>+2816{nb}€</i> −15% 12{nb}345 <span aria-label="Total 4084&nbsp;€">en 2027</span>',
        }
        self.assertEqual(sorted(attendus), sorted(plan.LANGUES[1:]))
        for lg, attendu in attendus.items():
            self.assertEqual(traduction.nombres(s, lg), attendu + fin, lg)
        self.assertEqual(traduction.nombres(s, "fr"), s)

    def test_textes_courts_selon_l_endroit(self):
        s = '<tr><th abbr="mardi">M</th><th abbr="mercredi">M</th></tr><span class="pz-org">M</span>'
        cles = [u.cle for u in traduction.unites(traduction.lire(s)) if u.genre == "phrase"]
        self.assertEqual(len(set(cles)), 3)


class Langues(unittest.TestCase):
    """Les 6 autres langues : tirées de la page française, textes, liens, scripts et données dans la langue."""

    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()
        cls.source = json.loads((build.I18N / "source.json").read_text(encoding="utf-8"))

    def test_catalogue_a_jour(self):
        # i18n/source.json est celui que les pages demandent (python3 apps/web/build.py --catalogue)
        self.assertEqual(build.catalogue(), self.source)

    def test_traductions_completes_et_valides(self):
        for lg in plan.LANGUES[1:]:
            trad = json.loads((build.I18N / f"{lg}.json").read_text(encoding="utf-8"))
            self.assertEqual(sorted(trad), sorted(self.source), lg)
            for i, e in self.source.items():
                self.assertEqual(traduction.verifier(e["genre"], e["fr"], trad[i]), [], f"{lg} {i} : {trad[i][:80]!r}")

    def test_liens_vers_les_pages_de_la_langue(self):
        for nom, lg, h in pages_traduites(self.pages):
            for balise in re.findall(r"<a\b[^>]*>", h):
                m = re.search(r'\shref="(/[^"#?]*)', balise)
                if not m or "hreflang=" in balise:
                    continue
                k = build.CHEMINS_FR.get(m.group(1))
                self.assertFalse(k and plan.chemin(k, lg), f"{nom} : lien français {balise}")
            self.assertNotIn("helloasso", h.lower(), f"{nom} : HelloAsso n'est comparé qu'en français")

    def test_scripts_et_donnees_dans_la_langue(self):
        for nom, lg, h in pages_traduites(self.pages):
            for url in scripts_de(h):
                texte = (self.dossier / url.lstrip("/")).read_text(encoding="utf-8")
                self.assertNotIn('"fr-BE"', texte, f"{nom} : {url}")
            for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', h):
                texte = ld.replace("<\\/", "</")
                for langue in re.findall(r'"inLanguage": "([^"]*)"', texte):
                    self.assertEqual(langue, lg, nom)
                for u in re.findall(r'"(https://evoly\.me/[^"#]*)', texte):
                    k = build.CHEMINS_FR.get(u[len(plan.SITE):])
                    self.assertFalse(k and plan.chemin(k, lg) and k != "accueil", f"{nom} : {u}")

    def test_nombres_au_format_de_la_langue(self):
        # aucun nombre au format français : « € » après le nombre en anglais et en néerlandais, l'espace avant « % »
        # (sauf en allemand et en espagnol), l'espace fine des milliers ; textes, attributs et scripts de chaque page
        nb = "(?:\u00a0|\u202f|&nbsp;|&#8239;|&#160;)"
        milliers = r"\d" + nb + r"\d{3}(?!\d)"
        restes = {"en": [r"\d" + nb + "?€", r"\d" + nb + "%", milliers], "nl": [r"\d" + nb + "?€", r"\d" + nb + "%", milliers],
                  "de": [milliers], "es": [milliers], "it": [r"\d" + nb + "%", milliers],
                  "pt": [r"\d" + nb + "%", r"(?<!\d)\d" + nb + r"\d{3}(?!\d|" + nb + r"\d)", "\u202f|&#8239;"]}
        for nom, lg, h in pages_traduites(self.pages):
            textes = [re.sub(r"<(script|style)\b[^>]*>.*?</\1>", "", h, flags=re.S)]
            for url in scripts_de(h):
                js = (self.dossier / url.lstrip("/")).read_text(encoding="utf-8")
                textes += [traduction.js_lire(x) for _, _, _, x in traduction.chaines_js(js)]
            for motif in restes[lg]:
                for t in textes:
                    m = re.search(motif, t)
                    self.assertIsNone(m, f"{nom} : {t[max(0, m.start() - 40):m.end() + 20]!r}" if m else "")

    def test_l_editeur_sur_la_page_a_propos(self):
        # rempli à la construction depuis les mentions légales ; masqué dans un aperçu
        for lg in plan.langues("apropos"):
            h = self.pages[plan.fichier("apropos", lg)]
            self.assertNotIn("[Prénom Nom]", h, lg)
            self.assertFalse(legal.sans_editeur(h), lg)
        apercu = build.Site(apercu=True).page("apropos", "de")
        self.assertIn("[Prénom Nom]", apercu)
        self.assertTrue(legal.sans_editeur(apercu))


class Start(unittest.TestCase):
    """La création rapide (evoly.me/start, build.py page_start) : la maquette du parcours dans les 7 langues, hors du
    plan du site, reliée à l'app. Le parcours lui-même s'essaie dans un navigateur, contre l'app (apps/web/README.md)."""

    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()

    def page(self, lg):
        return self.pages[build.fichier_de("start", lg)]

    def test_dans_chaque_langue(self):
        self.assertEqual([build.start_de(lg) for lg in ("fr", "en")], ["/start/", "/en/start/"])
        titres = set()
        for lg in plan.LANGUES:
            h = self.page(lg)
            tete = h[: h.index("</head>")]
            self.assertIn(f'<html lang="{lg}">', h, lg)
            # une étape du parcours, pas une page à trouver dans un moteur (docs/SEO.md)
            self.assertIn('<meta name="robots" content="noindex" />', tete, lg)
            self.assertNotIn('rel="canonical"', tete, lg)
            titres.add(re.search(r"<title>(.*?) \| Evoly</title>", tete).group(1))
        self.assertEqual(len(titres), 7)
        self.assertIn("<title>Créer mon événement | Evoly</title>", self.page("fr"))
        self.assertIn("<title>Create my event | Evoly</title>", self.page("en"))

    def test_l_apercu_du_lien_partage(self):
        # collé sur Facebook, WhatsApp ou LinkedIn, le lien de création montre ce que montre l'accueil de sa langue : son
        # titre, sa description et son image ; seule l'adresse est la sienne
        def partage(h):
            return dict(re.findall(r'<meta (?:property|name)="((?:og|twitter):[a-z:_]+)" content="([^"]+)" />',
                                   h.split("</head>")[0]))
        for lg in plan.LANGUES:
            accueil = partage(self.pages[plan.fichier("accueil", lg)])
            ici = partage(self.page(lg))
            self.assertEqual(ici, {**accueil, "og:url": plan.SITE + build.start_de(lg)}, lg)
            image = re.fullmatch(rf"{plan.SITE}/(img/og-{lg}\.[0-9a-f]{{10}}\.jpg)", ici.get("og:image", ""))
            self.assertTrue(image, lg)
            self.assertTrue((self.dossier / image.group(1)).is_file(), lg)

    def test_hors_du_plan_du_site(self):
        self.assertNotIn("/start", (self.dossier / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertNotIn("start", plan.CODEES)

    def test_la_conf_et_les_scripts(self):
        for lg in plan.LANGUES:
            h = self.page(lg)
            m = re.search(r'<script type="application/json" id="pf-conf">(.*?)</script>', h, re.S)
            conf = json.loads(m.group(1).replace("<\\/", "</"))
            self.assertEqual((conf["app"], conf["langue"], conf["base"]), (plan.APP, lg, "evoly.me"))
            self.assertTrue(conf["themes"])
            self.assertTrue(all(set(x) == {"c", "glow", "from", "to"} for x in conf["themes"]), lg)
            self.assertEqual(len(re.findall(r'<script src="/js/start\.[0-9a-f]{10}\.js"></script>', h)), 1, lg)
            self.assertEqual(len(re.findall(r'<script src="/js/suivi\.[0-9a-f]{10}\.js"></script>', h)), 1, lg)
            self.assertNotIn("creation-rapide", h, lg)

    def test_les_liens_menent_a_des_pages_du_site(self):
        for lg in plan.LANGUES:
            liens = re.findall(r'\shref="(/[^"#?]*)"', self.page(lg))
            self.assertIn(plan.chemin("accueil", lg), liens, lg)  # le logo : l’accueil de la langue
            for url in liens:
                if url.startswith(("/js/", "/fonts/", "/img/")) or "." in url.rsplit("/", 1)[-1]:
                    continue
                fichier = "evoly-billetterie.html" if url == "/" else url.lstrip("/") + "index.html"
                self.assertIn(fichier, self.pages, f"{lg} : {url}")

    def test_traduite(self):
        # ni texte français, ni l'espace insécable du français devant « ? ! : ; », ni date ou prix à la française
        for lg in plan.LANGUES[1:]:
            h = self.page(lg)
            corps = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", "", h[h.index("<body"):], flags=re.S)
            for fr in ("Créer mon événement", "Votre organisation", "Concert acoustique", "concert-acoustique", "Mollie pour"):
                self.assertNotIn(fr, corps, lg)
            self.assertIsNone(re.search(r"(?:\u00a0|\u202f|&nbsp;|&#8239;)[?!:;]", corps), lg)
            url = re.search(r'<script src="/(js/start\.[0-9a-f]{10}\.js)"', h).group(1)
            js = (self.dossier / url).read_text(encoding="utf-8")
            for fr in ("Infos et billets", "Tout est sur", "Il reste", '"fr-BE"'):
                self.assertNotIn(fr, js, lg)

    def test_l_euro_a_la_place_de_la_langue(self):
        # devant le montant en anglais et en néerlandais, champ du prix compris ; après, ailleurs
        for lg in plan.LANGUES:
            h = self.page(lg)
            devant = lg in ("en", "nl")
            self.assertEqual('<span class="affix-t">€</span><input id="e-prix"' in h, devant, lg)
            self.assertEqual('<span class="t-k" id="p-ap-u">€</span><input id="p-autre-prix"' in h, devant, lg)

    def test_ni_nom_ni_adresse_dans_posthog(self):
        # RG-RGPD-04 : « ph-no-capture » écarte un clic de la mesure (son texte partirait) et un bloc des sessions
        # rejouées. Sur tout ce qui porte le nom ou l'adresse du visiteur, son organisation comprise (« D'après votre
        # compte » lui donne son nom), et sur le nom de son premier acheteur. Le parcours complet le vérifie sur la page
        # vivante (apps/app/e2e/quick-start.spec.ts)
        portent = [f'data-o="{k}"' for k in ("email", "prenom", "moi", "moiIni", "org", "orgIni", "orgSeule")]
        portent += ["data-suggest-ok", "data-org-nom", "data-rappel-mail", "data-premier-k", "data-voir-resume"]
        for lg in plan.LANGUES:
            h = self.page(lg)
            balises = [b for x in portent for b in re.findall(rf"<[a-z]+ [^>]*?{re.escape(x)}[ >][^<]*", h)]
            self.assertGreaterEqual(len(balises), len(portent), lg)
            # le nom confirmé, et ceux des organisations d'un compte qui existait déjà
            balises.append(re.search(r'data-reste-k="org">.*?(<small class="pf-reste-v[^>]*>)', h).group(1))
            balises.append(re.search(r"<template data-org-modele>.*?(<b[^>]*>)", h).group(1))
            for b in balises:
                self.assertRegex(b, r'^<[^>]* class="[^"]*\bph-no-capture\b', lg)

    def test_ce_qui_repete_la_saisie_dans_posthog(self):
        # RG-RGPD-04 : une session rejouée ne montre jamais ce que l'internaute a saisi. Les aperçus, le billet, la story,
        # le code QR et les récapitulatifs le répètent : chaque endroit rempli par la page (data-o) est masqué, sauf deux
        # textes d'Evoly. La liste des lieux porte « ph-mask ph-sensitive » : des étoiles dans la session, et le choix
        # d'une ligne reste compté, sans son texte
        fixes = {"role", "totalK"}
        for cle in ("accueil", "start"):
            for lg in plan.LANGUES:
                h = self.pages[build.fichier_de(cle, lg)]
                remplis = re.findall(r'(<[a-z0-9]+ [^<>]*?data-o="([A-Za-z]+)"[^<>]*>)', h)
                self.assertGreater(len({k for _, k in remplis}), 5, f"{cle} ({lg})")
                for balise, k in remplis:
                    self.assertEqual(bool(re.search(r' class="[^"]*\bph-no-capture\b', balise)), k not in fixes,
                                     f"{cle} ({lg}) : {balise}")
        for lg in plan.LANGUES:
            h = self.page(lg)
            for motif, n in ((r"<p [^<>]*data-legende=", 2), (r'<p class="pf-picked\b', 2),
                             (r'<small class="pf-reste-v\b', 3), (r'<div class="pf-story-img\b', 1),
                             (r'<div class="pf-qr\b', 1)):
                balises = re.findall(rf"{motif}[^<>]*>", h)
                self.assertGreaterEqual(len(balises), n, f"{lg} : {motif}")
                for b in balises:
                    self.assertIn("ph-no-capture", b, lg)
            listes = re.findall(r'<ul class="menu pf-list\b[^<>]*>', h)
            self.assertEqual(["ph-mask ph-sensitive" in x for x in listes], [True] * 2, lg)
        js = (ICI / "sources/scripts/liaison.js").read_text(encoding="utf-8")
        self.assertIn('pastille.className = "hx-reprise ph-no-capture";', js)  # le brouillon proposé sur l'accueil

    def test_la_date_et_les_exemples_dans_posthog(self):
        # RG-RGPD-04, sur toutes les pages : la date choisie et l'exemple d'une page intérieure, rempli du nom, de la date
        # et du prix tapés dans sa barre, se lisent en étoiles, et leurs clics sont comptés sans texte ; un clic dans les
        # jours du calendrier n'est pas compté, celui qui l'ouvre l'est
        masque, bloc = "ph-mask ph-sensitive", "ph-no-capture"
        attendus = {r"<[a-z]+ [^<>]*\bdata-date-btn\b[^<>]*>": masque, r"<[a-z]+ [^<>]*\bdata-ev-vis\b[^<>]*>": masque,
                    r'<table [^<>]*\brole="grid"[^<>]*>': bloc}
        vus = dict.fromkeys(attendus, 0)
        for nom, h in self.pages.items():
            for motif, classes in attendus.items():
                balises = re.findall(motif, h)
                vus[motif] += len(balises)
                for b in balises:
                    self.assertRegex(b, rf' class="[^"]*\b{classes}\b', nom)
            self.assertEqual(" data-ev=" in h, " data-ev-vis" in h, nom)  # ce que la barre remplit est dans l'exemple
        self.assertGreaterEqual(min(vus.values()), 7, vus)

    def test_apres_la_publication(self):
        # comme dans la maquette : quatre partages (WhatsApp, e-mail, story Instagram, code QR), le code QR sous les
        # boutons, la story dans sa fenêtre et la notification de la première vente ; le code QR (ses modules) et la
        # première vente viennent de l'app, la page les dessine
        for lg in plan.LANGUES:
            h = self.page(lg)
            self.assertEqual(re.findall(r'data-partage="([a-z]+)"', h), ["whatsapp", "email", "qr"], lg)
            for x in ('data-story aria-haspopup="dialog"', 'aria-controls="pf-qr"', '<div class="pf-qr ph-no-capture" id="pf-qr" hidden>',
                      "<img data-qr-page", '<dialog class="pf-prov pf-story" id="pf-story"', "data-story-ok",
                      "data-story-k", 'data-premier-toast role="status" hidden', "data-premier-x"):
                self.assertEqual(h.count(x), 1, f"{lg} : {x}")
            js = (self.dossier / re.search(r'<script src="/(js/start\.[0-9a-f]{10}\.js)"', h).group(1)).read_text(
                encoding="utf-8")
            self.assertIn("dessinerQr(r.data.qr)", js)
            self.assertIn("LARGEUR_STORY = 1080", js)
            self.assertIn("/api/start/evenement/${encodeURIComponent(S.evt.id)}`)", js)  # la lecture des ventes

    def test_publier_et_personnaliser(self):
        # RG-EVT-13 : au téléphone, « Aperçu » et « Publier » au-dessus des onglets tant que la page n'est pas publiée ;
        # sur ordinateur, le bouton de la page. RG-EVT-15 : la page publiée se personnalise, et la liste ne la dit plus
        # faite avant l'heure
        textes = {"fr": ("Aperçu", "Publier", "Personnaliser", "À faire\u00a0: image, couleurs"),
                  "en": ("Preview", "Publish", "Customise", "To do: image, colours"),
                  "nl": ("Voorbeeld", "Publiceren", "Aanpassen", "Te doen: afbeelding, kleuren"),
                  "de": ("Vorschau", "Veröffentlichen", "Anpassen", "Zu tun: Bild, Farben"),
                  "es": ("Vista previa", "Publicar", "Personalizar", "Pendiente: imagen, colores"),
                  "it": ("Anteprima", "Pubblica", "Personalizza", "Da fare: immagine, colori"),
                  "pt": ("Pré-visualizar", "Publicar", "Personalizar", "A fazer: imagem, cores")}
        self.assertEqual(set(textes), set(plan.LANGUES))
        for lg in plan.LANGUES:
            h = self.page(lg)
            apercu, publier, perso, reste = textes[lg]
            rangee = re.search(r'<div class="pf-bas"><div class="pf-barre" data-hors-ligne>(.*?)</div>\s*<nav class="pf-tabs"',
                               h, re.S).group(1)
            self.assertIn(f'data-lien="page">{apercu}</a>', rangee, lg)
            self.assertIn(f'data-publier>{publier}</button>', rangee, lg)
            self.assertIn('data-publier-k role="alert" hidden>', rangee, lg)  # le refus, au-dessus des boutons
            self.assertEqual(h.count(" data-publier>"), 2, lg)
            self.assertIn(f'<div class="pf-ordi"><button class="btn btn-primary" type="button" data-publier>{publier}', h, lg)
            css = re.search(r"<style>(.*?)</style>", h, re.S).group(1)
            self.assertRegex(css, r"\.pf-bas\s*\{\s*display: none", lg)
            # la carte des cookies et la fin de la page se posent au-dessus de cette rangée, à sa vraie hauteur
            self.assertIn("--ck-sous: var(--pf-bas, 3.75rem)", css, lg)
            self.assertIn("padding-bottom: calc(var(--s-7) + var(--pf-bas, 3.75rem))", css, lg)
            # l'étape de la page publiée, avant le partage ; dans « Votre billetterie », à faire et non cochée
            ligne = h[h.index("data-en-ligne hidden>"):h.index('class="stack pf-partager"')]
            self.assertIn(f'data-lien="apparence" data-perso>{perso}</a>', ligne, lg)
            page = next(li for li in re.findall(r"<li>(.*?)</li>", h, re.S) if 'data-lien="apparence"' in li)
            self.assertIn(f"<small>{reste}</small>", page, lg)
            self.assertNotIn("#s-ok", page, lg)

    def test_une_seule_creation(self):
        # RG-ONB-08 : revenue de Google ou d'Apple, la page ne crée l'événement qu'une fois. Elle le créait deux fois
        # quand la question du compte trouvait aussi la session de son côté
        for lg in plan.LANGUES:
            h = self.page(lg)
            js = (self.dossier / re.search(r'<script src="/(js/start\.[0-9a-f]{10}\.js)"', h).group(1)).read_text(
                encoding="utf-8")
            self.assertEqual(js.count("if (S.enCreation || S.cree) return;"), 2, lg)
            self.assertLess(js.index("if (retour) sessionVue = true;"), js.index("if (retour) {"), lg)

    def test_le_rappel_du_lendemain(self):
        # RG-ONB-07, comme dans la maquette : sur la carte de Mollie réduite (« Plus tard »), un bouton pour un seul
        # e-mail demain à 18 h, sa confirmation avec l'adresse du compte et son annulation, annoncée ; le script prévoit
        # le rappel à l'heure de l'appareil et l'annule par DELETE
        boutons = {"fr": "Me le rappeler demain à 18\u00a0h", "en": "Remind me tomorrow at 6\u00a0pm",
                   "nl": "Herinner me morgen om 18\u00a0uur", "de": "Morgen um 18\u00a0Uhr erinnern",
                   "es": "Recuérdamelo mañana a las 18:00", "it": "Ricordamelo domani alle 18:00",
                   "pt": "Lembrar-me amanhã às 18h"}
        self.assertEqual(set(boutons), set(plan.LANGUES))
        for lg in plan.LANGUES:
            h = self.page(lg)
            reduit = re.search(r'<div class="pf-later" data-mollie-reduit hidden>(.*?)\n\s*</div>', h, re.S).group(1)
            self.assertIn(f'type="button" data-rappel>{boutons[lg]}</button>', reduit, lg)
            for x in ('data-rappel-ok tabindex="-1" hidden>', '<span class="pf-nw">', " data-rappel-mail></b>",
                      'type="button" data-rappel-x>', 'data-rappel-annule role="status"></p>'):
                self.assertEqual(reduit.count(x), 1, f"{lg} : {x}")
            js = (self.dossier / re.search(r'<script src="/(js/start\.[0-9a-f]{10}\.js)"', h).group(1)).read_text(
                encoding="utf-8")
            self.assertIn("/api/start/evenement/${encodeURIComponent(id)}/rappel", js)
            self.assertIn("appel(rappelDe(S.evt.id), { fuseau: fuseau() })", js)
            self.assertIn('appel(rappelDe(S.evt.id), {}, "DELETE")', js)
            self.assertIn("resolvedOptions().timeZone", js)

    def test_la_cle_d_acces(self):
        # RG-AUTH-11, comme dans la maquette : après la publication, une section cachée, que le script propose à qui
        # s'est connecté par un code ; le champ de l'adresse accepte les clés (le navigateur les y propose) ; la
        # fenêtre simulée de la maquette n'y est pas, le navigateur montre la sienne
        boutons = {"fr": "Créer une clé d’accès", "en": "Create a passkey", "nl": "Toegangssleutel aanmaken",
                   "de": "Passkey erstellen", "es": "Crear una llave de acceso", "it": "Crea una passkey",
                   "pt": "Criar uma chave de acesso"}
        self.assertEqual(set(boutons), set(plan.LANGUES))
        for lg in plan.LANGUES:
            h = self.page(lg)
            sec = re.search(r'<section class="inset pf-next pf-cle" data-cle aria-labelledby="pf-cle-t" hidden>(.*?)'
                            r'</section>', h, re.S).group(1)
            self.assertIn(f'type="button" data-cle-ok>{boutons[lg]}</button>', sec, lg)
            for x in ('<h2 class="h-block" id="pf-cle-t" tabindex="-1">', "data-cle-x>", '<span class="pf-nw">',
                      'data-cle-k tabindex="-1" hidden>', 'data-cle-e role="status"></p>'):
                self.assertEqual(sec.count(x), 1, f"{lg} : {x}")
            self.assertNotIn("pf-cle-os", h)
            # vide, la ligne d'état ne crée pas d'écart sous les boutons, et reste annoncée (jamais display: none)
            css = re.search(r"<style>(.*?)</style>", h, re.S).group(1)
            self.assertIn('p[role="status"]:empty{position: absolute}', css, lg)
            self.assertNotIn("]:empty{display: none}", css, lg)
            self.assertIn('<input id="c-mail" type="email" inputmode="email" autocomplete="email webauthn"', h)
            js = (self.dossier / re.search(r'<script src="/(js/start\.[0-9a-f]{10}\.js)"', h).group(1)).read_text(
                encoding="utf-8")
            for x in ("/api/auth/passkey/generate-register-options?name=", "/api/auth/passkey/verify-registration",
                      "/api/auth/passkey/generate-authenticate-options", "/api/auth/passkey/verify-authentication",
                      'mediation: "conditional"', 'S.via !== "email"', "proposerCle();"):
                self.assertIn(x, js, lg)

    def test_pret_avant_le_clic(self):
        # chaque page du site précharge ce que /start de sa langue y ajoute (son script, sa police, son image) : un
        # modèle inerte, que scripts/liaison.js pose au premier signe d'intention ; la page /start n'y est qu'indiquée,
        # Chrome la précharge pour toutes ses adresses (No-Vary-Search, dans le bloc du site d'ops/Caddyfile)
        for cle in ("accueil", "tarifs", "guide"):
            for lg in plan.langues(cle):
                page = self.pages[build.fichier_de(cle, lg)]
                modeles = re.findall(r'<template id="start-prets">(.*?)</template>', page)
                self.assertEqual(len(modeles), 1, f"{cle} {lg}")
                liens = re.findall(r'<link [^>]*>', modeles[0])
                self.assertEqual(liens[0], f'<link rel="prefetch" data-page href="{build.start_de(lg)}" />')
                script = re.search(r'<script src="(/js/start\.[0-9a-f]{10}\.js)"', self.page(lg)).group(1)
                self.assertIn(f'<link rel="prefetch" href="{script}" as="script" />', liens, f"{cle} {lg}")
                for lien in liens[1:]:
                    u = re.search(r'href="(/[^"]+)"', lien).group(1)
                    self.assertTrue((self.dossier / u.lstrip("/")).is_file(), u)
                    self.assertIn('rel="prefetch"', lien)
                    if u.endswith(".woff2"):
                        self.assertIn("crossorigin", lien)
                        self.assertNotIn("stack-sans-text", u)  # déjà dans toutes les pages
        caddy = (ICI.parent.parent / "ops" / "Caddyfile").read_text(encoding="utf-8")
        site = caddy[caddy.index("{$SITE_DOMAIN} {"):]
        site = site[:site.index("\n}\n")]
        self.assertIn('\t\theader @page {\n\t\t\tCache-Control "public, max-age=300"\n'
                      '\t\t\tNo-Vary-Search `params, except=("interne")`\n\t\t}\n', site)
        self.assertTrue(all(build.start_de(lg).endswith("/") for lg in plan.LANGUES))
        liaison = (ICI / "sources" / "scripts" / "liaison.js").read_text(encoding="utf-8")
        self.assertIn('expects_no_vary_search: "params"', liaison)
        self.assertIn("navigator.connection?.saveData", liaison)

    def test_le_premier_affichage_d_abord(self):
        # les scripts, annoncés en fin de page dans leur ordre, ne partent qu'une fois le haut de page à l'écran
        # (scripts/apres.js) ; les sections sous l'écran attendent aussi (.cv, posé par scripts/tete.js)
        for nom, h in self.pages.items():
            if "/start/" in f"/{nom}":
                continue
            noms = [re.match(r"/js/([a-z-]+)\.", u).group(1) for u in scripts_de(h)]
            self.assertEqual(noms[:5], ["commun", "haut", "sections", "liaison", "suivi"], nom)
            self.assertEqual(noms[-1], "pret", nom)
            self.assertNotIn('<script src="/', h, nom)
            fin = h[h.rindex('as="script" />'):]
            self.assertEqual(len(re.findall(r"<script>.*?</script>", fin, re.S)), 1, nom)
            self.assertRegex(re.search(r"<style>(.*?)</style>", h, re.S).group(1), r"content-visibility:\s*auto", nom)
        # la page qui doit s'ouvrir plus bas (lien vers une section, retour, rechargement) garde l'ordre d'avant : ses
        # scripts changent la hauteur de ce qui précède
        tete, apres = (build.lire(f"scripts/{x}.js") for x in ("tete", "apres"))
        self.assertIn('n?.type === "navigate" && !location.hash && !n.name.includes("#")', tete)
        self.assertIn('if (!page.classList.contains("cv")) {\n    d.write(', apres)

    def test_page_suivante_prete(self):
        # la page d'un lien du site est demandée au survol ou au toucher (scripts/pret.js), par le navigateur lui-même : en
        # route au moment du clic, elle n'est pas demandée deux fois. Safari ne s'en sert pas : rien n'y est demandé, et
        # surtout pas par fetch, dont la réponse n'y sert jamais au clic (essayé sur un iPhone simulé)
        pret = build.en_ligne("pret")
        self.assertIn('if (!document.createElement("link").relList?.supports?.("prefetch")) return;', pret)
        self.assertIn('demande.rel = "prefetch";', pret)
        self.assertNotIn("fetch(", pret.replace("prefetch", ""))
        # le clic n'est jamais intercepté
        self.assertNotIn("preventDefault", pret)
        # jamais dessinée d'avance : l'entrée du haut de page n'y serait plus jouée (choix du porteur)
        for nom, h in self.pages.items():
            self.assertNotIn("speculationrules", h, nom)
        # elle n'est pas demandée une deuxième fois tant qu'elle est valable (ops/Caddyfile, en secondes)
        valable = int(re.search(r"const VALABLE = (\d+);", pret).group(1))
        caddy = (ICI.parent.parent / "ops" / "Caddyfile").read_text(encoding="utf-8")
        self.assertLess(valable, 1000 * int(re.search(r'"public, max-age=(\d+)"\n\t\t\tNo-Vary', caddy).group(1)))
        # une page que le navigateur dessine de lui-même n'est pas une visite : la mesure et le bandeau attendent
        suivi = (ICI / "tracking.js").read_text(encoding="utf-8")
        self.assertIn("document.prerendering", suivi)
        self.assertIn('addEventListener("prerenderingchange"', suivi)

    def test_interne_jamais_garde(self):
        # ?interne=oui et ?interne=non posent et enlèvent un cookie (RG-RGPD-07) : gardées cinq minutes comme les autres
        # pages, la deuxième demande ne changerait rien
        caddy = (ICI.parent.parent / "ops" / "Caddyfile").read_text(encoding="utf-8")
        self.assertIn("\t\t@page {\n\t\t\tpath_regexp /$\n\t\t\tnot query interne=*\n\t\t}\n", caddy)
        self.assertIn("\t\t@pageInterne {\n\t\t\tpath_regexp /$\n\t\t\tquery interne=*\n\t\t}\n"
                      '\t\theader @pageInterne Cache-Control "public, no-cache"\n', caddy)

    def test_l_app_d_un_apercu(self):
        # --app : l'aperçu appelle une app de développement (le parcours se teste en local, contre localhost:3002)
        with tempfile.TemporaryDirectory() as d:
            d = pathlib.Path(d)
            build.construire(d, apercu=True, cles=["start"], langues=["fr"], app="http://localhost:3002")
            page = (d / "start" / "index.html").read_text(encoding="utf-8")
            self.assertIn('"app": "http://localhost:3002"', page)
            self.assertNotIn(plan.APP, page)
        for argv in (["--app", "http://localhost:3002"], ["--apercu", "x", "--app", "http://localhost:3002/x"]):
            with self.assertRaises(SystemExit):
                build.main(argv)


class Introuvable(unittest.TestCase):
    """La page d'une adresse qui n'existe pas (RG-UI-03 sur le site) : dans la langue de l'adresse, toujours en 404."""

    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()

    def test_dans_chaque_langue(self):
        for lg in plan.LANGUES:
            h = self.pages[build.fichier_de(build.INTROUVABLE, lg)]
            tete = h.split("</head>")[0]
            self.assertIn(f'<html lang="{lg}">', h)
            self.assertEqual(h.count("<h1"), 1, lg)
            # hors des moteurs : une adresse qui n'existe pas n'a ni adresse canonique, ni autres langues, ni aperçu
            self.assertIn('<meta name="robots" content="noindex" />', tete)
            for absent in ('rel="canonical"', "hreflang=", "og:", 'name="description"'):
                self.assertNotIn(absent, tete, lg)
            # les mots de la page introuvable de l'application
            mots = json.loads((ICI.parent.parent / f"packages/i18n/messages/{lg}.json").read_text(encoding="utf-8"))["notFoundPage"]
            texte = traduction.texte_brut(re.sub(r"<(script|style)\b.*?</\1>", "", h, flags=re.S))
            for k in ("body", "home", "tickets"):
                self.assertIn(mots[k], texte, f"{lg} : {k}")
            self.assertIn(f'aria-label="{mots["title"]}"', h, lg)
            # le menu et l'accueil de la langue ; chaque langue du pied mène à son accueil
            self.assertIn(f'<a class="btn btn-primary" href="{plan.chemin("accueil", lg)}">', h, lg)
            for autre in plan.LANGUES:
                self.assertIn(f'<a href="{plan.chemin("accueil", autre)}" hreflang="{autre}" lang="{autre}"', h, lg)

    def test_hors_du_plan_du_site(self):
        self.assertNotIn("404", (self.dossier / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertNotIn(build.INTROUVABLE, plan.SLUGS)

    def test_servie_dans_la_langue_de_l_adresse(self):
        caddy = (ICI.parent.parent / "ops" / "Caddyfile").read_text(encoding="utf-8")
        apercu = (ICI / "tools" / "apercu.py").read_text(encoding="utf-8")
        site_ = caddy[caddy.index("{$SITE_DOMAIN} {"):]
        erreurs = re.search(r"\n\thandle_errors 404 \{\n(.*?)\n\t\}\n", site_[:site_.index("\n}\n")], re.S).group(1)
        langues = "|".join(plan.LANGUES[1:])
        self.assertIn(f"path_regexp langue ^/({langues})(/|$)", erreurs)
        self.assertIn(f'r"/({langues})(?:/|$)"', apercu)
        self.assertIn("rewrite @langue /{re.langue.1}/404.html", erreurs)
        self.assertIn("header Accept *text/html*", erreurs)


class Legales(unittest.TestCase):
    """Les pages légales : le texte entier des documents du dépôt ; l'éditeur masqué dans un aperçu seulement."""

    @classmethod
    def setUpClass(cls):
        cls.site = build.Site()
        cls.apercu = build.Site(apercu=True)

    def test_le_texte_entier(self):
        for cle in plan.LEGALES:
            h = self.site.page(cle)
            md = (ICI / "legal" / f"{cle}.md").read_text(encoding="utf-8")
            corps, toc = legal.rendre(md)
            self.assertIn(corps, h, cle)
            for titre in re.findall(r"^#{2,3} (.+)$", md, re.M):
                self.assertIn(f">{legal.en_ligne(titre.strip())}</h", h, cle)
            # le sommaire mène à chaque article
            for a, _ in toc:
                self.assertIn(f'href="#{a}"', h, cle)
                self.assertEqual(h.count(f' id="{a}"'), 1, (cle, a))

    def test_l_editeur_en_ligne_et_masque_dans_un_apercu(self):
        self.assertFalse(legal.sans_editeur(self.site.page("legal")))
        for cle in plan.LEGALES:
            h = self.apercu.page(cle)
            self.assertTrue(legal.sans_editeur(h), cle)
        self.assertIn("[Prénom Nom]", self.apercu.page("legal"))

    def test_version(self):
        h = self.site.page("cgu")
        self.assertIn(f"Version de {legal.version_lisible('cgu')}", h)
        self.assertRegex(legal.version_lisible("cgu"), r"^(janvier|février|mars|avril|mai|juin|juillet|août|"
                                                       r"septembre|octobre|novembre|décembre) 20\d\d$")


class Referencement(unittest.TestCase):
    """La liste de contrôle de docs/SEO.md : plan du site, données structurées, image d'aperçu, polices préchargées."""

    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()
        cls.plan = (cls.dossier / "sitemap.xml").read_text(encoding="utf-8")

    def donnees(self, cle, lg):
        h = self.pages[plan.fichier(cle, lg)]
        return [json.loads(x.replace("<\\/", "</"))
                for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', h, re.S)]

    def test_plan_du_site(self):
        entrees = re.findall(r"<url>(.*?)</url>", self.plan, re.S)
        locs = [re.search(r"<loc>([^<]+)</loc>", e).group(1) for e in entrees]
        self.assertEqual(sorted(locs), sorted(plan.adresse(c, lg) for c in plan.CODEES for lg in plan.langues(c)))
        par_adresse = {plan.adresse(c, lg): (c, lg) for c in plan.CODEES for lg in plan.langues(c)}
        for loc, e in zip(locs, entrees):
            cle, lg = par_adresse[loc]
            # la date du contenu, tirée de Git (sans priority ni changefreq)
            self.assertRegex(re.search(r"<lastmod>([^<]+)</lastmod>", e).group(1), r"^20\d\d-\d\d-\d\d$", loc)
            self.assertNotIn("priority", e)
            # les mêmes liens hreflang que dans la tête de la page
            tete = self.pages[plan.fichier(cle, lg)].split("</head>")[0]
            dans_la_page = re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)" />', tete)
            dans_le_plan = re.findall(r'<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)" />', e)
            self.assertEqual(dans_le_plan, dans_la_page, loc)

    def test_date_d_une_page_celle_de_son_contenu(self):
        # une version qui ne change pas le contenu ne change pas la date ; une version illisible est sautée
        h = sitemap.Historique(aujourdhui="2026-12-22")
        h._cache["a"] = [("2026-11-01", '{"x": 1}'), ("2026-11-20", '{"x": 1, "y": 2}'), ("2026-12-01", "{"),
                         ("2026-12-10", '{"x": 2}')]
        self.assertEqual(h.date("a", lambda t: json.loads(t)["x"]), "2026-12-10")
        h._cache["a"] = h._cache["a"][:3]
        self.assertEqual(h.date("a", lambda t: json.loads(t)["x"]), "2026-11-01")
        self.assertEqual(h.date("a"), "2026-12-01")

    def test_donnees_structurees(self):
        organisations = set()
        for cle in plan.CODEES:
            for lg in plan.langues(cle):
                objets = self.donnees(cle, lg)
                types = [o["@type"] for o in objets]
                # WebSite sur l'accueil français seulement ; l'organisation, son logo carré et ses réseaux partout la
                # même (avec @id) ; le logiciel sur l'accueil et les tarifs
                self.assertEqual("WebSite" in types, (cle, lg) == ("accueil", "fr"), (cle, lg))
                for o in objets:
                    self.assertEqual(o["@context"], "https://schema.org", (cle, lg))
                    if o["@type"] == "Organization":
                        organisations.add(json.dumps({k: v for k, v in o.items() if k != "description"},
                                                     sort_keys=True))
                        self.assertGreaterEqual(o["logo"]["width"], 112)
                        self.assertEqual(o["logo"]["width"], o["logo"]["height"])
                        self.assertEqual(len(o["areaServed"]), 13)
                        self.assertTrue((self.dossier / o["logo"]["url"][len(plan.SITE) + 1:]).is_file())
                if cle == "accueil":
                    self.assertIn("Organization", types, lg)
                    self.assertIn("SoftwareApplication", types, lg)
                if cle in build.DESCRIPTIONS and lg == "fr":
                    for o in objets:
                        if o["@type"] in build.PAGES_LD and "description" in o:
                            self.assertEqual(o["description"], build.DESCRIPTIONS[cle], cle)
        self.assertEqual(len(organisations), 1, organisations)

    def test_image_d_apercu_et_polices(self):
        for cle in plan.CODEES:
            for lg in plan.langues(cle):
                tete = self.pages[plan.fichier(cle, lg)].split("</head>")[0]
                m = re.search(r'<meta property="og:image" content="https://evoly\.me(/img/og-([a-z]{2})\.[0-9a-f]{10}'
                              r'\.jpg)" />', tete)
                self.assertTrue(m, (cle, lg))
                self.assertEqual(m.group(2), lg, (cle, lg))
                self.assertTrue((self.dossier / m.group(1).lstrip("/")).is_file(), (cle, lg))
                self.assertIn('<meta property="og:image:width" content="1200" />', tete)
                self.assertIn('<meta name="twitter:card" content="summary_large_image" />', tete)
                # les polices préchargées sont celles des styles, avant eux dans la tête
                prechargees = re.findall(r'<link rel="preload" href="(/fonts/[^"]+\.woff2)" as="font" '
                                         r'type="font/woff2" crossorigin />', tete)
                self.assertEqual(len(prechargees), len(build.PRECHARGEES), (cle, lg))
                for p in prechargees:
                    self.assertIn(f'url("{p}")', tete, (cle, lg))
                    self.assertLess(tete.index(p), tete.index("<style>"), (cle, lg))
        for f in ["robots.txt", "llms.txt", "sitemap.xml", "logo.png"]:
            self.assertTrue((self.dossier / f).is_file(), f)
        self.assertEqual(len(list(self.dossier.glob("[0-9a-f]" * 32 + ".txt"))), 1)


class Prix(unittest.TestCase):
    """Un seul prix partout (docs/SEO.md, « Contenu et promesse ») : les frais de service que le site montre dans
    chaque langue, ceux de llms.txt et le calcul de la barre de création sont ceux de la grille de référence des règles
    (packages/core/src/serviceFees.ts, RG-FEE-05)."""

    MOTS = {"fr": r"frais de service", "en": r"service fee", "nl": r"servicekosten", "de": r"Servicegebühr",
            "es": r"gastos de gestión", "it": r"commission[ei] di servizio", "pt": r"taxas? de serviço"}
    # les lignes qui citent les frais d'une autre billetterie
    AUTRES = re.compile(r"Eventbrite|Weezevent|Billetweb|HelloAsso|Essentials")

    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()
        ts = (ICI.parent.parent / "packages" / "core" / "src" / "serviceFees.ts").read_text(encoding="utf-8")
        m = re.search(r"free: \{[^}]*fixedMinor: (\d+),\s*rateBps: (\d+),\s*capMinor: (\d+)", ts)
        cls.fixe, cls.taux, cls.plafond = (int(x) for x in m.groups())

    def frais(self, prix):
        """ticketServiceFee : arrondi(part fixe + prix × taux), plafonné ; centimes."""
        return min(self.plafond, (self.fixe * 10_000 + prix * self.taux + 5_000) // 10_000) if prix else 0

    @staticmethod
    def montant(centimes, lg):
        s = f"{centimes // 100},{centimes % 100:02d}"
        return s.replace(",", ".") if lg == "en" else s

    def lignes(self, h):
        h = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", " ", h, flags=re.S)
        h = re.sub(r"<(br|p|li|td|th|div|h[1-6]|dt|dd)\b", r"\n<\1", h)
        # \s compte aussi les espaces insécables
        texte = html.unescape(re.sub(r"<[^>]+>", " ", h))
        return [re.sub(r"\s+", " ", x).strip() for x in texte.split("\n")]

    def test_les_frais_affiches(self):
        # l'exemple des pages : 2 billets à 22 € (la barre de création et le module de Fonctionnalités)
        exemple = 2200
        vus = set()
        for cle in plan.CODEES:
            for lg in plan.langues(cle):
                permis = {self.montant(x, lg) for x in (self.fixe, self.plafond, 2 * self.frais(exemple),
                                                        2 * (exemple + self.frais(exemple)))}
                for ligne in self.lignes(self.pages[plan.fichier(cle, lg)]):
                    if not re.search(self.MOTS[lg], ligne, re.I) or self.AUTRES.search(ligne):
                        continue
                    for x in re.findall(r"\d+[.,]\d\d(?!\d)", ligne):
                        self.assertIn(x, permis, f"{cle} ({lg}) : {ligne[:160]}")
                    for x in re.findall(r"(\d+(?:[.,]\d+)?) ?%", ligne):
                        self.assertEqual(x, str(self.taux // 100), f"{cle} ({lg}) : {ligne[:160]}")
                    if self.montant(self.fixe, lg) in ligne:
                        self.assertIn(self.montant(self.plafond, lg), ligne, f"{cle} ({lg}) : {ligne[:160]}")
                        vus.add(lg)
        self.assertEqual(vus, set(plan.LANGUES))

    def test_le_calcul_de_la_barre(self):
        js = (ICI / "sources" / "scripts" / "haut.js").read_text(encoding="utf-8")
        m = re.search(r"Math\.min\((\d+), Math\.floor\(\((\d+) \+ c \* (\d+) \+ 50\) / 100\)\)", js)
        self.assertEqual((int(m.group(1)), int(m.group(2)), int(m.group(3)) * 100),
                         (self.plafond, self.fixe * 100, self.taux))
        accueil = self.pages[plan.fichier("accueil", "fr")]
        self.assertIn(f">{self.montant(2 * (2200 + self.frais(2200)), 'fr')}&nbsp;€</b>", accueil)

    def test_llms_txt(self):
        llms = (ICI / "static" / "llms.txt").read_text(encoding="utf-8")
        fr, en = (lambda x: self.montant(x, "fr")), (lambda x: self.montant(x, "en"))
        self.assertIn(f"{fr(self.fixe)} € plus {self.taux // 100} % du prix, {fr(self.plafond)} € au plus", llms)
        self.assertIn(f"€{en(self.fixe)} plus {self.taux // 100}% of the price, €{en(self.plafond)} at most", llms)
        montants = re.findall(r"\d+[.,]\d\d(?=\s?€)|(?<=€)\d+[.,]\d\d", llms)
        self.assertEqual(set(montants), {fr(self.fixe), fr(self.plafond), en(self.fixe), en(self.plafond)})


class Suivi(unittest.TestCase):
    """La mesure d'audience et le bandeau des cookies (tracking.js, docs/TRACKING.md, RG-RGPD-04) : ceux de l'app, sur
    chaque page et dans chaque langue. Le bandeau lui-même s'essaie dans un navigateur : tools/suivi.mjs."""

    DEPOT = ICI.parent.parent

    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()
        cls.js = (ICI / "tracking.js").read_text(encoding="utf-8")

    def lire(self, chemin):
        return (self.DEPOT / chemin).read_text(encoding="utf-8")

    def test_sur_chaque_page(self):
        # le réglage, le script et « Gérer les cookies », dans la langue de la page : les textes de l'app
        for cle in plan.CODEES:
            for lg in plan.langues(cle):
                h = self.pages[plan.fichier(cle, lg)]
                textes = json.loads(self.lire(f"packages/i18n/messages/{lg}.json"))["consent"]
                m = re.search(r'<script type="application/json" id="suivi-conf">(.*?)</script>', h, re.S)
                self.assertTrue(m, f"{cle} ({lg})")
                conf = json.loads(m.group(1).replace("<\\/", "</"))
                self.assertEqual(conf["textes"], textes, f"{cle} ({lg})")
                self.assertEqual({k: conf[k] for k in build.SUIVI}, build.SUIVI)
                self.assertEqual(len([u for u in scripts_de(h) if u.startswith("/js/suivi.")]), 1, cle)
                bouton = f'<button type="button" data-evoly-cookies>{html.escape(textes["manage"], quote=False)}</button>'
                self.assertEqual(h.count(bouton), 1, f"{cle} ({lg})")
                self.assertNotIn("<!--suivi:", h)
                # une page légale se lit avant de répondre : la question ne s'y pose pas d'elle-même
                self.assertEqual(conf.get("legale", False), cle in plan.LEGALES, cle)
                # le bandeau prend les styles du design system, gardés par la purge
                css = re.search(r"<style>(.*?)</style>", h, re.S).group(1)
                for sel in (".ck{", ".ck-d{", ".btn-primary{", ".ck .btn-secondary,", ".switch{", ".switch:checked{"):
                    self.assertIn(sel, css, f"{cle} ({lg}) : {sel}")
        for lg in plan.LANGUES:
            h = self.pages[f"{build.start_de(lg).strip('/')}/index.html"]
            textes = json.loads(self.lire(f"packages/i18n/messages/{lg}.json"))["consent"]
            bouton = f'<button type="button" data-evoly-cookies>{html.escape(textes["manage"], quote=False)}</button>'
            self.assertEqual(h.count(bouton), 1, f"/start ({lg})")

    def test_sa_place_des_le_premier_affichage(self):
        # sans choix gardé, l'accueil et la création lui rendent sa hauteur avant leur premier affichage (dans <head>), sur
        # la version en cours : un choix d'une version passée repose la question
        version = re.search(r"const VERSION = (\d+);", self.js).group(1)
        teste = f"/(?:^|; )evoly_consent=[^;]*%22v%22%3A{version}\\b/.test(document.cookie)"
        for page in ("evoly-billetterie.html", "start/index.html"):
            tete = self.pages[page].split("</head>")[0]
            self.assertIn(teste, tete, page)
            self.assertIn('classList.add("ck-place")', tete, page)

    def test_les_identifiants_de_l_app(self):
        # Analytics, Google Ads et PostHog : les identifiants publics de l'app, utilisés seulement sur evoly.me
        analytics = self.lire("apps/app/src/components/tracking/Analytics.tsx")
        self.assertIn(f'ga: "{build.SUIVI["ga"]}"', analytics)
        self.assertIn(f'ads: "{build.SUIVI["ads"]}"', analytics)
        # les deux conversions de Google Ads, transmises depuis /start/ comme depuis l'app
        self.assertEqual(dict(re.findall(r'^    (\w+): "([\w-]+)",$', analytics, re.M)), build.SUIVI["etiquettes"])
        posthog = self.lire("apps/app/src/lib/posthog.ts")
        self.assertIn(f'"{build.POSTHOG}"', posthog)
        self.assertEqual(build.SUIVI["base"], "evoly.me")
        self.assertIn('const chezEvoly = (h) => h === base || h.endsWith("." + base);', self.js)
        self.assertIn("const surEvoly = chezEvoly(hote);", self.js)
        # ni ailleurs, ni sur un appareil d'Evoly (RG-RGPD-07)
        self.assertIn("const compte = surEvoly && !interne();", self.js)
        self.assertIn("if (compte && conf.posthog)", self.js)
        self.assertIn("if (compte && (conf.ga || conf.ads))", self.js)

    def test_le_cookie_de_l_app(self):
        # un choix vaut pour le site et l'app : mêmes cookies, même version, mêmes durées
        core = self.lire("packages/core/src/tracking.ts")
        version = re.search(r"export const CONSENT_VERSION = (\d+);", core).group(1)
        self.assertIn(f"const VERSION = {version};", self.js)
        self.assertIn('export const CONSENT_COOKIE = "evoly_consent";', core)
        self.assertIn('export const SOURCE_COOKIE = "evoly_src";', core)
        self.assertEqual(re.findall(r'lire\("(evoly_[a-z]+)"\)', self.js).count("evoly_consent"), 1)
        self.assertIn('ecrire("evoly_consent", v, UN_AN);', self.js)
        self.assertIn("export const CONSENT_MAX_AGE = 365 * 24 * 3600;", core)
        self.assertIn("export const SOURCE_MAX_AGE = 90 * 24 * 3600;", core)
        self.assertIn(f"const UN_AN = {365 * 24 * 3600};", self.js)
        self.assertIn(f"const QUATRE_VINGT_DIX_JOURS = {90 * 24 * 3600};", self.js)

    def test_l_origine_d_une_visite(self):
        # RG-RGPD-08 : les identifiants de clic de Google Ads et les pages de connexion, qui ne sont jamais une origine,
        # sont ceux du cœur
        core = self.lire("packages/core/src/tracking.ts")
        mots = lambda motif, source: re.findall(r'"([a-z.]+)"', re.search(motif, source, re.S).group(1))
        clics = mots(r"const CLICK_IDS = \[([^\]]*)\]", core)
        self.assertEqual(clics, mots(r"const CLICS = \[([^\]]*)\]", self.js))
        for hote in mots(r"const SIGN_IN_HOSTS = \[([^\]]*)\]", core):
            self.assertIn(f'ref === "{hote}"', self.js)
        # la campagne suit d'une page à l'autre : la barre, le brouillon proposé, Google et Apple
        suite = "|".join(["utm_[a-z]+", *clics])
        self.assertIn(f"const SUIT = /^({suite})$/;", self.js)  # un lien simple, tant que la question est sans réponse
        for script in ("barre", "liaison", "start"):
            self.assertIn(f"/^({suite})$/", (ICI / f"sources/scripts/{script}.js").read_text(encoding="utf-8"), script)

    def test_les_adresses_donnees_a_google(self):
        # Google reçoit la page et la précédente sans ce qui y est tapé (gtag « set ») : les mêmes paramètres gardés que
        # dans l'app, donnés avant qu'il ne compte la page
        core = self.lire("packages/core/src/tracking.ts")
        self.assertEqual(re.search(r"const GOOGLE_PARAMS =\s*(/.+/);", core).group(1),
                         re.search(r"const POUR_GOOGLE =\s*(/.+/);", self.js).group(1))
        self.assertLess(self.js.index("page_location: propre(location.href, POUR_GOOGLE)"), self.js.index('gtag("js", new Date());'))
        # il lit aussi où mène un formulaire : sans « action », ce serait l'adresse de la page, saisie comprise
        for lg in plan.LANGUES:
            formulaires = re.findall(r"<form\b[^>]*>", self.pages[build.fichier_de("start", lg)])
            self.assertEqual(len(formulaires), 5, lg)
            for f in formulaires:
                self.assertIn(f' action="{build.start_de(lg)}"', f)

    def test_l_appareil_d_evoly(self):
        # RG-RGPD-07 : le même cookie que l'app, posé par Caddy pour un an (Safari ne garde que sept jours celui d'un
        # script), enlevé de même ; la page dit lequel des deux a été fait, et son style est gardé par la purge
        core = self.lire("packages/core/src/tracking.ts")
        self.assertIn('export const INTERNAL_COOKIE = "evoly_interne";', core)
        self.assertIn("export const INTERNAL_MAX_AGE = 365 * 24 * 3600;", core)
        self.assertIn('biscuits().split("; ").includes("evoly_interne=1")', self.js)
        caddy = self.lire("ops/Caddyfile")
        site_ = caddy[caddy.index("{$SITE_DOMAIN} {"):]
        site_ = site_[:site_.index("\n}\n")]
        for demande, valeur, duree in (("oui", "1", 365 * 24 * 3600), ("non", "", 0)):
            nom = f"@interne{demande.capitalize()}"
            self.assertIn(f"\t{nom} query interne={demande}\n", site_)
            self.assertIn(f'\theader {nom} +Set-Cookie "evoly_interne={valeur}; Domain=.{{$SITE_DOMAIN}}; Path=/; '
                          f'Max-Age={duree}; SameSite=Lax; Secure"\n', site_)
        for page in ("evoly-billetterie.html", "start/index.html"):
            css = re.search(r"<style>(.*?)</style>", self.pages[page], re.S).group(1)
            self.assertIn(".ck-avis{", css, page)
            self.assertIn(".toast{", css, page)

    def test_les_reglages_de_posthog_de_l_app(self):
        # chaque réglage de posthogConfig, avec la même valeur (le relais, l'interface, la mesure sans cookie avant
        # l'accord, aucune session enregistrée avant l'accord, saisies masquées)
        app = self.lire("apps/app/src/components/tracking/posthogClient.ts")
        lib = self.lire("apps/app/src/lib/posthog.ts")
        consts = dict(re.findall(r'export const (POSTHOG_[A-Z]+) = ("[^"]*");', lib))
        bloc = re.search(r"return \{(.*?)\n  \};", app, re.S).group(1)
        reglages = dict(re.findall(r"^ {4}([a-z_]+): ([^,{\n]+),$", bloc, re.M))
        self.assertEqual(set(reglages), {"api_host", "ui_host", "defaults", "cookieless_mode",
                                         "opt_out_capturing_by_default", "person_profiles",
                                         "disable_session_recording", "enable_recording_console_log",
                                         "advanced_disable_feature_flags", "loaded"})
        for cle, valeur in reglages.items():
            if cle == "loaded":
                continue
            valeur = consts.get(valeur, valeur)
            self.assertIn(f"    {cle}: {valeur},", self.js, cle)
        for masque in ("maskAllInputs: true,", 'maskTextSelector: "*",', "maskTextFn:", "maskAttributeFn:"):
            self.assertIn(masque, app)
            self.assertIn(masque, self.js)
        # les mêmes adresses e-mail et les mêmes attributs masqués que dans l'app (replayText, replayAttribute)
        core = self.lire("packages/core/src/tracking.ts")
        self.assertEqual(re.search(r"const EMAIL = (/.+/g);", core).group(1),
                         re.search(r"const COURRIEL = (/.+/g);", self.js).group(1))
        attributs = [re.findall(r'"([a-z-]+)"', re.search(debut + r"([^\]]*)\]", source).group(1)) for debut, source in
                     ((r"const SPOKEN = new Set\(\[", core), (r"const DITS = \[", self.js))]
        self.assertEqual(attributs[0], attributs[1])
        self.assertIn('s.src = "/relais/static/array.js";', self.js)
        self.assertIn('`${POSTHOG_RELAY}/static/array.js`', app)

    def test_le_relais_de_posthog(self):
        # evoly.me/relais, comme app.evoly.me/relais : les fichiers et les envois de PostHog, sans cookie transmis
        caddy = self.lire("ops/Caddyfile")
        site = caddy[caddy.index("{$SITE_DOMAIN} {"):]
        site = site[:site.index("\n}\n")]
        fichiers = site.index("path /relais/static/* /relais/array/*")
        envois = site.index("path /relais/*")
        self.assertLess(fichiers, envois)
        self.assertLess(envois, site.index("handle {\n"))
        self.assertEqual(site.count("reverse_proxy https://eu-assets.i.posthog.com"), 1)
        self.assertEqual(site.count("reverse_proxy https://eu.i.posthog.com"), 1)
        self.assertEqual(site.count("header_up -Cookie"), 2)


class AdresseDEssai(unittest.TestCase):
    """Un aperçu servi en local pour Lighthouse (--site) : les adresses absolues du site y mènent."""

    def test_les_adresses_du_site_menent_a_l_apercu(self):
        with tempfile.TemporaryDirectory() as d:
            d = pathlib.Path(d)
            build.construire(d, apercu=True, cles=["tarifs"], langues=["fr"], adresse="http://127.0.0.1:8081")
            page = (d / "tarifs" / "index.html").read_text(encoding="utf-8")
            self.assertIn('<link rel="canonical" href="http://127.0.0.1:8081/tarifs/" />', page)
            for f in ("tarifs/index.html", "sitemap.xml", "robots.txt", "llms.txt"):
                self.assertNotIn(plan.SITE, (d / f).read_text(encoding="utf-8"), f)
            self.assertIn("<loc>http://127.0.0.1:8081/</loc>", (d / "sitemap.xml").read_text(encoding="utf-8"))

    def test_pour_un_apercu_seulement(self):
        # jamais dans apps/web/dist (le site déployé), et une adresse sans chemin
        for argv in (["--site", "http://127.0.0.1:8081"], ["--apercu", "x", "--site", "http://127.0.0.1:8081/x"]):
            with self.assertRaises(SystemExit):
                build.main(argv)


class Synchronisation(unittest.TestCase):
    def test_le_dossier_reste_et_les_restes_partent(self):
        with tempfile.TemporaryDirectory() as d:
            d = pathlib.Path(d)
            src, cible = d / "src", d / "dist"
            (src / "a").mkdir(parents=True)
            (src / "a" / "index.html").write_text("neuf")
            (cible / "vieux").mkdir(parents=True)
            (cible / "vieux" / "index.html").write_text("vieux")
            (cible / "a").mkdir()
            (cible / "a" / "index.html").write_text("ancien")
            avant = cible.stat().st_ino
            build.synchroniser(src, cible)
            self.assertEqual(cible.stat().st_ino, avant)
            self.assertEqual((cible / "a" / "index.html").read_text(), "neuf")
            self.assertFalse((cible / "vieux").exists())

    def test_les_scripts_de_la_version_d_avant_restent_une_fois(self):
        # une page reçue d'avance, valable cinq minutes, s'ouvre parfois juste après une mise en ligne : ce qu'elle cite
        # est encore là ; à la mise en ligne suivante, plus personne n'en a besoin
        def version(dossier, n, image):
            (dossier / "js").mkdir(parents=True)
            (dossier / "img").mkdir()
            (dossier / "js" / f"haut.{n * 10}.js").write_text(f'poser("/img/plan.{image * 10}.webp")')
            (dossier / "img" / f"plan.{image * 10}.webp").write_text(image)
            (dossier / "img" / f"partage.{n * 10}.png").write_text(n)
            (dossier / "index.html").write_text(
                f'<meta property="og:image" content="https://evoly.me/img/partage.{n * 10}.png" />'
                f'<link rel="preload" href="/js/haut.{n * 10}.js" as="script" />')

        def fichiers(dossier):
            return sorted(str(p.relative_to(dossier)) for p in dossier.rglob("*") if p.is_file())

        with tempfile.TemporaryDirectory() as d:
            d = pathlib.Path(d)
            cible = d / "dist"
            for n, image in (("a", "0"), ("b", "1"), ("c", "1")):
                version(d / n, n, image)
            build.synchroniser(d / "a", cible)
            self.assertEqual(fichiers(cible), fichiers(d / "a"))
            (cible / "js" / "inconnu.ffffffffff.js").write_text("cité par personne")
            build.synchroniser(d / "b", cible)
            self.assertEqual(fichiers(cible), sorted({*fichiers(d / "a"), *fichiers(d / "b")}))
            self.assertIn("haut.bbbbbbbbbb.js", (cible / "index.html").read_text())
            build.synchroniser(d / "c", cible)
            self.assertEqual(fichiers(cible), sorted({*fichiers(d / "b"), *fichiers(d / "c")}))
            build.synchroniser(d / "c", cible)
            self.assertEqual(fichiers(cible), fichiers(d / "c"))

    def test_une_partie_des_pages_garde_les_autres(self):
        with tempfile.TemporaryDirectory() as d:
            d = pathlib.Path(d)
            src, cible = d / "src", d / "dist"
            (src / "a").mkdir(parents=True)
            (src / "a" / "index.html").write_text("neuf")
            (cible / "b").mkdir(parents=True)
            (cible / "b" / "index.html").write_text("garde")
            build.synchroniser(src, cible, retirer=False)
            self.assertEqual((cible / "b" / "index.html").read_text(), "garde")


class Caddy(unittest.TestCase):
    """Le Caddy de la production (ops/caddy/Dockerfile, compose.yaml), avec le module DNS d'OVH (RG-DOM-03)."""

    def test_les_versions_se_suivent(self):
        # l'image n'est construite qu'une fois par étiquette : une version changée sans elle laisserait l'ancien Caddy en service
        depot = ICI.parent.parent
        recette = (depot / "ops" / "caddy" / "Dockerfile").read_text(encoding="utf-8")
        version = re.search(r"^FROM caddy:([\d.]+)$", recette, re.M).group(1)
        module = re.search(r"caddy-dns/ovh@v([\d.]+)", recette).group(1)
        self.assertIn(f"FROM caddy:{version}-builder AS construction\n", recette)
        self.assertIn(f"xcaddy build v{version} ", recette)
        self.assertIn(f"image: evoly-caddy:{version}-ovh{module}\n", (depot / "compose.yaml").read_text(encoding="utf-8"))

    def test_le_relais_ne_dit_pas_la_page(self):
        # RG-RGPD-04 : le navigateur joint à chaque demande au relais l'adresse entière de la page (Referer), avec ce qui
        # est tapé dans la barre ou une adresse e-mail, et les cookies d'evoly.me. PostHog ne reçoit que le site
        caddy = (ICI.parent.parent / "ops" / "Caddyfile").read_text(encoding="utf-8")
        relais = re.findall(r"reverse_proxy https://eu(?:-assets)?\.i\.posthog\.com \{\n(.*?)\n\t+\}", caddy, re.S)
        self.assertEqual(len(relais), 4)  # le site et l'application, les fichiers de la bibliothèque et les envois
        self.assertEqual(len(relais), caddy.count("reverse_proxy https://"))
        for r in relais:
            self.assertEqual([x.strip() for x in r.split("\n")[1:]],
                             ["header_up -Cookie", "header_up Referer https://{host}/"])


if __name__ == "__main__":
    unittest.main()
