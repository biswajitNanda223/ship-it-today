"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeBack } from "./HomeBack";
import { useOfflineWarm } from "./useOfflineWarm";

export interface NavLink {
  label: string;
  href: string;
}

/** One top bar for a whole section: its own links in the middle, a way to the sibling section and home at the side. */
export function SectionNav({ brandSuffix, links, side, ariaLabel }: { brandSuffix: string; links: readonly NavLink[]; side: readonly NavLink[]; ariaLabel: string }) {
  const pathname = usePathname();
  useOfflineWarm([...links, ...side].map((l) => l.href));

  return (
    <nav className="learn-nav shell" aria-label={ariaLabel}>
      <div className="learn-nav-start">
        <HomeBack />
      <Link className="brand" href="/">
        <span className="brand-mark">S</span>
        <span>
          ship<span className="dot">.</span>it<span className="dot">.</span>today <em className="brand-section">{brandSuffix}</em>
        </span>
      </Link>
      </div>
      <div>
        {links.map((l, i) => {
          // the first link is the section's home and only matches exactly
          const active = i === 0 ? pathname === l.href : pathname.startsWith(l.href);
          return (
            <Link href={l.href} key={l.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              {l.label}
            </Link>
          );
        })}
      </div>
      <div className="learn-nav-side">
        {side.map((l) => (
          <Link className="back-home" href={l.href} key={l.href}>
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
