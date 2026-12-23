import { effectivePlan, renewsWithMollie } from "@evoly/core";
import { formatMoney } from "@evoly/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { Badge, type BadgeTone } from "@/components/ui/Card";
import { SettingsRow } from "@/components/ui/Controls";
import { Field, Input, Select } from "@/components/ui/Field";
import { organizationSheet, requireStaff } from "@/server/platform";
import {
  assignPlanAction,
  featureFlagAction,
  deleteOrganizationAction,
  reactivateAction,
  resendOrderAction,
  retryResaleAction,
  suspendAction,
  supportViewAction,
} from "../../actions";
import { AdminShell } from "../../AdminShell";
import {
  Notice,
  OrgMark,
  Stat,
  blockTitle,
  rowItem,
  rowsList,
  screenTitle,
  statsGrid,
} from "../../ui";
import { auditAction, auditActor, moment } from "../../mots";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Organisation - Back-office Evoly",
  robots: { index: false, follow: false },
};

const RISK: Record<string, string> = {
  NEW_ORG_HIGH_PRICE: "Nouvelle organisation, billet à prix élevé",
  HIGH_DISPUTE_RATE: "Taux de litiges anormal",
  MANY_REFUNDS: "Nombreux remboursements",
};
// l'état de l'organisation, en badge comme dans la liste des organisations
const STATUS: Record<string, [BadgeTone, string]> = {
  ACTIVE: ["success", "Active"],
  SUSPENDED: ["danger", "Suspendue"],
  DELETED: ["neutral", "Supprimée"],
};
// les mots de l'espace organisateur (messages events.status)
const EVENT_STATUS: Record<string, string> = {
  DRAFT: "Brouillon",
  PUBLISHED: "En vente",
  SALES_PAUSED: "Ventes en pause",
  CANCELLED: "Annulé",
  ENDED: "Terminé",
  ARCHIVED: "Archivé",
};
const ONBOARDING: Record<string, string> = {
  NEEDS_DATA: "informations à donner à Mollie",
  IN_REVIEW: "vérification en cours chez Mollie",
  COMPLETED: "vérifié",
};

/** Section 9.24 : fiche organisation et actions du back-office. */
const ERREURS: Record<string, string> = {
  PLAN_MANAGED_BY_MOLLIE:
    "Cette organisation a un abonnement Mollie en cours : cochez « Résilier l'abonnement Mollie en cours » pour lui attribuer une autre offre (Evoly cessera de prélever).",
  PLAN_UNTIL_PAST: "La date de fin doit être dans le futur.",
  PLAN_UNTIL_INVALID: "La date de fin n'est pas valide.",
  DELETE_CONFIRMATION_MISMATCH:
    "Le nom saisi ne correspond pas à celui de l'organisation : rien n'a été supprimé.",
  DELETE_BLOCKED_UPCOMING_SALES:
    "Un événement à venir a des participants : annulez-le ou attendez sa fin avant de supprimer l'organisation.",
  DELETE_BLOCKED_ACTIVE_SUBSCRIPTION:
    "Un abonnement payé par Mollie est encore prélevé : résiliez-le d'abord (attribuer une offre, case de résiliation).",
};
const erreurEnClair = (code: string) =>
  ERREURS[code] ?? `Action impossible (${code}).`;
const plural = (n: number, one: string, many: string) =>
  `${n}\u00a0${n > 1 ? many : one}`;

/** Une case à cocher et son libellé, 15 px. */
const checkRow = "flex items-start gap-3 text-[0.9375rem] leading-[1.35]";

export default async function OrganizationSheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string; ok?: string }>;
}) {
  const st = await requireStaff("SUPPORT");
  const { id } = await params;
  const { erreur, ok } = await searchParams;
  const sheet = await organizationSheet(id);
  if (!sheet) notFound();
  const { org } = sheet;
  const admin = st.user.platformRole === "ADMIN";
  const eur = (v: number) => formatMoney(v, org.currency, "fr");
  // les indicateurs : sans « ,00 », mais au centime près (les montants d'une organisation peuvent être petits : des frais
  // de 0,49 € ne s'arrondissent pas à 0 €)
  const amount = (v: number) =>
    formatMoney(v, org.currency, "fr", { trimZeroCents: true });
  const when = (d: Date) => moment(d, org.timezone);
  const sub = org.subscription;
  // nouveau modèle : une seule formule, gratuite, ou l'offre Partenaire attribuée par Evoly (RG-FEE-04)
  const partner = effectivePlan(sub, new Date()) === "partner";
  const [tone, statusLabel] = STATUS[org.status] ?? ["neutral", org.status];
  const offer = [
    partner
      ? "Partenaire (sans frais de service pour ses acheteurs)"
      : "Formule gratuite",
    partner && sub?.currentPeriodEnd
      ? `jusqu’au ${when(sub.currentPeriodEnd)}`
      : null,
    // ancien modèle : un abonnement encore prélevé par Mollie bloque l'attribution (RG-ADM-02)
    renewsWithMollie(sub) ? "abonnement Mollie en cours" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const mollie = org.mollieAccount
    ? [
        org.mollieAccount.mollieOrganizationId,
        org.mollieAccount.disconnectedAt
          ? "déconnecté"
          : (ONBOARDING[org.mollieAccount.onboardingStatus] ??
            org.mollieAccount.onboardingStatus),
        org.mollieAccount.testmode ? "mode test" : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "non relié";
  return (
    <AdminShell staff={st} current="organisations">
      <header className="grid max-w-5xl gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <OrgMark name={org.name} color={org.brand?.primaryColor} />
          <h1 className={`${screenTitle} min-w-0 [overflow-wrap:anywhere]`}>
            {org.name}
          </h1>
          <Badge tone={tone} dot>
            {statusLabel}
          </Badge>
          {sheet.risks.map((r) => (
            <Badge key={r} tone="warning" dot>
              {RISK[r]}
            </Badge>
          ))}
        </div>
        <p className="text-[0.9375rem] text-ink-soft [overflow-wrap:anywhere]">
          {org.slug} · {org.subdomain ?? "sans sous-domaine"} · {org.country} ·
          créée le {when(org.createdAt)} ·{" "}
          {plural(org._count.members, "membre", "membres")} ·{" "}
          {plural(org._count.events, "événement", "événements")}
        </p>
        <form action={supportViewAction.bind(null, org.id)}>
          <button type="submit" className={buttonClass("primary", "md")}>
            Consulter l’app en lecture seule (journalisé)
          </button>
        </form>
      </header>
      <section aria-label="Volumes" className="grid max-w-5xl gap-8">
        <div className={statsGrid}>
          <Stat label="Commandes payées" value={String(sheet.sales.orders)} />
          <Stat label="Ventes brutes" value={amount(sheet.sales.grossMinor)} />
          <Stat
            label="Frais de service"
            value={amount(sheet.sales.serviceFeeMinor)}
            note="payés par les acheteurs"
          />
          <Stat
            label="Remboursements"
            value={amount(sheet.refunds.amountMinor)}
            note={plural(
              sheet.refunds.count,
              "remboursement",
              "remboursements",
            )}
          />
          <Stat
            label="Litiges"
            value={String(sheet.disputes.total)}
            note={`dont ${sheet.disputes.open} ouvert${sheet.disputes.open > 1 ? "s" : ""}`}
          />
        </div>
        <dl className={rowsList}>
          {[
            ["Offre", offer],
            ["Mollie", mollie],
          ].map(([k, v]) => (
            <div
              key={k}
              className={`${rowItem} flex-wrap justify-between gap-x-6 gap-y-1`}
            >
              <dt className="text-ink-soft">{k}</dt>
              <dd className="min-w-0 font-medium [overflow-wrap:anywhere]">
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      {admin ? (
        <section aria-labelledby="actions" className="grid max-w-5xl gap-3">
          <h2 id="actions" className={blockTitle}>
            Actions
          </h2>
          {ok && !erreur ? (
            <Notice tone="success">Modification enregistrée.</Notice>
          ) : null}
          {erreur ? (
            <Notice tone="danger">{erreurEnClair(erreur)}</Notice>
          ) : null}
          <div className="border-t border-line">
            {org.status === "ACTIVE" ? (
              <SettingsRow
                title="Suspendre"
                description="La page publique ferme et le propriétaire reçoit le motif par e-mail."
              >
                {/* toutes les rangées d'actions : le champ en pleine largeur avec son libellé, le bouton dessous à gauche */}
                <form
                  action={suspendAction.bind(null, org.id)}
                  className="grid gap-3"
                >
                  <Field label="Motif de la suspension" htmlFor="motif">
                    <Input id="motif" name="reason" required minLength={5} />
                  </Field>
                  <button
                    type="submit"
                    className={buttonClass(
                      "danger",
                      "md",
                      "justify-self-start",
                    )}
                  >
                    Suspendre l’organisation
                  </button>
                </form>
              </SettingsRow>
            ) : (
              <SettingsRow
                title="Réactiver"
                description="La page publique rouvre et les ventes reprennent."
              >
                <form action={reactivateAction.bind(null, org.id)}>
                  <button
                    type="submit"
                    className={buttonClass("secondary", "md")}
                  >
                    Réactiver l’organisation
                  </button>
                </form>
              </SettingsRow>
            )}
            <SettingsRow
              title="Offre"
              description="L’offre Partenaire retire les frais de service de ses acheteurs. À sa date de fin, l’organisation revient à la formule gratuite ; sans date, l’offre n’a pas de fin."
            >
              <form
                action={assignPlanAction.bind(null, org.id)}
                className="grid gap-3"
              >
                <Field label="Offre attribuée" htmlFor="offre">
                  <Select id="offre" name="plan">
                    <option value="partner">
                      Partenaire (sans frais de service pour ses acheteurs)
                    </option>
                    <option value="free">Formule gratuite</option>
                  </Select>
                </Field>
                <Field label="Jusqu’au" htmlFor="jusquau" optional="Facultatif">
                  <Input id="jusquau" name="until" type="date" />
                </Field>
                {renewsWithMollie(sub) ? (
                  <label className={checkRow}>
                    <input type="checkbox" name="resilier" />
                    Résilier l’abonnement Mollie en cours
                  </label>
                ) : null}
                <button
                  type="submit"
                  className={buttonClass(
                    "secondary",
                    "md",
                    "justify-self-start",
                  )}
                >
                  Attribuer l’offre
                </button>
              </form>
            </SettingsRow>
            <SettingsRow
              title="Renvoyer une commande"
              description="Les e-mails de la commande repartent vers l’acheteur."
            >
              <form
                action={resendOrderAction.bind(null, org.id)}
                className="grid gap-3"
              >
                <Field label="Identifiant de commande" htmlFor="commande">
                  <Input id="commande" name="orderId" />
                </Field>
                <button
                  type="submit"
                  className={buttonClass(
                    "secondary",
                    "md",
                    "justify-self-start",
                  )}
                >
                  Renvoyer les e-mails de la commande
                </button>
              </form>
            </SettingsRow>
            <SettingsRow
              title="Fonctionnalité"
              description="Active ou retire une fonction en essai, pour cette organisation seulement."
            >
              <form
                action={featureFlagAction.bind(null, org.id)}
                className="grid gap-3"
              >
                <Field label="Clé de fonctionnalité" htmlFor="cle">
                  <Input id="cle" name="key" />
                </Field>
                <label className={checkRow}>
                  <input type="checkbox" name="enabled" defaultChecked />
                  Activée
                </label>
                <button
                  type="submit"
                  className={buttonClass(
                    "secondary",
                    "md",
                    "justify-self-start",
                  )}
                >
                  Enregistrer
                </button>
              </form>
            </SettingsRow>
            {org.status !== "DELETED" ? (
              <SettingsRow
                title="Supprimer l’organisation"
                description="Sa page, sa marque, ses domaines, ses contacts et les accès de son équipe sont supprimés. Ses commandes sont gardées pour la comptabilité, sans le nom ni l’adresse des acheteurs. La suppression est définitive."
              >
                <form
                  action={deleteOrganizationAction.bind(null, org.id)}
                  className="grid gap-3"
                >
                  <label className={checkRow}>
                    <input type="checkbox" name="comptes" />
                    Supprimer aussi les comptes de ses membres qui
                    n’appartiennent à aucune autre organisation
                  </label>
                  <Input
                    name="confirmation"
                    required
                    autoComplete="off"
                    placeholder={`Pour confirmer, saisissez : ${org.name}`}
                    aria-label="Nom de l’organisation, pour confirmer la suppression"
                  />
                  <button
                    type="submit"
                    className={buttonClass(
                      "danger",
                      "md",
                      "justify-self-start",
                    )}
                  >
                    Supprimer définitivement
                  </button>
                </form>
              </SettingsRow>
            ) : null}
          </div>
        </section>
      ) : null}
      {sheet.failedListings.length ? (
        <section aria-labelledby="reventes" className="grid max-w-5xl gap-3">
          <h2 id="reventes" className={blockTitle}>
            Reventes en échec
          </h2>
          <ul className={rowsList}>
            {sheet.failedListings.map((l) => (
              <li key={l.id} className={`${rowItem} flex-wrap`}>
                <span className="min-w-0 flex-1 basis-64">
                  <b className="block font-medium">{l.event.title}</b>
                  <span className="block text-sm text-ink-soft">
                    {l.linkCode} · {eur(l.priceMinor)} · {l.failureReason}
                  </span>
                </span>
                {admin ? (
                  <form action={retryResaleAction.bind(null, org.id, l.id)}>
                    <button
                      type="submit"
                      className={buttonClass("secondary", "sm")}
                    >
                      Relancer le remboursement du vendeur
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="grid max-w-5xl gap-12 lg:grid-cols-2">
        <div className="grid content-start gap-12">
          <section aria-labelledby="evenements" className="grid gap-3">
            <h2 id="evenements" className={blockTitle}>
              Événements récents
            </h2>
            {sheet.events.length === 0 ? (
              <p className="text-sm text-ink-soft">Aucun événement.</p>
            ) : (
              <ul className={rowsList}>
                {sheet.events.map((e) => (
                  <li key={e.id} className={rowItem}>
                    <span className="min-w-0 flex-1">
                      <b className="block font-medium [overflow-wrap:anywhere]">
                        {e.title}
                      </b>
                      <span className="block text-sm text-ink-soft">
                        {when(e.startsAt)}
                      </span>
                    </span>
                    <Badge>{EVENT_STATUS[e.status] ?? e.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="fonctionnalites" className="grid gap-3">
            <h2 id="fonctionnalites" className={blockTitle}>
              Fonctionnalités
            </h2>
            {org.featureFlags.length === 0 ? (
              <p className="text-sm text-ink-soft">Aucune.</p>
            ) : (
              <ul className={rowsList}>
                {org.featureFlags.map((f) => (
                  <li key={f.id} className={rowItem}>
                    <span className="min-w-0 flex-1 font-mono text-sm [overflow-wrap:anywhere]">
                      {f.key}
                    </span>
                    <Badge tone={f.enabled ? "success" : "neutral"} dot>
                      {f.enabled ? "activée" : "désactivée"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <section aria-labelledby="journal" className="grid content-start gap-3">
          <h2 id="journal" className={blockTitle}>
            Journal d’audit
          </h2>
          {sheet.auditLog.length === 0 ? (
            <p className="text-sm text-ink-soft">Aucune entrée.</p>
          ) : (
            // une liste qui défile : atteignable au clavier, nommée par son titre
            <ul
              className={`${rowsList} max-h-[32rem] overflow-y-auto text-sm`}
              tabIndex={0}
              aria-labelledby="journal"
            >
              {sheet.auditLog.map((a) => (
                <li
                  key={a.id}
                  className="grid gap-0.5 border-b border-line py-2.5"
                >
                  <span className="[overflow-wrap:anywhere]" title={a.action}>
                    {auditAction(a.action)}
                  </span>
                  <span className="text-ink-soft">
                    {when(a.createdAt)}, {auditActor(a.actorType)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
