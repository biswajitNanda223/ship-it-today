import Link from "next/link";
import type { ReactNode } from "react";
import type { Block, Doc } from "./types";

/* tiny inline markup: `code` and **bold** */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    out.push(tok.startsWith("`") ? <code key={k++}>{tok.slice(1, -1)}</code> : <strong key={k++}>{tok.slice(2, -2)}</strong>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function Render({ b }: { b: Block }) {
  switch (b.t) {
    case "h2":
      return <h2 id={slugify(b.text)}>{b.text}</h2>;
    case "h3":
      return <h3>{b.text}</h3>;
    case "p":
      return <p>{inline(b.text)}</p>;
    case "ul":
      return (
        <ul className="lab-doc-list">
          {b.items.map((i) => (
            <li key={i}>{inline(i)}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="lab-doc-list num">
          {b.items.map((i) => (
            <li key={i}>{inline(i)}</li>
          ))}
        </ol>
      );
    case "code":
      return (
        <figure className="lab-doc-code">
          <pre>
            <code>{b.text}</code>
          </pre>
          {b.caption && <figcaption>{b.caption}</figcaption>}
        </figure>
      );
    case "table":
      return (
        <figure className="lab-doc-table">
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {b.head.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r) => (
                  <tr key={r.join("|")}>
                    {r.map((c, i) => (
                      <td key={i}>{inline(c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.caption && <figcaption>{b.caption}</figcaption>}
        </figure>
      );
    case "callout":
      return (
        <div className={`lab-callout ${b.kind}`}>
          <b>{b.kind === "insight" ? "Key idea" : b.kind === "tip" ? "Tip" : "Watch out"}</b>
          <span>{inline(b.text)}</span>
        </div>
      );
    case "bytes":
      return (
        <figure className="lab-doc-bytes">
          <figcaption className="head">{b.title}</figcaption>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Offset</th>
                  <th>Bytes</th>
                  <th>Field</th>
                  <th>Meaning</th>
                </tr>
              </thead>
              <tbody>
                {b.rows.map(([o, h, f, m], i) => (
                  <tr key={i}>
                    <td className="off">{o}</td>
                    <td className={`hex c${i % 7}`}>{h}</td>
                    <th scope="row">{f}</th>
                    <td>{inline(m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.caption && <figcaption>{b.caption}</figcaption>}
        </figure>
      );
  }
}

interface Props {
  doc: Doc;
  base: string;
  lessonBase: string;
  prev?: { slug: string; title: string };
  next?: { slug: string; title: string };
}

export function DocView({ doc, base, lessonBase, prev, next }: Props) {
  const toc = doc.blocks.filter((b): b is Extract<Block, { t: "h2" }> => b.t === "h2");
  return (
    <div className="lab-lesson lab-doc">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <Link href={base}>Docs</Link>
          <span>/</span>
          <span>{doc.tags[0]}</span>
        </div>
        <div className="lab-title-row">
          <h1>{doc.title}</h1>
          <div className="lab-chips">
            <span className="lab-chip">{doc.minutes} min read</span>
            <span className="lab-chip">{doc.level}</span>
          </div>
        </div>
        <p className="lab-lede">{doc.summary}</p>
      </header>

      <div className="lab-doc-body">
        <article>
          {doc.blocks.map((b, i) => (
            <Render key={i} b={b} />
          ))}

          {doc.related && doc.related.length > 0 && (
            <aside className="lab-card lab-doc-related">
              <span className="lab-kicker">Try it interactively</span>
              <ul>
                {doc.related.map((s) => (
                  <li key={s}>
                    <Link href={`${lessonBase}/${s}`}>{s.replace(/-/g, " ")} →</Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}

          <div className="lab-pager">
            {prev ? (
              <Link href={`${base}/${prev.slug}`}>
                <small>← Previous</small>
                {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`${base}/${next.slug}`} className="right">
                <small>Next →</small>
                {next.title}
              </Link>
            )}
          </div>
        </article>

        <nav className="lab-doc-toc" aria-label="On this page">
          <span className="lab-kicker">On this page</span>
          <ul>
            {toc.map((h) => (
              <li key={h.text}>
                <a href={`#${slugify(h.text)}`}>{h.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
