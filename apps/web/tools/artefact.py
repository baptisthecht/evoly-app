"""Un aperçu du site prêt à publier en artefact (page claude.ai) : python3 -I apps/web/tools/artefact.py SORTIE

Construit l'aperçu (éditeur des pages légales masqué), puis rend chaque lien relatif : un artefact sert ses fichiers
sous sa propre adresse, pas à la racine d'un domaine. L'accueil devient index.html, chaque page <dossier>/index.html.
Les fichiers qui ne servent pas à voir le site (robots.txt, llms.txt, sitemap.xml, la clé IndexNow, le logo des
données structurées, les images d'aperçu des liens, BIMI) sont laissés de côté, et l'outil s'arrête si un fichier
contient encore le nom, l'adresse ou le téléphone de l'éditeur.

La création rapide (/start) y est une démonstration, comme sa maquette : `tools/demo-start.js`, posé avant son script,
répond à la place de l'app (aucun e-mail envoyé, tout code à 6 chiffres convient sauf 000 000, rien d'enregistré
hors de l'onglet) ; les liens vers l'espace organisateur, la page de l'événement et Mollie restent dans l'aperçu.
"""

import pathlib
import re
import shutil
import sys
import tempfile

WEB = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(WEB))
import build  # noqa: E402
import legal  # noqa: E402

RECHERCHE = (
    "Aperçu du nouveau site vitrine d’Evoly, la billetterie en ligne gratuite pour les organisateurs, en 7 langues "
    "(français, néerlandais, allemand, anglais, espagnol, italien, portugais) : l’accueil, les fonctions, les tarifs, "
    "les guides, les comparatifs, l’aide, les pages légales et la création rapide d’un événement (démonstration), à "
    "parcourir comme en ligne. Pages blanches et roses, téléphone de démonstration, barre de création d’événement."
)
LAISSES = {"robots.txt", "llms.txt", "sitemap.xml", "logo.png", "bimi-evoly.svg"}
# la clé IndexNow (<32 chiffres hexadécimaux>.txt) et les images d'aperçu des liens (img/og-<langue>.<empreinte>.jpg)
LAISSES_MOTIF = re.compile(r"^(?:[0-9a-f]{32}\.txt|img/og-[a-z]{2}\.[0-9a-f]{10}\.jpg)$")
DEMO = pathlib.Path(__file__).resolve().parent / "demo-start.js"


def relatif(texte, profondeur, pages):
    haut = "../" * profondeur

    def lien(m):
        attr, chemin, suite = m.group(1), m.group(2), m.group(3) or ""
        if chemin == "/":
            return f'{attr}="{haut}index.html{suite}"'
        if chemin.endswith("/") and chemin.strip("/") in pages:
            return f'{attr}="{haut}{chemin.strip("/")}/index.html{suite}"'
        return f'{attr}="{haut}{chemin.lstrip("/")}{suite}"'

    texte = re.sub(r'\b(href|src|action)="(/(?!/)[^"#?]*)([#?][^"]*)?"', lien, texte)
    return re.sub(r'url\("/(?!/)', f'url("{haut}', texte)


def vers_start(texte):
    """Le départ vers la création rapide, dans les scripts : partagés par des pages de profondeurs différentes, ils
    lisent son adresse sur le bouton de la barre (un lien relatif, résolu par le navigateur) et reconnaissent ses liens
    à leur fin (« start/index.html »)."""
    texte = re.sub(r'const CIBLE = "/(?:[a-z]{2}/)?start/";',
                   'const CIBLE = document.querySelector("a.nav-cta")?.href || "start/index.html";', texte)
    return re.sub(r'a\[href="/((?:[a-z]{2}/)?start/)"\]', r'a[href$="\1index.html"]', texte)


def demo(texte):
    """La page de la création rapide : le script de démonstration avant le sien."""
    return re.sub(r'(<script src="((?:\.\./)*)js/start\.[0-9a-f]{10}\.js"></script>)',
                  r'<script src="\2js/demo-start.js"></script>\n\1', texte)


def main(argv):
    if len(argv) != 1:
        raise SystemExit(__doc__)
    sortie = pathlib.Path(argv[0]).resolve()
    with tempfile.TemporaryDirectory() as d:
        source = pathlib.Path(d)
        build.construire(source, apercu=True)
        pages = {p.parent.relative_to(source).as_posix() for p in source.rglob("index.html")}
        if sortie.exists():
            shutil.rmtree(sortie)
        for p in sorted(source.rglob("*")):
            rel = p.relative_to(source)
            if p.is_dir() or rel.as_posix() in LAISSES or LAISSES_MOTIF.match(rel.as_posix()):
                continue
            cible = sortie / ("index.html" if rel.as_posix() == "evoly-billetterie.html" else rel)
            cible.parent.mkdir(parents=True, exist_ok=True)
            if p.suffix == ".html":
                texte = relatif(p.read_text(encoding="utf-8"), len(cible.relative_to(sortie).parts) - 1, pages)
                if re.fullmatch(r"(?:[a-z]{2}/)?start/index\.html", rel.as_posix()):
                    texte = demo(texte)
                if cible.name == "index.html" and cible.parent == sortie:
                    texte = texte.replace("</title>", f'</title>\n    <meta name="claude:search" content="{RECHERCHE}" />',
                                          1)
                cible.write_text(texte, encoding="utf-8")
            elif p.suffix == ".js":
                cible.write_text(vers_start(p.read_text(encoding="utf-8")), encoding="utf-8")
            else:
                shutil.copyfile(p, cible)
        (sortie / "js").mkdir(exist_ok=True)
        shutil.copyfile(DEMO, sortie / "js" / "demo-start.js")
    for p in sortie.rglob("*"):
        if p.is_file() and p.suffix in (".html", ".js", ".svg", ".txt"):
            if not legal.sans_editeur(p.read_text(encoding="utf-8")):
                raise SystemExit(f"{p.relative_to(sortie)} : données de l'éditeur, artefact refusé")
    n = sum(1 for p in sortie.rglob("*") if p.is_file())
    print(f"{n} fichiers dans {sortie}")


if __name__ == "__main__":
    main(sys.argv[1:])
