import { z } from "zod";
import { publishFromStart } from "@/server/start/create";
import { preflight } from "@/server/start/http";
import { startPost } from "@/server/start/route";

export const dynamic = "force-dynamic";

/** « Publier » : la page en ligne, avant Mollie (RG-EVT-02, RG-ONB-03). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return startPost(request, z.object({}).passthrough(), (user) =>
    publishFromStart(user, id),
  );
}

export const OPTIONS = preflight;
