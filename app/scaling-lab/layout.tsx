import type { Metadata } from "next";
import { ScalingNav } from "./ScalingNav";
import "./scaling-lab.css";

export const metadata: Metadata = {
  title: "Scaling Lab — Ship It Today",
  description:
    "How CPU cores, threads and event loops serve requests, a live simulator, and a React Flow map of scaling FastAPI, React and Celery on AKS from 0 to 1M users.",
};

export default function ScalingLabLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="course-page sl">
      <ScalingNav />
      {children}
    </main>
  );
}
