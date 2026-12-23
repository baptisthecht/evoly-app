"use client";

import { useActionState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { TEXTAREA_CLASS } from "@/components/ui/Field";
import { fileInput } from "../ui";
import { importLotAction, type ImportState } from "./actions";

const local = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(d);
function jourLabel(jour: string) {
  const now = new Date();
  if (jour === local(now)) return "aujourd'hui";
  if (jour === local(new Date(now.getTime() + 86_400_000))) return "demain";
  return new Intl.DateTimeFormat("fr-BE", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(new Date(`${jour}T12:00:00Z`));
}

/** Import du lot : fichier JSON ou contenu collé ; réparti entre les boîtes et programmé jour après jour. */
export function UploadForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(
    importLotAction,
    null,
  );
  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-1.5">
        <span className="text-[0.9375rem] font-medium">Coller le lot JSON</span>
        <textarea
          name="json"
          rows={5}
          placeholder='{ "lot": "…", "emails": [ … ] }'
          className={`${TEXTAREA_CLASS} font-mono`}
        />
      </label>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">
          ou choisir le fichier
        </summary>
        <input
          type="file"
          name="fichier"
          accept="application/json,.json"
          className={`${fileInput} mt-2`}
        />
      </details>
      <div>
        <button
          type="submit"
          disabled={pending}
          className={buttonClass("primary", "md")}
        >
          {pending ? "Import…" : "Importer et envoyer"}
        </button>
      </div>
      {state?.ok === false ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <div role="status" className="grid gap-1 text-sm">
          <p className="font-medium">
            {state.report.ajoutes} e-mail(s) importé(s) dans le lot{" "}
            {state.report.lot} : {state.report.programmes} programmé(s)
            {state.report.enAttente
              ? `, ${state.report.enAttente} en attente (aucune boîte active)`
              : ""}
            .
          </p>
          {state.report.misAJour ? (
            <p>
              {state.report.misAJour} e-mail(s) pas encore parti(s) mis à jour
              avec le nouveau texte.
            </p>
          ) : null}
          {state.report.parJour.length ? (
            <p>
              {state.report.parJour
                .map((j) => `${jourLabel(j.jour)} : ${j.count}`)
                .join(" · ")}
            </p>
          ) : null}
          {state.report.parBoite.map((b) => (
            <p key={b.address}>
              {b.address} : {b.count}
            </p>
          ))}
          {state.report.ignores.map((i) => (
            <p key={`${i.id}-${i.a}`}>
              Ignoré : {i.a} ({i.id}), {i.raison}
            </p>
          ))}
        </div>
      ) : null}
    </form>
  );
}
