import Link from "next/link";

export default function NotFound() {
  return (
    <div className="lab-empty">
      <span className="lab-kicker">404</span>
      <h1>
        That lesson <em>doesn&apos;t exist.</em>
      </h1>
      <p>It may have moved. Pick another from the list, or press / to search.</p>
      <Link className="lab-btn primary" href="/system-design">
        Back to the course
      </Link>
    </div>
  );
}
