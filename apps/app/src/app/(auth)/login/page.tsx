import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  CorpsConnexion,
  HautConnexion,
} from "@/components/connexion/CadreConnexion";
import { LIEN } from "@/components/connexion/liens";
import { cn } from "@/components/ui/cn";
import { SocialButtons } from "../SocialButtons";
import { SocialError } from "../SocialError";
import { redirectIfSignedIn } from "../redirectIfSignedIn";
import { sharePreview } from "../sharePreview";
import { CodeSignIn, CodeSignInLink } from "./CodeSignIn";
import { LoginForm } from "./LoginForm";
import { PasskeySignIn } from "./PasskeySignIn";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return sharePreview(t("loginTitle"));
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    reset?: string;
    verified?: string;
    next?: string;
    error?: string;
  }>;
}) {
  const next =
    typeof (await searchParams).next === "string"
      ? ((await searchParams).next as string)
      : null;
  const { reset, verified } = await searchParams;
  // l'adresse confirmée peut être celle d'un autre compte que celui ouvert dans ce navigateur : on laisse le choisir
  if (!verified) await redirectIfSignedIn();
  const t = await getTranslations("auth");
  return (
    <>
      {/* maquette UIUX/appli-charte : au téléphone, le bandeau des billets, puis « Connexion » et le lien vers
          l'inscription sur une ligne ; sur un ordinateur, le titre et sa phrase, le lien en haut à droite */}
      <HautConnexion vers="register" bande />
      <CorpsConnexion className="max-lg:pt-6">
        <div className="grid gap-8">
          <header className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
              <h1 className="font-display text-[1.375rem] leading-[1.15] font-medium tracking-[-0.01em] text-balance lg:text-[1.75rem] lg:font-normal">
                {t("loginTitle")}
              </h1>
              <Link
                href="/register"
                className={cn(
                  LIEN,
                  "-my-0.5 inline-flex min-h-6 items-center text-sm lg:hidden",
                )}
              >
                {t("register")}
              </Link>
            </div>
            <p className="text-ink-muted max-lg:hidden">{t("loginIntro")}</p>
          </header>
          {/* mot de passe changé, ou adresse confirmée par un lien qui avait déjà servi (RG-AUTH-15) */}
          {reset || verified ? (
            <p
              role="status"
              className="rounded-md bg-success-soft px-4 py-3 text-sm text-success"
            >
              {t(reset ? "resetDone" : "verifiedLogin")}
            </p>
          ) : null}
          <SocialError error={(await searchParams).error} />
          {/* US-AUTH-08, RG-AUTH-12 : la clé d'accès dans le champ de l'adresse, le code par e-mail sous le bouton */}
          <PasskeySignIn next={next} />
          <CodeSignIn next={next}>
            <SocialButtons next={next} />
            <LoginForm>
              <CodeSignInLink />
            </LoginForm>
          </CodeSignIn>
        </div>
      </CorpsConnexion>
    </>
  );
}
