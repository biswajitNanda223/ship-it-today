"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Registers the service worker (production only), asks it to cache these pages for offline use,
 *  and prefetches them while the browser is idle so navigation feels instant. */
export function useOfflineWarm(urls: readonly string[]) {
  const router = useRouter();
  const key = urls.join("|");
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const list = key.split("|");
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => reg.active?.postMessage({ type: "warm", urls: list }))
        .catch(() => undefined);
    }
    const warm = () => list.forEach((u) => router.prefetch(u));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 1800);
    return () => window.clearTimeout(id);
  }, [key, router]);
}
