import assert from "node:assert/strict";
import test from "node:test";
import { designLessons } from "../app/_lab/data/design";
import { protocolLessons } from "../app/_lab/data/protocols";
import { networkingDocs } from "../app/_lab/docs/networkingDocs";
import { systemDesignDocs } from "../app/_lab/docs/systemDesignDocs";

const sum16 = (b: number[]) => {
  let s = 0;
  for (let i = 0; i < b.length; i += 2) s += (b[i] << 8) | (b[i + 1] ?? 0);
  while (s > 0xffff) s = (s & 0xffff) + (s >>> 16);
  return s;
};
const toBytes = (layers: { fields: { hex: string }[] }[]) =>
  layers.flatMap((l) => l.fields.flatMap((f) => (f.hex.match(/../g) ?? []).map((h) => parseInt(h, 16))));

test("every decoded IPv4 packet has valid lengths and checksums", () => {
  let checked = 0;
  for (const lesson of protocolLessons) {
    for (const stage of lesson.stages) {
      for (const p of stage.packets) {
        if (!p.layers) continue;
        const b = toBytes(p.layers);
        if (((b[12] << 8) | b[13]) !== 0x0800) continue; // ARP has no checksums
        const ip = b.slice(14, 34);
        const where = `${lesson.slug}: ${p.info}`;
        assert.equal(sum16(ip), 0xffff, `IPv4 header checksum — ${where}`);
        assert.equal((ip[2] << 8) | ip[3], b.length - 14, `IPv4 total length — ${where}`);
        assert.equal(p.size, b.length, `reported size — ${where}`);
        const l4 = b.slice(34);
        if (ip[9] === 6) {
          const pseudo = [...ip.slice(12, 20), 0, 6, (l4.length >> 8) & 255, l4.length & 255];
          assert.equal(sum16([...pseudo, ...l4]), 0xffff, `TCP checksum — ${where}`);
        } else if (ip[9] === 1) {
          assert.equal(sum16(l4), 0xffff, `ICMP checksum — ${where}`);
        } else if (ip[9] === 17) {
          assert.equal((l4[4] << 8) | l4[5], l4.length, `UDP length — ${where}`);
        }
        checked++;
      }
    }
  }
  assert.ok(checked >= 25, `expected to verify many packets, got ${checked}`);
});

test("lesson graphs only reference nodes that exist", () => {
  for (const l of designLessons) {
    const ids = new Set(l.nodes.map((n) => n.id));
    for (const e of l.edges) assert.ok(ids.has(e.from) && ids.has(e.to), `${l.slug}: edge ${e.from}->${e.to}`);
    for (const s of l.steps) {
      for (const id of [...s.active, ...(s.dim ?? [])]) assert.ok(ids.has(id), `${l.slug}/${s.title}: node ${id}`);
      for (const f of s.flows) assert.ok(ids.has(f.from) && ids.has(f.to), `${l.slug}/${s.title}: flow ${f.from}->${f.to}`);
      for (const b of s.badges ?? []) assert.ok(ids.has(b.node), `${l.slug}/${s.title}: badge ${b.node}`);
      for (const k of Object.keys(s.metrics ?? {})) assert.ok(l.metricDefs.some((d) => d.key === k), `${l.slug}: metric ${k}`);
    }
  }
  for (const l of protocolLessons) {
    const ids = new Set(l.nodes.map((n) => n.id));
    for (const st of l.stages) for (const p of st.packets) assert.ok(ids.has(p.src) && ids.has(p.dst), `${l.slug}: packet ${p.src}->${p.dst}`);
  }
});

test("catalogue is complete and every stage can be drawn", () => {
  assert.equal(designLessons.length, 40, "40 system design lessons");
  assert.equal(protocolLessons.length, 40, "40 protocols");
  assert.equal(new Set(designLessons.map((l) => l.slug)).size, 40);
  assert.equal(new Set(protocolLessons.map((l) => l.slug)).size, 40);
  for (const l of protocolLessons) {
    assert.ok(l.osi && l.osi.length > 0, `${l.slug} has OSI layers`);
    assert.ok(l.stages.length >= 3, `${l.slug} has several stages`);
    for (const st of l.stages) assert.ok(st.packets.length > 0, `${l.slug}/${st.title} has packets`);
  }
});

test("docs are well formed and their worked byte examples are correct", () => {
  for (const docs of [systemDesignDocs, networkingDocs]) {
    assert.equal(new Set(docs.map((d) => d.slug)).size, docs.length, "unique doc slugs");
    for (const d of docs) {
      assert.ok(d.blocks.filter((b) => b.t === "h2").length >= 3, `${d.slug} has sections`);
      assert.ok(d.summary.length > 20 && d.minutes > 0, `${d.slug} has a summary and reading time`);
    }
  }
  const ipv4 = networkingDocs.find((d) => d.slug === "ipv4-header-byte-by-byte");
  const block = ipv4?.blocks.find((b) => b.t === "bytes");
  assert.ok(block && block.t === "bytes", "IPv4 doc has a byte table");
  const hexString = block.title.split(": ")[1].replace(/\s+/g, "");
  const bytes = (hexString.match(/../g) ?? []).map((h) => parseInt(h, 16));
  assert.equal(bytes.length, 20, "20-byte header");
  assert.equal(sum16(bytes), 0xffff, "IPv4 header in the doc has a valid checksum");
  // the table's rows must describe exactly the bytes in the title
  const rowHex = block.rows.map((r) => r[1].replace(/\s+/g, "")).join("");
  assert.equal(rowHex, hexString, "rows concatenate to the header");
});
