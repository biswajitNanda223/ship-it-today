"use client";

import { setPrefs, usePrefs } from "./store";

export const SPEEDS = [0.5, 1, 1.5, 2] as const;

const I = {
  play: <path d="M7 4.500v15l12-7.500z" />,
  pause: <path d="M7 4.500h4v15H7zM13 4.500h4v15h-4z" />,
  back: <path d="M15 5l-7 7 7 7" fill="none" strokeWidth="2.400" />,
  next: <path d="M9 5l7 7-7 7" fill="none" strokeWidth="2.400" />,
  replay: <path d="M4 12a8 8 0 1 0 3-6.200M4 4v5h5" fill="none" strokeWidth="2.400" />,
  step: <path d="M6 5l9 7-9 7zM18 5v14" fill="none" strokeWidth="2.400" />,
};

export function Icon({ name }: { name: keyof typeof I }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {I[name]}
    </svg>
  );
}

export function SpeedControl() {
  const { speed } = usePrefs();
  return (
    <div className="lab-seg" role="group" aria-label="Animation speed">
      {SPEEDS.map((s) => (
        <button key={s} type="button" aria-pressed={speed === s} className={speed === s ? "on" : ""} onClick={() => setPrefs({ speed: s })}>
          {s}×
        </button>
      ))}
    </div>
  );
}
