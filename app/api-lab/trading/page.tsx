import type { Metadata } from "next";
import { TradingApiLab } from "../../TradingApiLab";
import { ApiNav } from "../ApiNav";
import "../api-lab.css";

export const metadata: Metadata = { title: "Trading API lab — API Lab" };

export default function TradingPage() {
  return (
    <main className="course-page al-page">
      <ApiNav />
      <header className="al-hero shell compact">
        <span className="course-index">API LAB · TRADING</span>
        <h1>
          A market, <em>behind an API.</em>
        </h1>
        <p>Candles, order tickets and rate limits against a simulated market feed. Previously part of the home page; now it lives with the other API labs.</p>
      </header>
      <TradingApiLab />
    </main>
  );
}
