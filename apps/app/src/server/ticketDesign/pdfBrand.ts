import "server-only";
import { brandImageBytes } from "../email/brand";
import type { TicketsPdfInput } from "../ticketsPdf";
import { logoPlacement, type WalletBrandInput } from "../wallet/identity";
import { logoPixels, pdfLogo } from "../wallet/images";
import { ticketColors } from "./colors";
import { initialOf } from "./model";

const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/**
 * La marque du billet PDF (RG-BRD-02, RG-BRD-05) : le nom, les couleurs, le logo de la marque sur sa pastille blanche, à
 * même la couleur (logo blanc) ou en pastille lui-même (logo opaque) ; illisible : l'initiale. Sans marque réglée, le
 * thème d'Evoly et son anneau dans la pastille (RG-BRD-03). La même pour les billets d'une commande et pour l'aperçu de
 * l'Apparence.
 */
export async function pdfBrand(
  b: WalletBrandInput | null,
  organizationName: string,
): Promise<TicketsPdfInput["brand"]> {
  const name = b?.name ?? organizationName;
  const color = b?.primary ?? null;
  const accent = b?.accent ?? null;
  const logoFile = b?.logoUrl ? await pdfLogo(b.logoUrl) : null;
  const placement =
    logoFile && b?.logoUrl
      ? await logoPixels(b.logoUrl).then((px) =>
          px ? logoPlacement(px, ticketColors(color, accent).from) : null,
        )
      : null;
  return {
    name,
    color,
    accent,
    logo: logoFile && placement ? { ...logoFile, ...placement } : null,
    initial: initialOf(name),
    evoly: !b?.custom,
    headingFont: b?.headingFont ?? null,
    photo: b?.photo
      ? ((await brandImageBytes(b.photo, PHOTO_TYPES))?.bytes ?? null)
      : null,
    poweredBy: b?.poweredBy ?? true,
    contact: b?.contact ?? null,
    licence: b?.licence,
  };
}
