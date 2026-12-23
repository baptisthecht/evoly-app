import { getTranslations } from "next-intl/server";
import { CadreSimple } from "../connexion/CadreSimple";
import { ButtonLink } from "../ui/Button";

/** RG-DOM-05 : domaine inconnu, en erreur ou désactivé : page Evoly, avec un lien vers l'adresse par défaut de l'organisation. */
export async function DisabledSite({ fallback }: { fallback: string | null }) {
  const t = await getTranslations("public");
  return (
    <CadreSimple>
      <div className="grid gap-8">
        <header className="grid gap-2">
          <h1 className="page-title">{t("siteDisabledTitle")}</h1>
          <p className="text-ink-muted">{t("siteDisabledBody")}</p>
        </header>
        {fallback ? (
          <ButtonLink href={fallback} size="lg" className="w-full">
            {t("siteDisabledLink")}
          </ButtonLink>
        ) : null}
      </div>
    </CadreSimple>
  );
}
