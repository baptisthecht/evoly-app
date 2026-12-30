/*
 * Les e-mails d'Evoly : un seul gabarit (`render.ts`, conforme à la maquette `UIUX/emails.html`) et ses dérivés, un
 * module par famille, textes dans `packages/i18n/emails` (7 langues). Ce fichier garde le type commun et les noms
 * historiques des e-mails.
 */

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export { orderConfirmationEmail } from "./orderMails";
/* Après l'achat : retrouver ses billets, « Mon espace », paiement tardif, remboursements, revente, place changée, date ou
 * lieu changés. */
export {
  eventChangedEmail,
  latePaymentRefundEmail,
  participantLinkEmail,
  refundEmail,
  resaleSellerEmail,
  seatChangedEmail,
  ticketsLookupEmail,
} from "./afterSaleMails";
/* Comptes : adresse, mot de passe, code de connexion, clés d'accès, rappel du parcours /start, événement pas publié. */
export {
  type DraftMissing,
  draftReminderEmail,
  passkeyAddedEmail,
  passkeyRemovedEmail,
  type PasskeyMail,
  resetPasswordEmail,
  signInCodeEmail,
  startMollieReminderEmail,
  verifyEmailEmail,
} from "./accountMails";
/* Événement : liste d'attente, ouverture des ventes, rappels. */
export {
  reminderEmail,
  salesOpenEmail,
  waitlistJoinedEmail,
  waitlistOfferEmail,
  waitlistResaleEmail,
} from "./eventMails";
