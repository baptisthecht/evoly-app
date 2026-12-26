import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { CheckIcon } from "./icons";

export interface CheckItem {
  key: string;
  done: boolean;
  label: ReactNode;
  link?: {
    href: string;
    label: ReactNode;
    /** Une page publique : dans un nouvel onglet. */
    external?: boolean;
    /** Au téléphone seulement : sur ordinateur, l'en-tête a déjà ce lien. */
    phoneOnly?: boolean;
  } | null;
}

/**
 * Liste de contrôle (nouvelle charte, « Avant de publier ») : une coche verte pour ce qui est fait, un cercle vide pour
 * ce qui reste, et à droite le lien souligné qui y mène.
 */
export function CheckList({ items }: { items: CheckItem[] }) {
  return (
    <ul role="list">
      {items.map((c) => (
        <li
          key={c.key}
          className="flex items-center gap-2.5 border-b border-line py-[9px]"
        >
          {c.done ? (
            <CheckIcon
              className="size-4 shrink-0 text-success"
              strokeWidth={2.2}
              strokeLinecap="butt"
              strokeLinejoin="miter"
            />
          ) : (
            <span
              aria-hidden="true"
              className="size-4 shrink-0 rounded-full border-[1.5px] border-check-line"
            />
          )}
          <span className={cn("min-w-0 flex-1", c.done && "text-ink-muted")}>
            {c.label}
          </span>
          {c.link ? (
            <Link
              href={c.link.href}
              {...(c.link.external
                ? { target: "_blank", rel: "noreferrer" }
                : {})}
              className={cn(
                "shrink-0 text-[0.875rem] leading-[1.45] font-medium text-ink underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] duration-[var(--motion-base)] hover:decoration-ink",
                c.link.phoneOnly && "lg:hidden",
              )}
            >
              {c.link.label}
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
