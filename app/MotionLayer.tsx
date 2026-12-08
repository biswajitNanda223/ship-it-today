"use client";
import { useEffect, useRef } from "react";

/** Reading-progress bar for pages that use the shared layout.
 *  The value is written to the bar itself, never to <html>, so a scroll does not invalidate the style of the whole document. */
export function MotionLayer() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.current?.style.setProperty(
        "transform",
        `scaleX(${max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0})`,
      );
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    paint();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div className="scroll-progress" ref={bar} aria-hidden="true" />;
}
