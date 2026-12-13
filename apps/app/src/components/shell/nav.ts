import type { Permission, PlanFeature } from "@evoly/core";

export interface NavItem {
  key:
    | "home"
    | "events"
    | "orders"
    | "resale"
    | "shop"
    | "marketing"
    | "finances"
    | "members"
    | "brand"
    | "billing"
    | "settings";
  href: string;
  /** Au moins une de ces permissions pour voir l'entrée. Vide : visible par tous les membres. */
  anyOf: Permission[];
  /** Fonctionnalité Pro : l'entrée reste visible, avec un badge Pro, si l'offre ne l'inclut pas. */
  feature?: PlanFeature;
  group: "pilot" | "grow" | "org";
  icon:
    | "home"
    | "calendar"
    | "receipt"
    | "repeat"
    | "bag"
    | "coins"
    | "send"
    | "palette"
    | "users"
    | "card"
    | "gear";
}

/** Navigation du tableau de bord (CDC 9.4). */
export const NAV: readonly NavItem[] = [
  { key: "home", href: "", anyOf: [], group: "pilot", icon: "home" },
  {
    key: "events",
    href: "/events",
    anyOf: ["EVENTS_CREATE", "EVENTS_EDIT", "STATS_VIEW", "CHECKIN_MANAGE"],
    group: "pilot",
    icon: "calendar",
  },
  {
    key: "orders",
    href: "/orders",
    anyOf: ["ORDERS_VIEW"],
    group: "pilot",
    icon: "receipt",
  },
  {
    key: "resale",
    href: "/resale",
    anyOf: ["RESALE_MANAGE", "ORDERS_VIEW"],
    group: "pilot",
    icon: "repeat",
  },
  {
    key: "shop",
    href: "/shop",
    anyOf: ["SHOP_MANAGE", "ORDERS_VIEW"], // catalogue, ou commandes de la boutique (billetterie)
    feature: "SHOP",
    group: "pilot",
    icon: "bag",
  },
  {
    key: "finances",
    href: "/finances",
    anyOf: ["FINANCE_VIEW"],
    group: "pilot",
    icon: "coins",
  },
  {
    key: "marketing",
    href: "/marketing",
    anyOf: ["MARKETING_MANAGE"],
    feature: "EMAIL_MARKETING",
    group: "grow",
    icon: "send",
  },
  {
    key: "brand",
    href: "/brand",
    anyOf: ["BRAND_EDIT", "DOMAINS_MANAGE", "ORG_SETTINGS_EDIT"], // page de l'organisation et adresse : toutes les offres
    group: "org",
    icon: "palette",
  },
  {
    key: "members",
    href: "/members",
    anyOf: ["MEMBERS_MANAGE", "ROLES_MANAGE"],
    feature: "TEAM_MEMBERS",
    group: "org",
    icon: "users",
  },
  // page Abonnement (section 9.21) : retirée de la navigation depuis la formule unique (docs/FRAIS_DE_SERVICE.md) ;
  // elle reste ouverte à son adresse pour les anciennes factures et le programme des lieux partenaires
  {
    key: "settings",
    href: "/settings",
    anyOf: ["ORG_SETTINGS_EDIT", "PAYMENTS_MANAGE"],
    group: "org",
    icon: "gear",
  },
];
