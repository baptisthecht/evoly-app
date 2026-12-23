"use client";

import type { FeeTerms } from "@evoly/core";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { TicketTypeForm } from "./TicketTypeEditor";
import { PlusIcon } from "@/components/ui/icons";

export function NewTicketType({
  orgSlug,
  eventId,
  terms,
}: {
  orgSlug: string;
  eventId: string;
  terms: FeeTerms;
}) {
  const t = useTranslations("tickets");
  const [open, setOpen] = useState(false);
  // nouveau tarif : dans une fenêtre
  return (
    <>
      {/* maquette « Tarifs » : le bouton secondaire, à droite du choix des pages */}
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        <PlusIcon />
        {t("newTicketType")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("newTicketType")}
      >
        <TicketTypeForm
          orgSlug={orgSlug}
          eventId={eventId}
          row={null}
          terms={terms}
          onDone={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}
