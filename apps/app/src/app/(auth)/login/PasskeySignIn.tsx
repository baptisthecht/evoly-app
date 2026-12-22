"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { safeNext } from "@/lib/safeRedirect";

/**
 * RG-AUTH-11, RG-AUTH-12 : connexion par une clé d'accès sur la page de connexion de l'app. Le navigateur la propose
 * dans le champ de l'adresse (`autocomplete="email webauthn"`, médiation « conditionnelle ») : rien ne change pour qui
 * n'en a pas. Sans bibliothèque, comme le parcours de création : les options de l'app arrivent en JSON (base64url), le
 * navigateur veut des octets, et l'app reçoit la réponse en JSON. Une fois connecté, retour vers `next` (filtré) ; la
 * double authentification, si elle est activée, est demandée par la page suivante (par session, US-AUTH-06).
 */

const bytes = (s: string) =>
  Uint8Array.from(
    atob(
      s
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(Math.ceil(s.length / 4) * 4, "="),
    ),
    (c) => c.charCodeAt(0),
  );
const text64 = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

type RequestJson = {
  challenge: string;
  allowCredentials?: Array<{
    id: string;
    type: "public-key";
    transports?: AuthenticatorTransport[];
  }>;
} & Omit<PublicKeyCredentialRequestOptions, "challenge" | "allowCredentials">;

function requestOptions(o: RequestJson): PublicKeyCredentialRequestOptions {
  if ("parseRequestOptionsFromJSON" in PublicKeyCredential)
    return PublicKeyCredential.parseRequestOptionsFromJSON(
      o as PublicKeyCredentialRequestOptionsJSON,
    );
  return {
    ...o,
    challenge: bytes(o.challenge),
    allowCredentials: (o.allowCredentials ?? []).map((c) => ({
      ...c,
      id: bytes(c.id),
    })),
  };
}

function assertionJson(c: PublicKeyCredential): unknown {
  if ("toJSON" in c && typeof c.toJSON === "function") return c.toJSON();
  const r = c.response as AuthenticatorAssertionResponse;
  return {
    id: c.id,
    rawId: text64(c.rawId),
    type: c.type,
    authenticatorAttachment: c.authenticatorAttachment ?? undefined,
    clientExtensionResults: c.getClientExtensionResults(),
    response: {
      clientDataJSON: text64(r.clientDataJSON),
      authenticatorData: text64(r.authenticatorData),
      signature: text64(r.signature),
      ...(r.userHandle ? { userHandle: text64(r.userHandle) } : {}),
    },
  };
}

const RETRIES = 3; // nouvelle proposition après une clé refusée ou annulée, pas plus

export function PasskeySignIn({
  next,
}: {
  /** Page demandée avant la connexion (`?next=`). */
  next: string | null;
}) {
  const t = useTranslations("loginCode");
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => {
    const P = window.PublicKeyCredential;
    if (typeof P?.isConditionalMediationAvailable !== "function") return;
    const stop = new AbortController();
    const again = () => {
      if (!stop.signal.aborted && round < RETRIES) setRound(round + 1);
    };
    void (async () => {
      if (!(await P.isConditionalMediationAvailable())) return;
      const options = await fetch(
        "/api/auth/passkey/generate-authenticate-options",
        { signal: stop.signal },
      );
      if (!options.ok) return;
      let key: Credential | null = null;
      try {
        key = await navigator.credentials.get({
          mediation: "conditional",
          publicKey: requestOptions((await options.json()) as RequestJson),
          signal: stop.signal,
        });
      } catch {
        return again(); // clé annulée : le champ la propose de nouveau
      }
      if (!(key instanceof PublicKeyCredential) || stop.signal.aborted) return;
      const signedIn = await fetch("/api/auth/passkey/verify-authentication", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ response: assertionJson(key) }),
        signal: stop.signal,
      }).catch(() => null);
      if (stop.signal.aborted) return;
      if (!signedIn?.ok) {
        setFailed(true);
        return again();
      }
      location.assign(safeNext(next) ?? "/");
    })().catch(() => undefined);
    return () => stop.abort();
  }, [next, round]);
  if (!failed) return null;
  return (
    <p
      role="alert"
      className="rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      {t("passkeyFailed")}
    </p>
  );
}
