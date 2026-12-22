"""Les documents légaux du site vitrine : legal/*.md rendus dans le cadre du nouveau site (section 9.25).

Le contenu de chaque page légale (le haut, le texte avec son sommaire, les liens vers les autres documents, l'appel
final) est produit ici à partir du Markdown, à chaque construction, par build.py ; la mise en page est celle des
maquettes validées du 21 décembre 2026 (UIUX/page-cgu.html et suivantes). Convertisseur Markdown volontairement
minimal (titres, paragraphes, listes, tableaux, gras, liens) : aucune dépendance à installer, comme le reste du site.

Les pages légales affichent l'éditeur tel que la loi le demande. Dans un aperçu (build.py --apercu), le nom, l'adresse
et le téléphone de l'éditeur sont masqués : « [Prénom Nom] », « [adresse] », « [téléphone] ».

    python3 apps/web/legal.py   ne fait plus rien : ops/deploy.sh le lance encore après build.py, qui construit
                                désormais les pages légales avec les autres.
"""

import html
import pathlib
import re
import unicodedata

ICI = pathlib.Path(__file__).resolve().parent

# Les titres des documents (le h1 de chaque page) et leur version
DOCS = [
    ("cgu", "Conditions d'utilisation des organisateurs"),
    ("conditions-de-vente", "Conditions de vente des participants"),
    ("sous-traitance", "Accord de sous-traitance des données"),
    ("privacy", "Politique de confidentialité"),
    ("cookies", "Politique cookies"),
    ("legal", "Mentions légales"),
]
VERSION = "2026-09"
# version propre à une page, quand elle change seule
VERSIONS = {"privacy": "2026-12", "cgu": "2026-12", "legal": "2026-11", "conditions-de-vente": "2026-12",
            "cookies": "2026-12"}

# Pour chaque document : le nom court (fil d'Ariane), le chapeau, et le nom et la phrase de son lien depuis les autres
# documents. Le chapeau dit la portée du document, sans frais ni Mollie ; le texte du droit est entier dans la page.
LEGAUX = {
    "cgu": ("Conditions d’utilisation",
            "Les règles d’utilisation de la plateforme de billetterie Evoly par les organisateurs d’événements, avec "
            "l’accord de sous-traitance des données en annexe.",
            "Conditions d’utilisation", "Pour les organisateurs : compte, offre, paiements, revente."),
    "conditions-de-vente": ("Conditions de vente",
                            "Les conditions qui s’appliquent aux billets et aux produits achetés sur Evoly, vendus par "
                            "les organisateurs.",
                            "Conditions de vente", "Pour les acheteurs : qui vend, prix, paiement, billets, revente."),
    "privacy": ("Confidentialité",
                "Ce que fait Evoly des données des organisateurs, des acheteurs et des visiteurs, où elles sont "
                "hébergées, et comment exercer vos droits.",
                "Politique de confidentialité",
                "Les données collectées, leur hébergement dans l’Union européenne, vos droits."),
    "cookies": ("Cookies",
                "Les cookies déposés par Evoly, à quoi ils servent, et comment les accepter, les refuser ou changer "
                "d’avis.",
                "Politique cookies", "Les cookies utilisés sur Evoly, et comment les gérer."),
    "legal": ("Mentions légales", "L’éditeur d’Evoly, l’hébergement du service et la propriété de ses contenus.",
              "Mentions légales", "L’éditeur, l’hébergeur et le contact."),
    "sous-traitance": ("Accord de sous-traitance",
                       "Le traitement des données des participants par Evoly, pour le compte de l’organisateur, au "
                       "sens de l’article 28 du RGPD.",
                       "Accord de sous-traitance",
                       "Les données des participants, traitées pour l’organisateur (article 28 du RGPD)."),
}
# l'ordre des liens « Les autres documents »
ORDRE_LIENS = ["cgu", "conditions-de-vente", "privacy", "cookies", "legal", "sous-traitance"]
APROPOS = ("À propos d’Evoly", "Qui édite Evoly, nos principes et comment nous écrire.")

NB = "\u00a0"  # espace insécable
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre",
        "décembre"]
MAIL = '<a class="link" href="mailto:hello@evoly.me">hello@evoly.me</a>'


def fr(s):
    """Espaces insécables du français : devant : ; ? ! » et après « ; entre un nombre et €, %, h ; entre le jour et le
    mois. Sans effet sur un texte déjà passé par elle."""
    s = re.sub(r" ([:;?!»])", NB + r"\1", s)
    s = s.replace("« ", "«" + NB)
    s = re.sub(r"(\d) (€|%|h\b)", r"\1" + NB + r"\2", s)
    return re.sub(r"\b(\d{1,2}) (" + "|".join(MOIS) + r")\b", r"\1" + NB + r"\2", s)


def ic(nom):
    return f'<svg class="ic" aria-hidden="true"><use href="#{nom}" /></svg>'


def _mots(fragment, k=0):
    """Un titre coupé en mots pour l'apparition dans le flou (les titres des documents n'ont ni surbrillance ni
    objet)."""
    out = []
    for m in re.finditer(r"([^ \t\r\n<]+)|([ \t\r\n]+)", fragment):
        if m.group(1):
            out.append(f'<span class="sx-w" style="--k: {k}">{m.group(1)}</span>')
            k += 1
        else:
            out.append(" ")
    return "".join(out)


def slot(id, h):
    """Une section posée comme celles de l'accueil (les apparitions du système ne touchent que ces sections)."""
    tag = "<section" if h.startswith("<section") else "<div"
    return f'<div class="sx-slot" data-topic="pg" id="{id}">{tag} data-v="pg-{id}"{h[len(tag):]}</div>'


def version(cle):
    return VERSIONS.get(cle, VERSION)


def version_lisible(cle):
    """« décembre 2026 » pour « 2026-12 »."""
    a, m = version(cle).split("-")
    return f"{MOIS[int(m) - 1]} {a}"


# --- L'éditeur dans legal.md : repéré par la structure du document, jamais écrit ailleurs -------------------------

def _editeur():
    md = (ICI / "legal" / "legal.md").read_text(encoding="utf-8")
    m_nom = re.search(r"^- (.+?), entrepreneur indépendant", md, re.M)
    m_rue = re.search(r"^- (.+?), \d{4} Mouscron", md, re.M)
    m_tel = re.search(r"^- Téléphone\s*:\s*(.+)$", md, re.M)
    if not (m_nom and m_rue and m_tel):
        raise SystemExit("legal.md : l'éditeur (nom, adresse, téléphone) n'est plus trouvé, revoir legal.py")
    nom, rue = m_nom.group(1).strip(), m_rue.group(1).strip()
    tel = re.sub(r"\D", "", m_tel.group(1))
    # la rue sans son numéro, pour une adresse écrite autrement
    rue_nom = re.sub(r"[\s,]*\d+\s*[a-zA-Z]?(\s*(bte|bus|boîte)\s*\w+)?\s*$", "", rue).strip()
    mots = [w for w in re.split(r"[\s-]+", nom) if len(w) >= 3]
    return nom, mots, rue, rue_nom, tel


def masquer(s):
    """Le texte avec le nom, l'adresse et le téléphone de l'éditeur remplacés par « [Prénom Nom] », « [adresse] » et
    « [téléphone] »."""
    nom, mots, rue, rue_nom, tel = _editeur()

    def numero(m):
        d = re.sub(r"\D", "", m.group(0))
        return "[téléphone]" if len(d) >= 8 and d[-8:] == tel[-8:] else m.group(0)

    s = re.sub(r"\+?\d[\d\s./-]{6,}\d", numero, s)
    for v in sorted({rue, rue_nom} - {""}, key=len, reverse=True):
        s = re.sub(re.escape(v), "[adresse]", s, flags=re.I)
    s = re.sub(re.escape(nom), "[Prénom Nom]", s, flags=re.I)
    for w in mots:
        s = re.sub(r"(?<!\w)" + re.escape(w) + r"(?!\w)", "[Prénom Nom]", s, flags=re.I)
    return s


def sans_editeur(texte):
    """Vrai si le texte ne contient ni le nom, ni l'adresse, ni le téléphone de l'éditeur (sans casse ; le téléphone
    sous ses formes internationale et locale)."""
    nom, mots, rue, rue_nom, tel = _editeur()
    bas = re.sub(r"\s+", " ", html.unescape(texte)).lower()
    for v in [nom, " ".join(reversed(nom.split())), rue, rue_nom] + mots:
        if v and re.sub(r"\s+", " ", v).lower() in bas:
            return False
    for m in re.finditer(r"\+?\d[\d\s./-]{6,}\d", texte):
        d = re.sub(r"\D", "", m.group(0))
        if len(d) >= 8 and (d.endswith(tel[-8:]) or ("0" + tel[2:]) in d):
            return False
    return True


# --- Le Markdown des documents ------------------------------------------------------------------------------------

def ancre(s):
    s = re.sub(r"^\d+\.\s*", "", s)
    s = re.sub(r"\(.*?\)", "", s)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def en_ligne(s):
    """Un fragment de texte : apostrophe courbe, échappement, gras, liens ; l'adresse de contact devient un lien."""
    x = html.escape(s.replace("'", "’"), quote=False)
    x = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", x)
    x = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", lambda m: f'<a href="{html.escape(m.group(2))}">{m.group(1)}</a>', x)
    x = re.sub(r"(?<![\w.@/])hello@evoly\.me(?![\w])", '<a href="mailto:hello@evoly.me">hello@evoly.me</a>', x)
    # « e-mail » ne se coupe pas au trait d'union ; un nombre ne se sépare pas de son unité de temps
    x = re.sub(r"(?<![\w-])([eE]-mails?)(?![\w-])", r'<span class="tl-nw">\1</span>', x)
    x = re.sub(r"(\d) (jours?|mois|ans?|heures?|minutes?|semaines?)\b", r"\1" + NB + r"\2", x)
    return fr(x)


def rendre(md):
    """Le texte d'un document et son sommaire : (html, [(ancre, libellé html)])."""
    out, para, items, table = [], [], [], []
    toc, vus = [], set()
    dernier_h2 = [None]

    def nouvelle_ancre(texte):
        a = ancre(texte) or "partie"
        base, k = a, 2
        while a in vus:
            a, k = f"{base}-{k}", k + 1
        vus.add(a)
        return a

    def vider():
        if para:
            out.append(f"<p>{en_ligne(' '.join(para))}</p>")
            para.clear()
        if items:
            out.append("<ul>" + "".join(f"<li>{en_ligne(i)}</li>" for i in items) + "</ul>")
            items.clear()
        if table:
            rangs = [[c.strip() for c in r.strip().strip("|").split("|")] for r in table
                     if not re.match(r"^\s*\|?\s*-{3}", r)]
            tete, corps = rangs[0], rangs[1:]
            lab = f' aria-labelledby="{dernier_h2[0]}"' if dernier_h2[0] else ""
            th = "".join(f'<th scope="col" role="columnheader">{en_ligne(c)}</th>' for c in tete)
            trs = []
            for r in corps:
                cells = [f'<th scope="row" role="rowheader">{en_ligne(r[0])}</th>']
                cells += [f'<td role="cell" data-th="{html.escape(fr(tete[i].replace(chr(39), "’")))}">'
                          f"{en_ligne(c)}</td>" for i, c in enumerate(r[1:], 1)]
                trs.append('<tr role="row">' + "".join(cells) + "</tr>")
            out.append(
                f'<div class="pg-table-wrap"><table class="table pg-table tl-table is-{len(tete)}" role="table"{lab}>'
                f'<thead role="rowgroup"><tr role="row">{th}</tr></thead><tbody role="rowgroup">{"".join(trs)}</tbody>'
                "</table></div>"
            )
            table.clear()

    for ligne in md.splitlines():
        m = re.match(r"^(#{1,3}) (.+)$", ligne)
        if not ligne.strip():
            vider()
        elif m:
            vider()
            niveau = max(2, len(m.group(1)))  # le titre de la page est le seul h1
            texte = m.group(2).strip()
            a = nouvelle_ancre(texte)
            h = en_ligne(texte)
            out.append(f'<h{niveau} id="{a}">{h}</h{niveau}>')
            if niveau == 2:
                dernier_h2[0] = a
                num = re.match(r"^(\d+)\.\s+(.*)$", h)
                toc.append((a, f'<span class="tl-n">{num.group(1)}.</span> <span>{num.group(2)}</span>' if num else h))
        elif ligne.startswith("- "):
            if para:
                vider()
            items.append(ligne[2:].strip())
        elif ligne.lstrip().startswith("|"):
            if para or items:
                vider()
            table.append(ligne)
        else:
            para.append(ligne.strip())
    vider()
    return "\n".join(out), toc


def sommaire(entrees):
    """Le sommaire : collant à gauche au-delà de 62,5 em, replié au-dessus du texte en dessous."""
    num = ' class="tl-num"'
    toc = "".join(f'<li><a{num if "tl-n" in n else ""} href="#{a}">{n}</a></li>' for a, n in entrees)
    return (
        '<nav class="tx-toc tl-toc" aria-labelledby="tx-toc-t">'
        '<p class="tx-toc-t" id="tx-toc-t">Sur cette page</p>'
        '<button class="tx-toc-b" type="button" aria-expanded="false" aria-controls="tx-toc-l">'
        f'<span>Sur cette page</span>{ic("i-down")}</button>'
        f'<ol class="tx-toc-l" id="tx-toc-l" role="list">{toc}</ol></nav>'
    )


def contenu(cle, chemin, appel, masque=False):
    """L'intérieur de <main> d'une page légale. `chemin(cle)` donne l'adresse d'une page du site, `appel` est l'appel
    final de l'accueil (tel que dans les autres pages)."""
    md = (ICI / "legal" / f"{cle}.md").read_text(encoding="utf-8")
    if masque:
        md = masquer(md)
    corps, toc = rendre(md)
    court, chapeau, _, _ = LEGAUX[cle]
    h1 = fr(dict(DOCS)[cle].replace("'", "’"))
    vers = version_lisible(cle)
    meta = fr(("Version d’" if vers[0] in "aeiouéèêàâîôû" else "Version de ") + vers
              + " · Éditeur : Evoly Solutions · Contact : ")
    fil = (
        '<nav class="pg-crumbs" aria-label="Fil d’Ariane"><ol>'
        f'<li><a href="{chemin("accueil")}">Accueil</a>{ic("i-fwd")}</li>'
        f'<li><span aria-current="page">{court}</span></li></ol></nav>'
    )
    haut = slot("haut", (
        '<section class="pg-top tx-top tl-top" aria-labelledby="pg-t"><div class="sx-wrap pg-top-in">'
        f'<div class="pg-text">{fil}'
        f'<h1 class="h2 sx-h2 pg-h1 sx-fold" id="pg-t" aria-label="{html.escape(h1)}">{_mots(h1)}</h1>'
        f'<p class="lead sx-fade" style="--k: 3">{fr(chapeau)}</p>'
        f'<p class="t-k tl-meta sx-fade" style="--k: 4">{meta}{MAIL}</p>'
        "</div></div></section>"
    ))
    texte = slot("texte", (
        '<div class="tx-body tl-body"><div class="sx-wrap tx-lay">'
        + sommaire(toc + [("plus-loin", "Autres documents")])
        + f'<div class="pg-prose tx-prose tl-prose">{corps}</div>'
        + "</div></div>"
    ))
    items = [(LEGAUX[k][2], LEGAUX[k][3], k) for k in ORDRE_LIENS if k != cle] + [APROPOS + ("apropos",)]
    lis = "".join(
        f'<li><a href="{chemin(k)}"><span><b>{fr(t)}</b><span>{fr(p)}</span></span>{ic("i-fwd")}</a></li>'
        for t, p, k in items
    )
    autres = slot("plus-loin", (
        '<section class="sx-v is-tight" aria-labelledby="pg-liens"><div class="sx-wrap">'
        '<h2 class="h3" id="pg-liens" style="margin-bottom: var(--s-5)">Les autres documents</h2>'
        f'<ul class="pg-liens" role="list">{lis}</ul></div></section>'
    ))
    return '<div class="sx sx-page" data-sx>\n' + haut + texte + autres + appel + "\n</div>\n    "


if __name__ == "__main__":
    print("Les pages légales sont construites par build.py avec les autres pages du site.")
