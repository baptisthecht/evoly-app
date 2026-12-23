"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { IMPORT_FIELDS, type ImportField } from "@/lib/importFields";
import type { ImportReport, ImportWarning } from "@/server/externalImport";

/** Aperçu d'un fichier, renvoyé par la route d'import (étape de lecture). */
interface Preview {
  fileName: string;
  header: boolean;
  rowCount: number;
  totalRows: number;
  raw: string[][];
  proposal: Partial<Record<ImportField, number | null>>;
  remembered: boolean;
  warnings: ImportWarning[];
}
/** Colonne choisie, null : « absent de ce fichier », undefined : pas encore tranché. */
type Choice = number | null | undefined;

/**
 * Import des billets d'un réseau (docs/COMPATIBILITE_RESEAUX.md) : le fichier
 * est lu, Evoly propose les colonnes, et l'organisateur confirme chaque
 * information (une colonne, ou « Absent de ce fichier ») avant d'importer.
 */
export function ImportPanel({
  orgSlug,
  eventId,
  distributorId,
}: {
  orgSlug: string;
  eventId: string;
  distributorId: string;
}) {
  const t = useTranslations("distribution");
  const te = useTranslations("formErrors");
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [choices, setChoices] = useState<Partial<Record<ImportField, Choice>>>(
    {},
  );
  const [header, setHeader] = useState(true);
  const [fullFile, setFullFile] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [attested, setAttested] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);

  const post = async (fields: Record<string, string>) => {
    if (!file) return null;
    setPending(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("distributorId", distributorId);
    for (const [k, v] of Object.entries(fields)) body.set(k, v);
    try {
      const res = await fetch(
        `/o/${orgSlug}/events/${eventId}/distribution/import`,
        { method: "POST", body },
      );
      const json = (await res.json().catch(() => ({}))) as {
        preview?: Preview;
        report?: ImportReport;
        error?: string;
      };
      if (json.error || (!json.preview && !json.report))
        setError(json.error ?? "UNKNOWN");
      return json;
    } catch {
      setError("NETWORK");
      return null;
    } finally {
      setPending(false);
    }
  };
  const read = async () => {
    setReport(null);
    const json = await post({ step: "preview" });
    if (json?.preview) {
      setPreview(json.preview);
      setChoices(json.preview.proposal);
      setHeader(json.preview.header);
    }
  };
  const importNow = async () => {
    const mapping = Object.fromEntries(
      IMPORT_FIELDS.map((f) => [f, choices[f] ?? null]),
    );
    const json = await post({
      step: "import",
      mapping: JSON.stringify(mapping),
      header: header ? "1" : "0",
      ...(fullFile ? { fullFile: "1" } : {}),
      ...(marketing ? { marketing: "1" } : {}),
      ...(marketing && attested ? { attestation: "1" } : {}),
    });
    if (json?.report) {
      setReport(json.report);
      setPreview(null);
      router.refresh();
    }
  };
  const reset = () => {
    setPreview(null);
    setReport(null);
    setFile(null);
    setChoices({});
    setError(null);
    setMarketing(false);
    setAttested(false);
  };

  if (!open)
    return (
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        {t("importOpen")}
      </Button>
    );

  const width = preview ? Math.max(0, ...preview.raw.map((r) => r.length)) : 0;
  const titles = preview && header ? preview.raw[0]! : [];
  const dataRows = preview
    ? (header ? preview.raw.slice(1) : preview.raw).slice(0, 5)
    : [];
  const columnLabel = (i: number) =>
    titles[i]?.trim()
      ? t("mappingColumnTitled", { n: i + 1, title: titles[i]!.trim() })
      : t("mappingColumn", { n: i + 1 });
  const remaining = IMPORT_FIELDS.filter(
    (f) => choices[f] === undefined,
  ).length;
  const hasKey =
    typeof choices.code === "number" || typeof choices.reservation === "number";
  const rows = preview ? preview.totalRows - (header ? 1 : 0) : 0;
  // marketing : e-mail indispensable ; consentement par la colonne, sinon attestation sur l'honneur
  const hasEmail = typeof choices.email === "number";
  const byColumn = typeof choices.consent === "number";
  const marketingReady = !marketing || (hasEmail && (byColumn || attested));

  return (
    // nouvelle charte : un panneau plat (filet de 1 px, coins de la charte, 24 px de marge), sous les chiffres du réseau
    <div className="evoly-corner grid w-full gap-4 rounded-[var(--r-md)] border border-line p-6">
      {error ? (
        <p role="alert" className="text-[0.875rem] font-medium text-danger">
          {te.has(error) ? te(error) : t("importError")}
        </p>
      ) : null}

      {report ? (
        <>
          <ImportSummary report={report} />
          <div>
            <Button type="button" variant="secondary" onClick={reset}>
              {t("importAnother")}
            </Button>
          </div>
        </>
      ) : !preview ? (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void read();
          }}
        >
          <Field
            label={t("importFile")}
            htmlFor={`${id}-file`}
            hint={t("importFileHint")}
          >
            <input
              id={`${id}-file`}
              type="file"
              accept=".csv,.txt,.xlsx,.xls"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              // le bouton du fichier : le bouton secondaire de 34 px de la charte
              className="text-[0.875rem] text-ink-soft file:mr-3 file:min-h-[var(--btn-h-sm)] file:cursor-pointer file:rounded-[var(--btn-r-sm)] file:border-0 file:bg-surface-sunken file:px-[var(--btn-px-sm)] file:font-medium file:text-ink file:[corner-shape:var(--corner)] hover:file:bg-surface-2"
            />
          </Field>
          <div>
            <Button type="submit" disabled={!file || pending}>
              {pending ? t("reading") : t("readFile")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-1">
            <p className="text-[1rem] leading-[1.5] font-medium [overflow-wrap:anywhere]">
              {preview.fileName}
            </p>
            <p className="text-[0.875rem] text-ink-soft">{t("mappingIntro")}</p>
            {preview.remembered ? (
              <p className="text-[0.875rem] text-ink-soft">
                {t("mappingRemembered")}
              </p>
            ) : null}
          </div>
          {preview.warnings.length ? (
            <ul
              role="alert"
              className="evoly-corner grid gap-1 rounded-[var(--r-sm)] bg-surface-sunken px-4 py-3 text-[0.875rem]"
            >
              {preview.warnings.map((w) => (
                <li key={w}>{t(`warn_${w}`)}</li>
              ))}
            </ul>
          ) : null}
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={header}
              onChange={(e) => setHeader(e.target.checked)}
            />
            {t("mappingHeader")}
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[0.875rem]">
              <caption className="sr-only">{t("mappingPreview")}</caption>
              <thead>
                <tr>
                  {Array.from({ length: width }, (_, i) => (
                    <th
                      key={i}
                      scope="col"
                      className="h-10 max-w-48 truncate border-b border-line px-3 font-medium whitespace-nowrap text-ink-soft"
                    >
                      {columnLabel(i)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataRows.map((r, k) => (
                  <tr key={k}>
                    {Array.from({ length: width }, (_, i) => (
                      <td
                        key={i}
                        className="max-w-48 truncate border-b border-line px-3 py-2 text-ink-soft"
                      >
                        {r[i] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {IMPORT_FIELDS.map((f) => {
              const c = choices[f];
              return (
                <fieldset key={f} className="grid content-start gap-2">
                  <legend className="sr-only">{t(`field_${f}`)}</legend>
                  <span
                    aria-hidden="true"
                    className="font-[family-name:var(--label-family)] text-[length:var(--label-size)] [font-weight:var(--label-weight)] text-ink"
                  >
                    {t(`field_${f}`)}
                  </span>
                  <Select
                    aria-label={t("mappingFieldColumn", {
                      field: t(`field_${f}`),
                    })}
                    value={typeof c === "number" ? String(c) : ""}
                    onChange={(e) =>
                      setChoices((x) => ({
                        ...x,
                        [f]:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value),
                      }))
                    }
                  >
                    <option value="">{t("mappingChoose")}</option>
                    {Array.from({ length: width }, (_, i) => (
                      <option key={i} value={i}>
                        {columnLabel(i)}
                      </option>
                    ))}
                  </Select>
                  <label className="flex items-center gap-2 text-[0.875rem] text-ink-soft">
                    <input
                      type="checkbox"
                      aria-label={t("mappingAbsentFor", {
                        field: t(`field_${f}`),
                      })}
                      checked={c === null}
                      onChange={(e) =>
                        setChoices((x) => ({
                          ...x,
                          [f]: e.target.checked ? null : undefined,
                        }))
                      }
                    />
                    {t("mappingAbsent")}
                  </label>
                </fieldset>
              );
            })}
          </div>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={fullFile}
              onChange={(e) => setFullFile(e.target.checked)}
              className="mt-1"
            />
            <span>{t("importFullFile")}</span>
          </label>
          <fieldset className="evoly-corner grid gap-2 rounded-[var(--r-md)] bg-surface-sunken p-4">
            <legend className="sr-only">{t("marketingTitle")}</legend>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={marketing && hasEmail}
                disabled={!hasEmail}
                onChange={(e) => setMarketing(e.target.checked)}
              />
              <span>{t("marketingOption")}</span>
            </label>
            {!hasEmail ? (
              <p className="text-[0.875rem] text-ink-soft">
                {t("marketingNoEmail")}
              </p>
            ) : null}
            {marketing && hasEmail ? (
              byColumn ? (
                <p className="text-[0.875rem] text-ink-soft">
                  {t("marketingByColumn")}
                </p>
              ) : (
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={attested}
                    onChange={(e) => setAttested(e.target.checked)}
                  />
                  <span>{t("marketingAttestation")}</span>
                </label>
              )
            ) : null}
          </fieldset>
          <p role="status" className="text-[0.875rem] text-ink-soft">
            {remaining > 0
              ? t("mappingRemaining", { count: remaining })
              : !hasKey
                ? t("mappingNeedKey")
                : t("mappingRows", { count: rows })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={pending || remaining > 0 || !hasKey || !marketingReady}
              onClick={() => void importNow()}
            >
              {pending ? t("importPending") : t("importSubmit")}
            </Button>
            <Button type="button" variant="secondary" onClick={reset}>
              {t("changeFile")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ImportSummary({ report }: { report: ImportReport }) {
  const t = useTranslations("distribution");
  return (
    <div role="status" className="grid gap-2 text-[0.875rem]">
      <p className="text-[1rem] leading-[1.5] font-medium">
        {t("reportCounts", {
          created: report.created,
          updated: report.updated,
          unchanged: report.unchanged,
        })}
      </p>
      {report.contactsAdded != null ? (
        <p>
          {t("reportContacts", {
            added: report.contactsAdded,
            unsubscribed: report.contactsUnsubscribed ?? 0,
          })}
        </p>
      ) : null}
      {report.cancelled || report.keptEntered ? (
        <p>
          {t("reportCancelled", {
            cancelled: report.cancelled,
            kept: report.keptEntered,
          })}
        </p>
      ) : null}
      {report.seatsSoldOnEvoly.length ? (
        <p role="alert" className="font-medium text-danger">
          {t("reportDoubleSale", {
            seats: report.seatsSoldOnEvoly.map((s) => s.seat).join(", "),
          })}
        </p>
      ) : null}
      {report.overAllocation.map((o) => (
        <p key={o.ticketType}>
          {t("reportOverAllocation", {
            ticketType: o.ticketType,
            imported: o.imported,
            allocated: o.allocated,
          })}
        </p>
      ))}
      {report.withoutTarif ? (
        <p>{t("reportWithoutTarif", { count: report.withoutTarif })}</p>
      ) : null}
      {report.seatsNotFound ? (
        <p>{t("reportSeatsNotFound", { count: report.seatsNotFound })}</p>
      ) : null}
      {report.ignored.length ? (
        <details>
          <summary className="cursor-pointer">
            {t("reportIgnored", { count: report.ignored.length })}
          </summary>
          <ul className="mt-1 grid gap-0.5 text-ink-soft">
            {report.ignored.slice(0, 50).map((i) => (
              <li key={`${i.line}-${i.reason}`}>
                {t("reportIgnoredLine", {
                  line: i.line,
                  reason: t(`reason_${i.reason}`),
                })}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
