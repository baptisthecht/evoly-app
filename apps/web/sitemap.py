"""Le plan du site pour les moteurs (sitemap.xml) : chaque adresse canonique, ses langues (les mêmes liens hreflang que
dans la tête de la page) et la date de la dernière modification de son contenu, tirée de Git, jamais la date de la
construction (docs/SEO.md, « Exploration et indexation »).

Le contenu d'une page : son texte français (sources/pages/<clé>.html, ou legal/<clé>.md pour une page légale), son
title, sa description et ses données structurées (sources/maquettes.json), et, dans une autre langue, les traductions
de ses textes (i18n/<langue>.json). La barre du site, le pied de page, les styles et les scripts n'en font pas partie :
les changer ne change la date d'aucune page.
"""

import datetime
import json
import pathlib
import subprocess
from xml.sax.saxutils import escape

import plan

ICI = pathlib.Path(__file__).resolve().parent


def alternates(cle):
    """Les liens hreflang d'une page : chaque langue, la page elle-même comprise, puis x-default ; aucun pour une page
    dans une seule langue."""
    langues = plan.langues(cle)
    if len(langues) < 2:
        return []
    return [(lg, plan.adresse(cle, lg)) for lg in langues] + [("x-default", plan.adresse(cle, plan.X_DEFAULT))]


def _git(*args):
    try:
        r = subprocess.run(["git", "-C", str(ICI), *args], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout if r.returncode == 0 else None


class Historique:
    """Les versions des fichiers d'apps/web dans Git, de la plus ancienne à la plus récente, avec la version du dossier
    de travail quand elle diffère de la dernière (datée du jour)."""

    def __init__(self, aujourdhui=None):
        self.aujourdhui = aujourdhui or datetime.date.today().isoformat()
        self._cache = {}
        racine = _git("rev-parse", "--show-toplevel")
        self.prefixe = str(ICI.relative_to(pathlib.Path(racine.strip()))) if racine else None

    def versions(self, chemin):
        """[(date, texte)] pour apps/web/<chemin> ; vide sans Git."""
        if chemin in self._cache:
            return self._cache[chemin]
        out = []
        if self.prefixe is not None:
            journal = _git("log", "--format=%H %cs", "--", chemin) or ""
            for ligne in reversed(journal.splitlines()):
                commit, date = ligne.split()
                texte = _git("show", f"{commit}:{self.prefixe}/{chemin}")
                if texte is not None:
                    out.append((date, texte))
            f = ICI / chemin
            actuel = f.read_text(encoding="utf-8") if f.exists() else None
            if actuel is not None and (not out or out[-1][1] != actuel):
                out.append((self.aujourdhui, actuel))
        self._cache[chemin] = out
        return out

    def date(self, chemin, extraire=lambda texte: texte):
        """La date de la dernière version où extraire(texte) a changé (None sans Git ou sans fichier)."""
        date, avant = None, object()
        for d, texte in self.versions(chemin):
            try:
                x = extraire(texte)
            except ValueError:
                continue
            if x != avant:
                date, avant = d, x
        return date


def dates(historique=None):
    """{(clé, langue): date ISO} : la dernière modification du contenu de chaque page (None si Git ne la donne pas)."""
    h = historique or Historique()
    source = json.loads((ICI / "i18n" / "source.json").read_text(encoding="utf-8"))
    par_page = {}
    for i, e in source.items():
        for cle in e.get("pages", []):
            par_page.setdefault(cle, set()).add(i)

    def entree(cle):
        def extraire(texte):
            m = json.loads(texte).get(cle) or {}
            return json.dumps([m.get("title"), m.get("description"), m.get("jsonld")], sort_keys=True)
        return extraire

    def traductions(idents):
        def extraire(texte):
            t = json.loads(texte)
            return json.dumps({i: t.get(i) for i in sorted(idents)}, ensure_ascii=False)
        return extraire

    out = {}
    for cle in plan.CODEES:
        texte = f"legal/{cle}.md" if cle in plan.LEGALES else f"sources/pages/{cle}.html"
        fr = [h.date(texte), h.date("sources/maquettes.json", entree(cle))]
        for lg in plan.langues(cle):
            ds = fr + ([h.date(f"i18n/{lg}.json", traductions(par_page.get(cle, set())))] if lg != "fr" else [])
            ds = [d for d in ds if d]
            out[(cle, lg)] = max(ds) if ds else None
    return out


def sitemap(dates_pages):
    """Le texte de sitemap.xml : chaque page de chaque langue, sans priority ni changefreq (ignorées par Google)."""
    lignes = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for cle in plan.CODEES:
        for lg in plan.langues(cle):
            lignes.append("  <url>")
            lignes.append(f"    <loc>{escape(plan.adresse(cle, lg))}</loc>")
            if dates_pages.get((cle, lg)):
                lignes.append(f"    <lastmod>{dates_pages[(cle, lg)]}</lastmod>")
            for autre, url in alternates(cle):
                lignes.append(f'    <xhtml:link rel="alternate" hreflang="{autre}" href="{escape(url)}" />')
            lignes.append("  </url>")
    lignes.append("</urlset>")
    return "\n".join(lignes) + "\n"
