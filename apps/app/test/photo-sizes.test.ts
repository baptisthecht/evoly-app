import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET } from "../src/app/files/[...key]/route";
import { PHOTO_WIDTHS, photoAt, photoSources } from "../src/lib/photoSizes";
import { deletePublicFile, putPublicFile } from "../src/server/storage";

const dir = mkdtempSync(path.join(tmpdir(), "evoly-photos-"));
const before = process.env.UPLOADS_DIR;
const KEY = "events/evt1/cover-abc123.jpg";
let url = "";

const get = (key: string, query = "") =>
  GET(new Request(`https://mon-asso.evoly.me/files/${key}${query}`), {
    params: Promise.resolve({ key: key.split("/") }),
  });

beforeAll(async () => {
  process.env.UPLOADS_DIR = dir;
  const photo = await sharp({
    create: {
      width: 2400,
      height: 1600,
      channels: 3,
      background: "#884422",
      noise: { type: "gaussian", mean: 128, sigma: 30 },
    },
  })
    .jpeg({ quality: 82 })
    .toBuffer();
  url = await putPublicFile(KEY, new Uint8Array(photo), "image/jpeg");
});
afterAll(() => {
  if (before === undefined) delete process.env.UPLOADS_DIR;
  else process.env.UPLOADS_DIR = before;
  rmSync(dir, { recursive: true, force: true });
});

describe("photos à la taille de l'écran", () => {
  it("le navigateur choisit parmi des largeurs, demandées à la page où il est", () => {
    const { src, srcSet } = photoSources(url);
    expect(src).toBe(`/files/${KEY}?w=960`);
    expect(srcSet?.split(", ")).toHaveLength(PHOTO_WIDTHS.length);
    expect(srcSet).toContain(`/files/${KEY}?w=480 480w`);
  });

  it("une adresse que l'app ne sert pas reste telle quelle", () => {
    for (const other of [
      "https://files.evoly.me/events/evt1/cover-abc123.jpg",
      "https://app.evoly.me/files/events/evt1/plan.pdf",
      "data:image/png;base64,AAAA",
    ]) {
      expect(photoSources(other)).toEqual({ src: other });
      expect(photoAt(other, 640)).toBe(other);
    }
  });

  it("la photo arrive à la largeur demandée, plus légère, et reste gardée", async () => {
    const original = await (await get(KEY)).arrayBuffer();
    const small = await get(KEY, "?w=480");
    expect(small.headers.get("content-type")).toBe("image/webp");
    expect(small.headers.get("cache-control")).toContain("immutable");
    const bytes = Buffer.from(await small.arrayBuffer());
    const meta = await sharp(bytes).metadata();
    expect([meta.width, meta.height]).toEqual([480, 320]);
    expect(bytes.length).toBeLessThan(original.byteLength / 5);
    expect(existsSync(path.join(dir, "tailles", `${KEY}.w480.webp`))).toBe(
      true,
    );
    // demandée dix fois en même temps : une seule réduction, la même réponse
    const same = await Promise.all(
      Array.from({ length: 10 }, async () =>
        Buffer.from(await (await get(KEY, "?w=640")).arrayBuffer()),
      ),
    );
    expect(same.every((b) => b.equals(same[0]!))).toBe(true);
  });

  it("une largeur qui n'est pas prévue donne l'original, un fichier absent reste introuvable", async () => {
    expect((await get(KEY, "?w=481")).headers.get("content-type")).toBe(
      "image/jpeg",
    );
    expect((await get("events/evt1/absente.jpg", "?w=480")).status).toBe(404);
    expect((await get("../secret.jpg", "?w=480")).status).toBe(404);
  });

  it("une photo n'est jamais agrandie ; illisible, l'original est servi", async () => {
    const tiny = await sharp({
      create: { width: 200, height: 100, channels: 4, background: "#0000" },
    })
      .png()
      .toBuffer();
    await putPublicFile(
      "orgs/o1/products/p1.png",
      new Uint8Array(tiny),
      "image/png",
    );
    const meta = await sharp(
      Buffer.from(
        await (await get("orgs/o1/products/p1.png", "?w=960")).arrayBuffer(),
      ),
    ).metadata();
    expect([meta.width, meta.hasAlpha]).toEqual([200, true]);
    await putPublicFile(
      "events/evt1/abimee.jpg",
      new TextEncoder().encode("pas une photo"),
      "image/jpeg",
    );
    const broken = await get("events/evt1/abimee.jpg", "?w=480");
    expect(broken.headers.get("content-type")).toBe("image/jpeg");
  });

  it("supprimer une photo supprime ses tailles", async () => {
    await deletePublicFile(url);
    expect(existsSync(path.join(dir, "tailles", `${KEY}.w480.webp`))).toBe(
      false,
    );
    expect((await get(KEY, "?w=480")).status).toBe(404);
  });
});
