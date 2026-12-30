"use client";

import type { PrefetchOptions } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FRESH_MS, pageToPrepare, PREPARED_SECONDS } from "@/lib/preparePages";

/** Le temps qu'un pointeur doit rester sur un lien : traverser une liste ne prépare pas toutes ses pages. */
const HOVER_MS = 65;

/** Au-delà, la page cliquée ne s'est pas ouverte (redirection, clic annulé) : rien à relire. */
const SHOWN_MS = 5_000;

/**
 * La page suivante prête avant le clic : dès qu'un lien interne est survolé, ou touché du doigt, le serveur la prépare et
 * Next.js la garde ; au clic, elle s'affiche sans l'attendre. Préparée depuis plus de deux secondes, elle est relue
 * aussitôt affichée : un prix ou un nombre de places n'est jamais plus vieux que sur une page qu'on vient d'ouvrir.
 */
export function PreparePages() {
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    const options = {
      signal: controller.signal,
      capture: true,
      passive: true,
    } as const;
    const prepared = new Map<string, number>();
    let hovered: Element | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const link = (e: Event) =>
      e.target instanceof Element
        ? e.target.closest<HTMLAnchorElement>("a[href]")
        : null;
    const page = (a: HTMLAnchorElement) =>
      pageToPrepare(
        {
          href: a.href,
          target: a.target,
          download: a.hasAttribute("download"),
        },
        location.href,
      );
    const prepare = (a: HTMLAnchorElement) => {
      const href = page(a);
      if (!href) return;
      const at = prepared.get(href);
      const now = performance.now();
      if (at !== undefined && now - at < PREPARED_SECONDS * 1_000) return;
      prepared.set(href, now);
      router.prefetch(href, { kind: "full" } as unknown as PrefetchOptions);
    };
    // demandée pendant la navigation, la relecture serait attendue avec elle : la page s'affiche d'abord
    const refreshOnceShown = (href: string) => {
      const limit = performance.now() + SHOWN_MS;
      const look = () => {
        if (controller.signal.aborted || performance.now() > limit) return;
        if (location.pathname + location.search === href)
          setTimeout(router.refresh, 0);
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    };
    addEventListener(
      "pointerover",
      (e) => {
        const a = e.pointerType === "mouse" ? link(e) : null;
        if (a === hovered) return;
        clearTimeout(timer);
        hovered = a;
        if (a) timer = setTimeout(prepare, HOVER_MS, a);
      },
      options,
    );
    addEventListener(
      "pointerdown",
      (e) => {
        const a = e.button === 0 ? link(e) : null;
        if (a) prepare(a);
      },
      options,
    );
    addEventListener(
      "click",
      (e) => {
        const a = link(e);
        const href = a && page(a);
        const at = href ? prepared.get(href) : undefined;
        if (!href || at === undefined) return;
        prepared.delete(href);
        if (performance.now() - at > FRESH_MS) refreshOnceShown(href);
      },
      options,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [router]);
  return null;
}
