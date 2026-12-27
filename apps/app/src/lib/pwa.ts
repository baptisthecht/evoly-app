import "server-only";
import { visitedHost } from "@/server/requestInfo";
import { env } from "./env";

/**
 * Vrai sur l'hôte de l'app (app.evoly.me) : seul hôte installable comme application, et seul mesuré (RG-RGPD-04).
 * Jamais sur les billetteries des organisateurs (leurs acheteurs ne doivent pas se voir proposer « Evoly ») ni sur le scanner.
 */
export const isAppHost = async (): Promise<boolean> =>
  (await visitedHost()) === new URL(env().NEXT_PUBLIC_APP_URL).host;
