import { cookies } from "next/headers";
import { internalCookie } from "@/lib/internalDevice";
import { currentStaff } from "@/server/platform";

/** L'appareil d'où l'équipe Evoly ouvre le back-office n'est plus compté, pour un an de plus (RG-RGPD-07). */
export async function POST() {
  if (!(await currentStaff()))
    return new Response("Introuvable", { status: 404 });
  (await cookies()).set(...internalCookie());
  return new Response(null, { status: 204 });
}
