import "server-only";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { PHOTO_WIDTHS } from "@/lib/photoSizes";
import { readLocalFile, resizedDir } from "./storage";

const file = (key: string, width: number) =>
  path.join(resizedDir(), `${key}.w${width}.webp`);

const running = new Map<string, Promise<Buffer | null>>();
/** Une réduction à la fois : une page de dix photos neuves laisse un processeur du serveur aux autres visiteurs. */
let last: Promise<unknown> = Promise.resolve();

async function resize(key: string, width: number): Promise<Buffer | null> {
  const original = await readLocalFile(key);
  if (!original) return null;
  const sharp = (await import("sharp")).default;
  const bytes = await sharp(original.bytes, { limitInputPixels: 60_000_000 })
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const target = file(key, width);
  await mkdir(path.dirname(target), { recursive: true });
  // écrite à côté puis renommée : jamais une moitié de photo, même si l'app s'arrête
  const partial = `${target}.${process.pid}`;
  await writeFile(partial, bytes);
  await rename(partial, target);
  return bytes;
}

/**
 * Une photo importée réduite à l'une des largeurs prévues (PHOTO_WIDTHS), en WebP : lue sur le disque, préparée à la
 * première demande. Null : largeur inconnue, fichier absent ou illisible ; l'original est alors servi.
 */
export async function readPhoto(
  key: string,
  width: number,
): Promise<Buffer | null> {
  if (!(PHOTO_WIDTHS as readonly number[]).includes(width)) return null;
  if (!/^(?:events|orgs)\/[a-z0-9/_-]+\.(?:jpg|png|webp)$/.test(key))
    return null;
  try {
    return await readFile(file(key, width));
  } catch {
    // pas encore préparée
  }
  const id = `${key} ${width}`;
  const known = running.get(id);
  if (known) return known;
  const job = last.then(() => resize(key, width)).catch(() => null);
  last = job;
  running.set(id, job);
  void job.finally(() => running.delete(id));
  return job;
}

/** Les tailles d'une photo supprimée partent avec elle. */
export async function deleteSizes(key: string) {
  await Promise.all(
    PHOTO_WIDTHS.map((w) => unlink(file(key, w)).catch(() => {})),
  );
}
