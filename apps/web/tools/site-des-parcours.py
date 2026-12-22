"""Le site des parcours complets de l'app (apps/app/playwright.config.ts, webServer) : la création rapide /start, en
français et en anglais, construite pour l'app des parcours (http://localhost:3001) et servie à http://localhost:3000,
l'adresse du site vitrine que cette app connaît (NEXT_PUBLIC_SITE_URL dans ops/e2e.sh et .github/workflows/ci.yml).
Seulement /start : les autres pages ont leurs contrôles (test_site.py). Playwright l'arrête à la fin des parcours.

Usage : python3 apps/web/tools/site-des-parcours.py"""

import functools
import http.server
import pathlib
import subprocess
import sys

WEB = pathlib.Path(__file__).resolve().parent.parent
SORTIE = WEB / "essai" / "parcours"  # hors de Git (apps/web/essai, .gitignore)
SITE, APP, PORT = "http://localhost:3000", "http://localhost:3001", 3000


class Discret(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass  # pas une ligne par fichier servi


class Serveur(http.server.ThreadingHTTPServer):
    # les parcours ouvrent leurs pages en même temps, chacune avec ses fichiers : sur macOS, une connexion de plus que
    # la file d'attente (5 par défaut) est coupée (ERR_CONNECTION_RESET, le script de la page manquait)
    request_queue_size = 128
    daemon_threads = True


def main():
    subprocess.run(
        [sys.executable, "-I", str(WEB / "build.py"), "--apercu", str(SORTIE), "--site", SITE, "--app", APP,
         "--pages", "start", "--langues", "fr,en"],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    # seulement sur cette machine ; le navigateur des parcours essaie aussi l'IPv4 pour « localhost »
    serveur = Serveur(("127.0.0.1", PORT), functools.partial(Discret, directory=str(SORTIE)))
    print(f"Site des parcours : {SITE}/start/", flush=True)
    serveur.serve_forever()


if __name__ == "__main__":
    main()
