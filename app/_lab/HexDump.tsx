"use client";

import { useMemo, useState } from "react";
import type { Layer } from "./types";

interface Cell {
  byte: string;
  key: string;
  c: number;
}

/** Colour-coded hex dump linked to a field list: hover a field to find its bytes, hover bytes to find the field. */
export function HexDump({ layers }: { layers: Layer[] }) {
  const [hot, setHot] = useState<string | null>(null);

  const { cells, total } = useMemo(() => {
    const cells: Cell[] = [];
    layers.forEach((layer, li) =>
      layer.fields.forEach((f, fi) => {
        const bytes = f.hex.match(/../g) ?? [];
        bytes.forEach((b) => cells.push({ byte: b, key: `${li}.${fi}`, c: (li * 3 + fi) % 7 }));
      }),
    );
    return { cells, total: cells.length };
  }, [layers]);

  const rows: Cell[][] = [];
  for (let i = 0; i < cells.length; i += 12) rows.push(cells.slice(i, i + 12));

  return (
    <div className="lab-decode">
      <div className="lab-hex" role="img" aria-label={`${total} bytes, shown as hexadecimal`} onMouseLeave={() => setHot(null)}>
        {rows.map((row, r) => (
          <div className="lab-hex-row" key={r}>
            <span className="off">{(r * 12).toString(16).padStart(4, "0")}</span>
            <span className="bytes">
              {row.map((c, i) => (
                <span key={i} className={`b c${c.c}${hot === c.key ? " hot" : ""}${hot && hot !== c.key ? " cold" : ""}`} onMouseEnter={() => setHot(c.key)}>
                  {c.byte}
                </span>
              ))}
            </span>
            <span className="asc" aria-hidden="true">
              {row.map((c) => {
                const n = parseInt(c.byte, 16);
                return n >= 32 && n < 127 ? String.fromCharCode(n) : "·";
              })}
            </span>
          </div>
        ))}
      </div>

      <div className="lab-layers">
        {layers.map((layer, li) => (
          <details key={layer.name} open={li >= layers.length - 2}>
            <summary>
              <span>{layer.name}</span>
              <small>{layer.fields.reduce((n, f) => n + f.hex.length / 2, 0)} bytes</small>
            </summary>
            <dl>
              {layer.fields.map((f, fi) => {
                const key = `${li}.${fi}`;
                return (
                  <div key={key} className={`row${hot === key ? " hot" : ""}`} onMouseEnter={() => setHot(key)} onMouseLeave={() => setHot(null)}>
                    <dt>
                      <i className={`sw c${(li * 3 + fi) % 7}`} />
                      {f.name}
                    </dt>
                    <dd>
                      <code>{f.hex.length > 24 ? `${f.hex.slice(0, 24)}…` : f.hex}</code>
                      <span>{f.value}</span>
                      {f.note && <em>{f.note}</em>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </details>
        ))}
      </div>
    </div>
  );
}
