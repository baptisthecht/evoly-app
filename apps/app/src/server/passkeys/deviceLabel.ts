/**
 * RG-AUTH-13 : l'appareil d'où une clé d'accès est ajoutée, lu par le serveur dans l'en-tête User-Agent de l'ajout,
 * en noms de produits jamais traduits (« iPhone · Safari », « Mac · Chrome ») ; null quand l'en-tête ne dit rien de
 * connu. Un iPad récent se présente comme un Mac : il est nommé Mac.
 */
const SYSTEMS: ReadonlyArray<readonly [RegExp, string]> = [
  // l'ordre compte : un iPhone se dit aussi « like Mac OS X », un Android aussi « Linux »
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/CrOS/, "Chromebook"],
  [/Windows/, "Windows"],
  [/Macintosh|Mac OS X/, "Mac"],
  [/Linux/, "Linux"],
];

const BROWSERS: ReadonlyArray<readonly [RegExp, string]> = [
  // l'ordre compte aussi : Edge, Opera et Samsung Internet se disent Chrome, Chrome se dit Safari
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\/|OPiOS\//, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];

const first = (
  list: ReadonlyArray<readonly [RegExp, string]>,
  userAgent: string,
) => list.find(([pattern]) => pattern.test(userAgent))?.[1];

export function deviceLabel(
  userAgent: string | null | undefined,
): string | null {
  if (!userAgent) return null;
  const parts = [first(SYSTEMS, userAgent), first(BROWSERS, userAgent)].filter(
    Boolean,
  );
  return parts.length ? parts.join(" · ") : null;
}
