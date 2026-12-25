"""Le site construit servi en local par Caddy, avec le bloc du site d'ops/Caddyfile tel quel (redirections, en-têtes,
durée de cache), pour vérifier les adresses (tools/redirections.py) avant un déploiement.

    python3 -I apps/web/tools/caddy.py [--image caddy:2] [--port 8081] [dossier]   (par défaut apps/web/dist)
    python3 -I apps/web/tools/caddy.py --arreter

Il faut Docker et une image officielle de Caddy (caddy:2), déjà sur la machine : l'outil n'en
télécharge aucune (une version précise, par exemple caddy:2.11.8, avec --image). Le conteneur s'appelle
evoly-site-caddy et ne sert que sur 127.0.0.1, en http, sans certificat ; le relais vers l'app (/e/…, /r/…) n'a pas
d'app derrière lui. Le dossier est monté tel quel : une nouvelle construction se voit tout de suite.
"""
import pathlib
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

WEB = pathlib.Path(__file__).resolve().parent.parent
CADDYFILE = WEB.parent.parent / "ops" / "Caddyfile"
NOM = "evoly-site-caddy"


def bloc(texte, debut):
    """(le bloc entier, son contenu) du bloc qui commence par la ligne `debut` (accolades équilibrées)."""
    i = texte.index("\n" + debut) + 1
    j = i + len(debut) - 1
    n, k = 0, j
    while True:
        if texte[k] == "{":
            n += 1
        elif texte[k] == "}":
            n -= 1
            if n == 0:
                return texte[i:k + 1], texte[j + 1:k]
        k += 1


def config_locale(texte):
    """Le Caddyfile local : le relais vers l'app et le corps du bloc du site, en http sur le port 80 du conteneur."""
    app, _ = bloc(texte, "(app) {")
    _, corps = bloc(texte, "{$SITE_DOMAIN} {")
    return "{\n\tauto_https off\n\tadmin off\n}\n\n" + app + "\n\nhttp://:80 {" + corps + "}\n"


def docker(*args, verifier=True):
    r = subprocess.run(["docker", *args], capture_output=True, text=True)
    if verifier and r.returncode:
        raise SystemExit(f"docker {' '.join(args[:2])} : {r.stderr.strip()}")
    return r


def main(argv):
    if "--arreter" in argv:
        docker("rm", "-f", NOM, verifier=False)
        return 0
    image, port, dossier, args = "caddy:2", 8081, WEB / "dist", list(argv)
    while args:
        a = args.pop(0)
        if a == "--image":
            image = args.pop(0)
        elif a == "--port":
            port = int(args.pop(0))
        else:
            dossier = pathlib.Path(a).resolve()
    if not (dossier / "evoly-billetterie.html").is_file():
        raise SystemExit(f"{dossier} : pas de site construit (python3 apps/web/build.py)")
    if docker("image", "inspect", image, verifier=False).returncode:
        raise SystemExit(f"image {image} absente de la machine : l'outil n'en télécharge aucune")
    docker("rm", "-f", NOM, verifier=False)
    # SITE_DOMAIN comme en production : le domaine du cookie des appareils d'Evoly en vient (RG-RGPD-07)
    docker("create", "--name", NOM, "-e", "SITE_DOMAIN=evoly.me", "-p", f"127.0.0.1:{port}:80",
           "-v", f"{dossier}:/srv/web:ro", image)
    # le fichier passe par docker cp : Docker Desktop ne monte pas tous les dossiers temporaires
    with tempfile.TemporaryDirectory() as d:
        conf = pathlib.Path(d) / "Caddyfile"
        conf.write_text(config_locale(CADDYFILE.read_text(encoding="utf-8")), encoding="utf-8")
        docker("cp", str(conf), f"{NOM}:/etc/caddy/Caddyfile")
    docker("start", NOM)
    for _ in range(50):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=2) as r:
                if r.status == 200:
                    print(f"http://127.0.0.1:{port}/ ({image}, {dossier})")
                    return 0
        except (urllib.error.URLError, OSError):
            time.sleep(0.2)
    print(docker("logs", NOM, verifier=False).stderr[-2000:])
    raise SystemExit("Caddy ne répond pas : configuration refusée ?")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
