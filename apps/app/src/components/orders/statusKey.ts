/**
 * Le statut d'une commande, tel que les écrans de l'organisateur le nomment. RG-REF-12 : une commande gratuite est
 * confirmée ou annulée, jamais payée ni remboursée.
 */
export function orderStatusKey(o: { status: string; totalMinor: number }) {
  if (o.totalMinor === 0) {
    if (o.status === "PAID") return "status_CONFIRMED";
    if (o.status === "REFUNDED") return "status_CANCELLED";
    if (o.status === "PARTIALLY_REFUNDED") return "status_PARTIALLY_CANCELLED";
  }
  return `status_${o.status}`;
}
