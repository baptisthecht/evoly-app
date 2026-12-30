import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";

/**
 * Le compte de lecture (ops/lecture.sh, RG-ADM-06) : il lit tout, sauf les secrets et ce qui désigne un acheteur, et n'écrit rien.
 * Chaque colonne de texte du schéma est classée : fermée dans packages/db/prisma/sql/lecture.sql, ou relue et laissée lisible ici.
 * Une colonne nouvelle fait échouer ce fichier : la ranger d'un côté ou de l'autre, en se demandant si elle ouvre quelque chose à
 * qui la connaît, ou si elle désigne une personne qui achète un billet.
 */
const depot = path.resolve(__dirname, "../../..");
const lire = (fichier: string) =>
  readFileSync(path.join(depot, "packages/db/prisma", fichier), "utf8");
const sql = lire("sql/lecture.sql").replace(/^\s*--.*$/gm, "");

const LISIBLES = `
User: name email image locale timezone
Account: scope
Passkey: name deviceType transports aaguid
Plan: name
PlanCurrencyTerms: currency
Subscription: currency paymentMethodLabel
SubscriptionPayment: currency renewalKey method failureReason
ProInvoice: number currency vatMention method customer
Organization: embedOrigins acquisition slug name legalName licenceNumbers description contactEmail phone website country currency locale timezone vatNumber addressLine1 addressLine2 postalCode city region subdomain termsVersion
MollieAccount: profileStatus methods scopes
OrganizationBrand: displayName logoUrl faviconUrl primaryColor accentColor emailFromName emailReplyTo backgroundColor radius headingFont bodyFont buttonLabel socialLinks layout colorStyle pageSections
BrandFont: name fileUrl format
Role: name description
Venue: name addressLine1 addressLine2 postalCode city region country timezone accessibilityInfo
Event: slug publicCode title summary producerLicence description coverImageUrl locale currency timezone locationName addressLine1 addressLine2 postalCode city region country confirmationMessage faq primaryColor accentColor backgroundColor radius headingFont bodyFont buttonLabel layout colorStyle pageSections posterImageUrl galleryImageUrls pageBackground subdomain teaserText cancellationReason ticketEmailContent reminderEmailContent
EventTranslation: locale title summary description confirmationMessage faq
TicketType: tableLabels name description currency
TicketTypeTranslation: locale name description
PriceTier: name
CheckoutQuestion: label helpText options
PromoCode: code
SeatingMap: layout template
SeatingBlock: name params
SeatingCategory: name color
SeatingRow: name
Seat: label
Order: reference buyerLocale buyerCountry currency serviceFeeVatCountry serviceFeeSnapshot feeSnapshot paymentMethodType termsVersion
Ticket: tableLabel
ResaleListing: currency failureReason
Refund: failureReason
CheckIn: gate
CommissionStatement: number currency vatMention pdfUrl
Dispute: currency reason
CustomDomain: domain dnsTarget lastError
HostRedirect: host
Contact: locale
EmailTemplate: name subject previewText content locale
EmailAutomation: subject content sendAtLocalTime
EmailCampaign: name subject previewText content segment
EmailMessage: template locale
Notification: link
Referral: code
AuditLog: action targetType
FeatureFlag: key
SeatingLayout: name city plan
EventAlert: locale
StartReminder: locale
EventChangeNotice: before interim after
PresaleCode: label
Prospect: email organisation notes source
ProspectActivity: label
ProspectEmail: lot toEmail subject body why source mailbox error
ProspectMailbox: fromName address smtpHost imapHost
EventOption: name description
OrderOption: variantLabel
WaitlistEntry: locale
Ambassador: code reward
VenuePartner: code hallName addressLine1 postalCode city country
VenuePayout: currency status error invoiceNumber vatMention
Promotion: code name note countries sources messages
Distributor: name importMapping
ExternalTicket: seatLabel
ImportBatch: fileName mapping consentSource attestationText
Product: name slug description currency
ProductImage: url alt
ProductOptionGroup: name
ProductOptionValue: name
ProductVariant: key label
PickupPoint: name address instructions
ShippingMethod: name
ShopOrder: reference pickupName pickupAddress pickupInstructions shippingName shipCountry carrier locale currency paymentMethodType termsVersion
ShopOrderLine: productName variantLabel imageUrl
ShopRefund: failureReason
`;

/** Tous les champs du schéma : « Table.colonne » → type, relations comprises. */
const champs = new Map<string, string>(
  [
    ...lire("schema.prisma").matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm),
  ].flatMap(([, table, corps]) =>
    [...corps!.matchAll(/^ {2}(\w+) +(\w+)/gm)].map(
      ([, champ, type]): [string, string] => [`${table}.${champ}`, type!],
    ),
  ),
);
const tables = new Set([...champs.keys()].map((c) => c.split(".")[0]!));
const liste = (nom: string) =>
  [
    ...new RegExp(`${nom} text\\[\\] := ARRAY\\[([^\\]]*)\\]`)
      .exec(sql)![1]!
      .matchAll(/'([^']+)'/g),
  ].map((m) => m[1]!);
const fermees = liste("fermees");
const colonnesFermees = [...liste("secrets"), ...liste("personnes")];
const lisibles = LISIBLES.trim()
  .split("\n")
  .flatMap((l) => {
    const [table, colonnes] = l.split(": ");
    return colonnes!.split(" ").map((c) => `${table}.${c}`);
  });

describe("ce que lit le compte de lecture (RG-ADM-06)", () => {
  it("chaque colonne de texte du schéma est classée, d'un seul côté", () => {
    const textes = [...champs]
      .filter(([, type]) => ["String", "Json", "Bytes"].includes(type))
      .map(([colonne]) => colonne)
      .filter((c) => !fermees.includes(c.split(".")[0]!))
      // les identifiants ne disent rien par eux-mêmes ; ceux qui mènent à un acheteur sont dans la liste
      .filter((c) => colonnesFermees.includes(c) || !/(\.id|Ids?)$/.test(c));
    expect(textes.length).toBeGreaterThan(300);
    expect([...lisibles, ...colonnesFermees].sort()).toEqual(textes.sort());
  });

  it("les tables et les colonnes fermées existent : une faute de frappe les laisserait ouvertes", () => {
    expect(fermees.filter((t) => !tables.has(t))).toEqual([]);
    expect(colonnesFermees.filter((c) => !champs.has(c))).toEqual([]);
  });
});

describe("les droits dans la base (RG-ADM-06)", () => {
  /** Une question posée avec les droits du compte de lecture, et rien de plus. */
  const sousLecture = (question: string) =>
    db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL ROLE evoly_lecture");
      return tx.$queryRawUnsafe<Record<string, unknown>[]>(question);
    });

  beforeAll(async () => {
    // deux fois : le fichier est rejoué à chaque mise à jour
    for (let i = 0; i < 2; i++)
      for (const [ordre] of sql.matchAll(/DO \$\$[\s\S]*?\$\$;|^[A-Z][^;]*;/gm))
        await db.$executeRawUnsafe(ordre);
  });

  it("toutes les colonnes se lisent, sauf celles des listes, et aucune ne s'écrit", async () => {
    const droits = await db.$queryRaw<
      { colonne: string; lue: boolean; ecrite: boolean }[]
    >`
      SELECT c.table_name || '.' || c.column_name AS colonne,
        has_column_privilege('evoly_lecture', format('%I', c.table_name), c.column_name, 'SELECT') AS lue,
        has_column_privilege('evoly_lecture', format('%I', c.table_name), c.column_name, 'INSERT, UPDATE, REFERENCES')
          OR has_table_privilege('evoly_lecture', format('%I', c.table_name), 'DELETE, TRUNCATE, TRIGGER') AS ecrite
      FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name <> '_prisma_migrations'`;
    const attendues = droits
      .map((d) => d.colonne)
      .filter(
        (c) =>
          fermees.includes(c.split(".")[0]!) || colonnesFermees.includes(c),
      );
    expect(droits.length).toBeGreaterThan(1000);
    expect(
      droits
        .filter((d) => !d.lue)
        .map((d) => d.colonne)
        .sort(),
    ).toEqual(attendues.sort());
    expect(droits.filter((d) => d.ecrite)).toEqual([]);
  });

  it("il ne crée rien, n'hérite de personne et n'entre pas par le réseau", async () => {
    const [compte] = await db.$queryRaw<Record<string, unknown>[]>`
      SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls AS pouvoirs,
        rolpassword AS "motDePasse", (SELECT rolconfig::text FROM pg_roles r WHERE r.oid = a.oid) AS reglages,
        (SELECT count(*)::int FROM pg_auth_members WHERE member = a.oid) AS groupes,
        has_schema_privilege(a.oid, 'public', 'CREATE') AS tables,
        has_database_privilege(a.oid, current_database(), 'CREATE, TEMPORARY') AS temporaires,
        has_function_privilege(a.oid, 'lo_create(oid)', 'EXECUTE')
          OR has_function_privilege(a.oid, 'lo_creat(integer)', 'EXECUTE')
          OR has_function_privilege(a.oid, 'lo_from_bytea(oid, bytea)', 'EXECUTE') AS "grosObjets"
      FROM pg_authid a WHERE rolname = 'evoly_lecture'`;
    expect(compte).toMatchObject({
      pouvoirs: false,
      motDePasse: null,
      groupes: 0,
      tables: false,
      temporaires: false,
      grosObjets: false,
    });
    expect(compte!.reglages).toContain("default_transaction_read_only=on");
    expect(compte!.reglages).toContain("statement_timeout=20s");
  });

  it("il compte les ventes, sans voir qui achète, et la base refuse le reste", async () => {
    expect(await sousLecture('SELECT count(*)::int AS n FROM "Order"')).toEqual(
      [{ n: await db.order.count() }],
    );
    for (const question of [
      'SELECT "buyerEmail" FROM "Order"',
      'SELECT * FROM "Order"',
      'SELECT token FROM "Session"',
      'SELECT value FROM "Verification"',
      // le code de connexion est dans l'objet de l'e-mail
      'SELECT subject FROM "EmailMessage"',
      'UPDATE "Organization" SET name = name RETURNING id',
      'DELETE FROM "Order" RETURNING id',
    ])
      await expect(sousLecture(question), question).rejects.toThrow(
        /permission denied/,
      );
  });
});

describe("la clé de lecture, sur le serveur (ops/lecture.sh)", () => {
  // un dossier personnel et un « docker » d'essai, qui répète ce qu'on lui demande
  const dossier = mkdtempSync(path.join(tmpdir(), "lecture-"));
  const cles = path.join(dossier, ".ssh/authorized_keys");
  const lecture = (mots: string[], entree = "") => {
    const r = spawnSync(path.join(depot, "ops/lecture.sh"), mots, {
      input: entree,
      encoding: "utf8",
      env: {
        ...process.env,
        HOME: dossier,
        PATH: `${dossier}:${process.env.PATH}`,
      },
    });
    return { code: r.status, sortie: r.stdout, erreur: r.stderr };
  };
  const cle = `ssh-ed25519 AAAA${"C".repeat(64)} poste`;

  beforeAll(() => {
    for (const [nom, corps] of [
      [
        "docker",
        'case "$*" in *pg_roles*) echo 1;; *) printf "%s|" "$@";; esac',
      ],
      ["logger", ":"],
    ] as const) {
      writeFileSync(path.join(dossier, nom), `#!/bin/sh\n${corps}\n`);
      chmodSync(path.join(dossier, nom), 0o755);
    }
  });
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));

  it("la question part d'un bloc, derrière un commentaire, sous le compte de lecture", () => {
    // sans le commentaire, psql prendrait « \\! » pour une de ses commandes et l'exécuterait
    const { code, sortie } = lecture([], "\\! id\nselect 1");
    expect(code).toBe(0);
    expect(sortie).toContain("|-U|evoly_lecture|");
    expect(sortie).toMatch(/\|-c\|\/\* lecture \*\/ \\! id\nselect 1\|$/);
    expect(sortie).not.toMatch(/\|(-f|--file|-U\|evoly)\|/);
  });

  it("une question vide ou trop longue est refusée", () => {
    expect(lecture([]).code).toBe(2);
    expect(lecture([], "a".repeat(20_001)).code).toBe(2);
  });

  it("une clé s'ajoute une seule fois, limitée à la lecture, et se retire sans toucher aux autres", () => {
    expect(lecture(["ouvrir", cle]).code).toBe(0);
    // la dernière ligne d'un fichier tenu à la main n'a pas toujours de retour à la ligne
    writeFileSync(cles, 'restrict,command="autre" ssh-ed25519 AAAAautre');
    lecture(["ouvrir", cle]);
    lecture(["ouvrir", cle]);
    expect(readFileSync(cles, "utf8").trim().split("\n")).toEqual([
      'restrict,command="autre" ssh-ed25519 AAAAautre',
      `restrict,command="${path.join(depot, "ops/lecture.sh")}" ${cle}`,
    ]);
    expect(lecture(["fermer"]).code).toBe(0);
    expect(readFileSync(cles, "utf8").trim()).toBe(
      'restrict,command="autre" ssh-ed25519 AAAAautre',
    );
  });

  it("rien d'autre qu'une clé publique n'entre dans le fichier des clés", () => {
    const avant = readFileSync(cles, "utf8");
    for (const mauvaise of [
      "",
      "ssh-rsa AAAA",
      `${cle}\nssh-ed25519 autre`,
      `command="id" ${cle}`,
      `${cle}; id`,
    ])
      expect(lecture(["ouvrir", mauvaise]).code, mauvaise).toBe(2);
    expect(lecture(["autre"]).code).toBe(2);
    expect(readFileSync(cles, "utf8")).toBe(avant);
  });
});
