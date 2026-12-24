import "server-only";
import { CoreError, feeAfterReturn, mollieApplicationFee } from "@evoly/core";
import type { MollieAccount } from "@evoly/db";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import {
  fromMollieAmount,
  mollieApi,
  mollieLocale,
  toMollieAmount,
  type MollieApi,
  type MollieList,
  type MolliePayment,
  type MollieRefund,
} from "@/lib/mollie";
import {
  mollieAccessToken,
  mollieForOrganization,
  mollieReady,
} from "./mollieAccounts";
import { syncMollieChargebacks } from "./mollieFinances";

/**
 * Paiement des billets par Mollie (docs/MOLLIE.md, lot 3) : paiement créé sur le compte Mollie de l'organisateur, avec
 * la commission d'Evoly en frais d'application, payé sur la page de Mollie ; validé au retour de l'acheteur ou par le
 * webhook, toujours après relecture du paiement chez Mollie.
 */

/** Durée de vie d'un paiement par carte chez Mollie : la réservation tient au moins jusque-là. */
export const MOLLIE_HOLD_MS = 15 * 60_000;

export type PaymentAccount = {
  provider: "MOLLIE";
  account: MollieAccount;
} | null;

/** Compte qui encaisse les billets d'une organisation : son compte Mollie s'il est prêt, sinon aucun. */
export async function paymentAccountFor(
  organizationId: string,
): Promise<PaymentAccount> {
  const mollie = await db.mollieAccount.findUnique({
    where: { organizationId },
  });
  return mollie && mollieReady(mollie)
    ? { provider: "MOLLIE", account: mollie }
    : null;
}

/** Adresse du webhook Mollie ; aucune en local (Mollie refuse une adresse qui n'est pas publique). */
export function mollieWebhookUrl(
  path = "/api/webhooks/mollie",
): string | undefined {
  const app = env().NEXT_PUBLIC_APP_URL;
  if (!app.startsWith("https://") || /\/\/(localhost|127\.0\.0\.1)\b/.test(app))
    return undefined;
  return `${app}${path}`;
}

/**
 * RG-FEE-42 : ce qu'Evoly doit encore rendre à une organisation, dans une devise, sans compter la commande donnée. Une
 * vente encore en cours de paiement compte déjà comme rendue ; expirée ou annulée, elle ne compte plus.
 */
async function feesStillOwed(
  tx: Pick<typeof db, "order">,
  order: { id: string; organizationId: string; currency: string },
): Promise<number> {
  const where = {
    organizationId: order.organizationId,
    currency: order.currency,
  };
  const [owed, returned] = await Promise.all([
    tx.order.aggregate({
      where: { ...where, feeOwedMinor: { gt: 0 } },
      _sum: { feeOwedMinor: true },
    }),
    tx.order.aggregate({
      where: {
        ...where,
        id: { not: order.id },
        feeReturnedMinor: { gt: 0 },
        OR: [
          {
            status: {
              in: ["PENDING", "PAID", "PARTIALLY_REFUNDED", "REFUNDED"],
            },
          },
          { feeOwedMinor: { gt: 0 } }, // rendue en entier : sa dette compte ce qu'elle rendait
        ],
      },
      _sum: { feeReturnedMinor: true },
    }),
  ]);
  return (owed._sum.feeOwedMinor ?? 0) - (returned._sum.feeReturnedMinor ?? 0);
}

/**
 * Frais d'application à transmettre pour cette vente, moins ce qu'elle rend à l'organisateur (RG-FEE-42). La part rendue
 * est notée sur la commande avant l'appel à Mollie, sous un verrou par organisation : deux acheteurs qui paient au même
 * moment ne rendent pas deux fois la même somme.
 */
async function applicationFeeWithReturn(
  order: {
    id: string;
    organizationId: string;
    currency: string;
    molliePaymentId: string | null;
  },
  feeMinor: number,
): Promise<number> {
  // le cas de presque toutes les ventes : rien à rendre, rien à verrouiller. Un deuxième paiement, après un échec, passe
  // toujours par le calcul : la part notée au premier peut avoir changé
  if (
    !order.molliePaymentId &&
    (feeMinor === 0 || (await feesStillOwed(db, order)) <= 0)
  )
    return feeMinor;
  return db.$transaction(async (tx) => {
    // « no key » : ne bloque pas les réservations en cours, qui ne font que citer l'organisation
    await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${order.organizationId} FOR NO KEY UPDATE`;
    const kept = feeAfterReturn(feeMinor, await feesStillOwed(tx, order));
    await tx.order.update({
      where: { id: order.id },
      data: { feeReturnedMinor: kept.returnedMinor },
    });
    return kept.feeMinor;
  });
}

/**
 * Paiement Mollie d'une commande : celui déjà ouvert est repris ; annulé, expiré ou échoué, un nouveau est créé. Rend
 * l'adresse de la page de paiement de Mollie, ou PAID si Mollie l'a déjà encaissé.
 */
export async function startMolliePayment(input: {
  account: MollieAccount;
  order: {
    id: string;
    reference: string;
    organizationId: string;
    eventId: string;
    totalMinor: number;
    applicationFeeMinor: number;
    serviceFeeMinor: number;
    currency: string;
    molliePaymentId: string | null;
    buyerLocale: string | null;
  };
  title: string;
  country: string;
  returnUrl: string;
}): Promise<{ kind: "PAID" } | { kind: "REDIRECT"; url: string }> {
  const { account, order } = input;
  if (!account.profileId) throw new CoreError("PAYMENTS_UNAVAILABLE");
  const api = mollieApi(await mollieAccessToken(account), account.testmode);
  if (order.molliePaymentId) {
    const existing = await api<MolliePayment>(
      `/payments/${order.molliePaymentId}`,
    );
    if (existing.status === "paid") return { kind: "PAID" };
    if (
      (existing.status === "open" || existing.status === "pending") &&
      existing._links.checkout
    )
      return { kind: "REDIRECT", url: existing._links.checkout.href };
  }
  // l'acheteur paie les billets et les frais de service en un seul paiement (RG-FEE-06) ; les frais de service vont à
  // Evoly en frais d'application. Une commande réservée avant ce modèle garde sa commission, prise sur le prix.
  const amountMinor = order.totalMinor + order.serviceFeeMinor;
  const fullFee = mollieApplicationFee(
    amountMinor,
    order.serviceFeeMinor + order.applicationFeeMinor,
  );
  const fee = await applicationFeeWithReturn(order, fullFee);
  const webhookUrl = mollieWebhookUrl();
  const payment = await api<MolliePayment>("/payments", {
    body: {
      amount: toMollieAmount(amountMinor, order.currency),
      description: `${input.title} · ${order.reference}`.slice(0, 255),
      redirectUrl: input.returnUrl,
      ...(webhookUrl ? { webhookUrl } : {}),
      locale: mollieLocale(order.buyerLocale ?? "fr", input.country),
      profileId: account.profileId,
      metadata: {
        orderId: order.id,
        reference: order.reference,
        eventId: order.eventId,
        organizationId: order.organizationId,
      },
      ...(fee > 0
        ? {
            applicationFee: {
              amount: toMollieAmount(fee, order.currency),
              description: `Evoly ${order.reference}`,
            },
          }
        : {}),
    },
    idempotencyKey: `order:${order.id}:mollie-payment:${order.molliePaymentId ?? "1"}`,
  });
  const checkout = payment._links.checkout?.href;
  if (!checkout) throw new CoreError("PAYMENTS_UNAVAILABLE");
  await db.order.update({
    where: { id: order.id },
    data: {
      molliePaymentId: payment.id,
      paymentProvider: "MOLLIE",
      // commission ramenée au plafond de Mollie (très petite commande) : les relevés suivent ce qui est encaissé
      ...(order.serviceFeeMinor === 0 && fullFee !== order.applicationFeeMinor
        ? { applicationFeeMinor: fullFee }
        : {}),
    },
  });
  return { kind: "REDIRECT", url: checkout };
}

/**
 * Paiement relu chez Mollie (retour de l'acheteur, webhook) : payé, la commande est validée (RG-BUY-08), avec le moyen
 * de paiement et l'empreinte de la carte (personnes bloquées, limites par acheteur). Rend l'état du paiement chez
 * Mollie, ou null sans paiement Mollie.
 */
export async function syncPaymentFromMollie(
  orderId: string,
): Promise<MolliePayment["status"] | null> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { status: true, molliePaymentId: true, organizationId: true },
  });
  if (!order?.molliePaymentId) return null;
  const mollie = await mollieForOrganization(order.organizationId);
  if (!mollie) return null;
  const payment = await mollie.api<MolliePayment>(
    `/payments/${order.molliePaymentId}`,
  );
  // remboursement d'une commande déjà payée : Mollie appelle le même webhook quand son état change (lot 4)
  if (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)) {
    await syncMollieRefunds(orderId, order.molliePaymentId, mollie.api);
    // rétrofacturation reçue sur le paiement : Mollie appelle aussi ce webhook (lot 5)
    if (
      payment.amountChargedBack &&
      fromMollieAmount(payment.amountChargedBack) !== 0
    )
      await syncMollieChargebacks({
        organizationId: order.organizationId,
        mollieOrganizationId: mollie.account.mollieOrganizationId,
        orderId,
        molliePaymentId: order.molliePaymentId,
        api: mollie.api,
      });
    return payment.status;
  }
  if (
    payment.status === "paid" &&
    ["PENDING", "EXPIRED", "FAILED"].includes(order.status)
  ) {
    // import différé : orders.ts dépend du module de paiement (checkout.ts)
    const { completeOrder } = await import("./orders");
    await completeOrder(orderId, {
      molliePaymentId: payment.id,
      amountMinor: fromMollieAmount(payment.amount),
      currency: payment.amount.currency,
      paymentMethodType: payment.method,
      cardFingerprint: payment.details?.cardFingerprint ?? null,
    });
  }
  // réservation annulée pendant que l'acheteur payait chez Mollie (sélection changée dans un autre onglet, événement
  // annulé, acheteur bloqué) : aucun billet, le paiement reçu est remboursé en entier, une seule fois
  if (payment.status === "paid" && order.status === "CANCELLED") {
    await refundMollieInFull(orderId, "cancelled");
    const cancelled = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { totalMinor: true },
    });
    await db.order.updateMany({
      where: { id: orderId, status: "CANCELLED" },
      data: {
        status: "REFUNDED",
        refundedMinor: cancelled.totalMinor, // les frais de service, rendus aussi, ne sont pas des recettes de l'organisateur
        paymentMethodType: payment.method,
      },
    });
  }
  return payment.status;
}

/**
 * Webhook Mollie : seul l'identifiant arrive, le paiement est relu avec le jeton de son organisateur. Un identifiant
 * inconnu est ignoré (Mollie conseille de répondre 200) ; une erreur remonte, et Mollie relance plus tard.
 */
export async function handleMollieWebhook(id: string): Promise<void> {
  if (!/^tr_[A-Za-z0-9]+$/.test(id)) return;
  const order = await db.order.findUnique({
    where: { molliePaymentId: id },
    select: { id: true },
  });
  if (order) await syncPaymentFromMollie(order.id);
}

/** État d'un remboursement Evoly selon celui de Mollie (« queued » : en attente d'un solde suffisant). */
export function refundStatusFromMollie(
  status: MollieRefund["status"],
): "SUCCEEDED" | "PROCESSING" | "FAILED" {
  if (status === "refunded") return "SUCCEEDED";
  if (status === "failed" || status === "canceled") return "FAILED";
  return "PROCESSING";
}

/**
 * Remboursement sur le paiement Mollie d'une commande (acheteur, vendeur d'une revente), pris sur le solde de
 * l'organisateur. Mollie ne rend jamais la commission d'Evoly (frais d'application). La clé d'idempotence évite un
 * double remboursement si l'appel est rejoué.
 */
export async function createMollieRefund(input: {
  orderId: string;
  amountMinor: number;
  description: string;
  metadata: Record<string, string>;
  idempotencyKey: string;
}): Promise<MollieRefund> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: input.orderId },
    select: { molliePaymentId: true, organizationId: true, currency: true },
  });
  const mollie = await mollieForOrganization(order.organizationId);
  if (!order.molliePaymentId || !mollie)
    throw new CoreError("PAYMENTS_UNAVAILABLE");
  return mollie.api<MollieRefund>(
    `/payments/${order.molliePaymentId}/refunds`,
    {
      body: {
        amount: toMollieAmount(input.amountMinor, order.currency),
        description: input.description.slice(0, 140),
        metadata: input.metadata,
      },
      idempotencyKey: input.idempotencyKey,
    },
  );
}

/**
 * Remboursement intégral d'un paiement Mollie (paiement tardif sans place, carte bloquée, réservation annulée pendant le
 * paiement). Mollie reprend tout à l'organisateur et ne rend jamais les frais d'application d'Evoly : la commande garde ce
 * qu'Evoly lui doit, rendu sur ses ventes suivantes (RG-FEE-42, docs/MOLLIE.md).
 */
export async function refundMollieInFull(
  orderId: string,
  cause: "unfulfilled" | "blocked" | "cancelled",
): Promise<void> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      totalMinor: true,
      serviceFeeMinor: true,
      applicationFeeMinor: true,
      reference: true,
    },
  });
  await createMollieRefund({
    orderId,
    // aucun billet n'a été remis : l'acheteur retrouve tout ce qu'il a payé, frais de service compris
    amountMinor: order.totalMinor + order.serviceFeeMinor,
    description: `Remboursement ${order.reference}`,
    metadata: { orderId, cause },
    idempotencyKey: `order:${orderId}:${cause}-refund`,
  });
  // les frais de cette vente, repris à l'organisateur ; ce qu'elle lui rendait déjà reste compté à part (feeReturnedMinor)
  await db.order.update({
    where: { id: orderId },
    data: {
      feeOwedMinor: mollieApplicationFee(
        order.totalMinor + order.serviceFeeMinor,
        order.serviceFeeMinor + order.applicationFeeMinor,
      ),
    },
  });
}

/**
 * États des remboursements Mollie d'une commande, relus sur son paiement : remboursements de l'acheteur (Refund) et du
 * vendeur d'une revente. Un remboursement fait directement chez Mollie, inconnu d'Evoly, est ignoré.
 */
async function syncMollieRefunds(
  orderId: string,
  molliePaymentId: string,
  api: MollieApi,
): Promise<void> {
  const pending = await db.refund.count({
    where: { orderId, mollieRefundId: { not: null }, status: "PROCESSING" },
  });
  if (pending === 0) return;
  const list = await api<MollieList<"refunds", MollieRefund>>(
    `/payments/${molliePaymentId}/refunds`,
    { query: { limit: 250 } },
  );
  for (const r of list._embedded.refunds) {
    const status = refundStatusFromMollie(r.status);
    await db.refund.updateMany({
      where: { mollieRefundId: r.id, status: "PROCESSING" },
      data: {
        status,
        failureReason: status === "FAILED" ? "échec Mollie" : null,
      },
    });
  }
}
