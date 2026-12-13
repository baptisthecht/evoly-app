"use server";

import { CoreError, parseMajorToMinor } from "@evoly/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/platform";
import { saveServiceFeeGrid, serviceFeeGrid } from "@/server/serviceFeeAdmin";

/** Enregistre la grille des frais de service saisie (taux en %, montants dans chaque devise). */
export async function saveServiceFeeGridAction(form: FormData) {
  const st = await requireStaff("ADMIN");
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const rate = parseMajorToMinor(text("rate")); // « 3 » ou « 3,5 » % : centièmes de point, soit des points de base
  const grid = await serviceFeeGrid();
  let code: string | null = null;
  try {
    await saveServiceFeeGrid(st, {
      rateBps: rate ?? -1,
      currencies: grid.currencies.map((c) => ({
        currency: c.currency,
        fixedMinor: parseMajorToMinor(text(`fixed_${c.currency}`)) ?? -1,
        capMinor: parseMajorToMinor(text(`cap_${c.currency}`)) ?? -1,
      })),
    });
  } catch (err) {
    if (!(err instanceof CoreError)) throw err;
    code = err.code;
  }
  revalidatePath("/admin/frais");
  redirect(code ? `/admin/frais?erreur=${code}` : "/admin/frais?ok=1");
}
