import { giveDetails, salesForStart } from "@/server/start/create";
import { preflight } from "@/server/start/http";
import { startGet, startPost } from "@/server/start/route";
import { detailsSchema } from "@/server/start/schemas";

export const dynamic = "force-dynamic";

/** Un détail laissé à plus tard, donné après le compte : nom de l'organisation, prix, heure ou lieu (RG-ONB-06). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return startPost(request, detailsSchema, (user, input, locale) =>
    giveDetails(user, id, input, locale),
  );
}

/** Après la publication : la première vente, que la page fête (US-ONB-03). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return startGet(request, (user) => salesForStart(user, id));
}

export const OPTIONS = preflight;
