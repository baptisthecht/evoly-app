"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  assignPlan,
  deleteOrganizationAsStaff,
  extendTrial,
  reactivateOrganization,
  requireStaff,
  resendOrderEmail,
  retryFailedResale,
  setFeatureFlag,
  startSupportView,
  suspendOrganization,
} from "@/server/platform";
import { CoreError } from "@evoly/core";

const orgPath = (id: string) => `/admin/organisations/${id}`;

/** Une erreur métier ramène sur la fiche avec son code, affiché en clair ; jamais la page d'erreur de l'app. */
async function tenter(id: string, action: () => Promise<unknown>) {
  let code: string | null = null;
  try {
    await action();
  } catch (err) {
    if (!(err instanceof CoreError)) throw err;
    code = err.code;
  }
  revalidatePath(orgPath(id));
  redirect(
    code
      ? `${orgPath(id)}?erreur=${encodeURIComponent(code)}`
      : `${orgPath(id)}?ok=1`,
  ); // la réussite est confirmée
}
const text = (f: FormData, k: string, max = 300) =>
  String(f.get(k) ?? "")
    .trim()
    .slice(0, max);

export async function suspendAction(id: string, form: FormData) {
  const st = await requireStaff("ADMIN");
  const reason = text(form, "reason");
  if (reason.length < 5) return;
  await suspendOrganization(st, id, reason);
  revalidatePath(orgPath(id));
}

/** RG-ADM-03 : suppression après saisie du nom ; une erreur ramène sur la fiche, la réussite sur l'accueil du back-office. */
export async function deleteOrganizationAction(id: string, form: FormData) {
  const st = await requireStaff("ADMIN");
  let code: string | null = null;
  let accounts = 0;
  try {
    accounts = (
      await deleteOrganizationAsStaff(st, id, text(form, "confirmation"), {
        withAccounts: form.get("comptes") === "on",
      })
    ).accounts;
  } catch (err) {
    if (!(err instanceof CoreError)) throw err;
    code = err.code;
  }
  revalidatePath(orgPath(id));
  redirect(
    code
      ? `${orgPath(id)}?erreur=${encodeURIComponent(code)}`
      : `/admin?supprimee=${accounts}`,
  );
}

export async function reactivateAction(id: string) {
  await reactivateOrganization(await requireStaff("ADMIN"), id);
  revalidatePath(orgPath(id));
}

export async function extendTrialAction(id: string, form: FormData) {
  const st = await requireStaff("ADMIN");
  await tenter(id, () => extendTrial(st, id, Number(form.get("days"))));
}

export async function assignPlanAction(id: string, form: FormData) {
  const until = text(form, "until", 10);
  const st = await requireStaff("ADMIN");
  await tenter(id, () =>
    assignPlan(
      st,
      id,
      form.get("plan") === "free"
        ? "free"
        : form.get("plan") === "partner"
          ? "partner"
          : "pro",
      until ? new Date(`${until}T23:59:59Z`) : null,
      {
        resilier: form.get("resilier") === "on",
      },
    ),
  );
}

export async function resendOrderAction(id: string, form: FormData) {
  await resendOrderEmail(
    await requireStaff("ADMIN"),
    text(form, "orderId", 40),
  );
  revalidatePath(orgPath(id));
}

export async function retryResaleAction(id: string, listingId: string) {
  await retryFailedResale(await requireStaff("ADMIN"), listingId);
  revalidatePath(orgPath(id));
}

export async function featureFlagAction(id: string | null, form: FormData) {
  await setFeatureFlag(
    await requireStaff("ADMIN"),
    text(form, "key", 60),
    id,
    form.get("enabled") === "on",
  );
  revalidatePath(id ? orgPath(id) : "/admin");
}

/** Consultation en lecture seule de l'app de l'organisateur (support et administrateurs). */
export async function supportViewAction(id: string) {
  const slug = await startSupportView(await requireStaff("SUPPORT"), id);
  redirect(`/o/${slug}`);
}
