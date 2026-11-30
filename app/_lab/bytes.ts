import type { Field, Layer } from "./types";

/* A tiny packet builder. Everything the lab shows as "bytes" is produced here,
   so lengths and checksums are computed, not typed in by hand. */

export const hex = (n: number, bytes: number) =>
  (n >>> 0).toString(16).padStart(bytes * 2, "0").slice(-bytes * 2);

export const ascii = (s: string) =>
  [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");

export const mac = (m: string) => m.replace(/[:-]/g, "").toLowerCase();
export const ip = (a: string) =>
  a
    .split(".")
    .map((p) => hex(Number(p), 1))
    .join("");

const bytesOf = (h: string) => (h.match(/../g) ?? []).map((b) => parseInt(b, 16));

/** RFC 1071 internet checksum over a hex string. */
export function checksum(h: string): string {
  const b = bytesOf(h.length % 2 ? h + "0" : h);
  let sum = 0;
  for (let i = 0; i < b.length; i += 2) sum += (b[i] << 8) | (b[i + 1] ?? 0);
  while (sum > 0xffff) sum = (sum & 0xffff) + (sum >>> 16);
  return hex(~sum & 0xffff, 2);
}

export const len = (h: string) => h.length / 2;

export function ethernet(dst: string, src: string, type: number): Layer {
  const names: Record<number, string> = { 0x0800: "IPv4", 0x0806: "ARP", 0x88b5: "local experimental" };
  return {
    name: "Ethernet II",
    fields: [
      { name: "Destination MAC", hex: mac(dst), value: dst },
      { name: "Source MAC", hex: mac(src), value: src },
      { name: "EtherType", hex: hex(type, 2), value: `0x${hex(type, 2)} (${names[type] ?? "?"})` },
    ],
  };
}

export function ipv4(
  src: string,
  dst: string,
  protocol: number,
  payloadHex: string,
  opts: { ttl?: number; id?: number; df?: boolean } = {},
): { layer: Layer; pseudo: string } {
  const total = 20 + len(payloadHex);
  const ttl = opts.ttl ?? 64;
  const flags = opts.df === false ? 0x0000 : 0x4000;
  const head = (ck: string) =>
    "45" + "00" + hex(total, 2) + hex(opts.id ?? 0x1a2b, 2) + hex(flags, 2) + hex(ttl, 1) + hex(protocol, 1) + ck + ip(src) + ip(dst);
  const ck = checksum(head("0000"));
  const names: Record<number, string> = { 1: "ICMP", 6: "TCP", 17: "UDP" };
  return {
    pseudo: ip(src) + ip(dst) + "00" + hex(protocol, 1) + hex(len(payloadHex), 2),
    layer: {
      name: "IPv4",
      fields: [
        { name: "Version + IHL", hex: "45", value: "4, header = 5 × 4 = 20 bytes" },
        { name: "DSCP / ECN", hex: "00", value: "default" },
        { name: "Total length", hex: hex(total, 2), value: `${total} bytes` },
        { name: "Identification", hex: hex(opts.id ?? 0x1a2b, 2), value: `0x${hex(opts.id ?? 0x1a2b, 2)}` },
        { name: "Flags + fragment", hex: hex(flags, 2), value: opts.df === false ? "none" : "Don't Fragment" },
        { name: "TTL", hex: hex(ttl, 1), value: `${ttl} hops left` },
        { name: "Protocol", hex: hex(protocol, 1), value: `${protocol} (${names[protocol] ?? "?"})` },
        { name: "Header checksum", hex: ck, value: "computed over the 20 header bytes" },
        { name: "Source", hex: ip(src), value: src },
        { name: "Destination", hex: ip(dst), value: dst },
      ],
    },
  };
}

export function udp(srcPort: number, dstPort: number, payloadHex: string): { layer: Layer; hex: string } {
  const length = 8 + len(payloadHex);
  return {
    hex: hex(srcPort, 2) + hex(dstPort, 2) + hex(length, 2) + "0000" + payloadHex,
    layer: {
      name: "UDP",
      fields: [
        { name: "Source port", hex: hex(srcPort, 2), value: String(srcPort) },
        { name: "Destination port", hex: hex(dstPort, 2), value: String(dstPort) },
        { name: "Length", hex: hex(length, 2), value: `${length} bytes (header + data)` },
        { name: "Checksum", hex: "0000", value: "0 = not computed (legal over IPv4)" },
      ],
    },
  };
}

export interface TcpOpts {
  seq: number;
  ack: number;
  flags: { syn?: boolean; ack?: boolean; psh?: boolean; fin?: boolean };
  window?: number;
  payloadHex?: string;
  mss?: boolean;
}

export function tcp(
  srcIp: string,
  dstIp: string,
  srcPort: number,
  dstPort: number,
  o: TcpOpts,
): { layer: Layer; hex: string } {
  const payload = o.payloadHex ?? "";
  const opt = o.mss ? "020405b4" : "";
  const dataOffset = (20 + len(opt)) / 4;
  const f = (o.flags.fin ? 1 : 0) | (o.flags.syn ? 2 : 0) | (o.flags.psh ? 8 : 0) | (o.flags.ack ? 16 : 0);
  const names = [o.flags.syn && "SYN", o.flags.fin && "FIN", o.flags.psh && "PSH", o.flags.ack && "ACK"].filter(Boolean).join(", ");
  const head = (ck: string) =>
    hex(srcPort, 2) + hex(dstPort, 2) + hex(o.seq, 4) + hex(o.ack, 4) + hex((dataOffset << 4) << 8 | f, 2) + hex(o.window ?? 64240, 2) + ck + "0000" + opt;
  const segLen = len(head("0000")) + len(payload);
  const pseudo = ip(srcIp) + ip(dstIp) + "0006" + hex(segLen, 2);
  const ck = checksum(pseudo + head("0000") + payload);
  const fields: Field[] = [
    { name: "Source port", hex: hex(srcPort, 2), value: String(srcPort) },
    { name: "Destination port", hex: hex(dstPort, 2), value: String(dstPort) },
    { name: "Sequence number", hex: hex(o.seq, 4), value: String(o.seq), note: "position of the first data byte" },
    { name: "Acknowledgment", hex: hex(o.ack, 4), value: String(o.ack), note: "next byte the sender expects" },
    { name: "Offset + flags", hex: hex((dataOffset << 12) | f, 2), value: `header ${dataOffset * 4} bytes · ${names}` },
    { name: "Window", hex: hex(o.window ?? 64240, 2), value: `${o.window ?? 64240} bytes of receive buffer` },
    { name: "Checksum", hex: ck, value: "pseudo-header + segment" },
    { name: "Urgent pointer", hex: "0000", value: "unused" },
  ];
  if (opt) fields.push({ name: "Option: MSS", hex: opt, value: "kind 2 · len 4 · 1460 bytes" });
  return { hex: head(ck) + payload, layer: { name: "TCP", fields } };
}

/** Wrap one L4 payload with IPv4 + Ethernet. Returns the layers top→bottom as Ethernet, IP, rest. */
export function frame(
  ethDst: string,
  ethSrc: string,
  srcIp: string,
  dstIp: string,
  protocol: number,
  l4Hex: string,
  l4Layers: Layer[],
  opts?: { ttl?: number; id?: number },
): { layers: Layer[]; size: number } {
  const ipPart = ipv4(srcIp, dstIp, protocol, l4Hex, opts);
  return {
    layers: [ethernet(ethDst, ethSrc, 0x0800), ipPart.layer, ...l4Layers],
    size: 14 + 20 + len(l4Hex),
  };
}

export function dnsName(name: string): string {
  return (
    name
      .split(".")
      .map((l) => hex(l.length, 1) + ascii(l))
      .join("") + "00"
  );
}

export function payloadLayer(name: string, text: string, note?: string): Layer {
  return { name, fields: [{ name: "Text payload", hex: ascii(text), value: JSON.stringify(text), note }] };
}
