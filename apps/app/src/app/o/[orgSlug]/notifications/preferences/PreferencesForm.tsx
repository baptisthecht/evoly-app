"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { SavedNote } from "@/components/ui/Controls";
import { useHydrated } from "@/components/useHydrated";

// les tableaux de la maquette : en-têtes de 14 px, graisse 500, gris, 40 px de haut ; cellules de 14 px, marge 8 px 16 px
// (8 px au téléphone, pour laisser de la place au nom de la notification)
const th =
  "h-10 border-b border-line px-4 text-sm font-medium whitespace-nowrap text-ink-muted max-sm:px-2";
const td = "border-b border-line px-4 py-2 align-middle text-sm max-sm:px-2";
import { savePreferencesAction } from "./actions";

type Row = {
  type: string;
  label: string;
  inApp: boolean;
  email: boolean | null;
};
type Labels = {
  type: string;
  inApp: string;
  email: string;
  /** Texte lu à la place du tiret d'un type sans e-mail. */
  noEmail: string;
  save: string;
  saved: string;
};

/** Préférences de notification (P1) : par type, dans l'app et par e-mail. */
export function PreferencesForm({
  orgSlug,
  rows,
  labels,
}: {
  orgSlug: string;
  rows: Row[];
  labels: Labels;
}) {
  const [state, setState] = useState(rows);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const hydrated = useHydrated();
  const toggle = (type: string, key: "inApp" | "email") => {
    setSaved(false);
    setState((s) =>
      s.map((r) => (r.type === type ? { ...r, [key]: !r[key] } : r)),
    );
  };
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          await savePreferencesAction(
            orgSlug,
            state.filter((r) => !r.inApp).map((r) => r.type),
            state.filter((r) => r.email === false).map((r) => r.type),
          );
          setSaved(true);
        });
      }}
    >
      {/* nouvelle charte : un filet sous chaque ligne, les cases de la charte */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              <th scope="col" className={th}>
                {labels.type}
              </th>
              <th scope="col" className={`${th} w-28 text-center`}>
                {labels.inApp}
              </th>
              <th scope="col" className={`${th} w-28 text-center`}>
                {labels.email}
              </th>
            </tr>
          </thead>
          <tbody>
            {state.map((r) => (
              <tr key={r.type}>
                <td className={td}>{r.label}</td>
                <td className={`${td} text-center`}>
                  <input
                    type="checkbox"
                    aria-label={`${r.label} : ${labels.inApp}`}
                    checked={r.inApp}
                    onChange={() => toggle(r.type, "inApp")}
                  />
                </td>
                <td className={`${td} text-center`}>
                  {r.email === null ? (
                    <>
                      {/* le tiret en gris secondaire (7,4:1) ; un lecteur d'écran lit la phrase */}
                      <span aria-hidden="true" className="text-ink-muted">
                        -
                      </span>
                      <span className="sr-only">{labels.noEmail}</span>
                    </>
                  ) : (
                    <input
                      type="checkbox"
                      aria-label={`${r.label} : ${labels.email}`}
                      checked={r.email}
                      onChange={() => toggle(r.type, "email")}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <Button
          type="submit"
          disabled={pending || !hydrated}
          data-attente={!hydrated || undefined}
        >
          {labels.save}
        </Button>
        {saved ? <SavedNote id="prefs-status">{labels.saved}</SavedNote> : null}
      </div>
    </form>
  );
}
