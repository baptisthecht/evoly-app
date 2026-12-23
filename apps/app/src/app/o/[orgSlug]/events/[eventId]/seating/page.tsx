import { can, hasFeature } from "@evoly/core";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProLocked, SeatingPreview } from "@/components/ProLocked";
import { requireOrgContext } from "@/server/context";
import { listDistributors } from "@/server/distributors";
import { seatSalesHeat, seatingEditor } from "@/server/seatingEditor";
import { env } from "@/lib/env";
import { listSeatingLayouts } from "@/server/seatingLayouts";
import { SeatingEditor } from "./SeatingEditor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("seatingEditor");
  return { title: t("title") };
}

/** Section 9.9 : plan de salle de l'événement, éditeur visuel (Pro). */
export default async function SeatingPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string }>;
}) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireOrgContext(orgSlug);
  const t = await getTranslations("seatingEditor");
  if (!hasFeature(ctx.features, "SEATING_MAPS"))
    return (
      <div className="grid gap-4">
        <ProLocked
          orgSlug={orgSlug}
          feature="SEATING_MAPS"
          canUpgrade={can(ctx.membership, "BILLING_MANAGE")}
          preview={<SeatingPreview />}
        />
      </div>
    );
  const [state, layouts, heat] = await Promise.all([
    seatingEditor(ctx, eventId),
    listSeatingLayouts(ctx),
    seatSalesHeat(ctx, eventId),
  ]);
  return (
    <div className="grid gap-4">
      <p className="max-w-3xl text-ink-soft">{t("intro")}</p>
      <a
        href={`/o/${orgSlug}/events/${eventId}/etiquettes`}
        className="w-fit text-[0.875rem] leading-[1.45] font-medium text-ink underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] duration-[var(--motion-base)] hover:decoration-ink"
      >
        {(await getTranslations("seatKit"))("openKit")}
      </a>
      <SeatingEditor
        orgSlug={orgSlug}
        eventId={eventId}
        state={state}
        layouts={layouts}
        heat={heat}
        photoEnabled={Boolean(env().ANTHROPIC_API_KEY)}
        networks={
          hasFeature(ctx.features, "DISTRIBUTION")
            ? (await listDistributors(ctx)).map((d) => ({
                id: d.id,
                name: d.name,
              }))
            : []
        }
        readOnly={!can(ctx.membership, "TICKETS_MANAGE") || ctx.readOnly}
      />
    </div>
  );
}
