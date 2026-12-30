"""Les textes du site et leur traduction (nouveau site, décembre 2026).

Le français est écrit dans le HTML des pages (sources/pages, le cadre, les pages légales). Ce module y repère les
textes à traduire, sans rien changer au français :

- les phrases : une suite de textes et de balises de mise en forme (liens, gras, italique, insécables, surbrillance)
  à l'intérieur d'un même élément ; les balises restent dans la phrase, la traduction doit garder les mêmes ;
- les titres coupés en mots pour l'apparition dans le flou (classe sx-fold) : un seul texte, recoupé en mots dans la
  langue de la page ;
- les attributs lus par les lecteurs d'écran ou affichés (aria-label, alt, title, placeholder et quelques data-*).

Chaque texte a un identifiant tiré du français (les mêmes mots ont la même traduction partout). Les traductions sont
dans i18n/<langue>.json ; un texte sans traduction fait échouer la construction de la langue (test_site.py le dit).
"""

import hashlib
import html
import re

# ---------------------------------------------------------------------------------------------------------------
# Lecture du HTML en arbre, en gardant chaque caractère du texte d'origine

VIDES = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
_JETON = re.compile(
    r"<!--.*?-->"
    r"|<(script|style)\b(?:[^>\"']|\"[^\"]*\"|'[^']*')*>.*?</\1\s*>"
    r"|</?[a-zA-Z][a-zA-Z0-9:-]*(?:[^>\"']|\"[^\"]*\"|'[^']*')*>"
    r"|[^<]+|<",
    re.S,
)


class Texte:
    __slots__ = ("brut",)

    def __init__(self, brut):
        self.brut = brut

    def html(self):
        return self.brut


class Brut:
    """Un commentaire, un script ou une feuille de style : gardés tels quels."""

    __slots__ = ("brut",)

    def __init__(self, brut):
        self.brut = brut

    def html(self):
        return self.brut


class Element:
    __slots__ = ("nom", "debut", "enfants", "fin")

    def __init__(self, nom, debut):
        self.nom, self.debut, self.enfants, self.fin = nom, debut, [], ""

    def html(self):
        return self.debut + "".join(e.html() for e in self.enfants) + self.fin

    def interieur(self):
        return "".join(e.html() for e in self.enfants)

    def classes(self):
        m = re.search(r'\sclass="([^"]*)"', self.debut)
        return set(m.group(1).split()) if m else set()


def lire(s):
    """L'arbre d'un fragment HTML : une racine sans balise dont html() redonne exactement s."""
    racine = Element("", "")
    pile = [racine]
    for m in _JETON.finditer(s):
        t = m.group(0)
        if t.startswith("<!--") or m.group(1):
            pile[-1].enfants.append(Brut(t))
        elif t.startswith("</") and len(t) > 2:
            nom = re.match(r"</([a-zA-Z][a-zA-Z0-9:-]*)", t).group(1).lower()
            for k in range(len(pile) - 1, 0, -1):
                if pile[k].nom == nom:
                    while len(pile) > k + 1:  # balises restées ouvertes : fermées sans rien écrire
                        pile.pop()
                    pile[k].fin = t
                    pile.pop()
                    break
            else:
                pile[-1].enfants.append(Brut(t))
        elif t.startswith("<") and len(t) > 1:
            nom = re.match(r"<([a-zA-Z][a-zA-Z0-9:-]*)", t).group(1).lower()
            el = Element(nom, t)
            pile[-1].enfants.append(el)
            if not (t.endswith("/>") or nom in VIDES):
                pile.append(el)
        else:
            pile[-1].enfants.append(Texte(t))
    if racine.html() != s:
        raise ValueError("HTML relu différent de l'original")
    return racine


# ---------------------------------------------------------------------------------------------------------------
# Les textes à traduire

# Les balises de mise en forme qui peuvent être au milieu d'une phrase
FORME = {"a", "b", "strong", "i", "em", "small", "sup", "sub", "code", "kbd", "abbr", "time", "mark", "q", "u", "s",
         "br", "wbr", "bdi"}
# Les spans qui restent dans la phrase : insécables, surbrillances, textes pour les lecteurs d'écran, et les spans
# sans classe (un champ que le script remplit, data-o, par exemple) ou cachés à PostHog (le nom du visiteur)
SPANS_FORME = {"sx-nw", "hl", "tl-nw", "h-nw", "d-nw", "sr-only", "ph-no-capture"}
ATTRIBUTS = ("aria-label", "alt", "title", "abbr", "placeholder", "data-ev-aria", "data-vers", "data-label-module",
             "data-label-bouton", "data-ev-pre", "data-b1-type", "data-f1-dit", "aria-valuetext", "aria-description",
             "aria-roledescription", "content")
# Les blocs où chaque espace compte (le code à copier) : leurs textes gardent leurs retours à la ligne
EXACTS = {"pre", "textarea", "f2-code"}
_LETTRES = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿŒœ]")


def a_traduire(s):
    """Un texte qui a des lettres (un nombre, un prix seul ou une ponctuation ne se traduisent pas)."""
    return bool(_LETTRES.search(re.sub(r"<[^>]+>|&[a-z]+;|&#\d+;", " ", s)))


def de_forme(el):
    if not isinstance(el, Element):
        return isinstance(el, Texte)
    c = {x for x in el.classes() if not x.startswith("hl-")}
    if not (el.nom in FORME or (el.nom == "span" and c <= SPANS_FORME)):
        return False
    return all(de_forme(x) for x in el.enfants)


def cle(s):
    """Le texte tel qu'il sert de clé : les espaces ordinaires réduits (les insécables gardés)."""
    return re.sub(r"[ \t\r\n]+", " ", s).strip(" \t\r\n")


def ident(s):
    return hashlib.sha1(cle(s).encode("utf-8")).hexdigest()[:10]


def mots(fragment, k=0, dedans=False):
    """Un titre coupé en mots pour l'apparition dans le flou (le générateur des maquettes, commun.py) : un mot est un
    bloc en ligne ; dans une surbrillance, les mots restent en ligne pour que la surbrillance se coupe en fin de ligne
    et que la ponctuation qui la suit ne s'en détache jamais ; un objet reste d'un seul tenant."""
    out, colle = [], False
    motif = (
        r'(<span class="(hl[^"]*)"[^>]*>(.*?)</span>)'
        r"|(<(span|b|i|em|svg)\b[^>]*>.*?</\5>[^ \t\r\n<]*)"
        r"|([^ \t\r\n<]+)|([ \t\r\n]+)|(<br\s*/?>)"
    )
    for m in re.finditer(motif, fragment, flags=re.S):
        if m.group(1):
            dedans_h, k = mots(m.group(3), k, dedans=True)
            out.append(f"{m.group(1)[: m.group(1).index('>') + 1]}{dedans_h}</span>")
            colle = True
            continue
        if m.group(4):
            out.append(f'<span class="sx-w" style="--k: {k}">{m.group(4)}</span>')
            k += 1
        elif m.group(6):
            c = "sx-w is-i" if (dedans or colle) else "sx-w"
            out.append(f'<span class="{c}" style="--k: {k}">{m.group(6)}</span>')
            k += 1
        elif m.group(8):
            out.append(m.group(8))
        else:
            out.append(" ")
        colle = False
    return "".join(out), k


def titre_logique(el):
    """Le titre d'un élément coupé en mots, remis en une phrase (surbrillance et objets gardés)."""
    out = []
    for c in el.enfants:
        if isinstance(c, Texte):
            out.append(c.brut)
        elif isinstance(c, Element) and c.nom == "span" and "sx-w" in c.classes():
            out.append(c.interieur())
        elif isinstance(c, Element) and c.nom == "span" and any(x == "hl" or x.startswith("hl-") for x in c.classes()):
            out.append(c.debut + titre_logique(c) + c.fin)
        else:
            out.append(c.html())
    return "".join(out)


def k0(el):
    m = re.search(r'--k: (\d+)', el.interieur())
    return int(m.group(1)) if m else 0


def est_titre_en_mots(el):
    if not isinstance(el, Element) or "sx-fold" not in el.classes():
        return False
    logique = titre_logique(el)
    return mots(logique, k0(el))[0] == el.interieur()


def lignes(logique):
    """Le grand titre du haut de l'accueil (classe hx-t) : une ligne par <br>, un mot par bloc ; un groupe
    <span class="nw"> reste un seul mot."""
    out, k = [], 0
    for ligne in re.split(r"<br\s*/?>", logique):
        mots_l = []
        for m in re.finditer(r'<span class="nw">(.*?)</span>|([^ \t\r\n<]+)', ligne.strip()):
            if m.group(1) is not None:
                mots_l.append(f'<span class="w nw" style="--k: {k}">{m.group(1)}</span>')
            else:
                mots_l.append(f'<span class="w" style="--k: {k}">{m.group(2)}</span>')
            k += 1
        out.append('<span class="ln">' + " ".join(mots_l) + "</span>")
    return "".join(out)


def haut_logique(el):
    parts = []
    for ln in el.enfants:
        if not (isinstance(ln, Element) and "ln" in ln.classes()):
            return None
        mots_l = []
        for w in ln.enfants:
            if isinstance(w, Texte):
                if w.brut != " ":
                    return None
                continue
            if "nw" in w.classes():
                mots_l.append(f'<span class="nw">{w.interieur()}</span>')
            else:
                mots_l.append(w.interieur())
        parts.append(" ".join(mots_l))
    return "<br>".join(parts)


def est_titre_du_haut(el):
    if not isinstance(el, Element) or "hx-t" not in el.classes():
        return False
    logique = haut_logique(el)
    return logique is not None and lignes(logique) == el.interieur()


class Unite:
    """Un texte à traduire : genre « phrase », « titre », « titre-haut » ou « attribut » ; `phrase` : la phrase dont
    l'élément fait partie (ses attributs se traduisent sur la phrase traduite) ; `sens` : pour un texte très court, ce
    qui le distingue d'un autre texte écrit pareil (le M de mardi n'est pas celui de mercredi ni une initiale)."""

    __slots__ = ("genre", "francais", "noeuds", "element", "attribut", "phrase", "sens")

    def __init__(self, genre, francais, noeuds=None, element=None, attribut=None, phrase=None, sens=None):
        self.genre, self.francais, self.noeuds, self.element, self.attribut = genre, francais, noeuds, element, attribut
        self.phrase, self.sens = phrase, sens

    @property
    def cle(self):
        """La clé de la traduction : le texte, et son sens s'il en a un."""
        return self.francais if self.sens is None else self.francais + SENS + self.sens


# Entre un texte et son sens, dans la clé d'une traduction
SENS = "\x00"
COURT = 3  # un texte de 3 signes au plus (une initiale, « 7 j ») se traduit selon l'endroit où il est


def sens(el):
    m = re.search(r'\sabbr="([^"]*)"', el.debut)
    return el.nom + "".join("." + c for c in sorted(el.classes())) + (f"[abbr={m.group(1)}]" if m else "")


def unites(racine):
    """Les textes à traduire d'un arbre, dans l'ordre de lecture."""
    out = []

    def attributs(el, phrase=None, sauf=None):
        for m in re.finditer(r'\s(%s)="([^"]*)"' % "|".join(map(re.escape, ATTRIBUTS)), el.debut):
            if (m.group(1) == "content" and el.nom != "meta") or (m.group(1), m.group(2)) == sauf:
                continue
            if a_traduire(m.group(2)) and not m.group(2).startswith(("#", "http", "/", "{")):
                out.append(Unite("attribut", html.unescape(m.group(2)), element=el, attribut=m.group(1),
                                 phrase=phrase))

    def parcourir(el, exact=False):
        exact = exact or el.nom in EXACTS or bool(el.classes() & EXACTS)
        titre = cle(titre_logique(el)) if est_titre_en_mots(el) else None
        haut = haut_logique(el) if titre is None and est_titre_du_haut(el) else None
        if el.nom:
            # le nom d'un titre pour les lecteurs d'écran est le titre lui-même : il suit sa traduction
            t = titre or haut
            attributs(el, sauf=("aria-label", html.escape(texte_brut(t), quote=True)) if t else None)
        if el.nom in ("svg",) and "ic" in el.classes():
            return
        if titre is not None:
            out.append(Unite("titre", titre, element=el))
            return
        if haut is not None:
            out.append(Unite("titre-haut", haut, element=el))
            return
        suite = []

        def vider():
            if not suite:
                return
            textes_directs = any(isinstance(n, Texte) and n.brut.strip() for n in suite)
            if textes_directs:
                brut = "".join(n.html() for n in suite)
                p = None
                if a_traduire(brut):
                    texte = brut.strip(" \t\r\n") if exact else cle(brut)
                    p = Unite("phrase", texte, noeuds=list(suite), element=el,
                              sens=sens(el) if len(texte_brut(texte)) <= COURT else None)
                    out.append(p)
                for n in suite:  # les attributs des liens d'une phrase
                    if isinstance(n, Element):
                        for x in [n] + descendants(n):
                            attributs(x, p)
            else:
                # des liens ou du gras seuls, sans texte autour : chacun est son propre bloc
                for n in suite:
                    if isinstance(n, Element):
                        parcourir(n, exact)
            suite.clear()

        for c in el.enfants:
            if isinstance(c, Texte) or (isinstance(c, Element) and de_forme(c)):
                suite.append(c)
            else:
                vider()
                if isinstance(c, Element):
                    parcourir(c, exact)
        vider()

    parcourir(racine)
    return out


def descendants(el):
    out = []
    for c in el.enfants:
        if isinstance(c, Element):
            out.append(c)
            out.extend(descendants(c))
    return out


def textes(fragment):
    """Les textes français d'un fragment, sans doublon, dans l'ordre : [(genre, clé)]."""
    vus, out = set(), []
    for u in unites(lire(fragment)):
        if u.cle not in vus:
            vus.add(u.cle)
            out.append((u.genre, u.cle))
    return out


# ---------------------------------------------------------------------------------------------------------------
# Traduire

class Manque(Exception):
    pass


def balises(s):
    return sorted(re.findall(r"<[^>]+>", s))


def _traduire_attribut(el, attribut, t):
    val = html.escape(t, quote=True)
    el.debut = re.sub(r'(\s%s=")[^"]*(")' % re.escape(attribut), lambda m: m.group(1) + val + m.group(2), el.debut,
                      count=1)


def traduire(fragment, table, manques=None, garder=frozenset()):
    """Le fragment avec chaque texte remplacé par sa traduction (table : texte français vers traduction). Sans
    traduction, le texte est ajouté à `manques` (s'il est donné) et reste en français ; les textes de `garder` (des
    noms) restent tels quels."""
    racine = lire(fragment)
    traduites = {}  # phrase traduite : ses nouveaux nœuds
    for u in unites(racine):
        if u.francais in garder:
            continue
        t = table.get(u.cle)
        if t is None:
            if manques is not None:
                manques.append((u.genre, u.cle, contexte(u)))
            continue
        if u.genre == "attribut":
            if u.phrase is not None and id(u.phrase) in traduites:
                # l'élément a été remplacé par celui de la phrase traduite : même place parmi ses balises
                anciens = [x for n in u.phrase.noeuds if isinstance(n, Element) for x in [n] + descendants(n)]
                nouveaux = [x for n in traduites[id(u.phrase)] if isinstance(n, Element) for x in [n] + descendants(n)]
                rang = [x.debut for x in anciens[:anciens.index(u.element)]].count(u.element.debut)
                memes = [x for x in nouveaux if x.debut == u.element.debut]
                _traduire_attribut(memes[rang], u.attribut, t)
            else:
                _traduire_attribut(u.element, u.attribut, t)
        elif u.genre in ("titre", "titre-haut"):
            el = u.element
            nouveau = mots(t, k0(el))[0] if u.genre == "titre" else lignes(t)
            el.enfants = lire(nouveau).enfants
            el.debut = re.sub(r'(\saria-label=")[^"]*(")',
                              lambda m: m.group(1) + html.escape(texte_brut(t), quote=True) + m.group(2), el.debut,
                              count=1)
        else:
            if balises(t) != balises(u.francais):
                raise ValueError(f"balises changées dans la traduction de {u.francais[:80]!r}")
            premier, dernier = u.noeuds[0], u.noeuds[-1]
            avant = re.match(r"[ \t\r\n]*", premier.html()).group(0) if isinstance(premier, Texte) else ""
            apres = re.search(r"[ \t\r\n]*$", dernier.html()).group(0) if isinstance(dernier, Texte) else ""
            parent = _parent(racine, premier)
            i = parent.enfants.index(premier)
            j = parent.enfants.index(dernier)
            nouveaux = lire(t).enfants
            traduites[id(u)] = nouveaux
            parent.enfants[i:j + 1] = [Texte(avant)] + nouveaux + [Texte(apres)]
    return racine.html()


def contexte(u):
    """Où est le texte, pour la personne qui le traduit : « h2 », « bouton », « aria-label de a.cm-src »."""
    el = u.element
    if el is None or not el.nom:
        return ""
    nom = el.nom + "".join("." + c for c in sorted(el.classes()))
    return f"{u.attribut} de {nom}" if u.genre == "attribut" else nom


def texte_brut(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<br\s*/?>", " ", re.sub(r"<(?!br)[^>]+>", "", h)))).strip()


def _parent(racine, noeud):
    pile = [racine]
    while pile:
        el = pile.pop()
        for c in el.enfants:
            if c is noeud:
                return el
            if isinstance(c, Element):
                pile.append(c)
    raise KeyError("nœud introuvable")


# ---------------------------------------------------------------------------------------------------------------
# Les textes des scripts

def chaines_js(s):
    """Les chaînes d'un script : (début, fin, guillemet, contenu), les gabarits `...` compris (avec leurs ${})."""
    out, i, n = [], 0, len(s)
    dernier = ""
    while i < n:
        c = s[i]
        if s.startswith("//", i):
            j = s.find("\n", i)
            i = n if j < 0 else j
            continue
        if s.startswith("/*", i):
            j = s.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in "\"'":
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == "\\" else 1
            out.append((i, j + 1, c, s[i + 1:j]))
            i, dernier = j + 1, "a"
            continue
        if c == "`":
            j, prof = i + 1, 0
            while j < n:
                if s[j] == "\\":
                    j += 2
                    continue
                if s.startswith("${", j):
                    prof += 1
                    j += 2
                    continue
                if s[j] == "}" and prof:
                    prof -= 1
                elif s[j] == "`" and not prof:
                    break
                j += 1
            out.append((i, j + 1, c, s[i + 1:j]))
            i, dernier = j + 1, "a"
            continue
        if c == "/" and (dernier == "" or dernier in "(,=:[!&|?{};+-*%<>~^"
                         or re.search(r"(return|typeof|case|in|of)\s*$", s[max(0, i - 8):i])):
            j, dans_classe = i + 1, False
            while j < n and s[j] != "\n":
                if s[j] == "\\":
                    j += 2
                    continue
                if s[j] == "[":
                    dans_classe = True
                elif s[j] == "]":
                    dans_classe = False
                elif s[j] == "/" and not dans_classe:
                    break
                j += 1
            i = j + 1
            while i < n and s[i].isalpha():
                i += 1
            dernier = "a"
            continue
        if not c.isspace():
            dernier = c
        i += 1
    return out


def js_lire(contenu):
    """Le texte d'une chaîne de script : les échappements \\uXXXX et \\' lus."""
    return re.sub(r"\\u([0-9a-fA-F]{4})|\\(['\"`\\])", lambda m: chr(int(m.group(1), 16)) if m.group(1) else m.group(2),
                  contenu)


def js_ecrire(texte, guillemet):
    t = texte.replace("\\", "\\\\")
    if guillemet != "`":
        t = t.replace(guillemet, "\\" + guillemet).replace("\n", "\\n")
    return t


# Des chaînes qui ressemblent à du texte et n'en sont pas (sélecteurs, valeurs de style, codes), et le contraire
_FRANCAIS = re.compile(r"[éèêëàâùûüôîïçœÉÈÊÀÂÔÎÇ«»’]|\b(le|la|les|des|du|de|un|une|et|ou|pour|sur|avec|votre|vos|nos|"
                       r"billets?|événement|page|plus|que|qui|est|sont|ici|jour|mois|minutes?|heures?|Gratuit|Normal|"
                       r"Exemple|Date|Couleur|Nom|Reprendre|Mettre|Voir|Merci|lundi|janvier|Brouillon|Supprimer|"
                       r"Classement|Relancer|Arrêter|Quatre|Cette|Sans|Notre)\b")
_CODE = re.compile(r"^[.#\[(]|^\$\{[^}]*\}$|^[a-z0-9_-]+$|^[a-z][a-zA-Z0-9]*$|^(input|button|a|td|span|div)\b.*[\[=:]"
                   r"|^aria-current=|px\b|^-?\d")


# Des textes des scripts que la règle ne voit pas (mots sans accent, noms des exemples, formats)
INCLURE_JS = {
    "2 billets", "2 billets, frais de service compris", "Prix", "Votre brouillon", "Billet inconnu", "Billet valide",
    "Principale", "Valide", "billet", "billets", "votre-evenement", "Destinataires", "3 caractères au moins", "Le certificat SSL se pose tout seul",
    '${NOMS[cle]} : ${o.querySelector(".g4-ot").textContent}',
    '${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}\u00a0€',
    'aria-label="${JOURS[(x.getDay() + 6) % 7]} ${j} ${MOIS[x.getMonth()]} ${x.getFullYear()}"',
    "Adam Roussel", "Camille", "Camille Renard", "Dubois", "El Amrani", "Emma", "Emma Girard", "Garnier", "Hugo",
    "Hugo Simon", "Jade Mercier", "Lambert", "Louis Lambert", "Lucas", "Moreau", "Nina Hubert", "Noah",
    "Noah Dubois", "Renard", "Sacha Lemaire", "Simon", "Tom Leclercq", "Yanis",
    # l'exemple des pages (sources/scripts/sections)
    "au Concert acoustique", "concert-acoustique.evoly.me",
    # la création rapide (sources/scripts/start.js)
    "Votre organisation", "Heure", "Lieu", "Compte", "En ligne", "Copier", "${nom}, fait", "${nom}, en cours",
    ". Infos et billets${nbsp}: ${url}",
}


def est_texte_js(t):
    return t in INCLURE_JS or (bool(_FRANCAIS.search(t)) and not _CODE.search(t))


def textes_js(s):
    """Les textes français d'un script, sans doublon, dans l'ordre."""
    vus, out = set(), []
    for _, _, _, x in chaines_js(s):
        t = js_lire(x)
        if t in vus or not est_texte_js(t):
            continue
        vus.add(t)
        out.append(t)
    return out


def traduire_js(s, table, locale, manques=None):
    """Le script avec ses textes traduits et sa langue des nombres et des dates (« fr-BE » devient `locale`)."""
    morceaux, i = [], 0
    for a, b, q, x in chaines_js(s):
        t = js_lire(x)
        if t == "fr-BE":
            nouveau = locale
        elif t in table:
            nouveau = table[t]
        else:
            if manques is not None and est_texte_js(t):
                manques.append(("js", t))
            continue
        morceaux.append(s[i:a + 1])
        morceaux.append(js_ecrire(nouveau, q))
        i = b - 1
    morceaux.append(s[i:])
    return "".join(morceaux)


# ---------------------------------------------------------------------------------------------------------------
# Les nombres : un prix, un pourcentage ou un grand nombre seul (« 18,00 € », « −15 % », « 6 244 ») n'a pas de
# lettre, donc pas de traduction. La construction l'écrit au format de la langue, celui d'Intl.NumberFormat (les
# scripts donnent les mêmes) : séparateur des milliers, à partir de combien de chiffres, virgule, prix, pourcentage.

FORMATS = {
    "en": (",", 4, ".", "€{n}", "{n}%"),
    "nl": (".", 4, ",", "€{nb}{n}", "{n}%"),
    "de": (".", 4, ",", "{n}{nb}€", "{n}{nb}%"),
    "es": (".", 5, ",", "{n}{nb}€", "{n}{nb}%"),
    "it": (".", 5, ",", "{n}{nb}€", "{n}%"),
    "pt": ("{nb}", 5, ",", "{n}{nb}€", "{n}%"),
}
_NB = r"(?:\u00a0|\u202f|&nbsp;|&#8239;|&#x202f;|&#160;)"
_NOMBRE = re.compile(r"(?<![\d.,])(?P<e>\d{1,3}(?:" + _NB + r"\d{3})+|\d+)(?:,(?P<d>\d+))?"
                     r"(?:(?:" + _NB + r"| )?(?P<u>€)|(?:" + _NB + r"| )(?P<p>%))?(?![\d])")
_BLOCS_NOMBRES = re.compile(r"(<script\b.*?</script>|<style\b.*?</style>|<!--.*?-->|<[^>]*>)", re.S | re.I)
_ATTR_NOMBRES = re.compile(r'(\s(?:' + "|".join(ATTRIBUTS) + r')=")([^"]*)(")')


def nombres(fragment, langue):
    """Le fragment HTML avec ses prix, pourcentages et grands nombres au format de `langue` (un nombre sans espace
    entre ses milliers, sans « € » ni « % », comme une année, ne change pas ; les scripts et styles non plus)."""
    if langue not in FORMATS:
        return fragment
    sep, mini, virgule, prix, pourcent = FORMATS[langue]

    def nombre(m):
        e, d, u, p = m.group("e"), m.group("d"), m.group("u"), m.group("p")
        if not (u or p or re.search(_NB, e)):
            return m.group(0)
        f = re.search(_NB, m.group(0))
        nb = "&nbsp;" if f and f.group(0).startswith("&") else "\u00a0"
        chiffres = re.sub(_NB, "", e)
        groupes = []
        if len(chiffres) >= mini:
            while len(chiffres) > 3:
                groupes.insert(0, chiffres[-3:])
                chiffres = chiffres[:-3]
        n = sep.format(nb=nb).join([chiffres] + groupes) + (virgule + d if d else "")
        if u:
            return prix.format(n=n, nb=nb)
        return pourcent.format(n=n, nb=nb) if p else n

    def texte(t):
        return _NOMBRE.sub(nombre, t)

    out = []
    for i, morceau in enumerate(_BLOCS_NOMBRES.split(fragment)):
        if i % 2 == 0:
            out.append(texte(morceau))
        elif morceau.startswith("<") and not morceau[1:2] in ("!", "/") and not re.match(r"<(script|style)\b", morceau, re.I):
            out.append(_ATTR_NOMBRES.sub(lambda m: m.group(1) + texte(m.group(2)) + m.group(3), morceau))
        else:
            out.append(morceau)
    return "".join(out)


# ---------------------------------------------------------------------------------------------------------------
# Vérifier une traduction

INTERDITS = re.compile("[\u2013\u2014\u2713-\u2718]")
_ESPACE_FR = re.compile(r"(\u00a0|\u202f|&nbsp;|&#8239;)([:;!?»])|«(\u00a0|\u202f|&nbsp;|&#8239;)")
# une esperluette suivie d'une lettre ou d'un chiffre qui ne fait pas une entité (« & » seule, suivie d'une espace, va)
_ESPERLUETTE = re.compile(r"&(?=[A-Za-z0-9#])(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)")
_EXPR_JS = re.compile(r"\$\{[^}]*\}")
_CHAMP = re.compile(r"\{[a-z]+\}")
# Les listes des scripts : des mots séparés par une espace, autant que dans le français
LISTES = {
    "janvier février mars avril mai juin juillet août septembre octobre novembre décembre": 12,
    "janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.": 12,
    "lundi mardi mercredi jeudi vendredi samedi dimanche": 7,
}


def verifier(genre, fr, t):
    """Les problèmes d'une traduction (liste vide : bonne pour la construction)."""
    if not isinstance(t, str) or not t.strip():
        return ["traduction vide"]
    pb = []
    if INTERDITS.search(t):
        pb.append("tiret long, demi-cadratin ou coche : interdits dans le dépôt (virgule, deux-points ou parenthèses)")
    if _ESPACE_FR.search(t):
        pb.append("espace insécable devant « : ; ! ? » ou dans des guillemets : une habitude du français seulement")
    if genre in ("attribut", "title", "description") and '"' in t:
        pb.append("pas de guillemet droit \" dans ce texte : les guillemets de la langue")
    if genre not in ("js", "json", "jsonld") and _ESPERLUETTE.search(t):
        pb.append("une esperluette s'écrit &amp; (le texte est du HTML)")
    if genre == "attribut" or genre == "json" and "<" not in fr:
        if "<" in t:
            pb.append("pas de balise dans ce texte")
    elif balises(t) != balises(fr):
        pb.append("balises différentes du français : garder exactement les mêmes balises, attributs compris")
    if sorted(_CHAMP.findall(t)) != sorted(_CHAMP.findall(fr)) and genre != "js":
        pb.append("champs {…} différents du français : garder chaque champ tel quel")
    if genre == "js":
        # ${NB} (une espace insécable) se garde, s'ajoute ou se retire selon la typographie de la langue
        def exprs(x):
            return sorted(e for e in _EXPR_JS.findall(x) if e not in ("${NB}", "${nbsp}"))

        if exprs(t) != exprs(fr):
            pb.append("expressions ${…} différentes du français : garder chacune telle quelle")
        if re.search(r"\$\{(NB|nbsp)\}[:;!?]", t):
            pb.append("${NB} devant « : ; ! ? » : une habitude du français seulement, à retirer")
        if fr[:1].isspace() != t[:1].isspace() or fr[-1:].isspace() != t[-1:].isspace():
            pb.append("espace au début ou à la fin : comme dans le français")
        if fr in LISTES and len(t.split(" ")) != LISTES[fr]:
            pb.append(f"{LISTES[fr]} mots séparés par une seule espace")
    if fr.count("\n") != t.count("\n"):
        pb.append("autant de retours à la ligne que dans le français (code à copier)")
    n = len(texte_brut(t))
    if genre == "title":
        if not t.endswith(" | Evoly"):
            pb.append("le title finit par « | Evoly »")
        if not 20 <= n <= 60:
            pb.append(f"title de {n} signes : de 20 à 60")
    if genre == "description" and not 70 <= n <= 160:
        pb.append(f"description de {n} signes : de 70 à 160")
    return pb
