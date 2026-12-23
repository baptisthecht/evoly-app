"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import type {
  AppearancePreviewInput,
  AppearancePreviewResult,
} from "@/server/appearancePreview";
import { appearancePreviewAction } from "./actions";

export type MediaKind = AppearancePreviewInput["kind"];
type Result<K extends MediaKind> = Extract<
  AppearancePreviewResult,
  { kind: K }
>;
type PassField = Result<"wallet">["header"][number];

/** Taille et réduction de chaque aperçu (maquette, « Aperçu ») : au téléphone, puis dans la colonne de l'ordinateur. */
const FRAME: Record<MediaKind, string> = {
  email:
    "h-[52.75rem] w-[24.375rem] rounded-[2.25rem] shadow-[0_0_0_1px_var(--line)] [zoom:0.5] lg:[zoom:0.8]",
  ticket:
    "h-[37.125rem] w-[26.25rem] rounded-[0.5rem] shadow-[0_0_0_1px_var(--line),var(--shadow-window)] [zoom:0.42] lg:[zoom:0.743]",
  wallet:
    "h-[29.375rem] w-[21.4375rem] [filter:drop-shadow(rgb(0_0_0/0.16)_0_12px_22px)_drop-shadow(rgb(0_0_0/0.12)_0_1px_2px)] [zoom:0.52] lg:[zoom:0.9]",
};

/**
 * Les aperçus de l'Apparence autres que la page (maquette, « Aperçu » : E-mail, Billet, Wallet) : l'e-mail de commande,
 * le billet PDF et le pass Apple, faits par le serveur avec le code de l'envoi et les réglages pas encore enregistrés,
 * un peu après chaque changement. Le dernier aperçu reste affiché pendant que le suivant se prépare.
 */
export function AppearanceMedia({
  kind,
  orgSlug,
  input,
}: {
  kind: MediaKind;
  orgSlug: string;
  input: Omit<AppearancePreviewInput, "kind">;
}) {
  const t = useTranslations("appearance");
  const [shown, setShown] = useState<
    Partial<Record<MediaKind, AppearancePreviewResult>>
  >({});
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const key = JSON.stringify({ ...input, kind });
  useEffect(() => {
    const n = ++seq.current;
    const timer = setTimeout(async () => {
      try {
        const r = await appearancePreviewAction(
          orgSlug,
          JSON.parse(key) as unknown,
        );
        if (n !== seq.current) return;
        if (r?.ok) setShown((x) => ({ ...x, [r.data.kind]: r.data }));
        setFailed(!r?.ok);
      } catch {
        if (n === seq.current) setFailed(true);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [orgSlug, key]);

  const r = shown[kind];
  let body: ReactNode;
  if (!r)
    body = (
      <p className="grid size-full place-items-center p-8 text-center text-[1.25rem] text-graphite">
        {failed ? t("previewFailed") : t("previewPreparing")}
      </p>
    );
  else if (r.kind === "email") body = <MailScreen r={r} />;
  else if (r.kind === "ticket")
    body = <img src={r.src} alt="" className="block size-full" />;
  else body = <WalletPass r={r} />;
  return (
    <div
      className={cn(
        "relative flex-none overflow-hidden",
        FRAME[kind],
        kind !== "wallet" && "bg-blanc",
      )}
      aria-hidden="true"
      data-preview={kind}
    >
      {body}
    </div>
  );
}

/** L'e-mail dans la messagerie (maquette, « .em ») : l'objet, l'expéditeur, les pièces jointes, puis l'e-mail envoyé. */
function MailScreen({ r }: { r: Result<"email"> }) {
  const t = useTranslations("appearance");
  return (
    <div className="flex size-full flex-col bg-blanc text-encre">
      <div className="border-b border-encre/10 px-5 pt-14 pb-3">
        <p className="mt-1 mb-3 [font-family:var(--type-headline)] text-[1.25rem] leading-[1.2] font-medium">
          {r.subject}
        </p>
        <div className="flex items-center gap-3 text-[0.8125rem]">
          {r.mark.logoUrl ? (
            <img
              src={r.mark.logoUrl}
              alt=""
              className="size-8 flex-none rounded-[0.5rem] bg-blanc object-contain shadow-[0_0_0_1px_var(--line)] [corner-shape:var(--corner)]"
            />
          ) : (
            <span
              className="grid size-8 flex-none place-items-center rounded-[0.5rem] bg-encre text-[0.8125rem] font-medium text-blanc [corner-shape:var(--corner)]"
              style={
                r.mark.color
                  ? {
                      backgroundColor: r.mark.color,
                      color: r.mark.ink ?? undefined,
                    }
                  : undefined
              }
            >
              {r.mark.initials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <b className="block truncate font-semibold">{r.fromName}</b>
            {r.replyTo ? (
              <span className="block truncate text-graphite">
                {t("mailReplyTo", { email: r.replyTo })}
              </span>
            ) : null}
          </div>
          <span className="flex-none text-graphite">{r.time}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {r.attachments.map((a) => (
            <span
              key={a}
              className="rounded-[0.5rem] bg-encre/[0.05] px-2 py-1 text-[0.75rem] font-medium"
            >
              {a}
            </span>
          ))}
        </div>
      </div>
      <iframe
        title={t("emailFrame")}
        sandbox=""
        srcDoc={r.html}
        tabIndex={-1}
        className="pointer-events-none block min-h-0 w-full flex-1 border-0 bg-blanc"
      />
    </div>
  );
}

/** Un champ du pass, comme l'iPhone le montre : l'étiquette en petit, la valeur dessous. */
function PassValue({
  f,
  label,
  value,
}: {
  f: PassField;
  label: string;
  value?: string;
}) {
  const right = f.textAlignment === "PKTextAlignmentRight";
  return (
    <div className={cn("grid min-w-0 gap-px", right && "text-right")}>
      {f.label ? (
        <span
          className="truncate text-[11px] font-semibold tracking-[0.01em]"
          style={{ color: label }}
        >
          {f.label}
        </span>
      ) : null}
      <span className={cn("truncate text-[15px]", value)}>{f.value}</span>
    </div>
  );
}

/**
 * Le pass Apple Wallet tel que l'iPhone le montre (maquette des billets, « pass_apple ») : son fond flouté, la pastille
 * et la date en haut, le nom de l'événement et la grande date, les deux rangées de champs, le QR code. Couleurs,
 * images et textes sont ceux du vrai pass.
 */
function WalletPass({ r }: { r: Result<"wallet"> }) {
  const label = r.colors.label;
  return (
    <div
      className="relative isolate flex size-full flex-col overflow-hidden rounded-[12px] px-4 pt-3 pb-4 [font-family:-apple-system,'SF_Pro_Text',system-ui,sans-serif] [mask:radial-gradient(22px_at_50%_0,transparent_21px,black_22px)]"
      style={{
        backgroundColor: r.colors.background,
        color: r.colors.foreground,
      }}
    >
      <img
        src={r.images.background}
        alt=""
        className="absolute inset-0 -z-10 size-full scale-110 object-cover blur-[10px]"
      />
      <div className="flex h-[50px] min-w-0 items-center gap-2">
        {r.images.logo ? (
          <img
            src={r.images.logo}
            alt=""
            className="h-[50px] w-auto flex-none"
          />
        ) : null}
        {r.logoText ? (
          <span className="min-w-0 truncate text-[16px] font-semibold">
            {r.logoText}
          </span>
        ) : null}
        <div className="ml-auto flex-none pl-2 text-right">
          {r.header.map((f) => (
            <PassValue key={f.key} f={f} label={label} value="text-[17px]" />
          ))}
        </div>
      </div>
      <div className="mt-[14px] grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5">
        <p className="line-clamp-2 text-[25px] leading-[1.15]">
          {r.primary[0]?.value}
        </p>
        <img
          src={r.images.thumbnail}
          alt=""
          className="-my-2.5 size-[90px] flex-none"
        />
      </div>
      {[r.secondary, r.auxiliary].map((row, i) =>
        row.length ? (
          <div key={i} className="mt-[14px] flex justify-between gap-[14px]">
            {row.map((f) => (
              <PassValue key={f.key} f={f} label={label} />
            ))}
          </div>
        ) : null,
      )}
      <div className="mx-auto mt-auto w-[162px] rounded-[10px] bg-blanc px-2.5 pt-2.5 pb-1.5 text-center text-noir">
        <svg
          viewBox={`-2 -2 ${r.qr.size + 4} ${r.qr.size + 4}`}
          className="block size-[142px] fill-current"
        >
          <path d={r.qr.d} />
        </svg>
        <span className="block text-[12px] leading-[1.6] font-medium tracking-[0.06em]">
          {r.altText}
        </span>
      </div>
    </div>
  );
}
