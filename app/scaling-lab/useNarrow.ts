"use client";

import { useSyncExternalStore } from "react";

const Q = "(max-width: 700px)";
const sub = (cb: () => void) => {
  const m = window.matchMedia(Q);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** True on phone-sized viewports. Server render and first paint assume desktop. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    sub,
    () => window.matchMedia(Q).matches,
    () => false,
  );
}
