"""Le plan du nouveau site (docs/SEO.md, accepté le 20 décembre 2026) : les pages, leurs adresses dans les 7 langues.

Le français est servi à la racine (evoly.me/…), les autres langues sous evoly.me/<langue>/…. Une page sans adresse
dans une langue n'existe que dans les langues où elle en a une (pages par type d'événement, HelloAsso, pages légales :
en français seulement).
"""

SITE = "https://evoly.me"
APP = "https://app.evoly.me"

# L'ordre du sélecteur de langue du pied de page (maquettes du 21 décembre 2026)
LANGUES = ["fr", "en", "nl", "de", "es", "it", "pt"]
NOMS = {"fr": "Français", "en": "English", "nl": "Nederlands", "de": "Deutsch", "es": "Español", "it": "Italiano",
        "pt": "Português"}
# Open Graph : la langue et son pays principal pour Evoly (la France pour le français, docs/SEO.md)
OG = {"fr": "fr_FR", "en": "en_GB", "nl": "nl_BE", "de": "de_DE", "es": "es_ES", "it": "it_IT", "pt": "pt_PT"}
X_DEFAULT = "en"
# La langue des nombres, des prix et des dates dans les scripts des pages (un pays de l'euro pour chaque langue)
LOCALES = {"fr": "fr-BE", "en": "en-IE", "nl": "nl-BE", "de": "de-DE", "es": "es-ES", "it": "it-IT", "pt": "pt-PT"}

# Les pages, dans l'ordre du plan du site (sitemap) ; adresse de chaque page dans chaque langue où elle existe
SLUGS = {
    "accueil": {k: "" for k in LANGUES},
    "guide": dict(fr="creer-une-billetterie-gratuite", en="sell-tickets-online-free", es="vender-entradas-online-gratis",
                  de="tickets-online-kostenlos-verkaufen", it="biglietteria-online-gratis",
                  pt="vender-bilhetes-online-gratis", nl="gratis-online-tickets-verkopen"),
    "fonctionnalites": dict(fr="fonctionnalites", en="features", es="funcionalidades", de="funktionen",
                            it="funzionalita", pt="funcionalidades", nl="functies"),
    "tarifs": dict(fr="tarifs", en="pricing", es="precios", de="preise", it="prezzi", pt="precos", nl="prijzen"),
    "associations": dict(fr="associations", en="nonprofits", es="asociaciones", de="vereine", it="associazioni",
                         pt="associacoes", nl="verenigingen"),
    "ouverture": dict(fr="ouverture-des-ventes", en="ticket-launch", es="apertura-de-la-venta", de="verkaufsstart",
                      it="apertura-vendite", pt="abertura-de-vendas", nl="verkoopstart"),
    "prix-dynamiques": dict(fr="prix-dynamiques", en="dynamic-pricing", es="precios-dinamicos",
                            de="dynamische-preise", it="prezzi-dinamici", pt="precos-dinamicos", nl="dynamische-prijzen"),
    "marque": dict(fr="votre-marque", en="your-brand", es="tu-marca", de="ihre-marke", it="il-tuo-marchio",
                   pt="a-sua-marca", nl="jouw-merk"),
    "plan-de-salle": dict(fr="plan-de-salle", en="seating-plan", es="plano-de-sala", de="saalplan",
                          it="mappa-dei-posti", pt="planta-da-sala", nl="zaalplan"),
    "scanner": dict(fr="scanner-de-billets", en="ticket-scanner", es="control-de-acceso", de="ticket-scanner",
                    it="controllo-accessi", pt="bilhetes-com-qr-code", nl="ticket-scanner"),
    "site": dict(fr="billetterie-sur-votre-site", en="sell-tickets-on-your-website", es="vender-entradas-en-tu-web",
                 de="tickets-auf-ihrer-website", it="vendere-biglietti-sul-tuo-sito", pt="vender-bilhetes-no-seu-site",
                 nl="tickets-verkopen-op-je-website"),
    "eventbrite": dict(fr="evoly-ou-eventbrite", en="evoly-vs-eventbrite", es="evoly-o-eventbrite",
                       de="evoly-oder-eventbrite", it="evoly-o-eventbrite", pt="evoly-ou-eventbrite",
                       nl="evoly-of-eventbrite"),
    "weezevent": dict(fr="evoly-ou-weezevent", en="evoly-vs-weezevent", es="evoly-o-weezevent",
                      de="evoly-oder-weezevent", it="evoly-o-weezevent", pt="evoly-ou-weezevent",
                      nl="evoly-of-weezevent"),
    "billetweb": dict(fr="evoly-ou-billetweb", en="evoly-vs-billetweb", es="evoly-o-billetweb",
                      de="evoly-oder-billetweb", it="evoly-o-billetweb", pt="evoly-ou-billetweb",
                      nl="evoly-of-billetweb"),
    "comparatifs": dict(fr="comparatifs", en="compare", es="comparativas", de="vergleich", it="confronti",
                        pt="comparacoes", nl="vergelijken"),
    "helloasso": dict(fr="evoly-ou-helloasso"),
    "cercles": dict(fr="billetterie-cercles-et-td"),
    "souper": dict(fr="billetterie-souper-asbl"),
    "rheto": dict(fr="billetterie-bal-de-rheto"),
    "gala": dict(fr="billetterie-gala-etudiant"),
    "concerts": dict(fr="billetterie-concert-spectacle"),
    "organiser-concert": dict(fr="organiser-un-concert"),
    "organiser-tournoi": dict(fr="organiser-un-tournoi"),
    "apropos": dict(fr="a-propos", en="about", es="sobre-nosotros", de="ueber-uns", it="chi-siamo", pt="sobre-nos",
                    nl="over-ons"),
    "aide": dict(fr="aide", en="help", es="ayuda", de="hilfe", it="aiuto", pt="ajuda", nl="hulp"),
    "cgu": dict(fr="cgu"),
    "conditions-de-vente": dict(fr="conditions-de-vente"),
    "privacy": dict(fr="privacy"),
    "cookies": dict(fr="cookies"),
    "legal": dict(fr="legal"),
    "sous-traitance": dict(fr="sous-traitance"),
}
LEGALES = ["cgu", "conditions-de-vente", "privacy", "cookies", "legal", "sous-traitance"]

# Les pages construites, dans l'ordre du plan du site
CODEES = list(SLUGS)


def langues(cle):
    return [lg for lg in LANGUES if lg in SLUGS[cle]]


def chemin(cle, langue="fr"):
    """Le chemin d'une page sur evoly.me (« / », « /tarifs/ », « /en/pricing/ ») ; None sans version dans la langue."""
    slug = SLUGS[cle].get(langue)
    if slug is None:
        return None
    base = "/" if langue == "fr" else f"/{langue}/"
    return base + (f"{slug}/" if slug else "")


def adresse(cle, langue="fr"):
    c = chemin(cle, langue)
    return None if c is None else SITE + c


def fichier(cle, langue="fr"):
    """Le fichier de la page dans dist/ : l'accueil en français garde son nom (ops/Caddyfile le sert pour « / »)."""
    if cle == "accueil" and langue == "fr":
        return "evoly-billetterie.html"
    return chemin(cle, langue).lstrip("/") + "index.html"
