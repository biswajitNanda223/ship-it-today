import type { Metadata } from "next";
import { ApiNav } from "../ApiNav";
import { TryIt } from "./TryIt";
import "../api-lab.css";

export const metadata: Metadata = { title: "Try a request — API Lab" };

export default function TryPage() {
  return (
    <main className="course-page al-page">
      <ApiNav />
      <header className="al-hero shell compact">
        <span className="course-index">API LAB · TRY IT</span>
        <h1>
          Send a <em>real request.</em>
        </h1>
        <p>Pick an endpoint, edit the request and watch the response, including live server-sent events and WebSocket frames.</p>
      </header>
      <TryIt />
    </main>
  );
}
