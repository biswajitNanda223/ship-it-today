"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CatalogItem } from "./catalog";
import { HomeBack } from "../_shared/HomeBack";
import { isRtl, LANGS, useT } from "./i18n";
import { resolveTheme, setPrefs, useIsDark, usePrefs } from "./store";
import type { Mode } from "./types";

/* ---------- command palette ---------- */

function Palette({ items, onClose, placeholder }: { items: CatalogItem[]; onClose: () => void; placeholder: string }) {
  const router = useRouter();
  const t = useT();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items
      .map((i) => {
        const title = i.title.toLowerCase();
        let score = 0;
        if (title.startsWith(s)) score += 6;
        else if (title.includes(s)) score += 4;
        if (i.group.toLowerCase().includes(s)) score += 2;
        if (i.blurb.toLowerCase().includes(s)) score += 2;
        if (i.keywords.includes(s)) score += 1;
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
      <button type="button" className="lab-overlay-bg" aria-label={t("close")} tabIndex={-1} onClick={onClose} />
      <div className="lab-palette" role="dialog" aria-modal="true" aria-label={placeholder}>
        <input
          ref={input}
          value={q}
          placeholder={placeholder}
          aria-label={placeholder}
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
          {results.length === 0 && (
            <li className="empty">
              {t("noMatch")} “{q}”.
            </li>
          )}
          {results.map((r, i) => (
            // keyboard handling lives on the search input (combobox pattern), so options only need the pointer handler
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li key={r.href} data-i={i} role="option" aria-selected={i === idx} className={i === idx ? "on" : ""} onMouseEnter={() => setIdx(i)} onClick={() => open(r)}>
              <span className="tag">{r.group}</span>
              <span className="t">{r.title}</span>
              <span className="g">{r.meta}</span>
            </li>
          ))}
        </ul>
        <div className="lab-palette-foot">
          <kbd>↑</kbd>
          <kbd>↓</kbd> navigate <kbd>↵</kbd> open <kbd>esc</kbd> {t("close").toLowerCase()}
        </div>
      </div>
    </div>
  );
}

/* ---------- keyboard shortcuts ---------- */

function Shortcuts({ product, onClose }: { product: Mode; onClose: () => void }) {
  const t = useT();
  const rows: [string[], string][] =
    product === "protocols"
      ? [
          [["←", "→"], "Previous / next stage"],
          [["space"], "Play / pause"],
          [["r"], "Reset"],
          [["d"], "Diagram only"],
          [["f"], "Fullscreen"],
          [["l"], "Protocol list"],
          [["/"], "Search"],
          [["?"], "This panel"],
        ]
      : [
          [["←", "→"], "Previous / next step"],
          [["space"], "Play / pause"],
          [["r"], "Replay"],
          [["f"], "Fullscreen"],
          [["/"], "Search"],
          [["?"], "This panel"],
        ];
  return (
    <div className="lab-overlay">
      <button type="button" className="lab-overlay-bg" aria-label={t("close")} tabIndex={-1} onClick={onClose} />
      <div className="lab-palette lab-shortcuts" role="dialog" aria-modal="true" aria-label={t("shortcuts")}>
        <div className="lab-shortcuts-head">
          <b>{t("shortcuts")}</b>
          <button type="button" className="lab-icon-btn" onClick={onClose} aria-label={t("close")}>
            ✕
          </button>
        </div>
        <dl>
          {rows.map(([keys, label]) => (
            <div key={label}>
              <dt>
                {keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </dt>
              <dd>{label}</dd>
            </div>
          ))}
          <div>
            <dt>
              <kbd>⌘</kbd>
              <kbd>K</kbd>
            </dt>
            <dd>Search</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/* ---------- language menu ---------- */

function LangMenu() {
  const t = useT();
  const { lang } = usePrefs();
  const [open, setOpen] = useState(false);
  const cur = LANGS.find((l) => l.code === lang) ?? LANGS[0];
  return (
    <div className="lab-lang">
      <button type="button" className="lab-icon-btn wide" aria-haspopup="listbox" aria-expanded={open} aria-label={t("language")} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
        </svg>
        <span>{cur.code.toUpperCase()}</span>
      </button>
      {open && (
        <>
          <button type="button" className="lab-menu-bg" tabIndex={-1} aria-label={t("close")} onClick={() => setOpen(false)} />
          <ul className="lab-menu" role="listbox" aria-label={t("language")}>
            {LANGS.map((l) => (
              <li key={l.code} role="option" aria-selected={l.code === lang} tabIndex={0} className={l.code === lang ? "on" : ""} onClick={() => { setPrefs({ lang: l.code }); setOpen(false); }} onKeyDown={(e) => { if (e.key === "Enter") { setPrefs({ lang: l.code }); setOpen(false); } }}>
                <b>{l.code.toUpperCase()}</b>
                <span>{l.native}</span>
                <small>{l.english}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* ---------- shell ---------- */

export interface ShellProps {
  product: Mode;
  /** this product's lessons */
  items: CatalogItem[];
  /** link into the sibling product */
  sibling: { href: string; label: string };
  /** extra searchable pages (the written guides) */
  extra?: CatalogItem[];
  /** progress across every lesson of this product */
  children: React.ReactNode;
}

const TOOLS: CatalogItem[] = [
  { mode: "design", slug: "practice", href: "/system-design/practice", title: "Practice", blurb: "Quiz yourself on every module", group: "Tools", meta: "quiz", keywords: "quiz questions test" },
  { mode: "design", slug: "design-lab", href: "/system-design/design-lab", title: "Design Lab", blurb: "Size a system with live numbers", group: "Tools", meta: "simulator", keywords: "capacity estimate napkin simulator" },
  { mode: "design", slug: "cheatsheets", href: "/system-design/cheatsheets", title: "Cheatsheets", blurb: "Numbers and rules of thumb", group: "Tools", meta: "reference", keywords: "latency numbers reference" },
  { mode: "design", slug: "playbooks", href: "/system-design/playbooks", title: "Playbooks", blurb: "Code-first visual guides", group: "Tools", meta: "playbooks", keywords: "caching playbook typescript visual" },
];

export function Shell({ product, items, sibling, extra = [], children }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const prefs = usePrefs();
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const modesRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const on = modesRef.current?.querySelector<HTMLElement>("a.on");
    if (on && modesRef.current) modesRef.current.scrollTo({ left: on.offsetLeft - 16, behavior: "smooth" });
  }, [pathname]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [fs, setFs] = useState(false);
  const [group, setGroup] = useState<string>("all");
  const [osi, setOsi] = useState<number | null>(null);
  const navOpen = openAt === pathname; // closes by itself when the route changes
  const protocols = product === "protocols";
  const base = protocols ? "/protocols" : "/system-design";
  const rtl = isRtl(prefs.lang);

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

  // offline support + warm every route once the browser is idle
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const urls = [...new Set([base, `${base}/docs`, ...items.map((c) => c.href), ...extra.map((c) => c.href.split("#")[0]), ...(protocols ? [] : TOOLS.map((c) => c.href))])];
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => reg.active?.postMessage({ type: "warm", urls }))
        .catch(() => undefined);
    }
    const warm = () => urls.forEach((u) => router.prefetch(u));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 1800);
    return () => window.clearTimeout(id);
  }, [items, extra, router, base, protocols]);

  useEffect(() => {
    const on = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.().catch(() => undefined);
  }, []);

  // global shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === "?") setHelpOpen((o) => !o);
      else if (e.key === "f") toggleFullscreen();
      else if (protocols && e.key === "d") setPrefs((p) => ({ diagramOnly: !p.diagramOnly }));
      else if (protocols && e.key === "l") setPrefs((p) => ({ listHidden: !p.listHidden }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [protocols, toggleFullscreen]);

  const visible = useMemo(
    () => items.filter((c) => (!protocols || group === "all" || c.groupId === group) && (!protocols || osi === null || c.osi?.includes(osi))),
    [items, protocols, group, osi],
  );

  const groups = useMemo(() => {
    const map = new Map<string, CatalogItem[]>();
    for (const c of visible) map.set(c.group, [...(map.get(c.group) ?? []), c]);
    return [...map.entries()];
  }, [visible]);

  const doneCount = items.filter((c) => prefs.done[`${c.mode}/${c.slug}`]).length;
  const pct = items.length ? doneCount / items.length : 0;
  const theme = useIsDark() ? "dark" : "light";
  const paletteItems = protocols ? [...items, ...extra] : [...TOOLS, ...items, ...extra];

  const navLinks = protocols
    ? []
    : ([
        [t("learn"), base, (p: string) => p === base || (p.startsWith(base + "/") && !/\/(practice|design-lab|cheatsheets|docs|playbooks)/.test(p))],
        [t("practice"), `${base}/practice`, (p: string) => p.startsWith(`${base}/practice`)],
        [t("designLab"), `${base}/design-lab`, (p: string) => p.startsWith(`${base}/design-lab`)],
        [t("cheatsheets"), `${base}/cheatsheets`, (p: string) => p.startsWith(`${base}/cheatsheets`)],
        [t("playbooks"), `${base}/playbooks`, (p: string) => p.startsWith(`${base}/playbooks`)],
        [t("docs"), `${base}/docs`, (p: string) => p.startsWith(`${base}/docs`)],
      ] as const);

  const groupTabs = [
    ["all", t("all"), items.length],
    ["core", t("core"), items.filter((c) => c.groupId === "core").length],
    ["application", t("application"), items.filter((c) => c.groupId === "application").length],
    ["security", t("security"), items.filter((c) => c.groupId === "security").length],
  ] as const;

  return (
    <div className={`lab${protocols && prefs.listHidden ? " no-list" : ""}${protocols && prefs.diagramOnly ? " diagram-only" : ""}`} data-product={product} dir={rtl ? "rtl" : "ltr"} lang={prefs.lang} ref={rootRef}>
      <a className="lab-skip" href="#lab-content">
        {t("skipToContent")}
      </a>
      <header className="lab-top">
        <HomeBack className="lab-hb" />
        <button type="button" className="lab-icon-btn lab-burger" aria-label={t("protocolList")} aria-expanded={navOpen} onClick={() => setOpenAt(navOpen ? null : pathname)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <Link className="lab-brand" href={base}>
          <span className="lab-mark">{protocols ? "P" : "S"}</span>
          <span className="lab-brand-text">
            ship<i>.</i>it<i>.</i>today <em>{protocols ? "packets" : "design"}</em>
          </span>
        </Link>

        {!protocols && (
          <nav className="lab-modes" aria-label="Sections" ref={modesRef}>
            {navLinks.map(([label, href, active]) => (
              <Link key={href} href={href} className={active(pathname) ? "on" : ""} aria-current={active(pathname) ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
        )}

        {protocols && (
          <div className="lab-osi" role="group" aria-label={t("osiLayer")}>
            <span>{t("osiLayer")}</span>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button key={n} type="button" aria-pressed={osi === n} className={osi === n ? "on" : ""} onClick={() => setOsi(osi === n ? null : n)}>
                {n}
              </button>
            ))}
          </div>
        )}

        {protocols && (
          <Link href={`${base}/docs`} className={`lab-docs-link${pathname.startsWith(`${base}/docs`) ? " on" : ""}`}>
            {t("docs")}
          </Link>
        )}

        <button type="button" className="lab-search" onClick={() => setPaletteOpen(true)} aria-label={protocols ? t("searchProtocols") : t("search")}>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.500-3.500" />
          </svg>
          <span>{protocols ? t("searchProtocols") : t("search")}</span>
          <kbd>⌘K</kbd>
        </button>

        <div className="lab-top-right">
          {protocols && (
            <>
              <button type="button" className="lab-icon-btn" aria-pressed={!prefs.listHidden} aria-label={t("protocolList")} title={`${t("protocolList")} (l)`} onClick={() => setPrefs({ listHidden: !prefs.listHidden })}>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M9 4v16" />
                </svg>
              </button>
              <button type="button" className="lab-icon-btn" aria-pressed={prefs.diagramOnly} aria-label={t("diagramOnly")} title={`${t("diagramOnly")} (d)`} onClick={() => setPrefs({ diagramOnly: !prefs.diagramOnly })}>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M3 15h18" />
                </svg>
              </button>
            </>
          )}
          <button type="button" className="lab-icon-btn" aria-pressed={fs} aria-label={t("fullscreen")} title={`${t("fullscreen")} (f)`} onClick={toggleFullscreen}>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
          <button type="button" className="lab-icon-btn" aria-label={t("shortcuts")} title={`${t("shortcuts")} (?)`} onClick={() => setHelpOpen(true)}>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round">
              <rect x="2.500" y="6" width="19" height="12" rx="2" />
              <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
            </svg>
          </button>
          <LangMenu />
          <span className="lab-progress" title={`${doneCount} / ${items.length}`}>
            <svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
              <circle cx="18" cy="18" r="14" className="trk" />
              <circle cx="18" cy="18" r="14" className="bar" strokeDasharray={`${pct * 88} 88`} transform="rotate(-90 18 18)" />
            </svg>
            <b>
              {doneCount}/{items.length}
            </b>
          </span>
          <button type="button" className="lab-icon-btn" aria-label={theme === "dark" ? t("light") : t("dark")} onClick={() => setPrefs({ theme: theme === "dark" ? "light" : "dark" })}>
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
          <Link className="lab-home" href={sibling.href}>
            {sibling.label} →
          </Link>
        </div>
      </header>

      <div className="lab-body">
        <button type="button" tabIndex={-1} aria-label={t("close")} className={`lab-scrim${navOpen ? " on" : ""}`} onClick={() => setOpenAt(null)} />
        <aside className={`lab-nav${navOpen ? " open" : ""}`} aria-label={t("protocolList")}>
          {protocols ? (
            <div className="lab-tabs" role="tablist">
              {groupTabs.map(([id, label, n]) => (
                <button key={id} type="button" role="tab" aria-selected={group === id} className={group === id ? "on" : ""} onClick={() => setGroup(id)}>
                  {label}
                  <small>{n}</small>
                </button>
              ))}
            </div>
          ) : (
            <div className="lab-nav-head">
              <span>{t("learn")}</span>
              <small>
                {items.length} {t("lessons")}
              </small>
            </div>
          )}
          {osi !== null && (
            <button type="button" className="lab-chip lime lab-clear" onClick={() => setOsi(null)}>
              {t("osiLayer")} {osi} ✕
            </button>
          )}
          {visible.length === 0 && (
            <p className="lab-muted">
              {t("noMatch")} L{osi}.
            </p>
          )}
          {protocols
            ? (
              <ul className="lab-plist">
                {visible.map((i) => {
                  const active = pathname === i.href;
                  const isDone = prefs.done[`${i.mode}/${i.slug}`];
                  return (
                    <li key={i.href}>
                      <Link href={i.href} className={active ? "on" : ""} aria-current={active ? "page" : undefined}>
                        <span className={`tick${isDone ? " done" : ""}`} aria-hidden="true">
                          {isDone ? "✓" : ""}
                        </span>
                        <span className="nm">
                          <b>{i.title.split(" — ")[0]}</b>
                          <small>{i.title.split(" — ")[1]}</small>
                        </span>
                        <span className="lyr">L{(i.osi ?? [7]).join("/")}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )
            : groups.map(([g, list]) => {
                const key = `${product}:${g}`;
                const closed = prefs.collapsed[key];
                const finished = list.filter((i) => prefs.done[`${i.mode}/${i.slug}`]).length;
                return (
                  <div className="lab-group" key={key}>
                    <button type="button" className="lab-group-btn" aria-expanded={!closed} onClick={() => setPrefs((p) => ({ collapsed: { ...p.collapsed, [key]: !p.collapsed[key] } }))}>
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={closed ? "" : "open"}>
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                      {g}
                      <small>
                        {finished}/{list.length}
                      </small>
                    </button>
                    {!closed && (
                      <ul>
                        {list.map((i) => {
                          const active = pathname === i.href;
                          const isDone = prefs.done[`${i.mode}/${i.slug}`];
                          return (
                            <li key={i.href}>
                              <Link href={i.href} className={active ? "on" : ""} aria-current={active ? "page" : undefined}>
                                <span className={`tick${isDone ? " done" : ""}`} aria-hidden="true">
                                  {isDone ? "✓" : ""}
                                </span>
                                <span className="nm">{i.title}</span>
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
            <kbd>→</kbd> {t("step").toLowerCase()} · <kbd>space</kbd> {t("play").toLowerCase()} · <kbd>/</kbd> · <kbd>?</kbd>
          </p>
        </aside>

        <div id="lab-content" className="lab-content" role="main" tabIndex={-1}>
          {children}
        </div>
      </div>

      {paletteOpen && <Palette items={paletteItems} placeholder={protocols ? t("searchProtocols") : t("search")} onClose={() => setPaletteOpen(false)} />}
      {helpOpen && <Shortcuts product={product} onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
