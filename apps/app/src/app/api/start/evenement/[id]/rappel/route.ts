import { z } from "zod";
import { preflight } from "@/server/start/http";
import {
  cancelStartReminder,
  scheduleStartReminder,
} from "@/server/start/reminder";
import { startPost } from "@/server/start/route";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** « Me le rappeler demain à 18 h » (RG-ONB-07) : le fuseau de l'appareil donne l'heure, sinon celui de l'événement. */
export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  return startPost(
    request,
    z.object({ fuseau: z.string().max(64).optional() }),
    (user, input, locale) =>
      scheduleStartReminder(user, id, input.fuseau ?? null, locale),
  );
}

/** « Annuler le rappel » : tant qu'il n'est pas parti. */
export async function DELETE(request: Request, { params }: Params) {
  const { id } = await params;
  return startPost(request, z.object({}).passthrough(), (user) =>
    cancelStartReminder(user, id),
  );
}

export const OPTIONS = preflight;
