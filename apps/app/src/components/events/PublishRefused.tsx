"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ActionState } from "@/server/guard";
import { cn } from "../ui/cn";
import {
  publishBlockers,
  publishFixHref,
  type PublishBlocker,
} from "./publishFix";

/**
 * Refus de « Publier » (RG-EVT-13) : ce qui manque, dit en une phrase, et le lien qui y mène ; plusieurs détails à la
 * fois, chacun a son lien.
 */
export function PublishRefused({
  state,
  orgSlug,
  eventId,
  className,
}: {
  state: ActionState;
  orgSlug: string;
  eventId: string;
  className?: string;
}) {
  const t = useTranslations("events");
  const tf = useTranslations("formErrors");
  if (!state || state.ok) return null;
  const missing = publishBlockers(state);
  const fix = (blocker: PublishBlocker) => (
    <Link
      href={publishFixHref(orgSlug, eventId, blocker)}
      className="font-medium underline decoration-1 underline-offset-[0.28em]"
    >
      {t(`checkFix_${blocker}`)}
    </Link>
  );
  const [first, second] = missing;
  return (
    <div
      role="alert"
      className={cn(
        "evoly-corner rounded-[var(--r-md)] bg-danger-soft px-4 py-3 text-[0.875rem] text-danger",
        className,
      )}
    >
      {second ? (
        <>
          <p>{t("publishMissing")}</p>
          <ul role="list" className="mt-1 flex flex-wrap gap-x-5">
            {missing.map((b) => (
              <li key={b} className="flex min-h-8 items-center">
                {fix(b)}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          {tf(tf.has(state.error) ? state.error : "generic")}{" "}
          {first ? fix(first) : null}
        </p>
      )}
    </div>
  );
}
