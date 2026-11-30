import type { Metadata } from "next";
import Link from "next/link";
import { HomeBack } from "./_shared/HomeBack";

export const metadata: Metadata = { title: "Page not found — Ship It Today" };

export default function NotFound() {
  return (
    <main className="lost">
      <HomeBack />
      <span className="lost-code">404</span>
      <h1>
        That page <em>isn&apos;t here.</em>
      </h1>
      <p>It may have moved, or the link may be wrong. Everything on the site is reachable from the home page.</p>
      <div className="lost-links">
        <Link className="button primary" href="/">
          Go to the home page <span>→</span>
        </Link>
        <Link className="button ghost" href="/system-design">
          System design
        </Link>
        <Link className="button ghost" href="/protocols">
          Networking
        </Link>
        <Link className="button ghost" href="/learn">
          Academy
        </Link>
        <Link className="button ghost" href="/api-lab">
          API Lab
        </Link>
      </div>
    </main>
  );
}
