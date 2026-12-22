"""Tests du nouveau site vitrine (Python 3.9, sans dépendance) :

    python3 -I apps/web/test_site.py
"""

import json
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
import traduction  # noqa: E402

CADRE = ICI / "sources" / "cadre"
_SITE = {}


def site():
    """Le site construit une fois pour tous les tests, dans toutes les langues : (dossier, {fichier: page})."""
    if not _SITE:
        dossier = pathlib.Path(tempfile.mkdtemp(prefix="evoly-test-site-"))
        _SITE["site"] = (dossier, build.construire(dossier))
    return _SITE["site"]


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
        ref = re.search(r"<footer.*?</footer>", (CADRE / "maquette-pied.html").read_text(encoding="utf-8"), re.S)
        self.assertEqual(build.pied("guide"), ref.group(0))

    def test_pied_de_l_accueil(self):
        p = build.pied("accueil")
        self.assertIn('<a class="brand" href="#haut" aria-label="Evoly, haut de page">', p)
        self.assertIn('<a href="/" hreflang="fr" lang="fr" aria-current="page">Français</a>', p)
        self.assertIn('<a href="/en/" hreflang="en" lang="en">English</a>', p)

    def test_pied_d_une_page_en_francais_seulement(self):
        # une page sans version dans une langue mène à l'accueil de cette langue
        self.assertIn('<a href="/nl/" hreflang="nl" lang="nl">Nederlands</a>', build.pied("cercles"))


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


class Pages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dossier, cls.pages = site()

    def test_pages_codees(self):
        attendu = [plan.fichier(c, lg) for c in plan.CODEES for lg in plan.langues(c)]
        self.assertEqual(sorted(self.pages), sorted(attendu))
        # 17 pages dans les 7 langues ; les pages par type, HelloAsso et les pages légales en français seulement
        self.assertEqual(len(attendu), 17 * 7 + 11)

    def test_poids_et_fichiers(self):
        for nom, html_ in self.pages.items():
            # Googlebot ne lit que les 2 premiers Mo ; la liste de contrôle demande moins de 500 Ko (docs/SEO.md)
            self.assertLess(len(html_.encode("utf-8")), 500_000, nom)
            self.assertNotIn(";base64,", html_, nom)
            for url in re.findall(r'(?:src|href)="(/(?:js|fonts|img)/[^"]+)"', html_):
                self.assertTrue((self.dossier / url.lstrip("/")).is_file(), f"{nom} : {url}")

    def test_liens(self):
        for nom, html_ in self.pages.items():
            self.assertNotRegex(html_, r'(?:href|action|src)="[^"#]*\.html', nom)
            self.assertIn(f'<a class="btn btn-primary btn-sm nav-cta" href="{build.START}">', html_)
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
        for nom, h in self.pages.items():
            t = traduction.texte_brut(re.search(r"<title>(.*?)</title>", h).group(1))
            d = traduction.texte_brut(re.search(r'<meta name="description" content="([^"]*)"', h).group(1))
            self.assertTrue(t.endswith(" | Evoly"), nom)
            self.assertNotIn(t, titres, f"{nom} : même title que {titres.get(t)}")
            self.assertNotIn(d, descriptions, f"{nom} : même description que {descriptions.get(d)}")
            titres[t], descriptions[d] = nom, nom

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
        for cle in plan.CODEES:
            for lg in plan.langues(cle)[1:]:
                h = self.pages[plan.fichier(cle, lg)]
                for balise in re.findall(r"<a\b[^>]*>", h):
                    m = re.search(r'\shref="(/[^"#?]*)', balise)
                    if not m or "hreflang=" in balise:
                        continue
                    k = build.CHEMINS_FR.get(m.group(1))
                    self.assertFalse(k and plan.chemin(k, lg), f"{cle} ({lg}) : lien français {balise}")
                self.assertNotIn("helloasso", h.lower(), f"{cle} ({lg}) : HelloAsso n'est comparé qu'en français")

    def test_scripts_et_donnees_dans_la_langue(self):
        for cle in plan.CODEES:
            for lg in plan.langues(cle)[1:]:
                h = self.pages[plan.fichier(cle, lg)]
                for url in re.findall(r'<script src="(/js/[^"]+)"', h):
                    texte = (self.dossier / url.lstrip("/")).read_text(encoding="utf-8")
                    self.assertNotIn('"fr-BE"', texte, f"{cle} ({lg}) : {url}")
                for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', h):
                    texte = ld.replace("<\\/", "</")
                    for langue in re.findall(r'"inLanguage": "([^"]*)"', texte):
                        self.assertEqual(langue, lg, f"{cle} ({lg})")
                    for u in re.findall(r'"(https://evoly\.me/[^"#]*)', texte):
                        k = build.CHEMINS_FR.get(u[len(plan.SITE):])
                        self.assertFalse(k and plan.chemin(k, lg) and k != "accueil", f"{cle} ({lg}) : {u}")

    def test_nombres_au_format_de_la_langue(self):
        # aucun nombre au format français : « € » après le nombre en anglais et en néerlandais, l'espace avant « % »
        # (sauf en allemand et en espagnol), l'espace fine des milliers ; textes, attributs et scripts de chaque page
        nb = "(?:\u00a0|\u202f|&nbsp;|&#8239;|&#160;)"
        milliers = r"\d" + nb + r"\d{3}(?!\d)"
        restes = {"en": [r"\d" + nb + "?€", r"\d" + nb + "%", milliers], "nl": [r"\d" + nb + "?€", r"\d" + nb + "%", milliers],
                  "de": [milliers], "es": [milliers], "it": [r"\d" + nb + "%", milliers],
                  "pt": [r"\d" + nb + "%", r"(?<!\d)\d" + nb + r"\d{3}(?!\d|" + nb + r"\d)", "\u202f|&#8239;"]}
        for cle in plan.CODEES:
            for lg in plan.langues(cle)[1:]:
                h = self.pages[plan.fichier(cle, lg)]
                textes = [re.sub(r"<(script|style)\b[^>]*>.*?</\1>", "", h, flags=re.S)]
                for url in re.findall(r'<script src="(/js/[^"]+)"', h):
                    js = (self.dossier / url.lstrip("/")).read_text(encoding="utf-8")
                    textes += [traduction.js_lire(x) for _, _, _, x in traduction.chaines_js(js)]
                for motif in restes[lg]:
                    for t in textes:
                        m = re.search(motif, t)
                        self.assertIsNone(m, f"{cle} ({lg}) : {t[max(0, m.start() - 40):m.end() + 20]!r}" if m else "")

    def test_l_editeur_sur_la_page_a_propos(self):
        # rempli à la construction depuis les mentions légales ; masqué dans un aperçu
        for lg in plan.langues("apropos"):
            h = self.pages[plan.fichier("apropos", lg)]
            self.assertNotIn("[Prénom Nom]", h, lg)
            self.assertFalse(legal.sans_editeur(h), lg)
        apercu = build.Site(apercu=True).page("apropos", "de")
        self.assertIn("[Prénom Nom]", apercu)
        self.assertTrue(legal.sans_editeur(apercu))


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


if __name__ == "__main__":
    unittest.main()
