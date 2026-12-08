"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { resolveTheme, setPrefs, useIsDark, usePrefs } from "../_lab/store";
import { NavTracker } from "../_shared/HomeBack";

export interface SearchItem {
  title: string;
  href: string;
  group: string;
  meta?: string;
}

const sections = [
  ["system-design", "System design"],
  ["networking", "Networking"],
  ["academy", "Academy"],
  ["api-lab", "API Lab"],
  ["scaling-lab", "Scaling lab"],
] as const;

function Search({ items, onClose }: { items: SearchItem[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(
    () =>
      list.current
        ?.querySelector<HTMLElement>(`[data-i="${idx}"]`)
        ?.scrollIntoView({ block: "nearest" }),
    [idx],
  );

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return items.slice(0, 40);
    return items
      .map((i) => {
        const title = i.title.toLowerCase();
        let score = 0;
        if (title.startsWith(t)) score += 6;
        else if (title.includes(t)) score += 4;
        if (i.group.toLowerCase().includes(t)) score += 2;
        if ((i.meta ?? "").toLowerCase().includes(t)) score += 1;
        return { i, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 40)
      .map((x) => x.i);
  }, [items, q]);

  return (
    <div className="hm-overlay">
      <button
        type="button"
        className="hm-overlay-bg"
        aria-label="Close search"
        tabIndex={-1}
        onClick={onClose}
      />
      <div className="hm-search" role="dialog" aria-modal="true" aria-label="Search the whole site">
        <input
          ref={input}
          value={q}
          placeholder="Search lessons, protocols, guides, APIs…"
          aria-label="Search the whole site"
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
            } else if (e.key === "Enter" && results[idx]) window.location.assign(results[idx].href);
          }}
        />
        <ul ref={list} role="listbox">
          {results.length === 0 && <li className="empty">Nothing matches “{q}”.</li>}
          {results.map((r, i) => (
            <li
              key={r.href}
              data-i={i}
              role="option"
              aria-selected={i === idx}
              className={i === idx ? "on" : ""}
              onMouseEnter={() => setIdx(i)}
            >
              <Link href={r.href} onClick={onClose}>
                <span className="tag">{r.group}</span>
                <span className="t">{r.title}</span>
                <span className="g">{r.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="hm-search-foot">
          <kbd>↑</kbd>
          <kbd>↓</kbd> navigate <kbd>↵</kbd> open <kbd>esc</kbd> close
        </div>
      </div>
    </div>
  );
}

export function HomeHeader({ items }: { items: SearchItem[] }) {
  const prefs = usePrefs();
  const dark = useIsDark();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("");

  // keep the theme attribute in step with the saved preference
  useEffect(() => {
    document.documentElement.dataset.labTheme = resolveTheme(prefs.theme);
  }, [prefs.theme]);

  // ⌘K, Ctrl+K and "/" open search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing =
        el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // highlight the section being read
  useEffect(() => {
    const els = sections
      .map(([id]) => document.getElementById(id))
      .filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-40% 0px -50% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  return (
    <>
      <NavTracker />
      <header className="hm-head">
        <div className="hm-head-in">
          <Link href="/" className="hm-brand" aria-label="Ship It Today home">
            <span className="hm-mark">S</span>
            <span>
              ship<i>.</i>it<i>.</i>today
            </span>
          </Link>
          <nav aria-label="Main">
            {sections.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className={active === id ? "on" : ""}
                aria-current={active === id ? "location" : undefined}
              >
                {label}
              </a>
            ))}
            <a href="#sitemap">Site map</a>
          </nav>
          <div className="hm-tools">
            <button
              type="button"
              className="hm-search-btn"
              onClick={() => setOpen(true)}
              aria-label="Search the whole site"
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span>Search</span>
              <kbd>⌘K</kbd>
            </button>
            <button
              type="button"
              className="hm-icon"
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => setPrefs({ theme: dark ? "light" : "dark" })}
            >
              {dark ? (
                <svg
                  viewBox="0 0 24 24"
                  width="17"
                  height="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  width="17"
                  height="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
                </svg>
              )}
            </button>
          </div>
        </div>
        <span className="hm-progress" aria-hidden="true" />
      </header>
      {open && <Search items={items} onClose={() => setOpen(false)} />}
    </>
  );
}
