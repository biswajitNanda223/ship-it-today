"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCanGoBack } from "./navStack";
import "./homeback.css";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Back (to the previous page, or home when there isn't one) and Home (the landing page).
 *  Used by every navigation bar on the site so the way out is always in the same place. */
export function HomeBack({ className = "" }: { className?: string }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  return (
    <div className={`hb ${className}`} role="group" aria-label="Back and home">
      <button
        type="button"
        className="hb-btn hb-back"
        aria-label={canGoBack ? "Go back to the previous page" : "Back to the home page"}
        title={canGoBack ? "Back" : "Back to home"}
        onClick={() => (canGoBack ? router.back() : router.push("/"))}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" {...stroke}>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
        <span>Back</span>
      </button>
      <Link href="/" className="hb-btn hb-home" aria-label="Home page" title="Home">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...stroke}>
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5.5 10v9.5a.5.5 0 0 0 .5.5h4v-5.5h4V20h4a.5.5 0 0 0 .5-.5V10" />
        </svg>
      </Link>
    </div>
  );
}

/** For pages without a nav bar (such as the landing page): records visits so Back works everywhere. */
export function NavTracker() {
  useCanGoBack();
  return null;
}
