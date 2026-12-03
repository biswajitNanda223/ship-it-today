"use client";

import { useState, type ReactNode } from "react";

/* A small TypeScript highlighter: comments, strings, numbers, keywords and type names. Good enough for short examples. */
const TOKEN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d[\d_]*(?:\.\d+)?)\b|\b(import|from|export|class|interface|type|private|readonly|constructor|async|await|return|if|else|for|of|const|let|new|void|extends|implements|function|this|true|false|null|undefined|in|as|static|get|set)\b|\b([A-Z][A-Za-z0-9]*)\b/g;

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of code.matchAll(TOKEN)) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : m[4] ? "k" : "t";
    out.push(
      <span key={k++} className={`pb-tok-${cls}`}>
        {m[0]}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function CodeBlock({ code, file, caption }: { code: string; file: string; caption?: string }) {
  const [copied, setCopied] = useState(false);
  const lines = code.trimEnd().split("\n").length;

  return (
    <figure className="pb-code">
      <header>
        <span>
          <i /> {file}
        </span>
        <small>{lines} lines · TypeScript</small>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </header>
      <pre>
        <code>{highlight(code.trimEnd())}</code>
      </pre>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
