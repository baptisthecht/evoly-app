"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  reserveResaleAction,
  type ReservationView,
} from "@/app/site/[sub]/[eventSlug]/actions";
import { Button } from "../ui/Button";
import { useHydrated } from "../useHydrated";
import { CheckoutPanel } from "./CheckoutPanel";
import { Notice } from "./Notice";

/** Achat d'une place en revente : réservation de l'annonce, puis tunnel d'achat habituel. */
export function ResaleBuy({
  linkCode,
  label,
  organizationName,
  requirePhone,
}: {
  linkCode: string;
  label: string;
  organizationName: string;
  requirePhone: boolean;
}) {
  const t = useTranslations("resale");
  const tc = useTranslations("checkout");
  const [reservation, setReservation] = useState<ReservationView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // un appui avant que la page soit active se perdrait : le bouton attend
  const hydrated = useHydrated();
  if (reservation)
    return (
      <CheckoutPanel
        reservation={reservation}
        organizationName={organizationName}
        requirePhone={requirePhone}
        onCancel={() => setReservation(null)}
      />
    );
  return (
    <div className="grid gap-3">
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={busy || !hydrated}
        data-attente={!hydrated || undefined}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await reserveResaleAction(linkCode);
          setBusy(false);
          if (res.ok) return setReservation(res.data);
          setError(
            t.has(`error_${res.error}`)
              ? t(`error_${res.error}`)
              : tc("error_UNKNOWN"),
          );
        }}
      >
        {busy ? tc("processing") : label}
      </Button>
    </div>
  );
}
