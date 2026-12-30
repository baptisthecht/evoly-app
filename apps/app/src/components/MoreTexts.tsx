"use client";

import {
  NextIntlClientProvider,
  useLocale,
  useMessages,
  type AbstractIntlMessages,
} from "next-intl";
import { type ReactNode, useMemo } from "react";

/** Ajoute des textes à ceux que la page a déjà : ceux de l'espace ne partent ni avec la connexion ni avec l'inscription. */
export function MoreTexts({
  texts,
  children,
}: {
  texts: AbstractIntlMessages;
  children: ReactNode;
}) {
  const locale = useLocale();
  const known = useMessages();
  const messages = useMemo(() => ({ ...known, ...texts }), [known, texts]);
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}
