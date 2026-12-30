import { formatDateTime, formatShortDate } from "@evoly/i18n";

/**
 * Les mots du back-office pour ce que la base garde en codes (journal d'audit, statuts), et ses dates : un seul format
 * par usage, à l'heure de Bruxelles.
 */

const ZONE = "Europe/Brussels";

/** « 23 déc. 2026 ». */
export const day = (d: Date, zone = ZONE) =>
  new Intl.DateTimeFormat("fr-BE", {
    timeZone: zone,
    dateStyle: "medium",
  }).format(d);

/** « 23 déc. 2026, 21:30 ». */
export const moment = (d: Date, zone = ZONE) =>
  formatDateTime(d, zone, "fr", "short");

/** « 23 déc. » : une date proche, dans une colonne étroite. */
export const nearDay = (d: Date) => formatShortDate(d, ZONE, "fr");

/** « 2026-12-23 » : la valeur d'un champ de date. */
export const isoDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(d);

/** Un jour d'envoi, « aujourd'hui », « demain », puis « jeudi 24 déc. ». */
export function sendingDay(day: string) {
  const now = new Date();
  if (day === isoDay(now)) return "aujourd'hui";
  if (day === isoDay(new Date(now.getTime() + 86_400_000))) return "demain";
  return new Intl.DateTimeFormat("fr-BE", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(new Date(`${day}T12:00:00Z`));
}

/** Les actions du journal d'audit (`audit`), dites en clair. */
export const AUDIT_ACTIONS: Record<string, string> = {
  "account.2fa_disabled": "Double authentification désactivée",
  "account.2fa_enabled": "Double authentification activée",
  "account.2fa_failed": "Double authentification : code refusé",
  "account.2fa_recovery_regenerated": "Nouveaux codes de secours",
  "account.2fa_verified_recovery":
    "Connexion confirmée avec un code de secours",
  "account.2fa_verified_totp":
    "Connexion confirmée avec l’application de codes",
  "ambassador.created": "Ambassadeur ajouté",
  "automation.saved": "Automatisation enregistrée",
  "automation.toggled": "Automatisation activée ou arrêtée",
  "billing.canceled": "Abonnement résilié",
  "billing.checkout_started": "Paiement de l’abonnement commencé",
  "billing.ended_unpaid": "Abonnement terminé, faute de paiement",
  "billing.interval_scheduled": "Changement de périodicité programmé",
  "billing.offer_checkout_started": "Paiement d’une offre commencé",
  "billing.offer_refunded": "Offre remboursée",
  "billing.payment_charged_back": "Paiement de l’abonnement contesté",
  "billing.payment_failed": "Paiement de l’abonnement refusé",
  "billing.payment_paid": "Abonnement payé",
  "billing.resumed": "Abonnement repris",
  "billing.scheduled": "Changement d’abonnement programmé",
  "billing.trial_started": "Essai commencé",
  "billing.upgraded": "Formule supérieure choisie",
  "brand.font_added": "Police ajoutée à la marque",
  "brand.font_removed": "Police retirée de la marque",
  "brand.updated": "Marque modifiée",
  "buyer.block_updated": "Blocage d’un acheteur modifié",
  "buyer.blocked": "Acheteur bloqué",
  "buyer.unblocked": "Acheteur débloqué",
  "campaign.scheduled": "Campagne programmée",
  "campaign.send_now": "Campagne envoyée",
  "checkin.reverted": "Entrée annulée",
  "contact.consent_given": "Accord donné par un contact",
  "contact.unsubscribed_event": "Contact désinscrit pour un événement",
  "contact.unsubscribed_organization": "Contact désinscrit",
  "contacts.import": "Contacts importés",
  "distributor.allocation_set": "Quota d’un distributeur modifié",
  "distributor.archived": "Distributeur archivé",
  "distributor.codes_created": "Codes d’un distributeur créés",
  "distributor.created": "Distributeur ajouté",
  "distributor.import_deleted": "Import d’un distributeur supprimé",
  "distributor.renamed": "Distributeur renommé",
  "distributor.restored": "Distributeur rétabli",
  "distributor.seats_assigned": "Places données à un distributeur",
  "distributor.seats_released": "Places reprises à un distributeur",
  "distributor.tickets_imported": "Billets d’un distributeur importés",
  "distributor.unsold_released": "Invendus d’un distributeur repris",
  "domain.added": "Domaine ajouté",
  "domain.removed": "Domaine retiré",
  "event.cancelled": "Événement annulé",
  "event.created": "Événement créé",
  "event.deleted": "Événement supprimé",
  "event.duplicated": "Événement dupliqué",
  "event.images_updated": "Images d’un événement modifiées",
  "event.major_change": "Date ou lieu d’un événement modifié",
  "event.change_announced":
    "Changement de date ou de lieu annoncé aux acheteurs",
  "event.published": "Événement publié",
  "event.sales_paused": "Ventes suspendues",
  "event.sales_resumed": "Ventes reprises",
  "event.theme_updated": "Apparence d’un événement modifiée",
  "marketing.suspended": "Envois marketing suspendus",
  "member.invitation_revoked": "Invitation annulée",
  "member.invited": "Membre invité",
  "member.joined": "Membre arrivé",
  "member.left": "Membre parti",
  "member.removed": "Membre retiré",
  "member.role_changed": "Rôle d’un membre modifié",
  "mollie.connected": "Compte Mollie relié",
  "mollie.disconnected": "Compte Mollie détaché",
  "option.activated": "Option activée",
  "option.created": "Option créée",
  "option.deactivated": "Option désactivée",
  "option.updated": "Option modifiée",
  "order.blocked_card_refunded": "Commande d’une carte bloquée, remboursée",
  "order.complimentary_sent": "Billets offerts envoyés",
  "order.email_corrected": "Adresse d’une commande corrigée",
  "order.tickets_resent": "Billets renvoyés",
  "organization.created": "Organisation créée",
  "organization.deleted": "Organisation supprimée",
  "organization.featured_updated": "Événement mis en avant modifié",
  "organization.ownership_transferred": "Propriété transférée",
  "organization.refund_default_changed":
    "Règle de remboursement par défaut modifiée",
  "organization.settings_updated": "Réglages modifiés",
  "organization.subdomain_changed": "Adresse de la billetterie modifiée",
  "platform.account_deleted": "Compte supprimé",
  "platform.account_test_marked": "Étiquette « Test » mise sur un compte",
  "platform.account_test_unmarked": "Étiquette « Test » enlevée d’un compte",
  "platform.feature_flag": "Fonction particulière réglée",
  "platform.order_email_resent": "Billets renvoyés",
  "platform.organization_deleted": "Organisation supprimée",
  "platform.organization_reactivated": "Organisation réactivée",
  "platform.organization_suspended": "Organisation suspendue",
  "platform.plan_assigned": "Offre attribuée",
  "platform.resale_retried": "Remboursement d’un vendeur relancé",
  "platform.service_fee_grid_saved": "Grille des frais de service enregistrée",
  "platform.support_view_started": "Vue d’assistance ouverte",
  "platform.trial_extended": "Essai prolongé",
  "promo.activated": "Code promo activé",
  "promo.created": "Code promo créé",
  "promo.deactivated": "Code promo désactivé",
  "promo.deleted": "Code promo supprimé",
  "promotion.activated": "Offre commerciale activée",
  "promotion.created": "Offre commerciale créée",
  "promotion.suspended": "Offre commerciale suspendue",
  "promotion.updated": "Offre commerciale modifiée",
  "question.created": "Question ajoutée",
  "referral.rewarded": "Parrainage récompensé",
  "referral.signed_up": "Inscription par parrainage",
  "refund.approved": "Remboursement accepté",
  "refund.auto_approved": "Remboursement accepté d’office",
  "refund.created": "Remboursement créé",
  "refund.failed": "Remboursement en échec",
  "refund.rejected": "Remboursement refusé",
  "refund.requested": "Remboursement demandé",
  "refund.retried": "Remboursement relancé",
  "resale.cancelled_by_organizer":
    "Annonce de revente retirée par l’organisateur",
  "resale.listed": "Billet mis en revente",
  "resale.seller_refund_failed": "Remboursement d’un vendeur en échec",
  "role.created": "Rôle créé",
  "role.deleted": "Rôle supprimé",
  "scanner_link.created": "Lien de contrôle créé",
  "scanner_link.revoked": "Lien de contrôle révoqué",
  "seating.block_created": "Bloc de places créé",
  "seating.block_deleted": "Bloc de places supprimé",
  "seating.block_updated": "Bloc de places modifié",
  "seating.layout_saved": "Plan de salle enregistré",
  "seating.plan_applied": "Plan de salle appliqué",
  "seating.row_added": "Rang ajouté",
  "seating.ticket_moved": "Place d’un billet changée",
  "shop.image_added": "Photo d’un produit ajoutée",
  "shop.image_removed": "Photo d’un produit retirée",
  "shop.options_updated": "Options d’un produit modifiées",
  "shop.order_confirmed": "Commande de boutique confirmée",
  "shop.order_picked_up": "Commande de boutique retirée",
  "shop.order_ready": "Commande de boutique prête",
  "shop.order_refunded": "Commande de boutique remboursée",
  "shop.order_refunded_unfulfilled":
    "Commande de boutique remboursée, faute de stock",
  "shop.order_shipped": "Commande de boutique expédiée",
  "shop.payment_refunded_unmatched":
    "Paiement de boutique remboursé, sans commande",
  "shop.pickup_created": "Point de retrait créé",
  "shop.pickup_deleted": "Point de retrait supprimé",
  "shop.pickup_disabled": "Point de retrait désactivé",
  "shop.pickup_enabled": "Point de retrait activé",
  "shop.pickup_updated": "Point de retrait modifié",
  "shop.product_created": "Produit créé",
  "shop.product_deleted": "Produit supprimé",
  "shop.product_featured": "Produit mis en avant",
  "shop.product_status": "Statut d’un produit modifié",
  "shop.product_updated": "Produit modifié",
  "shop.shipping_created": "Zone de livraison créée",
  "shop.shipping_deleted": "Zone de livraison supprimée",
  "shop.shipping_disabled": "Zone de livraison désactivée",
  "shop.shipping_enabled": "Zone de livraison activée",
  "shop.shipping_updated": "Zone de livraison modifiée",
  "shop.variants_updated": "Variantes d’un produit modifiées",
  "shop.withdrawal_requested": "Rétractation demandée",
  "subscription.granted_ending_notified": "Fin d’une offre annoncée",
  "ticket.holder_updated": "Titulaire d’un billet modifié",
  "ticket_type.active": "Tarif remis en vente",
  "ticket_type.archived": "Tarif archivé",
  "ticket_type.created": "Tarif créé",
  "ticket_type.deleted": "Tarif supprimé",
  "ticket_type.paused": "Tarif suspendu",
  "ticket_type.tiers_saved": "Paliers d’un tarif enregistrés",
  "ticket_type.updated": "Tarif modifié",
};

/** Une action du journal ; une action que personne n'a encore nommée garde son code. */
export const auditAction = (action: string) => AUDIT_ACTIONS[action] ?? action;

/** Qui a fait l'action. */
const ACTORS: Record<string, string> = {
  USER: "par un membre",
  SYSTEM: "automatique",
  SCANNER: "au contrôle des entrées",
  ADMIN: "par l’équipe Evoly",
};
export const auditActor = (type: string) => ACTORS[type] ?? type;

/** Les statuts de la base, dits en clair dans les résultats de recherche. */
const STATUSES = {
  organization: {
    ACTIVE: "active",
    SUSPENDED: "suspendue",
    DELETED: "supprimée",
  },
  event: {
    DRAFT: "brouillon",
    PUBLISHED: "en vente",
    SALES_PAUSED: "ventes en pause",
    CANCELLED: "annulé",
    ENDED: "terminé",
    ARCHIVED: "archivé",
  },
  order: {
    PENDING: "en cours",
    PAID: "payée",
    EXPIRED: "expirée",
    FAILED: "non aboutie",
    CANCELLED: "annulée",
    REFUNDED: "remboursée",
    PARTIALLY_REFUNDED: "remboursée en partie",
  },
  ticket: {
    VALID: "valable",
    CHECKED_IN: "entré",
    VOID: "désactivé",
    REFUNDED: "remboursé",
  },
  listing: {
    ACTIVE: "en vente",
    RESERVED: "réservée",
    SOLD: "vendue",
    CANCELLED: "retirée",
    EXPIRED: "expirée",
    FAILED: "remboursement en échec",
  },
} as const satisfies Record<string, Record<string, string>>;

export const statusLabel = (of: keyof typeof STATUSES, status: string) =>
  (STATUSES[of] as Record<string, string>)[status] ?? status;
