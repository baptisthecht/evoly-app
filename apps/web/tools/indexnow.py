"""Signale aux moteurs qui suivent IndexNow (Bing, Yandex, Seznam, Naver, Yep) les pages du site vitrine nouvelles,
changées ou retirées, après un déploiement (docs/SEO.md, « Exploration et indexation »). Google ne suit pas IndexNow :
il lit le plan du site.

Usage :
  python3 -I apps/web/tools/indexnow.py ANCIEN_SITEMAP NOUVEAU_SITEMAP [--essai]

ANCIEN_SITEMAP : le sitemap.xml du site avant le déploiement (s'il n'existe pas, toutes les pages sont signalées) ;
NOUVEAU_SITEMAP : celui du site construit (apps/web/dist/sitemap.xml). Une page est signalée si elle est nouvelle, si sa
date (lastmod, celle de son contenu) a changé, ou si elle a disparu. --essai : affiche la liste sans rien envoyer.

La clé est le fichier static/<clé>.txt, servi à la racine du site : elle n'est pas secrète (le protocole la publie).
Le site doit déjà servir la nouvelle version : lancer l'outil après la bascule. Code de sortie 1 si l'envoi échoue :
ne pas bloquer un déploiement pour autant (le plan du site suffit aux moteurs).
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

ICI = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://evoly.me'
POINT = 'https://api.indexnow.org/indexnow'


def entrees(chemin):
    """{adresse: lastmod} d'un sitemap.xml ; vide si le fichier n'existe pas."""
    f = pathlib.Path(chemin)
    if not f.is_file():
        return {}
    out = {}
    for bloc in re.findall(r'<url>(.*?)</url>', f.read_text(encoding='utf-8'), re.S):
        loc = re.search(r'<loc>([^<]+)</loc>', bloc)
        date = re.search(r'<lastmod>([^<]+)</lastmod>', bloc)
        if loc:
            out[loc.group(1).strip()] = date.group(1).strip() if date else None
    return out


def a_signaler(avant, apres):
    nouvelles = sorted(u for u in apres if u not in avant or avant[u] != apres[u])
    return nouvelles + sorted(u for u in avant if u not in apres)


def cle():
    fichiers = [f for f in (ICI / 'static').glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', f.stem)]
    if len(fichiers) != 1 or fichiers[0].read_text(encoding='utf-8').strip() != fichiers[0].stem:
        raise SystemExit('ERREUR : static/ doit contenir une seule clé IndexNow, <clé>.txt dont le texte est la clé')
    return fichiers[0].stem


def main(argv):
    args = [a for a in argv[1:] if a != '--essai']
    if len(args) != 2:
        print(__doc__)
        return 2
    apres = entrees(args[1])
    if not apres:
        print(f'ERREUR : {args[1]} est vide ou absent')
        return 1
    urls = a_signaler(entrees(args[0]), apres)
    hors_du_site = [u for u in urls if not u.startswith(SITE + '/')]
    if hors_du_site:
        print(f'ERREUR : adresses hors de {SITE} : {hors_du_site[:3]}')
        return 1
    if not urls:
        print('IndexNow : aucune page nouvelle, changée ou retirée.')
        return 0
    if '--essai' in argv:
        print(f'IndexNow (essai, rien d\'envoyé) : {len(urls)} pages')
        for u in urls:
            print(f'  {u}')
        return 0
    k = cle()
    corps = {'host': SITE.split('//')[1], 'key': k, 'keyLocation': f'{SITE}/{k}.txt', 'urlList': urls[:10_000]}
    req = urllib.request.Request(POINT, data=json.dumps(corps).encode('utf-8'), method='POST',
                                 headers={'Content-Type': 'application/json; charset=utf-8',
                                          'User-Agent': 'evoly-indexnow/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            statut = r.status
    except urllib.error.HTTPError as e:
        statut = e.code
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        print(f'IndexNow injoignable ({e}) : rien de signalé')
        return 1
    # 200 : reçu ; 202 : reçu, clé en cours de vérification ; 403 : clé introuvable sur le site ; 422 : adresses
    # refusées ; 429 : trop d'envois
    print(f'IndexNow : {len(urls)} pages signalées, réponse {statut}')
    return 0 if statut in (200, 202) else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
