import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Card";
import { Picto, type PictoName } from "@/components/ui/Picto";

/**
 * Statut d'une commande (nouvelle charte, badges A de la maquette « Commandes ») : payée, la pastille pleine verte ;
 * remboursée en partie, la pastille orange ; en échec, la rouge ; remboursée, annulée, expirée ou en attente, le point
 * gris. Le texte reste à l'encre.
 */
export function OrderStatusBadge({
  status,
  children,
}: {
  status: string;
  children: ReactNode;
}) {
  if (status === "PAID")
    return (
      <Badge tone="success" icon="s-ok">
        {children}
      </Badge>
    );
  if (status === "PARTIALLY_REFUNDED")
    return (
      <Badge tone="warning" icon="s-warn">
        {children}
      </Badge>
    );
  if (status === "FAILED")
    return (
      <Badge tone="danger" icon="s-ko">
        {children}
      </Badge>
    );
  return <Badge dot>{children}</Badge>;
}

/**
 * Statut d'un billet (maquette « Léa Martin ») : valide, la pastille pleine verte ; entré, la pastille à l'encre ;
 * remboursé ou désactivé, le point gris.
 */
export function TicketStatusBadge({
  status,
  children,
}: {
  status: string;
  children: ReactNode;
}) {
  if (status === "VALID")
    return (
      <Badge tone="success" icon="s-ok">
        {children}
      </Badge>
    );
  if (status === "CHECKED_IN")
    return (
      <Badge tone="dark" icon="s-ok">
        {children}
      </Badge>
    );
  return <Badge dot>{children}</Badge>;
}

/**
 * Un état par son ton (badges A, liste des commandes) : réussi, la pastille pleine verte ; à surveiller, l'orange ; en
 * échec ou signalé, la rouge ; sinon le point gris.
 */
export function ToneBadge({
  tone,
  children,
}: {
  tone: BadgeTone;
  children: ReactNode;
}) {
  const icon =
    tone === "success"
      ? "s-ok"
      : tone === "warning"
        ? "s-warn"
        : tone === "danger"
          ? "s-ko"
          : undefined;
  return icon ? (
    <Badge tone={tone} icon={icon}>
      {children}
    </Badge>
  ) : (
    <Badge tone={tone} dot>
      {children}
    </Badge>
  );
}

/** Titre d'une partie de la fiche (« .h-block ») : Stack Sans Headline, 18 px, graisse 500. */
export const blockTitle =
  "font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]";

/** Liste à filets (« .rows ») : un filet au-dessus, un sous chaque ligne, 15 px. */
export const rowsClass = "border-t border-line text-[0.9375rem]";

/** Une ligne d'une liste à filets : 56 px au moins, 12 px au-dessus et dessous. */
export const rowClass = "min-h-14 border-b border-line py-3";

/** La ligne grise sous un nom (« .t-k ») : 14 px. */
export const captionClass = "block text-[0.875rem] text-ink-soft";

/**
 * État vide (maquette UIUX/appli-charte, « .empty », cadre « Commandes, rien encore ») : le pictogramme dans un carré
 * gris de 44 px, le titre de partie, une phrase grise de 40 caractères au plus, puis l'action ; centré, 64 px de marge en
 * haut et en bas.
 */
export function EmptyBlock({
  icon,
  title,
  children,
  action,
}: {
  icon: PictoName;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 px-6 py-16 text-center">
      <span
        aria-hidden="true"
        className="evoly-corner mb-3 grid size-11 place-items-center rounded-[var(--r-sm)] bg-surface-sunken text-ink"
      >
        <Picto name={icon} className="size-[1.375rem]" />
      </span>
      <p className={blockTitle}>{title}</p>
      {children ? (
        <p className="max-w-[40ch] text-pretty text-ink-soft">{children}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
