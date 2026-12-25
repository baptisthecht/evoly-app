import { describe, expect, it } from "vitest";
import { effectivePlan } from "@evoly/core";
import { db } from "@/lib/db";
import { reserveOrder } from "@/server/checkout";
import { findOrgContext } from "@/server/context";
import {
  assignPlan,
  decryptSecret,
  deleteOrganizationAsStaff,
  encryptSecret,
  extendTrial,
  featureEnabled,
  organizationSheet,
  platformDashboard,
  platformAccounts,
  platformOrganizations,
  reactivateOrganization,
  setFeatureFlag,
  setTestAccount,
  suspendOrganization,
  totpFor,
  type Staff,
} from "@/server/platform";

const rid = () => Math.random().toString(36).slice(2, 10);

async function setup(price = 2000) {
  const id = rid();
  const [owner, admin] = await Promise.all(
    ["own", "adm"].map((p) =>
      db.user.create({
        data: {
          name: `${p} ${id}`,
          email: `${p}.${id}@exemple.be`,
          emailVerified: true,
          ...(p === "adm"
            ? { platformRole: "ADMIN" as const, twoFactorEnabled: true }
            : {}),
        },
      }),
    ),
  );
  const org = await db.organization.create({
    data: {
      name: `Club ${id}`,
      slug: `club-${id}`,
      subdomain: `club-${id}`,
      country: "BE",
      currency: "EUR",
      timezone: "Europe/Brussels",
      locale: "fr",
    },
  });
  await db.organizationMember.create({
    data: {
      organizationId: org.id,
      userId: owner!.id,
      roleId: (
        await db.role.findFirstOrThrow({ where: { systemKey: "OWNER" } })
      ).id,
    },
  });
  const event = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `gala-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Gala ${id}`,
      currency: "EUR",
      timezone: "Europe/Brussels",
      startsAt: new Date(Date.now() + 5 * 86_400_000),
      status: "PUBLISHED",
      ticketTypes: {
        create: {
          name: "Entrée",
          priceMinor: price,
          currency: "EUR",
          quantity: 50,
        },
      },
    },
    include: { ticketTypes: true },
  });
  const st = {
    user: {
      id: admin!.id,
      email: admin!.email,
      name: admin!.name,
      platformRole: "ADMIN",
      twoFactorEnabled: true,
    },
    sessionId: "s",
    verified: true,
  } as unknown as Staff;
  return { id, org, owner: owner!, event, st };
}
const sub = (organizationId: string) =>
  db.subscription.findUnique({ where: { organizationId } });

describe("back-office Evoly (section 9.24)", () => {
  it("double authentification : secret chiffré, code TOTP vérifié", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const blob = encryptSecret(secret);
    expect(blob).not.toContain(secret);
    expect(decryptSecret(blob)).toBe(secret);
    const totp = totpFor(secret, "support@evoly.me");
    expect(totp.validate({ token: totp.generate(), window: 1 })).not.toBeNull();
    expect(totp.validate({ token: "000000", window: 0 }) === 0).toBe(false);
  });

  it("suspension : ventes refusées, membres en lecture seule, puis réactivation", async () => {
    const s = await setup();
    await suspendOrganization(s.st, s.org.id, "Soupçon de fraude au paiement");
    await expect(
      reserveOrder({
        eventId: s.event.id,
        lines: [{ ticketTypeId: s.event.ticketTypes[0]!.id, quantity: 1 }],
        locale: "fr",
      }),
    ).rejects.toThrow("SALES_SUSPENDED");
    const ctx = await findOrgContext(s.owner.id, s.org.slug);
    expect(ctx).toMatchObject({ readOnly: true, suspended: true });
    expect(
      await db.emailMessage.count({
        where: { organizationId: s.org.id, template: "platform.suspended" },
      }),
    ).toBe(1);
    expect(
      await db.auditLog.count({
        where: {
          organizationId: s.org.id,
          action: "platform.organization_suspended",
          actorType: "ADMIN",
        },
      }),
    ).toBe(1);
    await reactivateOrganization(s.st, s.org.id);
    await expect(
      reserveOrder({
        eventId: s.event.id,
        lines: [{ ticketTypeId: s.event.ticketTypes[0]!.id, quantity: 1 }],
        locale: "fr",
      }),
    ).resolves.toBeTruthy();
  });

  it("essai prolongé, offre attribuée jusqu'à une date, refus si l'abonnement est payé par Mollie", async () => {
    const s = await setup();
    await extendTrial(s.st, s.org.id, 10);
    const first = (await sub(s.org.id))!;
    expect(first).toMatchObject({ planId: "pro", status: "TRIALING" });
    await extendTrial(s.st, s.org.id, 5);
    expect(
      (await sub(s.org.id))!.trialEndsAt!.getTime() -
        first.trialEndsAt!.getTime(),
    ).toBe(5 * 86_400_000);
    const until = new Date(Date.now() + 20 * 86_400_000);
    await assignPlan(s.st, s.org.id, "pro", until);
    const assigned = (await sub(s.org.id))!;
    expect(effectivePlan(assigned, new Date())).toBe("pro");
    expect(effectivePlan(assigned, new Date(until.getTime() + 60_000))).toBe(
      "free",
    );
    await db.subscription.update({
      where: { organizationId: s.org.id },
      data: {
        status: "ACTIVE",
        billingProvider: "MOLLIE",
        mollieCustomerId: `cst_${s.id}`,
        mollieMandateId: `mdt_${s.id}`,
      },
    });
    await expect(assignPlan(s.st, s.org.id, "free", null)).rejects.toThrow(
      "PLAN_MANAGED_BY_MOLLIE",
    );
  });

  it("offre Partenaire attribuée par un administrateur, avec ou sans date de fin", async () => {
    const s = await setup();
    await assignPlan(s.st, s.org.id, "partner", null);
    expect(effectivePlan((await sub(s.org.id))!, new Date())).toBe("partner");
    const until = new Date(Date.now() + 30 * 86_400_000);
    await assignPlan(s.st, s.org.id, "partner", until);
    const assigned = (await sub(s.org.id))!;
    expect(effectivePlan(assigned, new Date())).toBe("partner");
    expect(effectivePlan(assigned, new Date(until.getTime() + 60_000))).toBe(
      "free",
    );
    await assignPlan(s.st, s.org.id, "free", null);
    expect(effectivePlan((await sub(s.org.id))!, new Date())).toBe("free");
  });

  it("fonctionnalités par organisation ou globales ; signal de risque ; consultation support en lecture seule", async () => {
    const s = await setup(20_000);
    const key = `essai_${s.id}`;
    await setFeatureFlag(s.st, key, null, true);
    expect(await featureEnabled(key, s.org.id)).toBe(true);
    await setFeatureFlag(s.st, key, s.org.id, false);
    expect(await featureEnabled(key, s.org.id)).toBe(false);
    expect((await organizationSheet(s.org.id))?.risks).toContain(
      "NEW_ORG_HIGH_PRICE",
    );
    // tableau de bord : l'organisation signalée, avec sa couleur pour sa marque
    await db.organizationBrand.create({
      data: { organizationId: s.org.id, primaryColor: "#1E6BFF" },
    });
    expect(
      (await platformDashboard()).risky.find((r) => r.id === s.org.id),
    ).toMatchObject({
      name: s.org.name,
      color: "#1E6BFF",
      risks: expect.arrayContaining(["NEW_ORG_HIGH_PRICE"]),
    });
    const view = await findOrgContext(s.st.user.id, s.org.slug, {
      supportView: true,
    });
    expect(view).toMatchObject({ readOnly: true, supportView: true });
    expect(await findOrgContext(s.st.user.id, s.org.slug)).toBeNull(); // hors consultation : pas membre, aucune action possible
  });

  it("nouveau modèle : frais de service payés par les acheteurs (TVA comprise) au lieu des commissions, Mollie relié parmi les organisations actives", async () => {
    const before = await platformDashboard();
    const paid = async (
      s: Awaited<ReturnType<typeof setup>>,
      serviceFeeMinor: number,
    ) =>
      db.order.create({
        data: {
          reference: `EVO-${rid()}`,
          organizationId: s.org.id,
          eventId: s.event.id,
          buyerEmail: `lea.${rid()}@exemple.be`,
          buyerFirstName: "Léa",
          buyerLastName: "Martin",
          currency: "EUR",
          subtotalMinor: 2000,
          totalMinor: 2000,
          serviceFeeMinor,
          applicationFeeMinor: 0,
          status: "PAID",
          paidAt: new Date(),
          feeSnapshot: {},
          accessTokenHash: rid(),
        },
      });
    const mollie = (organizationId: string, disconnectedAt: Date | null) =>
      db.mollieAccount.create({
        data: {
          organizationId,
          mollieOrganizationId: `org_${rid()}`,
          refreshToken: "jeton-chiffre",
          profileId: `pfl_${rid()}`,
          profileStatus: "verified",
          methods: ["bancontact"],
          onboardingStatus: "COMPLETED",
          canReceivePayments: true,
          disconnectedAt,
        },
      });
    const [linked, gone, none] = await Promise.all([setup(), setup(), setup()]);
    await mollie(linked.org.id, null);
    await mollie(gone.org.id, new Date()); // autorisation retirée : plus reliée
    await paid(linked, 109);
    await paid(linked, 149);
    await paid(gone, 0); // offre Partenaire : aucun frais de service
    await paid(none, 109);
    const after = await platformDashboard();
    expect(after).not.toHaveProperty("commissionMinor");
    expect(after).not.toHaveProperty("subscriptions");
    expect(after.serviceFeeMinor - before.serviceFeeMinor).toBe(367);
    expect(after.grossMinor - before.grossMinor).toBe(8000);
    expect(after.activeOrganizations - before.activeOrganizations).toBe(3);
    expect(after.mollieLinked - before.mollieLinked).toBe(1);
    expect((await organizationSheet(linked.org.id))?.sales).toEqual({
      orders: 2,
      grossMinor: 4000,
      serviceFeeMinor: 258,
    });
  });
});

describe("liste des organisations du back-office (section 9.24)", () => {
  it("les plus récentes d'abord, sans les supprimées ; couleur, offre Partenaire, Mollie relié, événements et ventes des 30 derniers jours", async () => {
    const a = await setup();
    const b = await setup();
    const gone = await setup();
    // b est la plus récente ; gone est supprimée
    await db.organization.update({
      where: { id: b.org.id },
      data: { createdAt: new Date(Date.now() + 60_000) },
    });
    await db.organization.update({
      where: { id: gone.org.id },
      data: { status: "DELETED", deletedAt: new Date() },
    });
    await db.organizationBrand.create({
      data: { organizationId: a.org.id, primaryColor: "#7A1F35" },
    });
    await db.mollieAccount.create({
      data: {
        organizationId: a.org.id,
        mollieOrganizationId: `org_${rid()}`,
        refreshToken: "jeton-chiffre",
        onboardingStatus: "COMPLETED",
      },
    });
    await assignPlan(a.st, a.org.id, "partner", null);
    const order = (paidAt: Date, totalMinor: number) =>
      db.order.create({
        data: {
          reference: `EVO-${rid()}`,
          organizationId: a.org.id,
          eventId: a.event.id,
          buyerEmail: `lea.${rid()}@exemple.be`,
          buyerFirstName: "Léa",
          buyerLastName: "Martin",
          currency: "EUR",
          subtotalMinor: totalMinor,
          totalMinor,
          serviceFeeMinor: 0,
          applicationFeeMinor: 0,
          status: "PAID",
          paidAt,
          feeSnapshot: {},
          accessTokenHash: rid(),
        },
      });
    await order(new Date(), 2000);
    await order(new Date(Date.now() - 40 * 86_400_000), 5000); // hors des 30 jours
    const list = await platformOrganizations();
    const ids = list.map((r) => r.id);
    expect(ids).not.toContain(gone.org.id);
    expect(ids.indexOf(b.org.id)).toBeLessThan(ids.indexOf(a.org.id));
    expect(list.find((r) => r.id === a.org.id)).toMatchObject({
      name: a.org.name,
      slug: a.org.slug,
      status: "ACTIVE",
      color: "#7A1F35",
      partner: true,
      mollieLinked: true,
      events: 1,
      sales30Minor: 2000,
    });
    expect(list.find((r) => r.id === b.org.id)).toMatchObject({
      color: null,
      partner: false,
      mollieLinked: false,
      events: 1,
      sales30Minor: 0,
    });
  });
});

describe("suppression d'une organisation depuis le back-office (RG-ADM-03, RG-ORG-06, RG-RGPD-02)", () => {
  it("nom exigé ; organisation effacée et tracée ; comptes gardés si on ne le demande pas", async () => {
    const s = await setup();
    const st = s.st;
    await expect(
      deleteOrganizationAsStaff(st, s.org.id, "autre nom"),
    ).rejects.toThrow("DELETE_CONFIRMATION_MISMATCH");
    expect(
      await deleteOrganizationAsStaff(st, s.org.id, ` ${s.org.name} `),
    ).toEqual({ accounts: 0 });
    expect(
      await db.organization.findUniqueOrThrow({ where: { id: s.org.id } }),
    ).toMatchObject({
      status: "DELETED",
      subdomain: null,
      name: "Organisation supprimée",
    });
    expect(
      await db.organizationMember.count({
        where: { organizationId: s.org.id },
      }),
    ).toBe(0);
    expect(
      await db.auditLog.count({
        where: {
          action: "platform.organization_deleted",
          organizationId: s.org.id,
          actorUserId: s.st.user.id,
        },
      }),
    ).toBe(1);
    expect(
      (await db.user.findUniqueOrThrow({ where: { id: s.owner!.id } })).email,
    ).toBe(s.owner!.email);
    // déjà supprimée : introuvable
    await expect(
      deleteOrganizationAsStaff(st, s.org.id, "Organisation supprimée"),
    ).rejects.toThrow("ORGANIZATION_NOT_FOUND");
  });

  it("avec les comptes : seuls ceux sans autre organisation, jamais un compte du back-office ; adresse libérée, sessions fermées", async () => {
    const s = await setup();
    const other = await setup();
    const id = rid();
    const [shared, solo, staffMember] = await Promise.all(
      ["sha", "sol", "stf"].map((p) =>
        db.user.create({
          data: {
            name: `${p} ${id}`,
            email: `${p}.${id}@exemple.be`,
            emailVerified: true,
            ...(p === "stf" ? { platformRole: "SUPPORT" as const } : {}),
          },
        }),
      ),
    );
    const roleOf = async (organizationId: string) =>
      (
        await db.role.findFirstOrThrow({
          where: { organizationId: null, systemKey: "ADMIN" },
        })
      ).id;
    await db.organizationMember.createMany({
      data: [
        {
          organizationId: s.org.id,
          userId: shared!.id,
          roleId: await roleOf(s.org.id),
        },
        {
          organizationId: other.org.id,
          userId: shared!.id,
          roleId: await roleOf(other.org.id),
        },
        {
          organizationId: s.org.id,
          userId: solo!.id,
          roleId: await roleOf(s.org.id),
        },
        {
          organizationId: s.org.id,
          userId: staffMember!.id,
          roleId: await roleOf(s.org.id),
        },
      ],
    });
    await db.session.create({
      data: {
        userId: solo!.id,
        token: `tok-${id}`,
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    await db.passkey.create({
      data: {
        userId: solo!.id,
        publicKey: "cle-publique",
        credentialID: `cle-${id}`,
        counter: 0,
        deviceType: "multiDevice",
        backedUp: true,
      },
    });
    const members = await db.organizationMember.findMany({
      where: { organizationId: s.org.id },
      select: { userId: true },
    });
    const expected = members.filter(
      (m) =>
        m.userId !== shared!.id &&
        m.userId !== staffMember!.id &&
        m.userId !== s.st.user.id,
    ).length;
    const out = await deleteOrganizationAsStaff(s.st, s.org.id, s.org.name, {
      withAccounts: true,
    });
    expect(out.accounts).toBe(expected);
    const gone = await db.user.findUniqueOrThrow({ where: { id: solo!.id } });
    expect(gone).toMatchObject({
      name: "Compte supprimé",
      email: `supprime+${solo!.id}@evoly.invalid`,
      emailVerified: false,
    });
    expect(gone.deletedAt).not.toBeNull();
    expect(await db.session.count({ where: { userId: solo!.id } })).toBe(0);
    // RG-AUTH-11 : plus de clé d'accès, qui reconnecterait le compte anonymisé
    expect(await db.passkey.count({ where: { userId: solo!.id } })).toBe(0);
    // l'adresse est de nouveau libre
    await db.user.create({
      data: { name: "Nouveau", email: solo!.email, emailVerified: true },
    });
    for (const kept of [shared!, staffMember!, s.st.user])
      expect(
        (await db.user.findUniqueOrThrow({ where: { id: kept.id } })).deletedAt,
      ).toBeNull();
    expect(
      await db.auditLog.count({
        where: { action: "platform.account_deleted", targetId: solo!.id },
      }),
    ).toBe(1);
  });
});

describe("comptes du back-office (RG-ADM-04)", () => {
  it("les inscrits, les plus récents d'abord : moyen d'inscription, organisations vivantes, dernière visite ; sans les comptes supprimés", async () => {
    const id = rid();
    const jour = (n: number) => new Date(Date.UTC(2090, 0, n, 12)); // devant les comptes des autres tests
    const creer = (
      cle: string,
      n: number,
      extra: Partial<Parameters<typeof db.user.create>[0]["data"]> = {},
    ) =>
      db.user.create({
        data: {
          name: `${cle} ${id}`,
          email: `${cle}.${id}@exemple.be`,
          emailVerified: true,
          createdAt: jour(n),
          ...extra,
        },
      });
    const google = await creer("google", 5, {
      accounts: {
        create: [
          { providerId: "google", accountId: `g${id}`, createdAt: jour(5) },
          { providerId: "credential", accountId: `c${id}`, createdAt: jour(9) },
        ],
      },
      sessions: {
        create: {
          token: `s${id}`,
          expiresAt: jour(30),
          updatedAt: jour(8),
        },
      },
    });
    const code = await creer("code", 4, {
      emailVerified: false,
      lastLoginAt: jour(6),
      isTest: true,
    });
    const motDePasse = await creer("mdp", 3, {
      platformRole: "SUPPORT",
      accounts: { create: { providerId: "credential", accountId: `m${id}` } },
    });
    const parti = await creer("parti", 2, { deletedAt: jour(3) });
    const { org } = await setup();
    const morte = await setup();
    await db.organization.update({
      where: { id: morte.org.id },
      data: { status: "DELETED", deletedAt: new Date() },
    });
    const role = await db.role.findFirstOrThrow({
      where: { members: { some: { organizationId: org.id } } },
      select: { id: true },
    });
    for (const organizationId of [org.id, morte.org.id])
      await db.organizationMember.create({
        data: { organizationId, userId: code.id, roleId: role.id },
      });

    const list = await platformAccounts();
    const mine = list.filter((a) => a.email.includes(id));
    expect(mine.map((a) => a.id)).toEqual([google.id, code.id, motDePasse.id]);
    expect(list.map((a) => a.id)).not.toContain(parti.id);
    expect(mine[0]).toMatchObject({
      method: "Google",
      verified: true,
      staff: false,
      test: false,
      organizations: [],
      lastSeenAt: jour(8),
    });
    expect(mine[1]).toMatchObject({
      method: "Code par e-mail",
      verified: false,
      test: true,
      organizations: [{ id: org.id, name: org.name }],
      lastSeenAt: jour(6),
    });
    expect(mine[2]).toMatchObject({
      method: "Mot de passe",
      staff: true,
      test: true, // un compte de l'équipe en est toujours un
      lastSeenAt: null,
    });
  });

  it("l'étiquette « Test » se met et s'enlève, chaque fois au journal ; rien quand elle y est déjà, ni sur un compte supprimé (RG-RGPD-07)", async () => {
    const s = await setup();
    const gone = await db.user.create({
      data: {
        name: "Parti",
        email: `parti.${rid()}@exemple.be`,
        deletedAt: new Date(),
      },
    });
    const journal = async (targetId: string) =>
      (
        await db.auditLog.findMany({
          where: { targetId, targetType: "User" },
          orderBy: { createdAt: "asc" },
        })
      ).map((l) => [l.action, l.actorType, l.actorUserId]);
    const isTest = async (id: string) =>
      (await db.user.findUniqueOrThrow({ where: { id } })).isTest;

    await setTestAccount(s.st, s.owner.id, true);
    await setTestAccount(s.st, s.owner.id, true);
    expect(await isTest(s.owner.id)).toBe(true);
    await setTestAccount(s.st, s.owner.id, false);
    expect(await isTest(s.owner.id)).toBe(false);
    expect(await journal(s.owner.id)).toEqual([
      ["platform.account_test_marked", "ADMIN", s.st.user.id],
      ["platform.account_test_unmarked", "ADMIN", s.st.user.id],
    ]);
    await setTestAccount(s.st, gone.id, true);
    expect([await isTest(gone.id), await journal(gone.id)]).toEqual([
      false,
      [],
    ]);
  });
});
