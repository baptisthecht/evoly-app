import { can, CoreError, hasFeature } from "@evoly/core";
import { uploadFont, uploadImage, type UploadKind } from "@/server/brand";
import { orgContextFromSession } from "@/server/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Import d'un logo, d'un favicon, d'une police (RG-BRD-06), d'une image d'événement (sa photo, son affiche, ses photos en
 * plus) ou d'une photo de produit (boutique, Pro).
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> },
) {
  const { orgSlug } = await params;
  const ctx = await orgContextFromSession(orgSlug);
  if (!ctx) return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = String(form?.get("kind") ?? "") as UploadKind | "font";
  if (
    !(file instanceof File) ||
    ![
      "logo",
      "favicon",
      "cover",
      "poster",
      "gallery",
      "font",
      "campaign",
      "product",
    ].includes(kind)
  )
    return Response.json({ error: "UPLOAD_INVALID" }, { status: 400 });
  const allowed =
    kind === "cover" || kind === "poster" || kind === "gallery"
      ? can(ctx.membership, "EVENTS_EDIT")
      : kind === "font" // une police se choisit pour la marque comme pour un événement
        ? (can(ctx.membership, "BRAND_EDIT") ||
            can(ctx.membership, "EVENTS_EDIT")) &&
          hasFeature(ctx.features, "BRANDING")
        : kind === "product"
          ? can(ctx.membership, "SHOP_MANAGE") &&
            hasFeature(ctx.features, "SHOP")
          : kind === "campaign"
            ? can(ctx.membership, "MARKETING_MANAGE") &&
              hasFeature(ctx.features, "EMAIL_MARKETING")
            : can(ctx.membership, "BRAND_EDIT") &&
              hasFeature(ctx.features, "BRANDING");
  if (!allowed || ctx.readOnly)
    return Response.json({ error: "FORBIDDEN" }, { status: 403 });
  try {
    if (kind === "font")
      return Response.json(
        await uploadFont(
          ctx,
          new Uint8Array(await file.arrayBuffer()),
          file.name,
        ),
      );
    const url = await uploadImage(
      ctx,
      kind,
      new Uint8Array(await file.arrayBuffer()),
      String(form?.get("eventId") ?? form?.get("productId") ?? "") || null,
    );
    return Response.json({ url });
  } catch (err) {
    if (err instanceof CoreError)
      return Response.json({ error: err.code }, { status: 400 });
    throw err;
  }
}
