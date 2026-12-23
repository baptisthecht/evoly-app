/*
 * Le prénom que laisse deviner une adresse e-mail (« camille.dupont@… » : « Camille »), écrit sur le billet de devant du
 * panneau de connexion pendant la frappe. Seulement quand l'adresse sépare le prénom du reste : « camilledupont@… » ou
 * « cdupont@… » donneraient un faux prénom. Rien non plus pour une boîte partagée (« contact.bal@… »). Dans le doute, le
 * billet garde son exemple.
 */

/** Les boîtes partagées, dans les sept langues : ce ne sont pas des prénoms. */
const BOITES = new Set(
  (
    "info infos information contact contacto contatto contato kontakt hello hallo hola ciao ola bonjour bonsoir salut " +
    "coucou admin administration administratie verwaltung amministrazione administracion secretariat secretariaat " +
    "sekretariat segreteria secretaria tresorerie tresorier penningmeester kassier kasse tesoreria tesorero presidence " +
    "president presidente voorzitter comite comites komitee comitato bureau buro buero office bde bda bds asbl vzw " +
    "association asso vereniging verein asociacion associazione associacao cercle kring circolo circulo club clubs " +
    "equipe team equipo squadra staff event events evenement evenements evenementen veranstaltung veranstaltungen " +
    "evento eventos eventi soiree soirees party festival fete fetes gala bal billetterie billets billet ticket tickets " +
    "ticketing entradas biglietti biglietteria bilhetes bilheteira reservation reservations reservas organisation " +
    "organization organisatie orga mail email courrier post support aide help hilfe ayuda aiuto ajuda noreply no reply " +
    "newsletter compta comptabilite boekhouding facture factures facturation invoice shop boutique vente ventes sales " +
    "verkoop verkauf ventas vendite vendas marketing communication com presse press direction test demo web webmaster"
  ).split(" "),
);

/** Un premier mot qui n'est pas un prénom : « les.amis@… », « van.damme@… », « madame.dupont@… ». */
const PETITS_MOTS = new Set(
  (
    "le la les un une de du des mon ma mes nos notre moi madame monsieur mme mr mrs mlle miss dr sr sra st ste herr " +
    "frau meneer mevrouw senor senora signor signora van von vom zu der die das den het een " +
    "de el los las lo gli il un una uno mi mis os as um uma da do dos das di del della dal the my our we me ik wij"
  ).split(" "),
);

/** Un début qui se prononce : une voyelle, ou une à trois consonnes comme dans un vrai prénom, puis une voyelle. */
const PRONONCABLE =
  /^(?:[bcdfghjklmnpqrstvwxz]|bj|bl|br|ch|chl|chr|cl|cr|dj|dm|dr|dw|fj|fl|fr|gh|gl|gn|gr|gw|hj|hr|jh|kh|kj|kl|kn|kr|ll|mb|nd|ng|ph|pl|pr|rh|sc|sch|sh|sk|sl|sm|sn|sp|st|str|sv|sw|sz|th|tj|tr|ts|vl|wr|zb|zh|zs|zw)?[aeiouyàáâãäåæèéêëìíîïòóôõöøùúûüýœ]/;

export function prenomDe(adresse: string): string {
  const mots = adresse
    .toLowerCase()
    .split("@")[0]!
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  const premier = mots[0] ?? "";
  if (mots.length < 2 || premier.length < 2 || premier.length > 14) return "";
  if (PETITS_MOTS.has(premier)) return "";
  if (mots.some((m) => BOITES.has(m)) || !PRONONCABLE.test(premier)) return "";
  return premier[0]!.toUpperCase() + premier.slice(1);
}
