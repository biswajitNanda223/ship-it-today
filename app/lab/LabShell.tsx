"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CatalogItem } from "./catalog";
import { resolveTheme, setPrefs, usePrefs } from "./store";
import type { Mode } from "./types";

function modeFromPath(path: string): Mode | null {
  if (path.startsWith("/lab/design")) return "design";
  if (path.startsWith("/lab/protocols")) return "protocols";
  return null;
}

/* ---------- command palette ---------- */

function Palette({ items, onClose }: { items: CatalogItem[]; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return items;
    return items
      .map((i) => {
        const title = i.title.toLowerCase();
        let score = 0;
        if (title.startsWith(t)) score += 6;
        else if (title.includes(t)) score += 4;
        if (i.group.toLowerCase().includes(t)) score += 2;
        if (i.blurb.toLowerCase().includes(t)) score += 2;
        if (i.keywords.includes(t)) score += 1;
        return { i, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.i);
  }, [items, q]);

  const open = (i: CatalogItem) => {
    router.push(i.href);
    onClose();
  };

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${idx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [idx]);

  return (
    <div className="lab-overlay">
      <button type="button" className="lab-overlay-bg" aria-label="Close search" tabIndex={-1} onClick={onClose} />
      <div className="lab-palette" role="dialog" aria-modal="true" aria-label="Search lessons">
        <input
          ref={input}
          value={q}
          placeholder="Search lessons, protocols, concepts…"
          aria-label="Search"
          onChange={(e) => {
            setQ(e.target.value);
            setIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            else if (e.key === "ArrowDown") {
              e.preventDefault();
              setIdx((n) => Math.min(n + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIdx((n) => Math.max(n - 1, 0));
            } else if (e.key === "Enter" && results[idx]) open(results[idx]);
          }}
        />
        <ul ref={list} role="listbox">
          {results.length === 0 && <li className="empty">Nothing matches “{q}”.</li>}
          {results.map((r, i) => (
            // keyboard handling lives on the search input (combobox pattern), so options only need the pointer handler
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li key={r.href} data-i={i} role="option" aria-selected={i === idx} className={i === idx ? "on" : ""} onMouseEnter={() => setIdx(i)} onClick={() => open(r)}>
              <span className={`tag ${r.mode}`}>{r.mode === "design" ? "Design" : "Protocol"}</span>
              <span className="t">{r.title}</span>
              <span className="g">{r.group}</span>
            </li>
          ))}
        </ul>
        <div className="lab-palette-foot">
          <kbd>↑</kbd>
          <kbd>↓</kbd> navigate <kbd>↵</kbd> open <kbd>esc</kbd> close
        </div>
      </div>
    </div>
  );
}

/* ---------- shell ---------- */

export function LabShell({ catalog, children }: { catalog: CatalogItem[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const prefs = usePrefs();
  const pathMode = modeFromPath(pathname);
  const [pickedMode, setPickedMode] = useState<Mode>("design");
  const mode = pathMode ?? pickedMode;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const navOpen = openAt === pathname; // closes by itself when the route changes

  // theme
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.labTheme = resolveTheme(prefs.theme);
    };
    apply();
    if (prefs.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [prefs.theme]);

  // offline support + warm every lesson route once the browser is idle
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => reg.active?.postMessage({ type: "warm", urls: ["/lab", ...catalog.map((c) => c.href)] }))
        .catch(() => undefined);
    }
    const warm = () => catalog.forEach((c) => router.prefetch(c.href));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 1800);
    return () => window.clearTimeout(id);
  }, [catalog, router]);

  // ⌘K / Ctrl+K / "/" open search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, CatalogItem[]>();
    for (const c of catalog.filter((c) => c.mode === mode)) map.set(c.group, [...(map.get(c.group) ?? []), c]);
    return [...map.entries()];
  }, [catalog, mode]);

  const doneCount = catalog.filter((c) => prefs.done[`${c.mode}/${c.slug}`]).length;
  const pct = catalog.length ? doneCount / catalog.length : 0;
  const theme = resolveTheme(prefs.theme);

  return (
    <div className="lab">
      <a className="lab-skip" href="#lab-content">
        Skip to content
      </a>
      <header className="lab-top">
        <button type="button" className="lab-icon-btn lab-burger" aria-label="Open lesson list" aria-expanded={navOpen} onClick={() => setOpenAt(navOpen ? null : pathname)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <Link className="lab-brand" href="/lab">
          <span className="lab-mark">S</span>
          <span className="lab-brand-text">
            ship<i>.</i>it<i>.</i>today <em>lab</em>
          </span>
        </Link>

        <nav className="lab-modes" aria-label="Lab sections">
          {(["design", "protocols"] as const).map((m) => {
            const first = catalog.find((c) => c.mode === m);
            return (
              <Link key={m} href={first?.href ?? "/lab"} className={mode === m ? "on" : ""} aria-current={pathMode === m ? "page" : undefined} onClick={() => setPickedMode(m)}>
                {m === "design" ? "Design" : "Protocols"}
              </Link>
            );
          })}
        </nav>

        <button type="button" className="lab-search" onClick={() => setPaletteOpen(true)} aria-label="Search lessons">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.500-3.500" />
          </svg>
          <span>Search lessons…</span>
          <kbd>⌘K</kbd>
        </button>

        <div className="lab-top-right">
          <span className="lab-progress" title={`${doneCount} of ${catalog.length} lessons finished`}>
            <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
              <circle cx="18" cy="18" r="14" className="trk" />
              <circle cx="18" cy="18" r="14" className="bar" strokeDasharray={`${pct * 88} 88`} transform="rotate(-90 18 18)" />
            </svg>
            <b>
              {doneCount}/{catalog.length}
            </b>
          </span>
          <button type="button" className="lab-icon-btn" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setPrefs({ theme: theme === "dark" ? "light" : "dark" })}>
            {theme === "dark" ? (
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z" />
              </svg>
            )}
          </button>
          <Link className="lab-home" href="/">
            ← World map
          </Link>
        </div>
      </header>

      <div className="lab-body">
        <button type="button" tabIndex={-1} aria-label="Close lesson list" className={`lab-scrim${navOpen ? " on" : ""}`} onClick={() => setOpenAt(null)} />
        <aside className={`lab-nav${navOpen ? " open" : ""}`} aria-label="Lessons">
          <div className="lab-nav-head">
            <span>{mode === "design" ? "System design" : "Internet protocols"}</span>
            <small>{catalog.filter((c) => c.mode === mode).length} lessons</small>
          </div>
          {groups.map(([group, items]) => {
            const key = `${mode}:${group}`;
            const closed = prefs.collapsed[key];
            const finished = items.filter((i) => prefs.done[`${i.mode}/${i.slug}`]).length;
            return (
              <div className="lab-group" key={key}>
                <button type="button" className="lab-group-btn" aria-expanded={!closed} onClick={() => setPrefs((p) => ({ collapsed: { ...p.collapsed, [key]: !p.collapsed[key] } }))}>
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={closed ? "" : "open"}>
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                  {group}
                  <small>
                    {finished}/{items.length}
                  </small>
                </button>
                {!closed && (
                  <ul>
                    {items.map((i) => {
                      const active = pathname === i.href;
                      const isDone = prefs.done[`${i.mode}/${i.slug}`];
                      return (
                        <li key={i.href}>
                          <Link href={i.href} className={active ? "on" : ""} aria-current={active ? "page" : undefined}>
                            <span className={`tick${isDone ? " done" : ""}`} aria-hidden="true">
                              {isDone ? "✓" : ""}
                            </span>
                            <span className="nm">{i.title.split(" — ")[0]}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
          <p className="lab-nav-foot">
            <kbd>←</kbd>
            <kbd>→</kbd> step · <kbd>space</kbd> play · <kbd>/</kbd> search
          </p>
        </aside>

        <div id="lab-content" className="lab-content" role="main" tabIndex={-1}>
          {children}
        </div>
      </div>

      {paletteOpen && <Palette items={catalog} onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
