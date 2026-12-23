import "server-only";
import fontkit from "@pdf-lib/fontkit";
import { customFontId, isPageFont, PAGE_FONTS } from "@evoly/core";
import { customFontFile } from "../brand";
import { eventFontFile, loadFace, type Face } from "./text";

/** Interlettrage des titres en Stack Sans et dans les polices d'avant, en em. */
const TRACKING = -0.02;
/** Polices importées déjà lues, par identifiant (une police importée ne change jamais de fichier). */
const custom = new Map<string, Face>();

/** Une police importée, tant qu'elle existe : une police retirée n'est plus jamais utilisée. */
async function customFace(id: string): Promise<Face | null> {
  const file = await customFontFile(id).catch(() => null);
  if (!file) {
    custom.delete(id);
    return null;
  }
  let face = custom.get(id);
  if (!face) {
    try {
      const font = fontkit.create(file.bytes);
      face = {
        file: `custom-${id}`,
        bytes: file.bytes,
        font,
        ascent: font.ascent / font.unitsPerEm,
        descent: -font.descent / font.unitsPerEm,
      };
    } catch {
      return null;
    }
    if (custom.size >= 50) custom.delete(custom.keys().next().value!);
    custom.set(id, face);
  }
  return face;
}

/**
 * Police du nom de l'événement sur le billet PDF (RG-BRD-05) : une police d'avant, une police prête avec son
 * interlettrage, ou la police importée par l'organisateur, sans interlettrage ; null : Stack Sans.
 */
export async function eventFace(
  key: string | null | undefined,
): Promise<{ face: Face; tracking: number } | null> {
  if (!key) return null;
  const id = customFontId(key);
  if (id) {
    const face = await customFace(id);
    return face ? { face, tracking: 0 } : null;
  }
  const file = isPageFont(key) ? PAGE_FONTS[key].file : eventFontFile(key);
  const face = file ? await loadFace(file) : null;
  if (!face) return null;
  return {
    face,
    tracking: isPageFont(key) ? PAGE_FONTS[key].tracking : TRACKING,
  };
}
