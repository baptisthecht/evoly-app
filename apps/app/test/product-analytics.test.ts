import { acquisitionFromVisit } from "@evoly/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { EVOLY_POSTHOG_KEY } from "@/lib/posthog";
import { reserveOrder, submitBuyer } from "@/server/checkout";
import { findOrgContext } from "@/server/context";
import {
  createEvent,
  duplicateEvent,
  publishEvent,
  updateEventSettings,
} from "@/server/events";
import { createOrganization } from "@/server/onboarding";
import {
  captureFunnelEvent,
  organizationCreator,
  productAnalyticsEnabled,
} from "@/server/productAnalytics";

// RG-RGPD-05 : étapes du parcours d'un organisateur envoyées par le serveur à PostHog (docs/TRACKING.md)
const rid = () => Math.random().toString(36).slice(2, 10);
const KEY = "phc_essai";
const INGEST = "https://eu.i.posthog.com/i/v0/e/";
let fetchMock: ReturnType<typeof vi.fn>;
/** Événements partis vers PostHog (les autres appels réseau sont ignorés). */
const sent = () =>
  fetchMock.mock.calls
    .filter(([url]) => url === INGEST)
    .map(
      ([, init]) =>
        JSON.parse((init as RequestInit).body as string) as {
          api_key: string;
          event: string;
          distinct_id: string;
          properties: Record<string, unknown>;
          timestamp: string;
        },
    );
const steps = () => sent().map((e) => e.event);
/** Les étapes attendues sont parties : chacune relit d'abord son compte (RG-RGPD-07). */
const allSent = (n: number) => vi.waitFor(() => expect(sent()).toHaveLength(n));

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const essentials = {
  title: "Gala de printemps",
  startsAtLocal: "2027-04-17T20:00",
  endsAtLocal: "2027-04-18T02:00",
  timezone: "Europe/Brussels",
  locationType: "PHYSICAL" as const,
  locationName: "Salle des fêtes",
  city: "Mouscron",
  country: "BE",
};
const settings = {
  ...essentials,
  maxTicketsPerOrder: 10,
  visibility: "PUBLIC" as const,
  refundPolicy: "ON_REQUEST" as const,
  resaleEnabled: false,
  resaleCutoffMinutes: 120,
  showResaleSection: false,
};

describe("étapes du parcours envoyées par le serveur (RG-RGPD-05)", () => {
  it("sans clé (local, CI) : rien n'est envoyé ni calculé", async () => {
    expect(productAnalyticsEnabled()).toBe(false);
    captureFunnelEvent("sign_up", "u1", { method: "email" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await organizationCreator("inconnue")).toBeNull();
  });

  it("la clé d'Evoly donnée à un essai : rien ne part, elle ne sert que sur evoly.me", () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", EVOLY_POSTHOG_KEY);
    expect(productAnalyticsEnabled()).toBe(false);
    captureFunnelEvent("sign_up", "u1", { method: "email" });
    expect(fetchMock).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.evoly.me");
    expect(productAnalyticsEnabled()).toBe(true);
  });

  it("avec clé : envoyé à la région UE, au nom du compte (jamais son adresse) ; sans compte, rien", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", KEY);
    captureFunnelEvent("sign_up", null);
    captureFunnelEvent("sign_up", "u1", { method: "email" });
    await allSent(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(INGEST);
    expect(init.method).toBe("POST");
    expect(sent()[0]).toMatchObject({
      api_key: KEY,
      event: "sign_up",
      distinct_id: "u1",
      properties: { method: "email" },
    });
    expect(Date.parse(sent()[0]!.timestamp)).not.toBeNaN();
  });

  it("panne de PostHog ou réponse en erreur : signalée dans les journaux, rien ne casse", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", KEY);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error("réseau coupé"));
    fetchMock.mockResolvedValueOnce(new Response("", { status: 503 }));
    captureFunnelEvent("email_verified", "u1");
    captureFunnelEvent("email_verified", "u1");
    await vi.waitFor(() => expect(err).toHaveBeenCalledTimes(2));
    expect(err).toHaveBeenCalledWith("PostHog", "email_verified", 503);
  });

  it("inscription par e-mail, Google ou Apple, et adresse vérifiée (Better Auth)", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", KEY);
    const hooks = auth.options.databaseHooks!.user!.create!;
    await hooks.after!(
      { id: "g1", emailVerified: true } as never,
      { path: "/callback/google" } as never,
    );
    await hooks.after!(
      { id: "e1", emailVerified: false } as never,
      {
        path: "/sign-up/email",
      } as never,
    );
    await auth.options.emailVerification!.afterEmailVerification!({
      id: "e1",
    } as never);
    await allSent(4);
    expect(
      sent()
        .map((e) => [e.distinct_id, e.event, e.properties.method].join())
        .sort(),
    ).toEqual([
      "e1,email_verified,email",
      "e1,sign_up,email",
      "g1,email_verified,google", // adresse déjà vérifiée par Google
      "g1,sign_up,google",
    ]);
  });

  it("compte de test ou de l'équipe Evoly : aucune étape, même plus tard par un webhook ; l'étiquette enlevée, la suite part (RG-RGPD-07)", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", KEY);
    const account = (
      data: { isTest?: boolean; platformRole?: "ADMIN" | "SUPPORT" } = {},
    ) =>
      db.user.create({
        data: {
          name: "Camille",
          email: `essai.${rid()}@exemple.be`,
          emailVerified: true,
          ...data,
        },
      });
    const real = await account();
    const test = await account({ isTest: true });
    const team = [
      await account({ platformRole: "SUPPORT" }),
      await account({ platformRole: "ADMIN" }),
    ];
    const org = await createOrganization(test.id, {
      name: "Cercle d'essai",
      subdomain: `essai-${rid()}`,
      country: "BE",
      type: "ASSOCIATION",
    } as never);
    for (const u of [test, ...team]) captureFunnelEvent("sign_up", u.id);
    captureFunnelEvent("payments_ready", await organizationCreator(org.id));
    captureFunnelEvent("sign_up", real.id);
    await allSent(1);
    // le temps qu'une étape de trop parte aussi
    await new Promise((r) => setTimeout(r, 200));
    expect(sent().map((e) => e.distinct_id)).toEqual([real.id]);
    await db.user.update({ where: { id: test.id }, data: { isTest: false } });
    captureFunnelEvent("payments_ready", await organizationCreator(org.id));
    await allSent(2);
    expect(sent()[1]).toMatchObject({
      event: "payments_ready",
      distinct_id: test.id,
    });
  });

  it("organisation créée (avec sa source), événement créé, première publication, premier billet vendu une seule fois", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", KEY);
    const id = rid();
    const owner = await db.user.create({
      data: {
        name: "Camille",
        email: `funnel.${id}@exemple.be`,
        emailVerified: true,
      },
    });
    const org = await createOrganization(
      owner.id,
      {
        name: "Cercle",
        subdomain: `cercle-${id}`,
        country: "BE",
        type: "ASSOCIATION",
      } as never,
      acquisitionFromVisit({
        url: "https://evoly.me/?utm_source=google&utm_medium=cpc&utm_campaign=cercles",
        referrer: "",
        baseDomain: "evoly.me",
        adsAllowed: false,
      }),
    );
    expect(await organizationCreator(org.id)).toBe(owner.id);
    const ctx = {
      ...(await findOrgContext(owner.id, org.slug))!,
      user: { id: owner.id, name: owner.name ?? "", email: owner.email },
    };
    const first = await createEvent(ctx, essentials, {
      name: "Entrée",
      price: "0",
      quantity: 100,
    });
    await updateEventSettings(ctx, first.id, settings);
    await publishEvent(ctx, first.id);
    const second = await createEvent(
      ctx,
      { ...essentials, title: "Gala d'été" },
      { name: "Entrée", price: "0", quantity: 100 },
    );
    await updateEventSettings(ctx, second.id, {
      ...settings,
      title: "Gala d'été",
    });
    await publishEvent(ctx, second.id);
    const copy = await duplicateEvent(ctx, first.id);
    const ticketTypeId = (
      await db.ticketType.findFirstOrThrow({ where: { eventId: first.id } })
    ).id;
    for (const n of [1, 2]) {
      const r = await reserveOrder({
        eventId: first.id,
        lines: [{ ticketTypeId, quantity: 1 }],
        locale: "fr",
      });
      await submitBuyer(r.token, {
        firstName: "Daan",
        lastName: "Peeters",
        email: `acheteur${n}.${id}@exemple.be`,
        marketingOptIn: false,
      });
    }
    await allSent(7);
    const mine = sent()
      .filter((e) => e.distinct_id === owner.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    expect(mine.map((e) => e.event)).toEqual([
      "organization_created",
      "event_created",
      "event_published",
      "event_created",
      "event_published",
      "event_created", // la copie d'un événement en est un de plus
      "first_ticket_sold",
    ]);
    expect(mine[0]!.properties).toMatchObject({
      organization_id: org.id,
      organization_slug: org.slug,
      country: "BE",
      type: "ASSOCIATION",
      source: "google",
      medium: "cpc",
      campaign: "cercles",
    });
    expect(mine[1]!.properties).toEqual({
      organization_id: org.id,
      event_id: first.id,
      paid: false,
    });
    expect(
      mine
        .filter((e) => e.event === "event_published")
        .map((e) => e.properties.first),
    ).toEqual([true, false]);
    expect(mine[5]!.properties).toEqual({
      organization_id: org.id,
      event_id: copy.id,
      paid: false,
    });
    expect(mine[6]!.properties).toMatchObject({
      organization_id: org.id,
      event_id: first.id,
      amount_minor: 0,
    });
    // jamais une donnée d'acheteur : ni nom, ni adresse
    expect(JSON.stringify(sent())).not.toMatch(/Peeters|acheteur/);
    expect(steps()).not.toContain("sign_up");
  });
});
