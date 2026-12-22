import fr_common from "../emails/fr/common.json";
import fr_commande from "../emails/fr/commande.json";
import fr_apres from "../emails/fr/apres.json";
import fr_evenement from "../emails/fr/evenement.json";
import fr_boutique from "../emails/fr/boutique.json";
import fr_compte from "../emails/fr/compte.json";
import fr_ancien from "../emails/fr/ancien.json";
import en_common from "../emails/en/common.json";
import en_commande from "../emails/en/commande.json";
import en_apres from "../emails/en/apres.json";
import en_evenement from "../emails/en/evenement.json";
import en_boutique from "../emails/en/boutique.json";
import en_compte from "../emails/en/compte.json";
import en_ancien from "../emails/en/ancien.json";
import es_common from "../emails/es/common.json";
import es_commande from "../emails/es/commande.json";
import es_apres from "../emails/es/apres.json";
import es_evenement from "../emails/es/evenement.json";
import es_boutique from "../emails/es/boutique.json";
import es_compte from "../emails/es/compte.json";
import es_ancien from "../emails/es/ancien.json";
import de_common from "../emails/de/common.json";
import de_commande from "../emails/de/commande.json";
import de_apres from "../emails/de/apres.json";
import de_evenement from "../emails/de/evenement.json";
import de_boutique from "../emails/de/boutique.json";
import de_compte from "../emails/de/compte.json";
import de_ancien from "../emails/de/ancien.json";
import it_common from "../emails/it/common.json";
import it_commande from "../emails/it/commande.json";
import it_apres from "../emails/it/apres.json";
import it_evenement from "../emails/it/evenement.json";
import it_boutique from "../emails/it/boutique.json";
import it_compte from "../emails/it/compte.json";
import it_ancien from "../emails/it/ancien.json";
import pt_common from "../emails/pt/common.json";
import pt_commande from "../emails/pt/commande.json";
import pt_apres from "../emails/pt/apres.json";
import pt_evenement from "../emails/pt/evenement.json";
import pt_boutique from "../emails/pt/boutique.json";
import pt_compte from "../emails/pt/compte.json";
import pt_ancien from "../emails/pt/ancien.json";
import nl_common from "../emails/nl/common.json";
import nl_commande from "../emails/nl/commande.json";
import nl_apres from "../emails/nl/apres.json";
import nl_evenement from "../emails/nl/evenement.json";
import nl_boutique from "../emails/nl/boutique.json";
import nl_compte from "../emails/nl/compte.json";
import nl_ancien from "../emails/nl/ancien.json";
import type { Locale } from "./locales";

/*
 * Les textes des e-mails (gabarit de la nouvelle charte), au format ICU des messages de l'application, dans
 * `emails/<langue>/<lot>.json` : un fichier par lot d'e-mails (commun, commande, après l'achat, événement, boutique,
 * compte, ancien modèle), chacun avec ses propres espaces de noms. Une langue est complète, sans repli : un e-mail part
 * entier dans la langue de son destinataire (un test vérifie que chaque langue a toutes les clés du français).
 */

const fr = {
  ...fr_common,
  ...fr_commande,
  ...fr_apres,
  ...fr_evenement,
  ...fr_boutique,
  ...fr_compte,
  ...fr_ancien,
};
export type EmailMessages = typeof fr;

export const EMAIL_MESSAGES: Record<Locale, EmailMessages> = {
  fr,
  en: {
    ...en_common,
    ...en_commande,
    ...en_apres,
    ...en_evenement,
    ...en_boutique,
    ...en_compte,
    ...en_ancien,
  } as EmailMessages,
  es: {
    ...es_common,
    ...es_commande,
    ...es_apres,
    ...es_evenement,
    ...es_boutique,
    ...es_compte,
    ...es_ancien,
  } as EmailMessages,
  de: {
    ...de_common,
    ...de_commande,
    ...de_apres,
    ...de_evenement,
    ...de_boutique,
    ...de_compte,
    ...de_ancien,
  } as EmailMessages,
  it: {
    ...it_common,
    ...it_commande,
    ...it_apres,
    ...it_evenement,
    ...it_boutique,
    ...it_compte,
    ...it_ancien,
  } as EmailMessages,
  pt: {
    ...pt_common,
    ...pt_commande,
    ...pt_apres,
    ...pt_evenement,
    ...pt_boutique,
    ...pt_compte,
    ...pt_ancien,
  } as EmailMessages,
  nl: {
    ...nl_common,
    ...nl_commande,
    ...nl_apres,
    ...nl_evenement,
    ...nl_boutique,
    ...nl_compte,
    ...nl_ancien,
  } as EmailMessages,
};
