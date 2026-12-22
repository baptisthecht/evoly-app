"""Contrôle des adresses du site vitrine (docs/SEO.md, « 301 pour chaque adresse qui change »), sans dépendance :

- chaque adresse du plan du site répond 200, sans redirection ;
- chaque adresse que les moteurs connaissent déjà (les 76 du plan du site de l'ancien site, relevées le 22 décembre
  2026) et chaque adresse devinée (le français sous /fr/, une page sans sa barre finale, son index.html, le fichier
  de l'accueil) répond 200, ou renvoie en un seul saut permanent (301 ou 308) vers une page qui répond 200 ;
- une page qui n'existe pas répond 404 (jamais une page d'accueil servie à sa place).

Usage :
  python3 -I apps/web/tools/redirections.py http://127.0.0.1:8081   (site construit, servi par le Caddyfile du dépôt)
  python3 -I apps/web/tools/redirections.py https://evoly.me

Rien n'est enregistré. Sortie : les défauts, puis un bilan. Code de sortie 1 s'il y a au moins un défaut.
"""
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

SITE = 'https://evoly.me'
PERMANENTES = {301, 308}

# Le plan du site de l'ancien site (https://evoly.me/sitemap.xml, 22 décembre 2026) : ces adresses sont indexées
ANCIENNES = """
/ /en/ /es/ /de/ /it/ /pt/ /nl/
/ouverture-des-ventes/ /en/ticket-launch/ /es/apertura-de-la-venta/ /de/verkaufsstart/ /it/apertura-vendite/
/pt/abertura-de-vendas/ /nl/verkoopstart/
/prix-dynamiques/ /en/dynamic-pricing/ /es/precios-dinamicos/ /de/dynamische-preise/ /it/prezzi-dinamici/
/pt/precos-dinamicos/ /nl/dynamische-prijzen/
/votre-marque/ /en/your-brand/ /es/tu-marca/ /de/ihre-marke/ /it/il-tuo-marchio/ /pt/a-sua-marca/ /nl/jouw-merk/
/plan-de-salle/ /en/seating-plan/ /es/plano-de-sala/ /de/saalplan/ /it/mappa-dei-posti/ /pt/planta-da-sala/
/nl/zaalplan/
/associations/ /en/nonprofits/ /es/asociaciones/ /de/vereine/ /it/associazioni/ /pt/associacoes/ /nl/verenigingen/
/evoly-ou-eventbrite/ /en/evoly-vs-eventbrite/ /es/evoly-o-eventbrite/ /de/evoly-oder-eventbrite/
/it/evoly-o-eventbrite/ /pt/evoly-ou-eventbrite/ /nl/evoly-of-eventbrite/
/evoly-ou-weezevent/ /en/evoly-vs-weezevent/ /es/evoly-o-weezevent/ /de/evoly-oder-weezevent/
/it/evoly-o-weezevent/ /pt/evoly-ou-weezevent/ /nl/evoly-of-weezevent/
/evoly-ou-billetweb/ /en/evoly-vs-billetweb/ /es/evoly-o-billetweb/ /de/evoly-oder-billetweb/
/it/evoly-o-billetweb/ /pt/evoly-ou-billetweb/ /nl/evoly-of-billetweb/
/a-propos/ /en/about/ /es/sobre-nosotros/ /de/ueber-uns/ /it/chi-siamo/ /pt/sobre-nos/ /nl/over-ons/
/cgu/ /conditions-de-vente/ /privacy/ /cookies/ /legal/ /sous-traitance/
""".split()

# Adresses déjà vues en « Introuvable (404) » dans la Search Console, ou devinées
DEVINEES = {'/index.html': '/', '/evoly-billetterie.html': '/', '/fr': '/', '/fr/': '/', '/tarifs': '/tarifs/'}


class PasDeRedirection(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None  # une redirection doit se voir : on ne la suit pas


OUVREUR = urllib.request.build_opener(PasDeRedirection)


def lire(url):
    """(statut, adresse de destination ou None, texte) ; le statut vaut 0 si le serveur ne répond pas."""
    req = urllib.request.Request(url, headers={'User-Agent': 'evoly-controle-redirections/1.0'})
    try:
        with OUVREUR.open(req, timeout=30) as r:
            return r.status, None, r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        cible = e.headers.get('Location') if e.headers else None
        return e.code, urllib.parse.urljoin(url, cible) if cible else None, ''
    except (urllib.error.URLError, TimeoutError, OSError):
        return 0, None, ''


def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 2
    base = argv[1].rstrip('/')
    defauts = []
    statut, _, plan = lire(base + '/sitemap.xml')
    if statut != 200:
        print(f'ERREUR : {base}/sitemap.xml répond {statut}')
        return 1
    pages = [u[len(SITE):] or '/' for u in re.findall(r'<loc>([^<]+)</loc>', plan)]
    cache = {}

    def verifier(chemin, attendu=None, saut=True):
        """chemin répond 200 (saut=False), ou 200 ou un saut permanent vers une page à 200 ; attendu : la destination
        exigée (un chemin)."""
        if chemin not in cache:
            cache[chemin] = lire(base + chemin)
        st, cible, _ = cache[chemin]
        if st == 200 and attendu in (None, chemin):
            return
        if st not in PERMANENTES or not saut:
            defauts.append(f'{chemin} : {st}' + (f' vers {cible}' if cible else '') +
                           (f', attendu : {attendu}' if attendu else (', attendu : 200' if not saut else '')))
            return
        if not cible:
            defauts.append(f'{chemin} : {st} sans adresse de destination')
            return
        destination = cible[len(base):] if cible.startswith(base) else cible
        if attendu and destination != attendu:
            defauts.append(f'{chemin} : {st} vers {cible}, attendu : {attendu}')
            return
        st2, cible2, _ = lire(cible)
        if st2 != 200:
            defauts.append(f'{chemin} : {st} vers {cible}, qui répond {st2}' + (f' vers {cible2}' if cible2 else '') +
                           ' (un seul saut)')

    for p in pages:
        verifier(p, saut=False)
    for p in ANCIENNES:
        verifier(p)
    for p in pages:
        verifier(p + 'index.html', attendu=p)
        if p != '/':
            verifier(p[:-1], attendu=p)
            if not re.match(r'^/(en|nl|de|es|it|pt)/', p):
                verifier('/fr' + p, attendu=p)
    for p, cible in DEVINEES.items():
        verifier(p, attendu=cible)
    st, _, _ = lire(base + '/cette-page-n-existe-pas/')
    if st != 404:
        defauts.append(f'/cette-page-n-existe-pas/ : {st}, attendu : 404')
    for d in defauts:
        print(f'ERREUR : {d}')
    print(f'Bilan : {len(pages)} pages du plan du site, {len(ANCIENNES)} adresses déjà indexées, '
          f'{len(cache) - len(pages)} adresses devinées, {len(defauts)} défauts.')
    return 1 if defauts else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
