import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { CadreSimple } from "@/components/connexion/CadreSimple";
import { siteUrl } from "@/components/connexion/liens";
import { PublicShell } from "@/components/public/PublicShell";
import { ButtonLink } from "@/components/ui/Button";
import { canonicalOrgUrl } from "@/server/canonical";
import { getPublicOrganization, resolveSite } from "@/server/publicEvents";

/**
 * Une adresse qui n'existe pas (RG-UI-03), toujours en 404 : sur le site d'un organisateur (un événement retiré, un lien
 * de billets mal recopié), sa page, avec ses événements et « Retrouver mes billets » ; ailleurs, une petite page d'Evoly.
 */
export default async function NotFound() {
  const t = await getTranslations("notFoundPage");
  const sub = (await headers()).get("x-evoly-site");
  const org = sub ? await getPublicOrganization(sub) : null;
  if (sub && org) {
    // un événement à sa propre adresse n'a que sa page : ses voisins sont sur celle de l'organisation
    const events =
      (await resolveSite(sub))?.kind === "EVENT"
        ? await canonicalOrgUrl(org)
        : "/";
    return (
      <PublicShell org={org} homeHref="/">
        <div className="mx-auto grid max-w-[30rem] gap-8 px-5 pt-10 pb-16">
          <header className="grid gap-2">
            <h1 className="pub-screen">{t("title")}</h1>
            <p className="text-ink-muted">{t("siteBody")}</p>
          </header>
          <div className="grid gap-3">
            <ButtonLink href={events} size="lg" className="w-full">
              {t("siteHome")}
            </ButtonLink>
            <ButtonLink
              href="/billets"
              size="lg"
              variant="secondary"
              className="w-full"
            >
              {t("tickets")}
            </ButtonLink>
          </div>
        </div>
      </PublicShell>
    );
  }
  return (
    <CadreSimple>
      <div className="grid gap-8">
        <header className="grid gap-2">
          <h1 className="page-title">{t("title")}</h1>
          <p className="text-ink-muted">{t("body")}</p>
        </header>
        {/* une billetterie inconnue n'a pas d'accueil : celui d'Evoly */}
        <ButtonLink href={sub ? siteUrl() : "/"} size="lg" className="w-full">
          {t("home")}
        </ButtonLink>
      </div>
    </CadreSimple>
  );
}
