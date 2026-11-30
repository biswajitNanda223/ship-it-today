import Link from "next/link";

export default function NotFound() {
  return (
    <div className="lab-empty">
      <span className="lab-kicker">404</span>
      <h1>
        That protocol <em>isn&apos;t here.</em>
      </h1>
      <p>Pick another from the list, or press / to search.</p>
      <Link className="lab-btn primary" href="/protocols">
        Back to the explorer
      </Link>
    </div>
  );
}
