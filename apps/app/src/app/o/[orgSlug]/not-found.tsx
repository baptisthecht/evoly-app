import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";

/** Une page inconnue de l'espace (commande supprimée, événement d'une autre organisation) : la navigation reste là. */
export default async function NotFound() {
  const t = await getTranslations("notFoundPage");
  return (
    <div className="grid justify-items-start gap-6 py-6">
      <header className="grid gap-2">
        <h1 className="page-title">{t("title")}</h1>
        <p className="text-ink-muted">{t("body")}</p>
      </header>
      <ButtonLink href="/">{t("home")}</ButtonLink>
    </div>
  );
}
