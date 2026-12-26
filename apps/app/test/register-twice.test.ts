import { describe, expect, it, vi } from "vitest";

// US-AUTH-01 : la même adresse envoyée deux fois au même instant (double envoi, deux appareils). Les deux envois
// cherchent le compte avant qu'il n'existe ; la base n'en laisse créer qu'un, et l'autre reçoit une réponse claire au
// lieu d'une page d'erreur.
const jar = vi.hoisted(() => new Map<string, string>());
const ip = `10.40.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) =>
      jar.has(k) ? { name: k, value: jar.get(k)! } : undefined,
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    has: (k: string) => jar.has(k),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
  headers: async () =>
    new Headers({ "x-forwarded-for": ip, "accept-language": "fr-BE" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const { db } = await import("@/lib/db");
const { quickStartAction, registerAction } =
  await import("@/app/(auth)/actions");

/** La réponse d'un envoi : l'état du formulaire, ou l'adresse où la page suivante attend. */
const send = async (
  action: typeof registerAction,
  fields: Record<string, string>,
) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  try {
    return await action(null, form);
  } catch (e) {
    const to = /^REDIRECT (.+)$/.exec((e as Error).message)?.[1];
    if (!to) throw e;
    return to;
  }
};

describe("deux inscriptions au même instant avec la même adresse (US-AUTH-01)", () => {
  it.each([
    ["le formulaire d'inscription", registerAction, {}],
    [
      "la création rapide",
      quickStartAction,
      {
        orgName: "Cercle des étudiants",
        type: "ASSOCIATION",
        title: "Bal de printemps",
        startsAtLocal: "2027-03-20T20:00",
        locationName: "Salle des fêtes",
        city: "Dinant",
        country: "BE",
        price: "5",
        terms: "on",
      },
    ],
  ] as const)(
    "%s : un seul compte, et l'autre envoi apprend que l'adresse est prise",
    async (_, action, fields) => {
      const email = `double.${Date.now()}@exemple.be`;
      const body = {
        name: "Camille Dupont",
        email,
        password: crypto.randomUUID(),
        ...fields,
      };
      const answers = await Promise.all([
        send(action, body),
        send(action, body),
      ]);
      expect(answers).toContainEqual({ ok: false, error: "EMAIL_TAKEN" });
      expect(
        answers.filter(
          (a) => typeof a === "string" && a.startsWith("/verify-email?email="),
        ),
      ).toHaveLength(1);
      expect(await db.user.count({ where: { email } })).toBe(1);
    },
  );
});
