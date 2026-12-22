import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthSwitch } from "../AuthSwitch";
import { SocialButtons } from "../SocialButtons";
import { SocialError } from "../SocialError";
import { redirectIfSignedIn } from "../redirectIfSignedIn";
import { CodeSignIn, CodeSignInLink } from "./CodeSignIn";
import { LoginForm } from "./LoginForm";
import { PasskeySignIn } from "./PasskeySignIn";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("loginTitle") };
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
  await redirectIfSignedIn();
  const t = await getTranslations("auth");
  const { reset } = await searchParams;
  return (
    <div className="grid gap-8">
      <header className="grid gap-3">
        <h1 className="page-title">{t("loginTitle")}</h1>
        <p className="text-ink-muted">{t("loginIntro")}</p>
      </header>
      {reset ? (
        <p
          role="status"
          className="rounded-md bg-success-soft px-4 py-3 text-sm text-success"
        >
          {t("resetDone")}
        </p>
      ) : null}
      <SocialError error={(await searchParams).error} />
      {/* US-AUTH-08, RG-AUTH-12 : la clé d'accès dans le champ de l'adresse, le code par e-mail sous le bouton */}
      <PasskeySignIn next={next} />
      <CodeSignIn next={next}>
        <LoginForm>
          <CodeSignInLink />
        </LoginForm>
        <SocialButtons next={next} />
      </CodeSignIn>
      <AuthSwitch to="register" />
    </div>
  );
}
