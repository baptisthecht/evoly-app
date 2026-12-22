import "server-only";
import { randomBytes } from "node:crypto";
import { addressCandidates } from "@evoly/core";
import { Prisma } from "@evoly/db";
import { db } from "@/lib/db";
import { subdomainAvailability } from "@/server/subdomains";

/**
 * RG-ONB-06. Une organisation née de la création rapide (evoly.me/start) a un nom provisoire, le titre de son premier
 * événement, et une adresse provisoire, jamais montrée : son événement a sa propre adresse, et rien n'est public avant
 * que le nom soit confirmé.
 */
const PROVISIONAL = /^org-[a-z0-9]{8}$/;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function provisionalSubdomain(): string {
  const bytes = randomBytes(8);
  return `org-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}

export const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

/** Le nom confirmé : l'adresse provisoire devient celle du nom, la première libre ; sinon elle reste. */
export async function addressFromConfirmedName(
  organizationId: string,
  name: string,
): Promise<void> {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { subdomain: true },
  });
  if (!org?.subdomain || !PROVISIONAL.test(org.subdomain)) return;
  for (const candidate of addressCandidates(name)) {
    const free = await subdomainAvailability(candidate, organizationId);
    if (!free.ok) continue;
    try {
      await db.organization.update({
        where: { id: organizationId },
        data: { subdomain: free.value },
      });
      return;
    } catch (err) {
      if (!isUniqueViolation(err)) throw err; // prise entre-temps : la suivante
    }
  }
}

/** RG-ONB-06 : le nom de l'organisation, confirmé depuis le parcours. */
export async function confirmOrganizationName(
  organizationId: string,
  name: string,
): Promise<void> {
  await db.organization.update({
    where: { id: organizationId },
    data: { name: name.trim(), namePending: false },
  });
  await addressFromConfirmedName(organizationId, name);
}
