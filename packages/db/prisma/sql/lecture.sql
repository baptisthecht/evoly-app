-- Le compte de lecture (ops/lecture.sh ; docs/DEPLOIEMENT.md, « Lire la base depuis un poste ») : il lit la base, sans pouvoir y
-- écrire. Tout est lisible, sauf les deux listes ci-dessous : les secrets, et ce qui désigne un acheteur (RG-ADM-06).
-- À relancer après une migration (ops/deploy.sh le fait) : d'ici là, une table ou une colonne nouvelle reste fermée.
-- Une colonne de texte ajoutée au schéma se classe, ici ou dans apps/app/test/lecture.test.ts, qui échoue tant que ce n'est pas fait.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'evoly_lecture') THEN
    CREATE ROLE evoly_lecture;
  END IF;
END $$;

-- Sans mot de passe, il n'entre que depuis l'intérieur du conteneur de la base, jamais par le réseau
ALTER ROLE evoly_lecture WITH LOGIN PASSWORD NULL CONNECTION LIMIT 3
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
ALTER ROLE evoly_lecture SET default_transaction_read_only = on;
-- une question trop lourde s'arrête d'elle-même
ALTER ROLE evoly_lecture SET statement_timeout = '20s';
ALTER ROLE evoly_lecture SET lock_timeout = '2s';
ALTER ROLE evoly_lecture SET client_connection_check_interval = '5s';
-- les dates comme dans l'application
ALTER ROLE evoly_lecture SET timezone = 'UTC';

-- Les gros objets de PostgreSQL, dont Evoly ne se sert pas : sans ceci, un compte sans aucun droit peut encore en créer
REVOKE EXECUTE ON FUNCTION lo_creat(integer), lo_create(oid), lo_from_bytea(oid, bytea) FROM PUBLIC;

DO $$
DECLARE
  -- Tables fermées en entier : codes de connexion, limites par adresse IP, téléphones des acheteurs, acheteurs bloqués
  fermees text[] := ARRAY[
    'Verification', 'RateLimit', 'WalletRegistration', 'BlockedBuyer', 'BlockedCard'
  ];
  -- Mots de passe, jetons, codes et liens qui ouvrent quelque chose à qui les connaît. L'objet d'un e-mail en fait partie : le code
  -- de connexion y est écrit
  secrets text[] := ARRAY[
    'User.twoFactorSecret', 'User.twoFactorBackupCodes',
    'Session.token', 'Session.ipAddress', 'Session.userAgent',
    'Account.accountId', 'Account.accessToken', 'Account.refreshToken', 'Account.idToken', 'Account.password',
    'Passkey.publicKey', 'Passkey.credentialID',
    'EmailMessage.subject', 'EmailMessage.retryPayload',
    'MollieAccount.accessToken', 'MollieAccount.refreshToken', 'MollieAccount.onboardingUrl',
    'ProspectMailbox.username', 'ProspectMailbox.passwordEnc',
    'SubscriptionPayment.checkoutUrl',
    'Invitation.tokenHash', 'ScannerLink.tokenHash',
    'Event.accessCodeHash', 'Event.previewToken', 'Event.onlineUrl', 'PresaleCode.code',
    'Order.accessTokenHash', 'Order.optionsCode', 'Order.optionsShortCode', 'Order.friendCode',
    'Ticket.code', 'Ticket.shortCode', 'Ticket.walletHash', 'ExternalTicket.code', 'ExternalTicket.reservation',
    'WalletPass.serialNumber', 'WalletPass.authTokenHash', 'WalletPass.deviceRegistrations',
    'ResaleListing.linkCode', 'EventAlert.token', 'StartReminder.token', 'DraftReminder.token', 'WaitlistEntry.token',
    'Ambassador.statsToken',
    'CustomDomain.verificationToken',
    'ShopOrder.accessTokenHash', 'ShopOrder.pickupCode',
    'AuditLog.ip', 'AuditLog.userAgent'
  ];
  -- Ce qui désigne un acheteur, un participant ou une autre personne sans compte Evoly, textes libres compris
  personnes text[] := ARRAY[
    'Order.buyerEmail', 'Order.buyerEmailKey', 'Order.buyerFirstName', 'Order.buyerLastName', 'Order.buyerPhone',
    'Order.buyerUserId', 'Order.cardFingerprint',
    'OrderItem.holders', 'Ticket.holderFirstName', 'Ticket.holderLastName', 'Ticket.holderEmail',
    'QuestionAnswer.value', 'Refund.message', 'Refund.responseMessage', 'CheckIn.note', 'Seat.note',
    'Contact.email', 'Contact.firstName', 'Contact.lastName', 'Contact.consentNote',
    'EmailMessage.toEmail', 'EmailMessage.error', 'EmailSuppression.email',
    'EventAlert.email', 'StartReminder.email', 'WaitlistEntry.email', 'ResaleListing.sellerEmail',
    'ExternalTicket.holderName', 'ExternalTicket.holderEmail', 'ExternalTicket.holderPhone', 'ImportBatch.report',
    'Invitation.email', 'Ambassador.name', 'Ambassador.email',
    'ScannerLink.label', 'OptionRedemption.staffName', 'OptionRedemptionConflict.staffName',
    'Notification.title', 'Notification.body', 'AuditLog.metadata',
    'ShopOrder.buyerEmail', 'ShopOrder.buyerEmailKey', 'ShopOrder.buyerFirstName', 'ShopOrder.buyerLastName',
    'ShopOrder.buyerPhone', 'ShopOrder.cardFingerprint', 'ShopOrder.shipName', 'ShopOrder.shipAddress1',
    'ShopOrder.shipAddress2', 'ShopOrder.shipPostalCode', 'ShopOrder.shipCity', 'ShopOrder.trackingNumber',
    'ShopOrder.trackingUrl'
  ];
  t record;
BEGIN
  -- on repart de rien : un droit retiré ici ne survit pas
  REVOKE ALL ON ALL TABLES IN SCHEMA public FROM evoly_lecture;
  EXECUTE format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC', current_database());
  GRANT USAGE ON SCHEMA public TO evoly_lecture;
  FOR t IN
    SELECT c.table_name, string_agg(quote_ident(c.column_name), ', ' ORDER BY c.ordinal_position) AS colonnes
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name <> ALL (fermees)
      AND c.table_name || '.' || c.column_name <> ALL (secrets || personnes)
    GROUP BY c.table_name
  LOOP
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO evoly_lecture', t.colonnes, t.table_name);
  END LOOP;
END $$;
