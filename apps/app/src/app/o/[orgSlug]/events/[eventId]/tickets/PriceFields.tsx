"use client";

import { Field, Input } from "@/components/ui/Field";

/**
 * Prix d'un tarif : le prix du billet, tel que l'acheteur le voit. Evoly est gratuit pour l'organisateur
 * (docs/FRAIS_DE_SERVICE.md) : ni montant perçu, ni commission, ni frais bancaires ne sont affichés ici (RG-FEE-21).
 */
export function PriceFields({
  id,
  name,
  label,
  hint,
  error,
  price,
  onPrice,
  locked = false,
  compact = false,
  suffix,
}: {
  id: string;
  name?: string;
  label: string;
  hint?: string;
  error?: string | null;
  price: string;
  onPrice: (value: string) => void;
  locked?: boolean;
  compact?: boolean;
  /** Le symbole de la devise dans le champ (« € »), maquette « Nouveau tarif ». */
  suffix?: string;
}) {
  const priceInput = (
    <Input
      id={id}
      name={name}
      inputMode="decimal"
      value={price}
      onChange={(e) => onPrice(e.target.value)}
      readOnly={locked}
      required
      suffix={compact ? undefined : suffix}
    />
  );
  return compact ? (
    <label className="grid gap-1 text-xs font-bold">
      {label}
      {priceInput}
    </label>
  ) : (
    <Field label={label} htmlFor={id} hint={hint} error={error}>
      {priceInput}
    </Field>
  );
}
