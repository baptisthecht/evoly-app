"use client";

import {
  type ImgHTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { photoSources } from "@/lib/photoSizes";

/**
 * RG-UI-03 : une photo des pages publiques. Si elle ne se charge pas (réseau faible à l'entrée, fichier absent), elle laisse la
 * place à `fallback`, jamais à l'icône d'image cassée du navigateur. `frame` : le cadre de la photo, qui part avec elle.
 * `sizes` : la largeur à laquelle elle s'affiche, recadrage compris (une photo 16:9 dans un carré le dépasse de 78 %) ; le
 * navigateur la demande alors à cette taille, jamais plus grande que l'écran.
 */
export function Photo({
  src,
  alt = "",
  frame,
  fallback = null,
  sizes,
  ...rest
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> & {
  src: string;
  frame?: string;
  fallback?: ReactNode;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // une photo peut échouer avant que React ne prenne la page en main : son échec se lit alors sur l'image elle-même
  // (`decode` distingue une photo absente d'un dessin sans dimensions, lui bien chargé)
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0)
      img.decode?.().catch(() => setFailed(src));
  }, [src]);
  if (failed === src) return fallback;
  const sources = sizes ? photoSources(src) : { src };
  const photo = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      ref={ref}
      srcSet={sources.srcSet}
      sizes={sources.srcSet && sizes}
      src={sources.src}
      alt={alt}
      onError={() => setFailed(src)}
    />
  );
  return frame ? <div className={frame}>{photo}</div> : photo;
}
