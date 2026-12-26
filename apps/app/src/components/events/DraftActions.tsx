"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
} from "react";
import { eventCommandAction } from "@/app/o/[orgSlug]/events/actions";
import { SubmitButton } from "../forms";
import { buttonClass } from "../ui/Button";
import { cn } from "../ui/cn";
import { saveFirst } from "./autosave";
import { PublishRefused } from "./PublishRefused";

/** Où sont les boutons : chacun la moitié de la largeur au téléphone, à sa taille sur ordinateur. */
const PLACES = {
  page: { row: "flex flex-wrap", refused: "" },
  header: { row: "flex flex-wrap justify-end", refused: "max-w-[20rem]" },
  // le message à la largeur des boutons, sans l'élargir : le titre à côté garde la sienne
  band: {
    row: "grid auto-cols-fr grid-flow-col md:flex md:flex-wrap",
    refused: "w-0 min-w-full",
  },
  bar: { row: "grid auto-cols-fr grid-flow-col", refused: "" },
};

/**
 * « Aperçu » et « Publier » d'un brouillon (RG-EVT-13), les mêmes partout : dans l'encart de l'accueil (`band`), dans
 * l'en-tête de l'événement (`header`) et sous « Avant de publier » (`page`, « Publier » en premier) sur ordinateur, et
 * dans la rangée collée au-dessus des onglets du téléphone (`bar`). « Publier » est toujours un vrai bouton : s'il
 * manque un détail, il dit lequel et y mène. Sur l'aperçu lui-même, son bouton laisse la place à « Personnaliser ».
 */
export function DraftActions({
  orgSlug,
  eventId,
  canPublish,
  onPreview = false,
  place,
  className,
}: {
  orgSlug: string;
  eventId: string;
  /** Sans le droit de publier, ou organisation en lecture seule : « Aperçu » seul. */
  canPublish: boolean;
  /** La page ouverte est l'aperçu. */
  onPreview?: boolean;
  place: keyof typeof PLACES;
  className?: string;
}) {
  const t = useTranslations("events");
  const [state, publish, pending] = useActionState(
    eventCommandAction.bind(null, orgSlug, eventId, "publish"),
    null,
  );
  // ce qui vient d'être tapé dans la page est enregistré d'abord ; refusé, rien n'est publié
  const [saving, setSaving] = useState(false);
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const saved = await saveFirst();
    setSaving(false);
    if (saved) startTransition(publish);
  };
  const base = `/o/${orgSlug}/events/${eventId}`;
  const size = place === "page" ? "lg" : "md";
  const refused = (
    <PublishRefused
      state={state}
      orgSlug={orgSlug}
      eventId={eventId}
      className={PLACES[place].refused}
    />
  );
  const look = (
    <Link
      href={onPreview ? `${base}/appearance` : `${base}/preview`}
      className={buttonClass("secondary", size)}
    >
      {t(onPreview ? "customize" : "preview")}
    </Link>
  );
  return (
    <div
      className={cn(
        "grid gap-3",
        place === "header" && "justify-items-end",
        place === "page" && "justify-items-start",
        className,
      )}
    >
      {/* la rangée du téléphone est en bas de l'écran : le message s'ouvre au-dessus d'elle */}
      {place === "bar" ? refused : null}
      <div className={cn("gap-3", PLACES[place].row)}>
        {place === "page" ? null : look}
        {canPublish ? (
          <form action={publish} onSubmit={onSubmit} className="grid">
            <SubmitButton
              size={size}
              variant="primary"
              className="w-auto"
              pending={saving || pending}
            >
              {t("command_publish")}
            </SubmitButton>
          </form>
        ) : null}
        {place === "page" ? look : null}
      </div>
      {place === "bar" ? null : refused}
    </div>
  );
}
