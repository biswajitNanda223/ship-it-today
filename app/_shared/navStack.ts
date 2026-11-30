"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

/* Remembers the pages visited in this tab, so a Back button can tell the difference between
   "there is a previous page on this site" and "I arrived here directly", in which case it goes home. */

const KEY = "ship-it-today:nav-stack";
let stack: string[] = [];
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(raw)) stack = raw.filter((x): x is string => typeof x === "string");
  } catch {
    stack = [];
  }
}

function save() {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-60)));
  } catch {
    /* private mode: the in-memory stack still works for this page view */
  }
  subs.forEach((f) => f());
}

/** Record a navigation. Going back to the page before the current one pops it instead of growing the stack. */
export function trackPath(path: string) {
  load();
  if (stack[stack.length - 1] === path) return;
  if (stack[stack.length - 2] === path) stack.pop();
  else stack.push(path);
  save();
}

const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => subs.delete(cb);
};
const snapshot = () => {
  load();
  return stack.length > 1;
};

/** True when the browser has an earlier page of this site to go back to. Also records the current page. */
export function useCanGoBack(): boolean {
  const pathname = usePathname();
  useEffect(() => {
    trackPath(pathname);
  }, [pathname]);
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
