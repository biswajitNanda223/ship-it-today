/** A small block model for written guides. Plain data, so docs render as static server components. */
export type Block =
  | { t: "h2"; text: string }
  | { t: "h3"; text: string }
  | { t: "p"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "code"; text: string; lang?: string; caption?: string }
  | { t: "table"; head: string[]; rows: string[][]; caption?: string }
  | { t: "callout"; kind: "insight" | "tip" | "warn"; text: string }
  /** a header or message drawn byte by byte: offset, hex, field name, meaning */
  | { t: "bytes"; title: string; rows: [offset: string, hex: string, field: string, meaning: string][]; caption?: string };

export interface Doc {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  tags: string[];
  /** lesson slugs in the interactive course this guide pairs with */
  related?: string[];
  blocks: Block[];
}
