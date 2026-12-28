"use client";

import { useEffect } from "react";
import { notifyOrderCompleted, PAYMENT_RETURN } from "./embedEvents";

/**
 * Retour de la page de paiement sur la page des billets : la page d'origine apprend la commande terminée, une seule fois
 * (RG-EMB-07). Tant que Mollie n'a pas confirmé, la page se relit et l'annonce attend.
 */
export function NotifyOpener({
  paid,
  tickets,
  amountMinor,
  currency,
}: {
  paid: boolean;
  tickets: number;
  amountMinor: number;
  currency: string;
}) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!paid || !url.searchParams.has(PAYMENT_RETURN)) return;
    // l'adresse redevient celle des billets : rechargée, enregistrée ou partagée, elle n'annonce plus rien
    url.searchParams.delete(PAYMENT_RETURN);
    window.history.replaceState(window.history.state, "", url);
    notifyOrderCompleted(tickets, amountMinor, currency);
  }, [paid, tickets, amountMinor, currency]);
  return null;
}
