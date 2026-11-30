import type { Block } from "./types";

export const H = (text: string): Block => ({ t: "h2", text });
export const H3 = (text: string): Block => ({ t: "h3", text });
export const P = (text: string): Block => ({ t: "p", text });
export const UL = (...items: string[]): Block => ({ t: "ul", items });
export const OL = (...items: string[]): Block => ({ t: "ol", items });
export const CODE = (text: string, caption?: string, lang?: string): Block => ({ t: "code", text, caption, lang });
export const TABLE = (head: string[], rows: string[][], caption?: string): Block => ({ t: "table", head, rows, caption });
export const CALL = (kind: "insight" | "tip" | "warn", text: string): Block => ({ t: "callout", kind, text });
export const BYTES = (title: string, rows: [string, string, string, string][], caption?: string): Block => ({ t: "bytes", title, rows, caption });
