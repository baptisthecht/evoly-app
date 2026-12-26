import { can, hasFeature, PERMISSIONS, vatRateInput } from "@evoly/core";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { requireOrgContext } from "@/server/context";
import { onlyDrafts } from "@/server/home";
import { teamOverview } from "@/server/team";
import { countOrders } from "@/server/ordersAdmin";
import { InviteDialog } from "@/app/o/[orgSlug]/members/MembersTable";
import { RoleEditor } from "@/app/o/[orgSlug]/members/TeamClient";
import { BlockBuyerDialog } from "@/app/o/[orgSlug]/orders/BlockedBuyers";
import { NewProductDialog } from "@/app/o/[orgSlug]/shop/ProductsTable";
import { currencySymbol } from "@/app/o/[orgSlug]/shop/money";
import { defaultVatRateBps } from "@/server/shop";

import {
  EVENT_TABS,
  eventTabHref,
  groupEvents,
} from "@/components/events/eventGroups";
import { orgEvents } from "@/components/events/orgEvents";
import { PageHeader } from "./PageHeader";
import { DownloadIcon, PlusIcon } from "@/components/ui/icons";

/** En-tête de chaque section de l'organisation : une seule configuration, le même rendu partout. */
export async function SectionHeader({
  orgSlug,
  section,
  query = {},
}: {
  orgSlug: string;
  section: string;
  /** Paramètres de l'adresse utiles à la bande (période des finances, onglet de l'équipe). */
  query?: { period?: string; event?: string; tab?: string };
}) {
  const ctx = await requireOrgContext(orgSlug);
  const nav = await getTranslations("nav");
  const s = await getTranslations("sections");
  const base = `/o/${ctx.organization.slug}`;
  const tabs = (list: Array<[string, string, string?]>) =>
    list.map(([label, href, match]) => ({ label, href, match }));
  switch (section) {
    case "": {
      // refonte A3 (maquettes UIUX/) : « Créer un événement » à portée de main depuis l'accueil
      const td = await getTranslations("dashboard");
      const canCreate = can(ctx.membership, "EVENTS_CREATE") && !ctx.readOnly;
      return (
        <PageHeader
          title={nav("home")}
          actions={
            canCreate ? (
              // au téléphone (maquette) : un carré de 42 px avec le seul « + », le libellé reste pour les lecteurs d'écran ;
              // en secondaire quand l'accueil commence par un brouillon à publier (RG-EVT-13)
              <ButtonLink
                href={`${base}/events/new`}
                variant={
                  (await onlyDrafts(ctx.organization.id))
                    ? "secondary"
                    : "primary"
                }
                className="max-sm:size-[var(--h-m)] max-sm:rounded-[0.9375rem] max-sm:px-0"
              >
                <PlusIcon data-keep="" />
                <span className="max-sm:sr-only">{td("createEvent")}</span>
              </ButtonLink>
            ) : null
          }
        />
      );
    }
    case "events": {
      const td = await getTranslations("dashboard");
      const te = await getTranslations("events");
      const canCreate = can(ctx.membership, "EVENTS_CREATE") && !ctx.readOnly;
      // maquette « Événements » : les quatre onglets dans l'en-tête, chacun avec son nombre (sans la recherche)
      const groups = groupEvents(await orgEvents(ctx.organization.id));
      return (
        <PageHeader
          title={nav("events")}
          tabsLabel={te("tabsLabel")}
          tabs={EVENT_TABS.map((k) => ({
            label: te(`group_${k}`),
            href: eventTabHref(base, k),
            count: groups[k].length || undefined,
          }))}
          actions={
            canCreate ? (
              // au téléphone (maquette) : un carré de 42 px avec le seul « + », le libellé reste pour les lecteurs d'écran
              <ButtonLink
                href={`${base}/events/new`}
                className="max-sm:size-[var(--h-m)] max-sm:rounded-[0.9375rem] max-sm:px-0"
              >
                <PlusIcon data-keep="" />
                <span className="max-sm:sr-only">{td("createEvent")}</span>
              </ButtonLink>
            ) : null
          }
        />
      );
    }
    case "events-new":
      return (
        <PageHeader title={(await getTranslations("events"))("newEvent")} />
      );
    case "orders": {
      // refonte A3 (maquette Commandes) : « Exporter » dans la bande du titre ; onglet « Personnes bloquées » pour qui
      // gère les commandes, avec « Bloquer une personne ». Nouvelle charte : sous le titre, le nombre de commandes de la
      // liste, tous événements confondus (« 362 commandes, tous événements confondus ») ; rien sans commande (la liste
      // montre alors son état vide)
      const to = await getTranslations("ordersAdmin");
      const manage = can(ctx.membership, "ORDERS_MANAGE");
      const onBlocked = manage && query.tab === "blocked";
      const count = onBlocked ? null : await countOrders(ctx);
      return (
        <PageHeader
          title={nav("orders")}
          meta={
            count ? (
              <p className="mt-1.5 text-[0.875rem] text-ink-soft">
                {to("headerCount", { count })}
              </p>
            ) : undefined
          }
          tabsLabel={manage ? s("tabs") : undefined}
          tabs={
            manage
              ? tabs([
                  [s("tab_orders"), `${base}/orders`],
                  [s("tab_blocked"), `${base}/orders?tab=blocked`],
                ])
              : undefined
          }
          actions={
            onBlocked ? (
              ctx.readOnly ? null : (
                <BlockBuyerDialog orgSlug={ctx.organization.slug} />
              )
            ) : can(ctx.membership, "FINANCE_VIEW") ? (
              <ButtonLink
                href={`${base}/finances/export/orders?period=ALL`}
                variant="secondary"
                prefetch={false}
              >
                <DownloadIcon />
                {to("export")}
              </ButtonLink>
            ) : null
          }
        />
      );
    }
    case "finances":
      // maquette « Finances » : le titre seul ; l'événement, la période et « Exporter les commandes » ouvrent la page
      return <PageHeader title={nav("finances")} />;
    case "resale":
      return <PageHeader title={nav(section)} />;
    case "shop": {
      // boutique (lot 3, Pro) : Produits, Commandes, Retrait et livraison selon les droits ; « Nouveau produit » sur
      // l'onglet Produits, « Scanner un retrait » sur l'onglet Commandes
      const shop = hasFeature(ctx.features, "SHOP");
      const catalog = can(ctx.membership, "SHOP_MANAGE");
      const orders = can(ctx.membership, "ORDERS_VIEW");
      const manage = shop && catalog && !ctx.readOnly;
      const onOrders = query.tab === "orders" || !catalog;
      const list = [
        ...(catalog
          ? [[s("tab_products"), `${base}/shop`] as [string, string]]
          : []),
        ...(orders
          ? [
              [
                s("tab_shopOrders"),
                `${base}/shop?tab=orders`,
                `${base}/shop/orders`,
              ] as [string, string, string],
            ]
          : []),
        ...(catalog
          ? [
              [s("tab_delivery"), `${base}/shop?tab=delivery`] as [
                string,
                string,
              ],
            ]
          : []),
      ];
      const tso = await getTranslations("shopOrders");
      return (
        <PageHeader
          title={nav("shop")}
          tabsLabel={shop ? s("tabs") : undefined}
          tabs={shop && list.length > 1 ? tabs(list) : undefined}
          actions={
            shop &&
            onOrders &&
            (can(ctx.membership, "ORDERS_MANAGE") ||
              can(ctx.membership, "CHECKIN_SCAN")) ? (
              <ButtonLink href={`${base}/shop/pickup`} variant="secondary">
                {tso("scanPickup")}
              </ButtonLink>
            ) : manage && query.tab !== "delivery" ? (
              <NewProductDialog
                orgSlug={ctx.organization.slug}
                symbol={currencySymbol(ctx.organization.currency)}
                defaultVat={vatRateInput(
                  defaultVatRateBps(ctx.organization.country),
                )}
              />
            ) : null
          }
        />
      );
    }
    case "billing":
      return (
        <PageHeader
          title={nav("billing")}
          tabsLabel={s("tabs")}
          tabs={tabs([
            [s("tab_offer"), `${base}/billing`],
            [s("tab_venue"), `${base}/billing?tab=venue`],
          ])}
        />
      );
    case "marketing": {
      const tc = await getTranslations("campaigns");
      const canNew =
        hasFeature(ctx.features, "EMAIL_MARKETING") &&
        can(ctx.membership, "MARKETING_MANAGE");
      // nouvelle charte (maquette « Marketing ») : le titre « Marketing », comme dans la barre latérale ; « Modèles » et
      // « Nouvelle campagne »
      return (
        <PageHeader
          title={nav("marketing")}
          tabsLabel={s("tabs")}
          tabs={tabs([
            [s("tab_contacts"), `${base}/marketing`],
            [
              s("tab_campaigns"),
              `${base}/marketing?tab=campaigns`,
              `${base}/marketing/campaigns`,
            ],
            [s("tab_automations"), `${base}/marketing?tab=automations`],
          ])}
          actions={
            canNew ? (
              <>
                <ButtonLink
                  href={`${base}/marketing/campaigns/new#modeles`}
                  variant="secondary"
                >
                  {tc("templates")}
                </ButtonLink>
                <ButtonLink href={`${base}/marketing/campaigns/new`}>
                  <PlusIcon />
                  {tc("new")}
                </ButtonLink>
              </>
            ) : null
          }
        />
      );
    }
    case "brand":
      // nouvelle charte (maquette « La marque ») : « Apparence », « Page de l'organisation », « E-mails », « Adresse et
      // domaines »
      return (
        <PageHeader
          title={nav("brand")}
          tabsLabel={s("tabs")}
          tabs={tabs([
            [nav("groupAppearance"), `${base}/brand`],
            [s("tab_orgPage"), `${base}/brand?tab=page`],
            [nav("emails"), `${base}/brand?tab=emails`],
            [s("tab_address"), `${base}/brand?tab=domains`],
          ])}
        />
      );
    case "members": {
      // refonte A3 (maquette Équipe) : « Inviter un membre » (onglet Membres) ou « Créer un rôle » (onglet Rôles)
      const tt = await getTranslations("team");
      const tr = await getTranslations("roles");
      const team = hasFeature(ctx.features, "TEAM_MEMBERS");
      const onRoles = query.tab === "roles";
      let action = null;
      if (
        !onRoles &&
        team &&
        can(ctx.membership, "MEMBERS_MANAGE") &&
        !ctx.readOnly
      ) {
        const { roles } = await teamOverview(ctx);
        action = (
          <InviteDialog
            orgSlug={ctx.organization.slug}
            roles={roles
              .filter((r) => r.assignable)
              .map((r) => ({
                id: r.id,
                label: r.systemKey ? tr(`${r.systemKey}.name`) : r.name,
              }))}
          />
        );
      }
      if (
        onRoles &&
        hasFeature(ctx.features, "CUSTOM_ROLES") &&
        can(ctx.membership, "ROLES_MANAGE") &&
        !ctx.readOnly
      )
        action = (
          <RoleEditor
            orgSlug={ctx.organization.slug}
            role={null}
            allowed={PERMISSIONS.filter((p) => can(ctx.membership, p))}
            trigger={
              <>
                <PlusIcon />
                {tt("createRole")}
              </>
            }
          />
        );
      return (
        <PageHeader
          title={nav("members")}
          tabsLabel={s("tabs")}
          tabs={tabs([
            [s("tab_members"), `${base}/members`],
            [s("tab_roles"), `${base}/members?tab=roles`],
          ])}
          actions={action}
        />
      );
    }
    case "settings":
      return (
        <PageHeader
          title={nav("settings")}
          tabsLabel={s("tabs")}
          tabs={tabs([
            [s("tab_general"), `${base}/settings`],
            [s("tab_payments"), `${base}/settings/payments`],
            [s("tab_advanced"), `${base}/settings?tab=advanced`],
          ])}
        />
      );
    case "notifications":
      return (
        <PageHeader
          title={s("tab_notifications")}
          tabsLabel={s("tabs")}
          tabs={tabs([
            [s("tab_notifications"), `${base}/notifications`],
            [s("tab_preferences"), `${base}/notifications/preferences`],
          ])}
        />
      );
    default:
      return null;
  }
}
