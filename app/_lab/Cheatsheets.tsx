"use client";

import { useState } from "react";
import { sheets } from "./data/cheatsheets";
import { useT } from "./i18n";

export function Cheatsheets() {
  const t = useT();
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase();
  const shown = sheets.filter((x) => !s || JSON.stringify(x).toLowerCase().includes(s));
  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <span>{t("cheatsheets")}</span>
        </div>
        <div className="lab-title-row">
          <h1>
            Numbers & <em>rules.</em>
          </h1>
          <input className="lab-field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} />
        </div>
        <p className="lab-lede">One page of reference material for interviews and design reviews.</p>
      </header>
      <div className="lab-sheets">
        {shown.map((x) => (
          <section className="lab-card" key={x.id} id={x.id}>
            <h2>{x.title}</h2>
            <p>{x.blurb}</p>
            {x.table && (
              <table className="lab-table">
                <tbody>
                  {x.table.map(([a, b, c]) => (
                    <tr key={a}>
                      <th scope="row">{a}</th>
                      <td>{b}</td>
                      <td className="note">{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {x.rules && (
              <ul className="lab-checks plain">
                {x.rules.map((r) => (
                  <li key={r}>
                    <span aria-hidden="true">→</span>
                    {r}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {shown.length === 0 && <p className="lab-muted">{t("noMatch")} “{q}”.</p>}
      </div>
    </div>
  );
}
