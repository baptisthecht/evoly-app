import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AUDIT_ACTIONS,
  auditAction,
  auditActor,
  day,
  isoDay,
  moment,
  nearDay,
  sendingDay,
  statusLabel,
} from "@/app/admin/mots";

const SRC = join(import.meta.dirname, "../src");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? files(join(dir, f.name))
      : /\.tsx?$/.test(f.name)
        ? [join(dir, f.name)]
        : [],
  );

/** Les codes « domaine.action » des fichiers qui écrivent dans le journal d'audit, sans les modèles d'e-mails. */
function auditedCodes(): string[] {
  const other = /^(email\.|automations\.ts$|evoly\.me$|shop\.withdrawal$)/;
  const codes = new Set<string>();
  for (const f of files(SRC)) {
    const text = readFileSync(f, "utf8");
    if (!/import \{[^}]*\baudit\b[^}]*\} from "[^"]*audit"/.test(text))
      continue;
    const kept = text
      .replace(/template:\s*[^,\n]+/g, "")
      .replace(/sendOrderConfirmation\([^)]*\)/g, "");
    for (const [, code] of kept.matchAll(/"([a-z0-9_]+\.[a-z0-9_]+)"/g))
      if (!other.test(code!)) codes.add(code!);
  }
  return [...codes];
}

describe("mots du back-office (section 9.24)", () => {
  it("chaque action écrite au journal d'audit a son nom en clair", () => {
    const codes = auditedCodes();
    expect(codes.length).toBeGreaterThan(120);
    expect(codes.filter((c) => !AUDIT_ACTIONS[c])).toEqual([]);
    // les codes composés : le moyen de la double authentification, l'étendue d'une désinscription, l'état d'un tarif
    for (const c of [
      "account.2fa_verified_totp",
      "account.2fa_verified_recovery",
      "contact.unsubscribed_event",
      "contact.unsubscribed_organization",
      "ticket_type.active",
      "ticket_type.paused",
      "ticket_type.archived",
    ])
      expect(auditAction(c)).not.toBe(c);
    expect(auditAction("module.nouveau")).toBe("module.nouveau");
    expect(auditActor("USER")).toBe("par un membre");
    expect(auditActor("AUTRE")).toBe("AUTRE");
  });

  it("les statuts de la base se lisent en français ; un statut inconnu garde son code", () => {
    expect(statusLabel("event", "SALES_PAUSED")).toBe("ventes en pause");
    expect(statusLabel("order", "PARTIALLY_REFUNDED")).toBe(
      "remboursée en partie",
    );
    expect(statusLabel("ticket", "NOUVEAU")).toBe("NOUVEAU");
  });

  it("un seul format de date par usage, à l'heure de Bruxelles", () => {
    const d = new Date("2026-12-23T23:30:00Z"); // le 24 à Bruxelles
    const plain = (s: string) => s.replace(/\s/g, " ");
    expect(plain(day(d))).toBe("24 déc. 2026");
    expect(plain(day(d, "UTC"))).toBe("23 déc. 2026");
    expect(plain(moment(d))).toMatch(/^24 déc\. 2026,? (à )?00:30$/);
    expect(plain(nearDay(d))).toBe("24 déc.");
    expect(isoDay(d)).toBe("2026-12-24");
    const now = new Date();
    expect(sendingDay(isoDay(now))).toBe("aujourd'hui");
    expect(sendingDay(isoDay(new Date(now.getTime() + 86_400_000)))).toBe(
      "demain",
    );
    expect(plain(sendingDay("2030-01-08"))).toBe("mardi 8 janv.");
  });
});
