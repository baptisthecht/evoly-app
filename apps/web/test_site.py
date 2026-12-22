"""Tests du nouveau site vitrine (Python 3.9, sans dépendance) :

    python3 -I apps/web/test_site.py
"""

import pathlib
import re
import sys
import tempfile
import unittest

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import build  # noqa: E402
import legal  # noqa: E402
import plan  # noqa: E402

CADRE = ICI / "sources" / "cadre"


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
        cls.dossier = pathlib.Path(tempfile.mkdtemp(prefix="evoly-test-site-"))
        cls.pages = build.construire(cls.dossier)

    @classmethod
    def tearDownClass(cls):
        import shutil

        shutil.rmtree(cls.dossier, ignore_errors=True)

    def test_pages_codees(self):
        self.assertEqual(sorted(self.pages), sorted(plan.fichier(c) for c in plan.CODEES))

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
            h = self.pages[plan.fichier(cle)]
            self.assertIn('<html lang="fr">', h)
            self.assertIn(f'<link rel="canonical" href="{plan.adresse(cle)}" />', h)
            self.assertIn(f'<meta property="og:url" content="{plan.adresse(cle)}" />', h)
            self.assertEqual(h.count("<h1"), 1, cle)
            if len(plan.langues(cle)) == 1:
                # une page dans une seule langue : sa seule canonical, sans hreflang (docs/SEO.md)
                self.assertNotIn("hreflang", h[: h.index("</head>")], cle)
                continue
            # hreflang : toutes les langues de la page, elle-même et x-default compris (correctif du 21 décembre)
            for lg in plan.langues(cle):
                self.assertIn(f'<link rel="alternate" hreflang="{lg}" href="{plan.adresse(cle, lg)}" />', h)
            self.assertIn(f'<link rel="alternate" hreflang="x-default" href="{plan.adresse(cle, "en")}" />', h)

    def test_meme_resultat_a_chaque_construction(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(build.construire(pathlib.Path(d)), self.pages)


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
