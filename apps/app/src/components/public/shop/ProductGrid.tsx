import Link from "next/link";
import { Badge } from "../../ui/Card";
import { Photo } from "../Photo";

export interface ProductGridItem {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string | null;
  /** « 25 € », « à partir de 25 € » */
  price: string;
  soldOut: boolean;
}

/** Produits de la boutique en cartes (photo, nom, prix, épuisé), pour la boutique et la page de l'organisation. */
export function ProductGrid({
  products,
  soldOutLabel,
}: {
  products: ProductGridItem[];
  soldOutLabel: string;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/boutique/${p.slug}`} className="grid gap-3">
            <span className="relative block aspect-square overflow-hidden rounded-[var(--r-xl)] [corner-shape:var(--corner)] bg-surface-sunken">
              {p.imageUrl ? (
                <Photo
                  src={p.imageUrl}
                  alt={p.imageAlt || ""}
                  sizes="(min-width: 64rem) 28rem, (min-width: 40rem) 50vw, 85vw"
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover"
                />
              ) : null}
              {p.soldOut ? (
                <span className="absolute top-3 right-3">
                  <Badge dot>{soldOutLabel}</Badge>
                </span>
              ) : null}
            </span>
            <span className="grid gap-0.5">
              <span className="font-medium break-words">{p.name}</span>
              <span className="text-sm text-ink-muted">{p.price}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
