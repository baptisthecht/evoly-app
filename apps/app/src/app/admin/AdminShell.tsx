import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Brand";
import { Avatar } from "@/components/ui/Avatar";
import type { Staff } from "@/server/platform";
import { InternalDevice } from "./InternalDevice";

/** Rubrique courante du back-office, marquée dans l'en-tête (aria-current). */
export type AdminSection =
  | "tableau"
  | "organisations"
  | "comptes"
  | "acquisition"
  | "prospection"
  | "frais";

const LINKS: {
  key: AdminSection | "base";
  href: string;
  label: string;
  /** Réservé aux administrateurs de la plateforme. */
  admin?: boolean;
}[] = [
  { key: "tableau", href: "/admin", label: "Tableau de bord" },
  {
    key: "organisations",
    href: "/admin/organisations",
    label: "Organisations",
  },
  { key: "comptes", href: "/admin/comptes", label: "Comptes" },
  { key: "acquisition", href: "/admin/acquisition", label: "Acquisition" },
  {
    key: "prospection",
    href: "/admin/prospection",
    label: "Prospection",
    admin: true,
  },
  {
    key: "frais",
    href: "/admin/frais",
    label: "Frais de service",
    admin: true,
  },
  // accès complet à la base (RG-ADM-01) : pgAdmin, derrière la session Evoly et la double authentification
  { key: "base", href: "/pgadmin/", label: "Base de données", admin: true },
];

const link =
  "inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-[0.625rem] px-3 text-sm font-medium text-ink-soft no-underline hover:text-ink aria-[current=page]:bg-surface-2 aria-[current=page]:font-semibold aria-[current=page]:text-ink";

/**
 * Cadre du back-office Evoly (maquette UIUX/appli-charte, « Le back-office ») : les mêmes composants que l'application,
 * sans barre latérale. En-tête avec le logo, les rubriques (celles des administrateurs seulement pour eux), les initiales
 * et le rôle ; puis le contenu de la page. Chaque page le pose elle-même : l'en-tête suit ainsi la session de la page
 * (après la double authentification, il apparaît sans recharger).
 */
export function AdminShell({
  staff,
  current,
  children,
}: {
  staff: Staff;
  current: AdminSection;
  children: ReactNode;
}) {
  const admin = staff.user.platformRole === "ADMIN";
  return (
    <div className="min-h-dvh overflow-x-hidden bg-surface text-ink">
      <InternalDevice />
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-6 shadow-[inset_0_-1px_0_var(--line)] lg:px-12">
        {/* le logo tout à l'encre, comme le cadre « Back-office » de la maquette (l'anneau suit la couleur du texte) */}
        <Logo className="w-20 shrink-0 [--logo-anneau:currentColor]" />
        <nav
          aria-label="Back-office"
          className="order-last -mx-5 flex basis-[calc(100%+2.5rem)] gap-1 overflow-x-auto px-5 [scrollbar-width:none] lg:order-none lg:mx-0 lg:basis-auto lg:flex-1 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {LINKS.filter((l) => admin || !l.admin).map((l) =>
            l.key === "base" ? (
              <a
                key={l.key}
                href={l.href}
                target="_blank"
                rel="noopener"
                className={link}
              >
                {l.label}
              </a>
            ) : (
              <Link
                key={l.key}
                href={l.href}
                aria-current={l.key === current ? "page" : undefined}
                className={link}
              >
                {l.label}
              </Link>
            ),
          )}
        </nav>
        <span className="ms-auto flex items-center gap-2 lg:ms-0">
          <Avatar name={staff.user.name} />
          <span className="text-sm">
            {staff.user.name} · {admin ? "Admin" : "Support"}
          </span>
        </span>
      </header>
      <main className="grid min-w-0 content-start gap-12 px-5 pt-8 pb-12 lg:px-12">
        {children}
      </main>
    </div>
  );
}
