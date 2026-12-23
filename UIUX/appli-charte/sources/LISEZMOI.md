# Sources de la maquette « L’application Evoly dans la nouvelle charte »

Générateur de `UIUX/appli-charte/index.html` (deuxième tour, 22 décembre 2026). Rien ici n’est du code de production.

- `page.py` assemble la page : `CHARTE=<copie de UIUX/charte-situations.html> python3 page.py <dossier de sortie>`.
  Les styles et les pictogrammes viennent tels quels de la planche ; `base.py` ajoute ce que l’application demande en
  plus (cadres, barres, réglages de la maquette, couleur de l’organisateur).
- `orga.py` : l’espace organisateur ; `public.py` : la page de vente, l’achat, la connexion et le scanner ;
  `perso.py` : la personnalisation (atelier, styles prêts, polices, affiches, écran « Apparence ») ;
  `billets.py` : le billet PDF et le pass Apple au dessin validé dans la maquette des billets (`qr-billet.json` : son
  QR code).
- `images.cjs` dessine les photos d’exemple (aucun téléchargement) : `node images.cjs <chemin de sharp> <dossier img>`.
- Outils de contrôle, avec Playwright et sharp (chemins dans les variables `PW` et `SHARP`), sur la page servie par un
  petit serveur local (l’adresse se donne à chaque outil) :
  - `releve.cjs <dossier> <adresse>` : chaque écran à sa vraie taille, de jour et de nuit, puis les commandes hors des
    hauteurs 50, 42 et 34, les écarts hors de l’échelle, les contrastes sur fond uni, les cibles, les textes coupés et
    les bords presque alignés (`mesures.json`, `mesures.md`) ; la page à 390 et 320 px ;
  - `contraste-image.cjs` : le texte posé sur une photo, mesuré sur la zone la plus claire et la plus sombre ;
  - `texte-px.cjs` : un texte mesuré sur les pixels juste sous lui (barres d’état, textes sur un dégradé) ;
  - `largeur.cjs` : ce qui dépasse à 320 px ; `atelier-cap.cjs` : l’atelier après des réglages ;
  - `planche.cjs` et `recadre.cjs` : planches et recadrages de captures.
- Les polices des exemples (licence OFL) sont dans `../polices/`, avec `LICENCES.md`.
