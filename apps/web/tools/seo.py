"""Contrôle SEO du site vitrine (docs/SEO.md), sans dépendance : lit robots.txt, llms.txt et le sitemap, puis chaque
page du sitemap, et vérifie ce que Lighthouse ne vérifie pas (hreflang réciproques, canonicals, titres et descriptions
uniques, langue de la page, données structurées, Open Graph, images, liens internes, poids des pages).

Usage :
  python3 -I apps/web/tools/seo.py https://evoly.me
  python3 -I apps/web/tools/seo.py http://localhost:8080 --site https://evoly.me   (site construit, servi en local)

Les pages sont lues en mémoire, rien n'est enregistré. Sortie : les défauts par règle (ERREUR, puis AVERTISSEMENT),
avec quelques exemples, puis un bilan. Code de sortie 1 s'il y a au moins une erreur.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from xml.etree import ElementTree

LANGUES = {'': 'fr', 'en': 'en', 'es': 'es', 'de': 'de', 'it': 'it', 'pt': 'pt', 'nl': 'nl'}
CODE_HREFLANG = re.compile(r'^(x-default|[a-z]{2}(-[A-Z]{2})?)$')
PAYS_INVALIDES = {'UK', 'EN', 'EU'}  # « en-UK » n'existe pas (c'est en-GB)
POIDS_MAX = 2_000_000  # Googlebot ne lit que les 2 premiers Mo d'un fichier HTML
POIDS_CONSEILLE = 500_000
NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'x': 'http://www.w3.org/1999/xhtml'}


class PasDeRedirection(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None  # une redirection doit se voir : on ne la suit pas


OUVREUR = urllib.request.build_opener(PasDeRedirection)


def lire(url):
    """(statut, en-têtes, texte) ; le statut vaut 0 si le serveur ne répond pas."""
    req = urllib.request.Request(url, headers={'User-Agent': 'evoly-controle-seo/1.0'})
    try:
        with OUVREUR.open(req, timeout=30) as r:
            return r.status, dict(r.headers), r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), ''
    except (urllib.error.URLError, TimeoutError, OSError):
        return 0, {}, ''


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang, self.titre, self.meta, self.og = None, None, {}, {}
        self.canonicals, self.alternates, self.h1, self.jsonld, self.liens, self.images = [], {}, [], [], [], []
        self._dans = None
        self._texte = []

    def handle_starttag(self, tag, attrs):
        a = {k: (v or '') for k, v in attrs}
        if tag == 'html':
            self.lang = a.get('lang')
        elif tag == 'title':
            self._dans, self._texte = 'title', []
        elif tag == 'h1':
            self._dans, self._texte = 'h1', []
        elif tag == 'script' and a.get('type') == 'application/ld+json':
            self._dans, self._texte = 'ld', []
        elif tag == 'meta':
            if a.get('name'):
                self.meta[a['name'].lower()] = a.get('content', '')
            if a.get('property', '').startswith('og:'):
                self.og[a['property']] = a.get('content', '')
        elif tag == 'link':
            rel = a.get('rel', '').lower().split()
            if 'canonical' in rel:
                self.canonicals.append(a.get('href', ''))
            if 'alternate' in rel and a.get('hreflang'):
                self.alternates[a['hreflang']] = a.get('href', '')
        elif tag == 'a' and 'href' in a:
            self.liens.append(a['href'])
        elif tag == 'img':
            self.images.append(a | {'_alt': 'alt' in a})

    def handle_data(self, data):
        if self._dans:
            self._texte.append(data)

    def handle_endtag(self, tag):
        texte = ''.join(self._texte)
        if tag == 'title' and self._dans == 'title':
            self.titre = re.sub(r'\s+', ' ', texte).strip()
        elif tag == 'h1' and self._dans == 'h1':
            self.h1.append(re.sub(r'\s+', ' ', texte).strip())
        elif tag == 'script' and self._dans == 'ld':
            self.jsonld.append(texte)
        else:
            return
        self._dans = None


def langue_attendue(url):
    premier = urllib.parse.urlsplit(url).path.strip('/').split('/')[0]
    return LANGUES.get(premier, 'fr')


def types_ld(objet):
    """Tous les objets JSON-LD (graphes compris), à plat."""
    if isinstance(objet, list):
        for o in objet:
            yield from types_ld(o)
    elif isinstance(objet, dict):
        yield objet
        for o in objet.get('@graph', []):
            yield from types_ld(o)


def main(argv):
    base = argv[1].rstrip('/') if len(argv) > 1 and not argv[1].startswith('--') else 'https://evoly.me'
    site = argv[argv.index('--site') + 1].rstrip('/') if '--site' in argv else base
    vers_base = (lambda u: base + u[len(site):] if u.startswith(site) else u)
    defauts = {}

    def note(gravite, regle, exemple):
        defauts.setdefault((gravite, regle), []).append(exemple)

    # robots.txt
    st, _, robots = lire(base + '/robots.txt')
    if st != 200:
        note('ERREUR', 'robots.txt absent', f'statut {st}')
    else:
        if not re.search(r'^sitemap:\s*\S+', robots, re.I | re.M):
            note('AVERTISSEMENT', 'robots.txt sans ligne Sitemap', base + '/robots.txt')
        groupes = re.split(r'\n\s*\n', robots)
        for g in groupes:
            if re.search(r'^user-agent:\s*\*\s*$', g, re.I | re.M) and re.search(r'^disallow:\s*/\s*$', g, re.I | re.M):
                note('ERREUR', 'robots.txt bloque tout le site pour tous les robots', g.strip()[:80])

    # llms.txt (audit « Navigation agentique » de Lighthouse : un titre H1 et des liens Markdown)
    st, _, llms = lire(base + '/llms.txt')
    if st == 200:
        if not re.search(r'^# \S', llms, re.M):
            note('AVERTISSEMENT', 'llms.txt sans titre H1', base + '/llms.txt')
        if not re.search(r'\[[^\]]+\]\(https?://[^)]+\)', llms):
            note('AVERTISSEMENT', 'llms.txt sans lien Markdown [texte](adresse) : Lighthouse le signale', base + '/llms.txt')

    # sitemap
    st, _, xml = lire(base + '/sitemap.xml')
    if st != 200:
        note('ERREUR', 'sitemap.xml absent', f'statut {st}')
        return rapport(defauts, 0)
    racine = ElementTree.fromstring(xml)
    entrees = {}
    for u in racine.findall('s:url', NS):
        loc = (u.findtext('s:loc', default='', namespaces=NS) or '').strip()
        alt = {l.get('hreflang'): l.get('href') for l in u.findall('x:link', NS) if l.get('rel') == 'alternate'}
        entrees[loc] = {'lastmod': u.findtext('s:lastmod', default=None, namespaces=NS), 'alt': alt}
    if not entrees:
        note('ERREUR', 'sitemap vide', base + '/sitemap.xml')
    sans_lastmod = [l for l, e in entrees.items() if not e['lastmod']]
    if sans_lastmod:
        note('AVERTISSEMENT', 'URL du sitemap sans lastmod (date de dernière modification)', f'{len(sans_lastmod)} sur {len(entrees)}')

    # pages
    pages = {}
    for loc in entrees:
        if not loc.startswith('https://'):
            note('ERREUR', 'URL du sitemap hors https', loc)
        st, entetes, html = lire(vers_base(loc))
        if st in (301, 302, 307, 308):
            note('ERREUR', 'URL du sitemap redirigée (le sitemap ne doit lister que les adresses finales)', f'{loc} -> {entetes.get("Location")}')
            continue
        if st != 200:
            note('ERREUR', 'URL du sitemap en erreur', f'{loc} : statut {st}')
            continue
        p = Page()
        p.feed(html)
        p.poids = len(html.encode('utf-8'))
        p.xrobots = entetes.get('X-Robots-Tag', '')
        pages[loc] = p
        time.sleep(0.1)

    titres, descriptions = {}, {}
    zones = set()
    for loc, p in pages.items():
        # indexation
        robots_meta = (p.meta.get('robots', '') + ' ' + p.xrobots).lower()
        if 'noindex' in robots_meta:
            note('ERREUR', 'page du sitemap en noindex', loc)
        if 'nosnippet' in robots_meta:
            note('AVERTISSEMENT', 'nosnippet : la page sort aussi des réponses IA de Google', loc)
        # canonical
        if len(p.canonicals) != 1:
            note('ERREUR', 'canonical absente ou en double', f'{loc} ({len(p.canonicals)})')
        elif p.canonicals[0] != loc:
            note('ERREUR', 'canonical différente de l\'URL du sitemap', f'{loc} -> {p.canonicals[0]}')
        # langue
        attendue = langue_attendue(loc)
        if not p.lang:
            note('ERREUR', 'attribut lang absent', loc)
        elif p.lang.split('-')[0].lower() != attendue:
            note('ERREUR', 'langue de la page différente de celle de l\'adresse', f'{loc} : lang={p.lang}, attendu {attendue}')
        # titre et description
        if not p.titre:
            note('ERREUR', 'title absent', loc)
        else:
            titres.setdefault(p.titre, []).append(loc)
            if len(p.titre) > 60:
                note('AVERTISSEMENT', 'title de plus de 60 signes (risque d\'être coupé)', f'{len(p.titre)} : {p.titre}')
            if len(p.titre) < 20:
                note('AVERTISSEMENT', 'title de moins de 20 signes', f'{loc} : {p.titre}')
        d = p.meta.get('description', '').strip()
        if not d:
            note('ERREUR', 'meta description absente', loc)
        else:
            descriptions.setdefault(d, []).append(loc)
            if not 70 <= len(d) <= 160:
                note('AVERTISSEMENT', 'meta description hors de 70 à 160 signes', f'{len(d)} : {loc}')
        if len(p.h1) != 1:
            note('ERREUR', 'il faut un seul h1 par page', f'{loc} ({len(p.h1)})')
        # hreflang de la page
        if not p.alternates:
            if entrees[loc]['alt']:
                note('AVERTISSEMENT', 'hreflang dans le sitemap mais pas dans la page', loc)
        else:
            for code, href in p.alternates.items():
                if not CODE_HREFLANG.match(code) or code.split('-')[-1] in PAYS_INVALIDES:
                    note('ERREUR', 'code hreflang invalide', f'{loc} : {code}')
                if not href.startswith('https://'):
                    note('ERREUR', 'hreflang vers une adresse non absolue', f'{loc} : {href}')
            if loc not in p.alternates.values():
                note('ERREUR', 'hreflang sans la page elle-même', loc)
            if 'x-default' not in p.alternates:
                note('AVERTISSEMENT', 'hreflang sans x-default', loc)
            if entrees[loc]['alt'] and entrees[loc]['alt'] != p.alternates:
                note('AVERTISSEMENT', 'hreflang de la page différents de ceux du sitemap', loc)
        # données structurées
        for brut in p.jsonld:
            try:
                objets = list(types_ld(json.loads(brut)))
            except json.JSONDecodeError as e:
                note('ERREUR', 'JSON-LD illisible', f'{loc} : {e}')
                continue
            for o in objets:
                t = o.get('@type')
                if t in ('WebPage', 'AboutPage', 'ContactPage', 'CollectionPage', 'FAQPage') or t == ['WebPage']:
                    if o.get('url') and o['url'] != loc:
                        note('AVERTISSEMENT', 'JSON-LD : url de la page différente de son adresse', f'{loc} -> {o["url"]}')
                    if o.get('inLanguage') and o['inLanguage'].split('-')[0] != attendue:
                        note('AVERTISSEMENT', 'JSON-LD : inLanguage différent de la langue de la page', f'{loc} : {o["inLanguage"]}')
                if t == 'Organization' and 'areaServed' in o:
                    zones.add(json.dumps(o['areaServed'], sort_keys=True, ensure_ascii=False))
                if t == 'BreadcrumbList':
                    for el in o.get('itemListElement', []):
                        item = el.get('item') if isinstance(el, dict) else None
                        if isinstance(item, str) and item.startswith(site) and attendue != 'fr' and langue_attendue(item) != attendue and item.rstrip('/') != site:
                            note('AVERTISSEMENT', 'JSON-LD : fil d\'Ariane vers une autre langue', f'{loc} -> {item}')
        # Open Graph
        if p.og.get('og:url') and p.og['og:url'] != loc:
            note('AVERTISSEMENT', 'og:url différente de l\'adresse de la page', f'{loc} -> {p.og["og:url"]}')
        for cle in ('og:title', 'og:description', 'og:image'):
            if not p.og.get(cle):
                note('AVERTISSEMENT', f'{cle} absent', loc)
        # images
        for img in p.images:
            if not img['_alt']:
                note('ERREUR', 'image sans attribut alt', f'{loc} : {img.get("src", "")[:80]}')
            if img.get('src', '').startswith('data:') is False and not (img.get('width') and img.get('height')):
                note('AVERTISSEMENT', 'image sans width et height (décalage de mise en page)', f'{loc} : {img.get("src", "")[:80]}')
        # poids
        if p.poids > POIDS_MAX:
            note('ERREUR', 'HTML de plus de 2 Mo (Googlebot ne lit pas la suite)', f'{loc} : {p.poids} octets')
        elif p.poids > POIDS_CONSEILLE:
            note('AVERTISSEMENT', 'HTML de plus de 500 Ko', f'{loc} : {p.poids} octets')

    for t, locs in titres.items():
        if len(locs) > 1:
            note('ERREUR', 'title identique sur plusieurs pages', f'{t} : {len(locs)} pages')
    for d, locs in descriptions.items():
        if len(locs) > 1:
            note('ERREUR', 'meta description identique sur plusieurs pages', f'{d[:70]} : {len(locs)} pages')
    if len(zones) > 1:
        note('AVERTISSEMENT', 'Organization : areaServed différent selon les pages', ' / '.join(sorted(zones)))

    # hreflang réciproques
    for loc, p in pages.items():
        moi = [c for c, h in p.alternates.items() if h == loc and c != 'x-default']
        for code, cible in p.alternates.items():
            if code == 'x-default' or cible == loc:
                continue
            q = pages.get(cible)
            if q is None:
                note('ERREUR', 'hreflang vers une page absente du sitemap', f'{loc} -> {cible}')
            elif loc not in q.alternates.values():
                note('ERREUR', 'hreflang non réciproque', f'{loc} -> {cible}')
            elif moi and q.alternates.get(moi[0]) != loc:
                note('ERREUR', 'hreflang réciproque avec un autre code de langue', f'{cible} ne renvoie pas vers {loc} en {moi[0]}')

    # liens internes
    hote = urllib.parse.urlsplit(site).netloc
    vus = set(pages)
    a_lire = set()
    for loc, p in pages.items():
        for href in p.liens:
            if href.startswith(('mailto:', 'tel:', 'javascript:')) or href.startswith('#'):
                continue
            absolu = urllib.parse.urljoin(loc, href).split('#')[0]
            parts = urllib.parse.urlsplit(absolu)
            if parts.netloc == hote:
                if parts.scheme != 'https':
                    note('ERREUR', 'lien interne en http', f'{loc} -> {absolu}')
                elif absolu not in vus:
                    a_lire.add((absolu, loc))
    deja = {}
    for absolu, depuis in sorted(a_lire):
        if absolu not in deja:
            deja[absolu] = lire(vers_base(absolu))[0]
            time.sleep(0.1)
        st = deja[absolu]
        if st in (301, 302, 307, 308):
            note('AVERTISSEMENT', 'lien interne vers une redirection', f'{depuis} -> {absolu}')
        elif st != 200:
            note('ERREUR', 'lien interne cassé', f'{depuis} -> {absolu} ({st})')
        elif not absolu.endswith(('.txt', '.xml', '.png', '.svg', '.ico', '.pdf', '.jpg', '.webp')):
            note('AVERTISSEMENT', 'page liée absente du sitemap', f'{absolu} (depuis {depuis})')

    return rapport(defauts, len(pages))


def rapport(defauts, nb_pages):
    erreurs = sum(len(v) for (g, _), v in defauts.items() if g == 'ERREUR')
    avert = sum(len(v) for (g, _), v in defauts.items() if g == 'AVERTISSEMENT')
    for gravite in ('ERREUR', 'AVERTISSEMENT'):
        for (g, regle), exemples in sorted(defauts.items()):
            if g != gravite:
                continue
            uniques = list(dict.fromkeys(exemples))
            print(f'{gravite}  {regle} ({len(exemples)})')
            for e in uniques[:4]:
                print(f'    {e}')
            if len(uniques) > 4:
                print(f'    ... et {len(uniques) - 4} autres')
    print(f'Bilan : {nb_pages} pages lues, {erreurs} erreurs, {avert} avertissements.')
    return 1 if erreurs else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
