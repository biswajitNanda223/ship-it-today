import type { Metadata } from "next";
import { ApiNav } from "../ApiNav";
import { Reference } from "./Reference";
import "../api-lab.css";

export const metadata: Metadata = { title: "API reference — API Lab" };

export default function ReferencePage() {
  return (
    <main className="course-page al-page">
      <ApiNav />
      <header className="al-hero shell compact">
        <span className="course-index">API LAB · REFERENCE</span>
        <h1>
          Every endpoint, <em>documented.</em>
        </h1>
        <p>Generated from one catalog that a test checks against the real route definitions, so it cannot drift from the code.</p>
      </header>
      <Reference />
    </main>
  );
}
