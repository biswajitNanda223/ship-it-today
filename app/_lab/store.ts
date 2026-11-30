"use client";

import { useSyncExternalStore } from "react";

/* Tiny persistent store: progress, theme, speed and what was open last.
   Backed by localStorage so it survives reloads and syncs across tabs,
   exposed through useSyncExternalStore so React never sees a torn read. */

export interface Prefs {
  theme: "light" | "dark" | "system";
  speed: number;
  done: Record<string, true>;
  last: string | null;
  collapsed: Record<string, boolean>;
  lang: string;
  /** protocol explorer: hide everything except the diagram */
  diagramOnly: boolean;
  /** protocol explorer: hide the protocol list */
  listHidden: boolean;
  /** practice answers: question id -> chosen option index */
  answers: Record<string, number>;
}

const KEY = "ship-it-today:lab:v1";
const DEFAULTS: Prefs = { theme: "system", speed: 1, done: {}, last: null, collapsed: {}, lang: "en", diagramOnly: false, listHidden: false, answers: {} };

let state: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    /* private mode or corrupt value: fall back to defaults */
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try {
      state = { ...DEFAULTS, ...(JSON.parse(e.newValue ?? "{}") as Partial<Prefs>) };
    } catch {
      state = DEFAULTS;
    }
    listeners.forEach((l) => l());
  });
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const getSnapshot = () => {
  load();
  return state;
};
const getServerSnapshot = () => DEFAULTS;

export function setPrefs(patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  load();
  const next = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* quota or blocked: the in-memory state still works for this session */
  }
  listeners.forEach((l) => l());
}

export const usePrefs = () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

export function resolveTheme(t: Prefs["theme"]): "light" | "dark" {
  if (t !== "system") return t;
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** True when the page is currently dark. Reads the attribute the theme script and the shell maintain,
 *  and renders light on the server, so there is no hydration mismatch for dark-mode visitors. */
export function useIsDark(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-lab-theme"] });
      return () => mo.disconnect();
    },
    () => document.documentElement.dataset.labTheme === "dark",
    () => false,
  );
}
