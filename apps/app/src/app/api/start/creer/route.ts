import { CoreError } from "@evoly/core";
import { hit } from "@/server/rateLimit";
import { createFromStart } from "@/server/start/create";
import { preflight } from "@/server/start/http";
import { startPost } from "@/server/start/route";
import { creationSchema } from "@/server/start/schemas";

export const dynamic = "force-dynamic";

/** Création de l'organisation et de l'événement en brouillon, juste après le compte (RG-ONB-06). */
export const POST = (request: Request) =>
  startPost(request, creationSchema, async (user, input, locale) => {
    if ((await hit(`start:create:${user.id}`, 3600)) > 20)
      throw new CoreError("RATE_LIMITED");
    return createFromStart(user, input, locale);
  });

export const OPTIONS = preflight;
