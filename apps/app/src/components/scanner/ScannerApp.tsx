"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CameraScanner } from "./CameraScanner";
import {
  createFieldReader,
  createKeyReader,
  type ReaderRead,
} from "./readerCapture";
import { SellPanel } from "./SellPanel";
import { CloseIcon, ScanIcon, StateMark, WifiOffIcon } from "./scannerIcons";
import {
  NIGHT,
  scanBtn,
  scanField,
  scanScreen,
  segment,
  segmented,
} from "./scannerStyle";

type TicketStatus = "VALID" | "CHECKED_IN" | "VOID" | "REFUNDED";
interface LocalTicket {
  id: string;
  codeHash: string;
  shortCode: string;
  holder: string;
  buyer: string;
  emailHash: string;
  typeName: string;
  status: TicketStatus;
  checkedInAt: string | null;
  voidReason: string | null;
  orderId?: string | null;
  /** Réservation de plusieurs places d'un réseau : même empreinte pour le code de base de chaque place. */
  groupHash?: string | null;
  /** Réseau d'origine d'un billet importé (Ticketmaster, Fnac…). */
  network?: string | null;
}
interface Manifest {
  serverTime: string;
  salt: string;
  event: {
    title: string;
    startsAt: string;
    timezone: string;
    place: string | null;
  };
  link: {
    label: string;
    allowManualSearch: boolean;
    checkOnly?: boolean;
    canSell?: boolean;
    expiresAt: string;
  };
  sale?: {
    open?: boolean;
    payOnline?: boolean;
    currency: string;
    ticketTypes: Array<{
      id: string;
      name: string;
      priceMinor: number;
      remaining: number;
    }>;
  } | null;
  tickets: LocalTicket[];
  /** options de chaque commande, pour retirer au bar sans réseau (RG-OPT-05) */
  options?: Record<
    string,
    Array<{
      id: string;
      name: string;
      quantity: number;
      redeemed: number;
      left: number;
    }>
  >;
  /** QR codes de retrait d'options achetées sans billet (RG-OPT-03) */
  passes?: Array<{
    orderId: string;
    codeHash: string;
    shortCode: string | null;
    holder: string;
  }>;
  hasOptions?: boolean;
}
/** Mode « Bar et options » : ce qui reste à retirer sur le billet scanné (section 9.29). */
interface BarView {
  holder: string | null;
  options: Array<{
    id: string;
    name: string;
    quantity: number;
    redeemed: number;
    left: number;
  }>;
  error?: "NOT_FOUND" | "OFFLINE" | "FAILED";
  note?: "OFFLINE_LIST" | "QUEUED";
}
interface PendingScan {
  clientId: string;
  code?: string;
  shortCode?: string;
  ticketId?: string;
  method: "QR" | "MANUAL_CODE" | "LIST";
  scannedAt: string;
}
/** Retrait au bar fait sans réseau, envoyé à la reconnexion (RG-OPT-05). */
interface PendingRedemption {
  clientId: string;
  orderOptionId: string;
  quantity: number;
  at: string;
}
type Kind =
  "VALID" | "CHECKED" | "ALREADY_USED" | "VOID" | "WRONG_EVENT" | "INVALID";
interface Line {
  text: string;
  name?: boolean;
}
interface Feedback {
  kind: Kind;
  title: string;
  /** La première ligne (le nom et le tarif, ou ce qu'il faut faire), puis les précisions ; un nom ne se coupe jamais */
  lines: Line[];
  offline: boolean;
  /** Billet déjà scanné : « Voir le billet » le retrouve dans la recherche */
  ticket?: LocalTicket | null;
}
interface ServerResult {
  result: Kind;
  ticket: {
    id: string;
    holder: string;
    typeName: string;
    status: TicketStatus;
    checkedInAt: string | null;
    voidReason: string | null;
  } | null;
  firstScan: { at: string; gate: string | null } | null;
  otherEvent: string | null;
  otherEventWhen?: { startsAt: string; timezone: string } | null;
  error?: string;
}
type Dead = "EXPIRED" | "REVOKED" | "UNKNOWN_LINK";

const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as {
      manifest?: Manifest;
      pending?: PendingScan[];
      redemptions?: PendingRedemption[];
    } | null;
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage plein ou désactivé : le scanner continue en mémoire */
  }
};
const forget = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* rien à faire */
  }
};
async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const shortOf = (s: string) => s.toUpperCase().replace(/[\s\-_.]/g, "");
const uid = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

let audio: AudioContext | null = null;
/** Sons de la section 9.17 : bip aigu court (valide), double bip grave (déjà scanné), bip grave (refus). */
function beep(kind: Kind) {
  try {
    audio ??= new AudioContext();
    const tones =
      kind === "VALID"
        ? [[1400, 0, 0.12]]
        : kind === "CHECKED"
          ? [
              [1100, 0, 0.07],
              [1100, 0.11, 0.07],
            ]
          : kind === "ALREADY_USED"
            ? [
                [420, 0, 0.14],
                [420, 0.22, 0.14],
              ]
            : [[300, 0, 0.35]];
    for (const [freq, delay, duration] of tones) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = freq!;
      gain.gain.value = 0.18;
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + delay!);
      osc.stop(audio.currentTime + delay! + duration!);
    }
  } catch {
    /* pas de son disponible */
  }
  navigator.vibrate?.(kind === "VALID" ? 80 : 400);
}

export function ScannerApp({ token, gone }: { token: string; gone?: Dead }) {
  const t = useTranslations("scanner");
  const locale = useLocale();
  const key = `evoly-scan:${token.slice(0, 16)}`;
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [pending, setPending] = useState<PendingScan[]>([]);
  const [redemptions, setRedemptions] = useState<PendingRedemption[]>([]);
  const [refused, setRefused] = useState(0);
  const [checkMode, setCheckMode] = useState(false); // vérification seule choisie dans le scanner
  const [barMode, setBarMode] = useState(false);
  const [bar, setBar] = useState<BarView | null>(null);
  const [online, setOnline] = useState(true);
  const [dead, setDead] = useState<Dead | null>(gone ?? null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [tab, setTab] = useState<"scan" | "search" | "sell">("scan");
  const [code, setCode] = useState("");
  const [query, setQuery] = useState("");
  const [emailHash, setEmailHash] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<LocalTicket | null>(null);
  // vérification seule : imposée par le lien, ou choisie ici ; le billet est contrôlé sans être validé
  const verify = !!manifest?.link.checkOnly || checkMode;
  // onglets : scan, recherche si le lien l'autorise, vente sur place si le lien l'autorise (section 9.27)
  const tabs: Array<"scan" | "search" | "sell"> = [
    "scan",
    ...(manifest?.link.allowManualSearch ? (["search"] as const) : []),
    ...(manifest?.link.canSell && manifest.sale ? (["sell"] as const) : []),
  ];
  const pendingRef = useRef(pending);
  const busy = useRef(false);
  pendingRef.current = pending;
  const redemptionsRef = useRef(redemptions);
  redemptionsRef.current = redemptions;
  const deviceId = useMemo(() => {
    try {
      const existing = localStorage.getItem("evoly-scan:device");
      if (existing) return existing;
      const id = uid();
      localStorage.setItem("evoly-scan:device", id);
      return id;
    } catch {
      return uid();
    }
  }, []);
  const time = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: manifest?.event.timezone,
    }).format(new Date(iso));

  const kill = useCallback(
    (reason: Dead) => {
      forget(key); // RG-SCN-04 : liste effacée de l'appareil
      setManifest(null);
      setDead(reason);
    },
    [key],
  );

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/scanner/${token}/manifest`, {
        cache: "no-store",
      });
      if (res.status === 404 || res.status === 410)
        return kill(
          ((await res.json().catch(() => ({}))) as { error?: Dead }).error ??
            "UNKNOWN_LINK",
        );
      if (!res.ok) throw new Error(String(res.status));
      const m = (await res.json()) as Manifest;
      const queued = new Set(
        pendingRef.current.map((p) => p.ticketId).filter(Boolean),
      );
      // les scans en attente restent comptés comme passés tant qu'ils ne sont pas synchronisés
      setManifest({
        ...m,
        tickets: m.tickets.map((tk) =>
          queued.has(tk.id) && tk.status === "VALID"
            ? { ...tk, status: "CHECKED_IN" }
            : tk,
        ),
      });
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, [token, kill]);

  const sync = useCallback(async () => {
    const queue = pendingRef.current;
    const withdrawals = redemptionsRef.current;
    if (queue.length === 0 && withdrawals.length === 0) return;
    try {
      const res = await fetch(`/api/scanner/${token}/sync`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deviceId,
          scans: queue,
          redemptions: withdrawals,
        }),
      });
      if (res.status === 404 || res.status === 410)
        return kill(
          ((await res.json().catch(() => ({}))) as { error?: Dead }).error ??
            "UNKNOWN_LINK",
        );
      if (!res.ok) throw new Error(String(res.status));
      const { results, redemptions: replayed = [] } = (await res.json()) as {
        results: Array<{ clientId: string }>;
        redemptions?: Array<{ clientId: string; refused: number }>;
      };
      const done = new Set(results.map((r) => r.clientId));
      setPending((p) => p.filter((x) => !done.has(x.clientId)));
      // retraits rejoués : ceux refusés (déjà retirés ailleurs ou remboursés) sont signalés au barman (RG-OPT-05)
      const synced = new Set(replayed.map((r) => r.clientId));
      setRedemptions((q) => q.filter((x) => !synced.has(x.clientId)));
      const nRefused = replayed.reduce((n, r) => n + r.refused, 0);
      if (nRefused > 0) setRefused((n) => n + nRefused);
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, [token, deviceId, kill]);

  useEffect(() => {
    if (gone) return forget(key); // RG-SCN-04 : lien expiré ou révoqué, la liste locale est effacée
    const cached = read(key);
    if (cached?.manifest) setManifest(cached.manifest);
    if (cached?.pending) setPending(cached.pending);
    if (cached?.redemptions) setRedemptions(cached.redemptions);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/scanner-sw.js", { scope: "/s/" })
        .catch(() => undefined);
    refresh();
    const onOnline = () => {
      setOnline(true);
      sync().then(refresh);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    // RG-SCN-04 : liste rafraîchie toutes les 30 secondes, file envoyée dès que possible
    const every = setInterval(() => {
      if (navigator.onLine) sync().then(refresh);
    }, 30_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(every);
    };
  }, [key, refresh, sync, gone]);

  useEffect(() => {
    if (manifest) write(key, { manifest, pending, redemptions });
    if (manifest && new Date(manifest.link.expiresAt) <= new Date())
      kill("EXPIRED");
  }, [key, manifest, pending, redemptions, kill]);

  useEffect(() => {
    let cancelled = false;
    if (manifest && query.includes("@"))
      sha256(`${manifest.salt}:${query.trim().toLowerCase()}`).then(
        (h) => !cancelled && setEmailHash(h),
      );
    else setEmailHash(null);
    return () => {
      cancelled = true;
    };
  }, [query, manifest]);

  const show = (f: Feedback) => {
    setFeedback(f);
    beep(f.kind);
    // billet valide : le scanner repart seul, comme avant ; un problème reste affiché jusqu'à « Scanner le suivant »
    // (le résultat n'occupe plus tout l'écran : il ne doit pas passer inaperçu)
    if (f.kind === "VALID" || f.kind === "CHECKED")
      setTimeout(() => setFeedback((cur) => (cur === f ? null : cur)), 1500);
  };
  const setLocal = (
    id: string,
    status: TicketStatus,
    checkedInAt: string | null,
  ) =>
    setManifest((m) =>
      m
        ? {
            ...m,
            tickets: m.tickets.map((tk) =>
              tk.id === id ? { ...tk, status, checkedInAt } : tk,
            ),
          }
        : m,
    );
  /** « Revendu : ce billet ne permet plus d'entrer. », ou la phrase seule quand la raison n'est pas connue. */
  const voidSentence = (reason: string | null, status: TicketStatus) => {
    const key = `void_${reason ?? (status === "REFUNDED" ? "REFUNDED" : "OTHER")}`;
    return t.has(key) && key !== "void_OTHER"
      ? t("voidSentence", { reason: t(key) })
      : t("voidSentenceOther");
  };
  const who = (tk: { holder: string; typeName: string }, more = ""): Line => ({
    text: `${tk.holder} · ${tk.typeName}${more}`,
    name: true,
  });
  /** « Billet 1 sur 2 » : la place du billet dans sa commande, d'après la liste du téléphone. */
  const position = (id: string): Line[] => {
    const tk = manifest?.tickets.find((x) => x.id === id);
    if (!manifest || !tk?.orderId) return [];
    const group = manifest.tickets.filter((x) => x.orderId === tk.orderId);
    return group.length > 1
      ? [
          {
            text: t("ticketOf", {
              n: group.indexOf(tk) + 1,
              total: group.length,
            }),
          },
        ]
      : [];
  };
  /** L'autre événement et sa date, dans la langue de l'appareil : « Les Marées en concert, mardi 19 janvier ». */
  const otherEventLabel = (r: ServerResult) =>
    r.otherEvent && r.otherEventWhen
      ? `${r.otherEvent}, ${new Intl.DateTimeFormat(locale, {
          weekday: "long",
          day: "numeric",
          month: "long",
          timeZone: r.otherEventWhen.timezone,
        }).format(new Date(r.otherEventWhen.startsAt))}`
      : r.otherEvent;

  const barCall = async (body: Record<string, unknown>) => {
    if (!navigator.onLine) throw new Error("OFFLINE");
    const res = await fetch(`/api/scanner/${token}/options`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, deviceId }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok)
      throw new Error(data?.error === "NOT_FOUND" ? "NOT_FOUND" : "FAILED");
    return data;
  };
  /** Sans réseau : le billet et ses options d'après la liste du téléphone, moins les retraits en attente (RG-OPT-05). */
  const localBar = async (input: {
    code?: string;
    shortCode?: string;
  }): Promise<BarView> => {
    if (!manifest) return { holder: null, options: [], error: "OFFLINE" };
    let tk: LocalTicket | undefined;
    if (input.code) {
      const h = await sha256(`${manifest.salt}:${input.code.trim()}`);
      tk = manifest.tickets.find((x) => x.codeHash === h);
    } else if (input.shortCode)
      tk = manifest.tickets.find(
        (x) => x.shortCode === shortOf(input.shortCode!),
      );
    let orderId = tk?.orderId ?? "";
    let holder = tk?.holder ?? null;
    if (!tk) {
      // options achetées sans billet : leur QR code de retrait (RG-OPT-03)
      const h = input.code
        ? await sha256(`${manifest.salt}:${input.code.trim()}`)
        : null;
      const pass = manifest.passes?.find(
        (x) =>
          (h !== null && x.codeHash === h) ||
          (!!input.shortCode && x.shortCode === shortOf(input.shortCode)),
      );
      if (!pass) return { holder: null, options: [], error: "NOT_FOUND" };
      orderId = pass.orderId;
      holder = pass.holder;
    }
    const queued = (id: string) =>
      redemptionsRef.current
        .filter((r) => r.orderOptionId === id)
        .reduce((n, r) => n + r.quantity, 0);
    const options = (manifest.options?.[orderId] ?? []).map((o) => ({
      ...o,
      redeemed: o.redeemed + queued(o.id),
      left: Math.max(0, o.left - queued(o.id)),
    }));
    return { holder, options, note: "OFFLINE_LIST" };
  };
  const barLookup = async (input: { code?: string; shortCode?: string }) => {
    try {
      setBar(
        await barCall({
          action: "lookup",
          code: input.code,
          shortCode: input.shortCode,
        }),
      );
    } catch (err) {
      const m = (err as Error).message;
      if (m === "NOT_FOUND")
        setBar({ holder: null, options: [], error: "NOT_FOUND" });
      else if (m === "FAILED")
        setBar({ holder: null, options: [], error: "FAILED" });
      else setBar(await localBar(input)); // sans réseau : la liste du téléphone
    }
  };
  /** Retrait mis en file d'attente, envoyé à la reconnexion ; le reste diminue aussitôt (RG-OPT-05). */
  const queueRedeem = (id: string) => {
    const line = bar?.options.find((o) => o.id === id);
    if (!line || line.left <= 0) return;
    setRedemptions((q) => [
      ...q,
      {
        clientId: crypto.randomUUID(),
        orderOptionId: id,
        quantity: 1,
        at: new Date().toISOString(),
      },
    ]);
    setBar((b) =>
      b
        ? {
            ...b,
            error: undefined,
            note: "QUEUED",
            options: b.options.map((o) =>
              o.id === id
                ? { ...o, left: o.left - 1, redeemed: o.redeemed + 1 }
                : o,
            ),
          }
        : b,
    );
    navigator.vibrate?.(60);
  };
  const barRedeem = async (id: string) => {
    if (
      bar?.note === "OFFLINE_LIST" ||
      bar?.note === "QUEUED" ||
      !navigator.onLine
    )
      return queueRedeem(id);
    try {
      const r = (await barCall({
        action: "redeem",
        orderOptionId: id,
        quantity: 1,
      })) as { left: number };
      setBar((b) =>
        b
          ? {
              ...b,
              error: undefined,
              options: b.options.map((o) =>
                o.id === id
                  ? { ...o, left: r.left, redeemed: o.quantity - r.left }
                  : o,
              ),
            }
          : b,
      );
      navigator.vibrate?.(60);
    } catch (err) {
      // réseau perdu pendant le retrait : mis en file d'attente ; refus du serveur : affiché
      if (
        (err as Error).message !== "FAILED" &&
        (err as Error).message !== "NOT_FOUND"
      )
        return queueRedeem(id);
      setBar((b) => (b ? { ...b, error: "FAILED" } : b));
    }
  };
  // douchette (lecteur laser USB ou Bluetooth) : elle tape le code très vite puis Entrée ; captée hors des champs de saisie.
  // Avant tout retour anticipé : le scan est appelé par une référence, mise à jour juste après sa définition.
  const scanRef = useRef<
    | ((input: {
        code?: string;
        method: PendingScan["method"];
      }) => Promise<unknown>)
    | null
  >(null);
  useEffect(() => {
    const reader = createKeyReader(
      (read) => void scanRef.current?.({ code: read.code, method: "QR" }),
    );
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable)
      )
        return;
      if (reader.key(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      reader.dispose();
    };
  }, []);
  // mode lecteur (Zebra, Honeywell, douchette) : caméra éteinte, champ de lecture invisible toujours prêt
  const [reader, setReader] = useState(false);
  const [readerTest, setReaderTest] = useState(false);
  const [lastRead, setLastRead] = useState<ReaderRead | null>(null);
  const readerField = useRef<HTMLInputElement>(null);
  const fieldReader = useRef<ReturnType<typeof createFieldReader> | null>(null);
  const readerTestRef = useRef(false);
  readerTestRef.current = readerTest;
  const readerOn = useRef(false);
  readerOn.current = reader;
  useEffect(() => {
    try {
      setReader(localStorage.getItem("evoly-scan:reader") === "1");
    } catch {
      /* stockage indisponible : caméra */
    }
  }, []);
  const setReaderMode = (on: boolean) => {
    setReader(on);
    setReaderTest(false);
    setLastRead(null);
    try {
      localStorage.setItem("evoly-scan:reader", on ? "1" : "0");
    } catch {
      /* choix non mémorisé */
    }
  };
  useEffect(() => {
    if (!reader) return;
    const r = createFieldReader(
      (read) => {
        if (readerTestRef.current) setLastRead(read);
        else void scanRef.current?.({ code: read.code, method: "QR" });
      },
      () => {
        if (readerField.current) readerField.current.value = "";
      },
    );
    fieldReader.current = r;
    readerField.current?.focus();
    return () => {
      r.dispose();
      fieldReader.current = null;
    };
  }, [reader]);
  const scan = async (input: {
    code?: string;
    shortCode?: string;
    ticketId?: string;
    method: PendingScan["method"];
  }) => {
    // une seconde et demie entre deux lectures (un QR code resté devant la caméra, un double appui) ; une entrée confirmée
    // dans la recherche (RG-SCN-07) passe toujours : sa fenêtre s'est fermée au premier appui, et la personne attend
    if (!manifest || (busy.current && input.method !== "LIST")) return;
    busy.current = true;
    setTimeout(() => (busy.current = false), 1500);
    if (barMode) return barLookup(input);
    const scannedAt = new Date().toISOString();
    let local: LocalTicket | undefined;
    if (input.code) {
      const h = await sha256(`${manifest.salt}:${input.code.trim()}`);
      local = manifest.tickets.find((tk) => tk.codeHash === h);
    } else if (input.shortCode)
      local = manifest.tickets.find(
        (tk) =>
          tk.shortCode !== "" && tk.shortCode === shortOf(input.shortCode!),
      );
    else if (input.ticketId)
      local = manifest.tickets.find((tk) => tk.id === input.ticketId);
    const raw = (input.code ?? input.shortCode)?.trim();
    if (!local && raw) {
      // code-barres d'un réseau tapé ou lu à la douchette : empreinte du code, casse indifférente
      for (const v of new Set([raw, raw.toUpperCase(), raw.toLowerCase()])) {
        const h = await sha256(`${manifest.salt}:${v}`);
        local =
          manifest.tickets.find(
            (tk) =>
              tk.codeHash === h ||
              (tk.groupHash != null &&
                tk.groupHash === h &&
                tk.status === "VALID"),
          ) ?? local;
        if (local) break;
      }
    }
    // réservation de plusieurs places : la place trouvée est entrée, la suivante du même code passe
    if (local?.groupHash && local.status === "CHECKED_IN")
      local =
        manifest.tickets.find(
          (tk) => tk.groupHash === local!.groupHash && tk.status === "VALID",
        ) ?? local;
    try {
      if (!navigator.onLine) throw new Error("hors ligne");
      const res = await fetch(`/api/scanner/${token}/scan`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...input, scannedAt, deviceId, verify }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.status === 404 || res.status === 410)
        return kill(
          ((await res.json().catch(() => ({}))) as { error?: Dead }).error ??
            "UNKNOWN_LINK",
        );
      if (res.status >= 500 || res.status === 429)
        throw new Error(String(res.status));
      const r = (await res.json()) as ServerResult;
      setOnline(true);
      if (r.error)
        return show({
          kind: "INVALID",
          title: t.has(`error_${r.error}`)
            ? t(`error_${r.error}`)
            : t("result_INVALID"),
          lines: [],
          offline: false,
        });
      if (r.ticket)
        setLocal(r.ticket.id, r.ticket.status, r.ticket.checkedInAt);
      const other = otherEventLabel(r);
      const lines: Line[] =
        r.result === "VALID" && r.ticket
          ? [
              who(r.ticket, verify ? ` · ${t("notValidated")}` : ""),
              ...position(r.ticket.id),
            ]
          : r.result === "ALREADY_USED"
            ? [
                ...(r.ticket ? [who(r.ticket)] : []),
                ...(r.firstScan
                  ? [
                      {
                        text: t(
                          r.firstScan.gate ? "scannedAtGate" : "scannedAt",
                          {
                            time: time(r.firstScan.at),
                            gate: r.firstScan.gate ?? "",
                          },
                        ),
                      },
                    ]
                  : []),
              ]
            : r.result === "VOID" && r.ticket
              ? [
                  { text: voidSentence(r.ticket.voidReason, r.ticket.status) },
                  who(r.ticket),
                ]
              : r.result === "WRONG_EVENT"
                ? other
                  ? [{ text: t("wrongEventSentence", { event: other }) }]
                  : []
                : r.result === "INVALID"
                  ? [
                      {
                        text: t(
                          input.method === "QR" ? "unknownQr" : "unknownCode",
                        ),
                      },
                    ]
                  : [];
      const checked = verify && r.result === "VALID";
      show({
        kind: checked ? "CHECKED" : r.result,
        title: t(checked ? "result_CHECKED" : `result_${r.result}`),
        lines,
        offline: false,
        ticket: r.ticket
          ? (manifest.tickets.find((tk) => tk.id === r.ticket!.id) ?? local)
          : null,
      });
    } catch {
      // RG-SCN-03 : validation locale, scan mis en file
      setOnline(false);
      const kind: Kind = !local
        ? "INVALID"
        : local.status === "VALID"
          ? verify
            ? "CHECKED"
            : "VALID"
          : local.status === "CHECKED_IN"
            ? "ALREADY_USED"
            : "VOID";
      if (kind === "VALID" && local) {
        setLocal(local.id, "CHECKED_IN", scannedAt);
        setPending((p) => [
          ...p,
          { clientId: uid(), ...input, ticketId: local!.id, scannedAt },
        ]);
      }
      const lines: Line[] = !local
        ? [{ text: t("unknownOffline") }]
        : kind === "ALREADY_USED"
          ? [
              who(local),
              ...(local.checkedInAt
                ? [{ text: t("scannedAt", { time: time(local.checkedInAt) }) }]
                : []),
            ]
          : kind === "VOID"
            ? [
                { text: voidSentence(local.voidReason, local.status) },
                who(local),
              ]
            : [
                who(
                  local,
                  `${local.network ? ` · ${local.network}` : ""}${kind === "CHECKED" ? ` · ${t("notValidated")}` : ""}`,
                ),
                ...position(local.id),
              ];
      show({
        kind,
        title: t(`result_${kind}`),
        lines,
        offline: true,
        ticket: local ?? null,
      });
    }
  };
  scanRef.current = scan;
  // Quand la hauteur manque (petit téléphone, texte agrandi), le viseur cède sa place au résultat après un scan,
  // comme dans la maquette (zone sous l'en-tête de moins de 43 rem). La caméra n'est jamais retirée de la page : le
  // viseur devient transparent et inerte, sa vidéo continue (Safari peut figer une vidéo masquée).
  const header = useRef<HTMLElement>(null);
  const [short, setShort] = useState(false);
  const ready = !dead && !!manifest;
  useEffect(() => {
    if (!ready) return;
    const measure = () => {
      const rem =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setShort(
        window.innerHeight - (header.current?.offsetHeight ?? 0) < 43 * rem,
      );
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ready]);

  if (dead) {
    return (
      <main
        style={NIGHT}
        className={`${scanScreen} grid place-items-center px-6 text-center`}
      >
        <div className="grid max-w-sm justify-items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-14 place-items-center rounded-[0.375rem] bg-[var(--scan-surface)]"
          >
            <ScanIcon className="size-7" />
          </span>
          <h1 className="font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance">
            {t(`dead_${dead}`)}
          </h1>
          <p className="text-[var(--scan-soft)]">{t("deadBody")}</p>
        </div>
      </main>
    );
  }
  if (!manifest) {
    return (
      <main
        style={NIGHT}
        className={`${scanScreen} grid place-items-center px-6 text-center`}
        aria-busy="true"
      >
        <p className="text-[var(--scan-soft)]">
          {online ? t("loading") : t("offlineNoData")}
        </p>
      </main>
    );
  }

  const live = manifest.tickets.filter(
    (tk) => tk.status === "VALID" || tk.status === "CHECKED_IN",
  );
  const present = live.filter((tk) => tk.status === "CHECKED_IN").length;
  const q = fold(query.trim());
  const results = manifest.link.allowManualSearch
    ? manifest.tickets
        .filter(
          (tk) =>
            !q ||
            fold(tk.holder).includes(q) ||
            fold(tk.buyer).includes(q) ||
            (tk.shortCode !== "" && tk.shortCode.startsWith(shortOf(query))) ||
            (emailHash != null && tk.emailHash === emailHash),
        )
        .sort((a, b) => a.holder.localeCompare(b.holder, locale))
        .slice(0, 60)
    : [];
  // le résultat se lit d'un coup d'œil : la couleur du cadre de visée et de la pastille
  const tone = (k: Kind) =>
    k === "VALID" || k === "CHECKED"
      ? "ok"
      : k === "ALREADY_USED"
        ? "warn"
        : "ko";
  const toneColor = {
    ok: "text-[var(--scan-ok)]",
    warn: "text-[var(--scan-warn)]",
    ko: "text-[var(--scan-ko)]",
  } as const;
  const searchable = tabs.includes("search");
  const sellable = tabs.includes("sell");
  const result = feedback && tab !== "sell" ? feedback : null;
  const next = () => {
    setFeedback(null);
    setTab("scan");
  };
  /** « Voir le billet » : le billet déjà scanné, retrouvé dans la recherche (son code court, sinon son nom). */
  const seeTicket = (tk: LocalTicket) => {
    setFeedback(null);
    setQuery(tk.shortCode || tk.holder);
    setTab("search");
  };
  const small =
    "inline-flex min-h-[2.625rem] shrink-0 items-center justify-center rounded-[0.9375rem] bg-[var(--scan-surface)] px-4 text-[0.9375rem] font-medium text-[var(--scan-ink)] transition-colors hover:bg-[var(--scan-surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--scan-ink)] disabled:cursor-not-allowed disabled:text-[var(--scan-mute)]";
  const notice =
    "flex items-start gap-3 rounded-[0.5625rem] bg-[var(--scan-surface)] px-4 py-3.5 text-[0.9375rem] leading-[1.45]";

  return (
    <main style={NIGHT} className={`${scanScreen} flex flex-col`}>
      <header
        ref={header}
        className="@container sticky top-0 z-10 bg-[var(--scan-bg)] pt-[env(safe-area-inset-top)]"
      >
        <div className="flex min-h-16 items-center gap-2 ps-2 pe-5 @max-[19rem]:flex-wrap @max-[19rem]:gap-y-1 @max-[19rem]:pb-2">
          <a
            href="/"
            aria-label={t("quit")}
            className="grid size-[2.625rem] shrink-0 place-items-center rounded-[0.9375rem] text-[var(--scan-ink)] transition-colors hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--scan-ink)]"
          >
            <CloseIcon className="size-5" />
          </a>
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere] @max-[19rem]:order-1 @max-[19rem]:basis-full @max-[19rem]:ps-3">
            <h1 className="font-display text-lg leading-[1.3] font-medium tracking-[-0.005em]">
              {manifest.event.title}
            </h1>
            <p className="text-sm text-[var(--scan-soft)]">
              {manifest.link.label}
            </p>
          </div>
          <p className="ms-auto shrink-0 text-right">
            <b className="block font-display text-2xl leading-[1.1] font-medium tabular-nums">
              {present}
            </b>
            <span className="sr-only">
              {" "}
              {t("present", { count: present })}{" "}
            </span>
            <span className="block text-sm text-[var(--scan-soft)] tabular-nums">
              {t("ofTotal", { total: live.length })}
            </span>
          </p>
        </div>
      </header>

      <div className="@container relative flex flex-1 flex-col gap-6 px-5 pt-6 @max-[19rem]:pt-4">
        {verify ? (
          <p role="status" className={notice}>
            {t("checkBanner")}
          </p>
        ) : null}
        {!online ? (
          // sans réseau, rien ne s'arrête : l'avis le dit, sans bloquer
          <div role="status" className={notice}>
            <WifiOffIcon className="mt-px size-5 shrink-0 text-[var(--scan-warn)]" />
            <p className="min-w-0 flex-[1_1_12rem]">
              <b className="font-medium">{t("offline")}.</b>{" "}
              {t("offlineNotice", { count: pending.length })}
            </p>
          </div>
        ) : pending.length > 0 ? (
          <p role="status" className={notice}>
            {t("pending", { count: pending.length })}
          </p>
        ) : null}

        {tab === "scan" ? (
          <>
            {reader ? (
              <div className="grid gap-3 rounded-[1.125rem] bg-[var(--scan-surface)] p-5">
                <p className="font-display text-lg leading-[1.3] font-medium">
                  {readerTest ? t("readerTestHint") : t("readerReady")}
                </p>
                <input
                  ref={readerField}
                  data-reader=""
                  aria-label={t("readerField")}
                  inputMode="none"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="sr-only"
                  onInput={(e) =>
                    fieldReader.current?.input(
                      (e.target as HTMLInputElement).value,
                    )
                  }
                  onKeyDown={(e) => {
                    if (fieldReader.current?.key(e.key)) e.preventDefault();
                  }}
                  onBlur={() =>
                    window.setTimeout(() => {
                      const a = document.activeElement;
                      if (readerOn.current && (!a || a === document.body))
                        readerField.current?.focus();
                    }, 300)
                  }
                />
                {readerTest && lastRead ? (
                  <p
                    role="status"
                    className="grid gap-1 rounded-[0.75rem] bg-[var(--scan-ink)] p-3 text-[var(--scan-bg)]"
                  >
                    <span className="font-mono text-lg break-all">
                      {t("readerTestResult", { code: lastRead.code })}
                    </span>
                    <span className="text-sm">
                      {t("readerTestHow", {
                        how: t(`readerHow_${lastRead.how}`),
                        end: t(`readerEnd_${lastRead.end}`),
                        ms: lastRead.ms,
                      })}
                    </span>
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setReaderTest((v) => !v);
                    setLastRead(null);
                    readerField.current?.focus();
                  }}
                  className={`${small} justify-self-start bg-[var(--scan-surface-2)]`}
                >
                  {readerTest ? t("readerTestEnd") : t("readerTest")}
                </button>
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">
                    {t("readerGuide")}
                  </summary>
                  <ul className="mt-2 grid list-disc gap-1.5 ps-5 text-[var(--scan-soft)]">
                    <li>{t("readerGuideZebra")}</li>
                    <li>{t("readerGuideHoneywell")}</li>
                    <li>{t("readerGuideOther")}</li>
                    <li>{t("readerGuideTest")}</li>
                  </ul>
                </details>
              </div>
            ) : (
              <div
                inert={!!(result && short)}
                className={
                  result && short
                    ? "pointer-events-none absolute inset-x-5 top-4 opacity-0"
                    : result
                      ? ""
                      : "@max-[19rem]:order-first"
                }
              >
                <CameraScanner
                  paused={!!feedback}
                  tone={result && !barMode ? tone(result.kind) : "idle"}
                  onCode={(value) => scan({ code: value, method: "QR" })}
                />
              </div>
            )}
          </>
        ) : null}

        {result ? (
          <div
            key={`${result.kind}-${result.title}-${result.lines.map((l) => l.text).join("|")}`}
            role={tone(result.kind) === "ok" ? "status" : "alert"}
            data-testid="scan-feedback"
            className="flex items-start gap-4 rounded-[1.125rem] bg-[var(--scan-surface)] p-6 @max-[19rem]:flex-wrap @max-[19rem]:gap-y-2 @max-[19rem]:p-4"
          >
            <StateMark
              tone={tone(result.kind)}
              className={`-mt-[0.3rem] size-10 shrink-0 @max-[19rem]:mt-0 @max-[19rem]:size-7 ${toneColor[tone(result.kind)]}`}
            />
            <div className="@container grid min-w-0 flex-1 gap-1 [overflow-wrap:anywhere] @max-[19rem]:basis-40">
              <p className="font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance @max-[14rem]:hyphens-auto">
                {result.title}
              </p>
              {result.lines.map((l, i) => (
                <p
                  key={i}
                  className={`${i === 0 ? "" : "text-sm"} text-[var(--scan-soft)] ${l.name ? "" : "@max-[14rem]:hyphens-auto"}`}
                >
                  {l.text}
                </p>
              ))}
              {result.offline ? (
                <p className="text-sm text-[var(--scan-soft)]">
                  {t("offlineScan")}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {barMode && tab === "scan" ? (
          <section
            aria-live="polite"
            aria-label={t("modeBar")}
            className="grid gap-3 rounded-[1.125rem] bg-[var(--scan-surface)] p-4"
          >
            {!bar ? (
              <p className="text-sm text-[var(--scan-soft)]">{t("barHint")}</p>
            ) : null}
            {refused > 0 ? (
              <p
                role="alert"
                className="rounded-[0.5625rem] bg-[var(--scan-surface-2)] p-3 text-sm font-medium text-[var(--scan-warn)]"
              >
                {t("barRefused", { count: refused })}
              </p>
            ) : null}
            {bar?.note ? (
              <p role="status" className="text-sm text-[var(--scan-soft)]">
                {t(`bar_${bar.note}`)}
                {redemptions.length > 0
                  ? ` ${t("barPending", { count: redemptions.length })}`
                  : ""}
              </p>
            ) : null}
            {bar?.holder ? (
              <p className="font-display text-lg leading-[1.3] font-medium">
                {bar.holder}
              </p>
            ) : null}
            {bar?.error ? (
              <p
                role="alert"
                className="text-sm font-medium text-[var(--scan-ko)]"
              >
                {t(`bar_${bar.error}`)}
              </p>
            ) : null}
            {bar && !bar.error && bar.options.length === 0 ? (
              <p className="text-sm text-[var(--scan-soft)]">{t("barEmpty")}</p>
            ) : null}
            {bar?.options.length ? (
              <ul className="grid">
                {bar.options.map((o) => (
                  <li
                    key={o.id}
                    className="flex items-center justify-between gap-3 border-t border-[var(--scan-line)] py-3"
                  >
                    <div className="grid min-w-0">
                      <span className="font-medium">{o.name}</span>
                      <span className="text-sm text-[var(--scan-soft)] tabular-nums">
                        {t("barLeft", { left: o.left, quantity: o.quantity })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => barRedeem(o.id)}
                      disabled={o.left === 0}
                      className={`${small} bg-[var(--scan-ink)] text-[var(--scan-bg)] hover:bg-[var(--scan-ink-hover)] disabled:bg-[var(--scan-surface-2)]`}
                    >
                      {t("barRedeem")}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {tab === "scan" ? (
          <>
            {!result && !reader ? (
              <p className="text-center text-sm text-[var(--scan-soft)]">
                {t("aim")}
              </p>
            ) : null}
          </>
        ) : null}
        {tab === "sell" && manifest.sale ? (
          <SellPanel token={token} deviceId={deviceId} sale={manifest.sale} />
        ) : null}

        {tab === "search" ? (
          <section className="grid gap-3">
            <label className="sr-only" htmlFor="search">
              {t("searchLabel")}
            </label>
            <input
              id="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchLabel")}
              autoComplete="off"
              className={`${scanField} w-full`}
            />
            <ul className="grid">
              {results.map((tk) => (
                <li
                  key={tk.id}
                  className="flex items-center justify-between gap-3 border-b border-[var(--scan-line)] py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium [overflow-wrap:anywhere]">
                      {tk.holder}
                    </p>
                    <p className="text-sm text-[var(--scan-soft)] [overflow-wrap:anywhere]">
                      {tk.typeName} ·{" "}
                      {tk.shortCode ? (
                        <span className="font-mono">{tk.shortCode}</span>
                      ) : (
                        tk.network
                      )}
                    </p>
                  </div>
                  {barMode && tk.status !== "VOID" ? (
                    // bar et options : ouvrir les options, y compris d'une personne déjà entrée ;
                    // un billet vendu par un réseau n'a jamais d'option
                    tk.orderId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTab("scan"); // les options s'affichent dans l'onglet du scanner
                          // par le code court du billet : la recherche des options du bar ne lit que
                          // le code ou le code court (en ligne comme hors connexion)
                          void barLookup({ shortCode: tk.shortCode });
                        }}
                        className={small}
                      >
                        {t("barOpen")}
                      </button>
                    ) : (
                      <span className="shrink-0 text-sm text-[var(--scan-soft)]">
                        {t("barNoOptions")}
                      </span>
                    )
                  ) : tk.status === "VALID" ? (
                    <button
                      type="button"
                      onClick={() => setConfirm(tk)}
                      className={small}
                    >
                      {t(verify ? "check" : "checkInButton")}
                    </button>
                  ) : (
                    <span className="shrink-0 text-sm text-[var(--scan-soft)]">
                      {tk.status === "CHECKED_IN"
                        ? t("alreadyShort", {
                            time: tk.checkedInAt ? time(tk.checkedInAt) : "",
                          })
                        : t("result_VOID")}
                    </span>
                  )}
                </li>
              ))}
              {results.length === 0 ? (
                <li className="py-6 text-center text-[var(--scan-soft)]">
                  {t("noResults")}
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}

        {tab === "scan" ? (
          <>
            <form
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!code.trim()) return;
                scan({ shortCode: code, method: "MANUAL_CODE" });
                setCode("");
              }}
            >
              <label className="sr-only" htmlFor="short-code">
                {t("shortCode")}
              </label>
              <input
                id="short-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t("shortCode")}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className={`${scanField} font-mono tracking-[0.15em] uppercase`}
              />
              <button type="submit" className={scanBtn.secondary}>
                {verify ? t("check") : t("validate")}
              </button>
            </form>
          </>
        ) : null}
        {tab === "sell" || result ? null : (
          // les réglages de la soirée, choisis une fois : le mode (entrée, vérification, bar) et la caméra ou le lecteur ;
          // masqués pendant un résultat, que la barre du bas recouvrirait au téléphone
          <div className="flex flex-wrap items-center gap-3">
            {manifest.link.checkOnly ? null : (
              <div
                role="group"
                aria-label={t("modeLabel")}
                className={segmented}
              >
                <button
                  type="button"
                  aria-pressed={!checkMode && !barMode}
                  onClick={() => {
                    setCheckMode(false);
                    setBarMode(false);
                  }}
                  className={segment(!checkMode && !barMode)}
                >
                  {t("modeEntry")}
                </button>
                <button
                  type="button"
                  aria-pressed={checkMode}
                  onClick={() => {
                    setCheckMode(true);
                    setBarMode(false);
                  }}
                  className={segment(checkMode)}
                >
                  {t("modeCheck")}
                </button>
                {manifest.hasOptions ? (
                  <button
                    type="button"
                    aria-pressed={barMode}
                    onClick={() => {
                      setBarMode(true);
                      setCheckMode(false);
                      setBar(null);
                    }}
                    className={segment(barMode)}
                  >
                    {t("modeBar")}
                  </button>
                ) : null}
              </div>
            )}
            {tab === "scan" ? (
              <div
                role="group"
                aria-label={t("readerSwitch")}
                className={segmented}
              >
                <button
                  type="button"
                  aria-pressed={!reader}
                  onClick={() => setReaderMode(false)}
                  className={segment(!reader)}
                >
                  {t("readerCamera")}
                </button>
                <button
                  type="button"
                  aria-pressed={reader}
                  onClick={() => setReaderMode(true)}
                  className={segment(reader)}
                >
                  {t("readerMode")}
                </button>
              </div>
            ) : null}
          </div>
        )}
        {/* l'action garde sa place en bas de l'écran, sous le pouce, quel que soit le résultat */}
        <div className="sticky bottom-0 mt-auto grid gap-3 bg-[var(--scan-bg)] pt-2 pb-[max(env(safe-area-inset-bottom),1.5rem)] shadow-[0_-16px_16px_var(--scan-bg)] empty:hidden">
          {result ? (
            <>
              {result.kind === "ALREADY_USED" && result.ticket && searchable ? (
                <button
                  type="button"
                  onClick={() => seeTicket(result.ticket!)}
                  className={`${scanBtn.secondary} w-full`}
                >
                  {t("seeTicket")}
                </button>
              ) : null}
              <button
                type="button"
                onClick={next}
                className={`${scanBtn.primary} w-full`}
              >
                {t("next")}
              </button>
            </>
          ) : tab === "scan" ? (
            searchable || sellable ? (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
                {searchable ? (
                  <button
                    type="button"
                    onClick={() => setTab("search")}
                    className={scanBtn.secondary}
                  >
                    {t("tab_search")}
                  </button>
                ) : null}
                {sellable ? (
                  <button
                    type="button"
                    onClick={() => setTab("sell")}
                    className={scanBtn.secondary}
                  >
                    {t("tab_sell")}
                  </button>
                ) : null}
              </div>
            ) : null
          ) : (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
              <button
                type="button"
                onClick={() => setTab("scan")}
                className={scanBtn.secondary}
              >
                {t("tab_scan")}
              </button>
              {tab === "search" && sellable ? (
                <button
                  type="button"
                  onClick={() => setTab("sell")}
                  className={scanBtn.secondary}
                >
                  {t("tab_sell")}
                </button>
              ) : null}
              {tab === "sell" && searchable ? (
                <button
                  type="button"
                  onClick={() => setTab("search")}
                  className={scanBtn.secondary}
                >
                  {t("tab_search")}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {confirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-30 grid place-items-end bg-black/60 p-4 sm:place-items-center"
        >
          <div className="grid w-full max-w-sm gap-4 rounded-[1.125rem] bg-[var(--scan-surface)] p-5 shadow-[0_0_0_1px_var(--scan-line)]">
            <p
              id="confirm-title"
              className="font-display text-lg leading-[1.3] font-medium"
            >
              {t(verify ? "checkConfirm" : "confirmTitle", {
                name: confirm.holder,
              })}
            </p>
            <p className="text-sm text-[var(--scan-soft)]">
              {t("confirmBody", {
                type: confirm.typeName,
                code: confirm.shortCode,
              })}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className={`${scanBtn.secondary} bg-[var(--scan-surface-2)]`}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirm;
                  setConfirm(null);
                  scan({ ticketId: target.id, method: "LIST" });
                }}
                className={scanBtn.primary}
              >
                {t("confirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
