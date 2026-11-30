"use client";

import Link from "next/link";
import { HomeBack } from "./_shared/HomeBack";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="lost">
      <HomeBack />
      <span className="lost-code">Error</span>
      <h1>
        Something <em>broke.</em>
      </h1>
      <p>This page hit a problem. You can try again, or head back to the home page.</p>
      <div className="lost-links">
        <button type="button" className="button primary" onClick={reset}>
          Try again <span>↻</span>
        </button>
        <Link className="button ghost" href="/">
          Home page
        </Link>
      </div>
    </main>
  );
}
