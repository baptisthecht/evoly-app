import { requireStaff } from "@/server/platform";
import { quarterRange, serviceFeeVatCsv } from "@/server/serviceFeeAdmin";

/** RG-FEE-34 : frais de service d'un trimestre par pays d'événement, pour la déclaration de TVA (administrateurs). */
export async function GET(req: Request) {
  await requireStaff("ADMIN");
  const quarter = new URL(req.url).searchParams.get("trimestre") ?? "";
  if (!quarterRange(quarter))
    return new Response("Trimestre inconnu", { status: 404 });
  return new Response(await serviceFeeVatCsv(quarter), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="frais-de-service-tva-${quarter}.csv"`,
      "cache-control": "no-store",
    },
  });
}
