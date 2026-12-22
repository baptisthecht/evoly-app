import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import {
  crossSiteSignIn,
  json,
  preflight,
  withCors,
} from "@/server/start/http";

const handler = toNextJsHandler(auth);

// le parcours de création (evoly.me/start) se connecte depuis le site vitrine : réponses lisibles par son origine
export const GET = async (request: Request) =>
  withCors(request, await handler.GET(request));
export const POST = async (request: Request) =>
  crossSiteSignIn(request)
    ? json(request, { code: "INVALID_ORIGIN", message: "Invalid origin" }, 403)
    : withCors(request, await handler.POST(request));
export const OPTIONS = (request: Request) => preflight(request);
