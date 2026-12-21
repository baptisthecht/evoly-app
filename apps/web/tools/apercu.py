"""Aperçu local du site construit, servi comme Caddy le sert en ligne (ops/Caddyfile, bloc du site).

    python3 -I apps/web/tools/apercu.py [dossier] [port]     par défaut apps/web/dist sur le port 8081

« / » sert l'accueil en français (evoly-billetterie.html), un dossier sert son index.html, une adresse de dossier sans
barre finale est redirigée vers la même avec la barre (comme file_server). Seulement sur 127.0.0.1.
"""

import functools
import http.server
import pathlib
import sys

ICI = pathlib.Path(__file__).resolve().parent.parent


class Gestion(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def send_head(self):
        chemin = self.path.split("?", 1)[0].split("#", 1)[0]
        if chemin == "/":
            self.path = "/evoly-billetterie.html" + self.path[1:]
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404, "Introuvable")
        return None

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    dossier = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ICI / "dist"
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 8081
    gestion = functools.partial(Gestion, directory=str(dossier))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), gestion) as serveur:
        print(f"http://127.0.0.1:{port}/ ({dossier})")
        serveur.serve_forever()


if __name__ == "__main__":
    main()
