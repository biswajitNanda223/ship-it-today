import { ascii, checksum, dnsName, ethernet, frame, hex, ip, len, mac, payloadLayer, tcp, udp } from "../bytes";
import type { Layer, Packet, ProtocolLesson, SceneNode } from "../types";

/* ---------- the little network every lesson happens on ---------- */

const C_IP = "192.168.1.10";
const C_MAC = "aa:bb:cc:00:00:10";
const R_IP = "192.168.1.1";
const R_MAC = "02:00:5e:00:00:01";
const S_IP = "93.184.216.34";
const D_IP = "8.8.8.8";

const base: Record<string, SceneNode> = {
  client: { id: "client", kind: "client", label: "Your laptop", sub: C_IP, x: 130, y: 400 },
  router: { id: "router", kind: "router", label: "Home router", sub: R_IP, x: 380, y: 290 },
  net: { id: "net", kind: "cloud", label: "Internet", x: 620, y: 430 },
  server: { id: "server", kind: "server", label: "example.com", sub: S_IP, x: 870, y: 270 },
  dns: { id: "dns", kind: "dns", label: "DNS resolver", sub: D_IP, x: 640, y: 120 },
};
const pick = (...ids: string[]): SceneNode[] => ids.map((i) => base[i]);

/* ---------- packet factories ---------- */

let ident = 0x3a10;
const nextId = () => (ident += 0x0101);

function tcpFactory(serverPort: number, serverIp = S_IP, clientPort = 52344) {
  return (
    dir: "c2s" | "s2c",
    seq: number,
    ack: number,
    flags: { syn?: boolean; ack?: boolean; psh?: boolean; fin?: boolean },
    payload?: { hex: string; layer: Layer },
    mss = false,
  ) => {
    const c2s = dir === "c2s";
    const srcIp = c2s ? C_IP : serverIp;
    const dstIp = c2s ? serverIp : C_IP;
    const t = tcp(srcIp, dstIp, c2s ? clientPort : serverPort, c2s ? serverPort : clientPort, {
      seq,
      ack,
      flags,
      payloadHex: payload?.hex,
      mss,
    });
    const f = frame(R_MAC, C_MAC, srcIp, dstIp, 6, t.hex, payload ? [t.layer, payload.layer] : [t.layer], { id: nextId() });
    // frames from the server arrive via the router: swap the Ethernet addresses
    if (!c2s) f.layers[0] = ethernet(C_MAC, R_MAC, 0x0800);
    const names = [flags.syn && "SYN", flags.fin && "FIN", flags.psh && "PSH", flags.ack && "ACK"].filter(Boolean).join(", ");
    return {
      layers: f.layers,
      size: f.size,
      info: `${c2s ? clientPort : serverPort} → ${c2s ? serverPort : clientPort} [${names}] Seq=${seq}${flags.ack ? ` Ack=${ack}` : ""}${payload ? ` Len=${len(payload.hex)}` : ""}`,
    };
  };
}

function tcpPacket(
  t: number,
  dir: "c2s" | "s2c",
  proto: string,
  built: ReturnType<ReturnType<typeof tcpFactory>>,
  tone: Packet["tone"],
  explain: string,
  info?: string,
): Packet {
  return {
    t,
    src: dir === "c2s" ? "client" : "server",
    dst: dir === "c2s" ? "server" : "client",
    proto,
    info: info ?? built.info,
    size: built.size,
    tone,
    layers: built.layers,
    explain,
  };
}

const text = (s: string, name: string, note?: string) => ({ hex: ascii(s), layer: payloadLayer(name, s, note) });

/* ---------- ARP ---------- */

function arpLayer(op: 1 | 2, sMac: string, sIp: string, tMac: string, tIp: string): Layer {
  return {
    name: "ARP",
    fields: [
      { name: "Hardware type", hex: "0001", value: "1 (Ethernet)" },
      { name: "Protocol type", hex: "0800", value: "0x0800 (IPv4)" },
      { name: "HW / proto size", hex: "0604", value: "6-byte MAC, 4-byte IP" },
      { name: "Opcode", hex: hex(op, 2), value: op === 1 ? "1 (request)" : "2 (reply)" },
      { name: "Sender MAC", hex: mac(sMac), value: sMac },
      { name: "Sender IP", hex: ip(sIp), value: sIp },
      { name: "Target MAC", hex: mac(tMac), value: tMac, note: op === 1 ? "unknown yet — that is the question" : undefined },
      { name: "Target IP", hex: ip(tIp), value: tIp },
    ],
  };
}

const arp: ProtocolLesson = {
  slug: "arp",
  group: "core",
  name: "ARP",
  full: "Address Resolution Protocol",
  blurb: "Turning an IP address into a MAC address on the local link.",
  facts: [
    ["Layer", "Link (between 2 and 3)"],
    ["Carried in", "Ethernet directly — no IP header"],
    ["Scope", "One broadcast domain only"],
    ["Defined in", "RFC 826"],
  ],
  nodes: [
    { ...base.client, x: 150, y: 380 },
    { id: "switch", kind: "switch", label: "Switch", x: 440, y: 280 },
    { ...base.router, x: 740, y: 180 },
    { id: "printer", kind: "server", label: "Printer", sub: "192.168.1.40", x: 740, y: 400 },
  ],
  edges: [
    { from: "client", to: "switch" },
    { from: "switch", to: "router" },
    { from: "switch", to: "printer" },
  ],
  stages: [
    {
      title: "Who has 192.168.1.1?",
      short: "Ask everyone",
      body: "Your laptop wants to send a packet to its gateway, but Ethernet delivers frames by MAC address, not IP. It does not know the gateway's MAC, so it shouts the question to the broadcast address ff:ff:ff:ff:ff:ff. Every device on the link receives it.",
      packets: [
        {
          t: 0,
          src: "client",
          dst: "switch",
          proto: "ARP",
          info: `Who has ${R_IP}? Tell ${C_IP}`,
          size: 42,
          tone: "req",
          explain: "A broadcast. The target MAC field is all zeros because that is exactly what we are asking for.",
          layers: [ethernet("ff:ff:ff:ff:ff:ff", C_MAC, 0x0806), arpLayer(1, C_MAC, C_IP, "00:00:00:00:00:00", R_IP)],
        },
      ],
    },
    {
      title: "Only the owner answers",
      short: "Unicast reply",
      body: "Everyone else ignores the question. The router recognises its own address and answers directly to your laptop — a unicast frame, because it learned your MAC from the request.",
      packets: [
        {
          t: 0.0008,
          src: "router",
          dst: "client",
          proto: "ARP",
          info: `${R_IP} is at ${R_MAC}`,
          size: 42,
          tone: "res",
          explain: "The sender fields now carry the answer: this IP lives at this MAC.",
          layers: [ethernet(C_MAC, R_MAC, 0x0806), arpLayer(2, R_MAC, R_IP, C_MAC, C_IP)],
        },
      ],
    },
    {
      title: "Remember it",
      short: "Cache the answer",
      body: "Your laptop stores the pair in its ARP cache for a minute or so. The next packet to the gateway skips the question entirely — one reason local traffic feels instant. Spoofed ARP replies are how classic on-path attacks on a LAN work, because the protocol has no authentication.",
      packets: [
        {
          t: 0.0012,
          src: "client",
          dst: "router",
          proto: "ARP",
          info: "cache: 192.168.1.1 → 02:00:5e:00:00:01 (reachable)",
          size: 0,
          tone: "ctl",
          explain: "Not a packet on the wire — the neighbour table entry your OS now holds.",
        },
      ],
    },
  ],
  takeaways: [
    "IP gets a packet across networks; MAC gets a frame across one link.",
    "ARP is a broadcast question and a unicast answer.",
    "It never leaves the local network, and it trusts every reply.",
  ],
};

/* ---------- ICMP ---------- */

function echo(type: 8 | 0, seq: number) {
  const data = ascii("abcdefghijklmnop");
  const head = (ck: string) => hex(type, 1) + "00" + ck + hex(0x0001, 2) + hex(seq, 2);
  const ck = checksum(head("0000") + data);
  const icmpHex = head(ck) + data;
  const layer: Layer = {
    name: "ICMP",
    fields: [
      { name: "Type", hex: hex(type, 1), value: type === 8 ? "8 (echo request)" : "0 (echo reply)" },
      { name: "Code", hex: "00", value: "0" },
      { name: "Checksum", hex: ck, value: "over the whole ICMP message" },
      { name: "Identifier", hex: "0001", value: "1", note: "lets replies be matched to the process that pinged" },
      { name: "Sequence", hex: hex(seq, 2), value: String(seq) },
      { name: "Data", hex: data, value: '"abcdefghijklmnop"', note: "echoed back unchanged" },
    ],
  };
  return { icmpHex, layer };
}

function icmpPkt(t: number, c2s: boolean, type: 8 | 0, seq: number, ttl: number, tone: Packet["tone"], explain: string): Packet {
  const e = echo(type, seq);
  const srcIp = c2s ? C_IP : S_IP;
  const dstIp = c2s ? S_IP : C_IP;
  const f = frame(c2s ? R_MAC : C_MAC, c2s ? C_MAC : R_MAC, srcIp, dstIp, 1, e.icmpHex, [e.layer], { ttl, id: nextId() });
  return {
    t,
    src: c2s ? "client" : "server",
    dst: c2s ? "server" : "client",
    proto: "ICMP",
    info: `Echo ${type === 8 ? "request" : "reply"} id=1 seq=${seq} ttl=${ttl}`,
    size: f.size,
    tone,
    layers: f.layers,
    explain,
  };
}

const icmp: ProtocolLesson = {
  slug: "icmp",
  group: "core",
  name: "ICMP",
  full: "Internet Control Message Protocol",
  blurb: "The network talking about itself: ping, traceroute, and error reports.",
  facts: [
    ["Layer", "Network (rides inside IP)"],
    ["IP protocol", "1"],
    ["Ports", "None — it has no ports"],
    ["Defined in", "RFC 792"],
  ],
  nodes: pick("client", "router", "net", "server"),
  edges: [
    { from: "client", to: "router" },
    { from: "router", to: "net" },
    { from: "net", to: "server" },
  ],
  stages: [
    {
      title: "Ping: echo request",
      short: "Echo request",
      body: "ping builds an ICMP type-8 message, hands it to IP and waits. There is no connection, no port and no handshake — just a small message that asks, “are you there?”",
      packets: [icmpPkt(0, true, 8, 1, 64, "req", "Type 8 asks the destination to bounce the data straight back.")],
    },
    {
      title: "Echo reply",
      short: "Echo reply",
      body: "The server's IP stack answers without involving any application. The type changes to 0, the data is copied back, and the round trip time is the gap between the two packets.",
      packets: [icmpPkt(0.0184, false, 0, 1, 52, "res", "Same identifier, sequence and data — only the type (and checksum) changed. TTL 52 means it crossed about 12 hops.")],
    },
    {
      title: "Traceroute: TTL = 1",
      short: "TTL expires",
      body: "Traceroute sends probes with a tiny TTL. Each router subtracts one; the router that drops it to zero throws the packet away and tells the sender with ICMP “time exceeded”. That reply reveals the router's address.",
      packets: [
        { t: 1.0, src: "client", dst: "router", proto: "ICMP", info: "Echo request ttl=1", size: 74, tone: "req", explain: "Dies at the first router." },
        { t: 1.001, src: "router", dst: "client", proto: "ICMP", info: "Time exceeded (TTL expired in transit)", size: 70, tone: "err", explain: "Type 11 code 0. The payload quotes the start of the packet that was dropped." },
      ],
    },
    {
      title: "TTL = 2, 3, 4 …",
      short: "Walk the path",
      body: "Raise the TTL by one each round and the next router along the path reveals itself. Eventually the probe reaches the destination and an echo reply (or port-unreachable) ends the trace.",
      packets: [
        { t: 1.02, src: "client", dst: "net", proto: "ICMP", info: "Echo request ttl=2 … 11", size: 74, tone: "req", explain: "Ten more probes, each one hop further." },
        { t: 1.15, src: "server", dst: "client", proto: "ICMP", info: "Echo reply ttl=52", size: 74, tone: "res", explain: "The destination answers; the path is complete." },
      ],
    },
  ],
  takeaways: [
    "ICMP carries diagnostics and errors, not user data.",
    "TTL exists to stop loops — traceroute simply abuses it as a ruler.",
    "Filtering ICMP too aggressively breaks Path MTU discovery.",
  ],
};

/* ---------- UDP ---------- */

function udpPacket(t: number, c2s: boolean, sport: number, dport: number, msg: string, tone: Packet["tone"], explain: string, info?: string): Packet {
  const u = udp(sport, dport, ascii(msg));
  const srcIp = c2s ? C_IP : S_IP;
  const dstIp = c2s ? S_IP : C_IP;
  const f = frame(c2s ? R_MAC : C_MAC, c2s ? C_MAC : R_MAC, srcIp, dstIp, 17, u.hex, [u.layer, payloadLayer("Application data", msg)], { id: nextId() });
  return { t, src: c2s ? "client" : "server", dst: c2s ? "server" : "client", proto: "UDP", info: info ?? `${sport} → ${dport} Len=${msg.length}`, size: f.size, tone, layers: f.layers, explain };
}

const udpLesson: ProtocolLesson = {
  slug: "udp",
  group: "core",
  name: "UDP",
  full: "User Datagram Protocol",
  blurb: "Fire-and-forget datagrams: no handshake, no retries, minimal overhead.",
  facts: [
    ["Layer", "Transport"],
    ["IP protocol", "17"],
    ["Header", "8 bytes, 4 fields"],
    ["Defined in", "RFC 768"],
  ],
  nodes: pick("client", "router", "net", "server"),
  edges: [
    { from: "client", to: "router" },
    { from: "router", to: "net" },
    { from: "net", to: "server" },
  ],
  stages: [
    {
      title: "Send immediately",
      short: "No handshake",
      body: "There is nothing to set up. The app writes a message, UDP adds eight bytes and IP sends it. This is why games, voice and DNS love it: the first byte leaves in the first microsecond.",
      packets: [udpPacket(0, true, 40001, 7777, "pos:12,40", "req", "Four header fields: ports, length, checksum. That is the entire protocol.")],
    },
    {
      title: "A stream of datagrams",
      short: "Independent messages",
      body: "Each datagram stands alone. UDP keeps message boundaries — one send is one receive — but promises nothing about order or arrival.",
      packets: [
        udpPacket(0.016, true, 40001, 7777, "pos:13,40", "req", "Sent 16 ms later; 60 updates a second."),
        udpPacket(0.033, true, 40001, 7777, "pos:14,41", "req", "Imagine this one is dropped by a congested router…"),
      ],
    },
    {
      title: "Lost on the way",
      short: "Loss is silent",
      body: "If a datagram vanishes, nobody tells UDP. The next update simply supersedes it. Applications that need reliability — QUIC, for one — rebuild it themselves on top.",
      packets: [
        { t: 0.05, src: "client", dst: "net", proto: "UDP", info: "40001 → 7777 Len=9 (dropped in transit)", size: 51, tone: "err", explain: "No error message, no retransmission." },
        udpPacket(0.066, true, 40001, 7777, "pos:16,42", "req", "The newest position makes the lost one irrelevant."),
      ],
    },
    {
      title: "The app decides",
      short: "Replies if it wants",
      body: "A reply, if any, is just another datagram in the other direction. Whether to wait, retry, smooth or ignore is entirely application logic.",
      packets: [udpPacket(0.09, false, 7777, 40001, "ack:16", "res", "A tiny state acknowledgement chosen by the game, not by UDP.")],
    },
  ],
  takeaways: [
    "UDP adds ports and a checksum to IP and nothing else.",
    "Latency-sensitive apps choose it because stale data is worse than missing data.",
    "Reliability, ordering and congestion control become the application's job.",
  ],
};

/* ---------- TCP ---------- */

const T = tcpFactory(8080);
const tcpLesson: ProtocolLesson = (() => {
  const syn = T("c2s", 1000, 0, { syn: true }, undefined, true);
  const synack = T("s2c", 5000, 1001, { syn: true, ack: true }, undefined, true);
  const ackp = T("c2s", 1001, 5001, { ack: true });
  const dataC = text("hello", "Application data");
  const data = T("c2s", 1001, 5001, { psh: true, ack: true }, dataC);
  const ackData = T("s2c", 5001, 1006, { ack: true });
  const fin = T("c2s", 1006, 5001, { fin: true, ack: true });
  const finack = T("s2c", 5001, 1007, { fin: true, ack: true });
  const last = T("c2s", 1007, 5002, { ack: true });
  return {
    slug: "tcp",
    group: "core",
    name: "TCP",
    full: "Transmission Control Protocol",
    blurb: "A reliable, ordered byte stream built on an unreliable network.",
    facts: [
      ["Layer", "Transport"],
      ["IP protocol", "6"],
      ["Header", "20 bytes + options"],
      ["Defined in", "RFC 9293"],
    ],
    nodes: pick("client", "router", "net", "server"),
    edges: [
      { from: "client", to: "router" },
      { from: "router", to: "net" },
      { from: "net", to: "server" },
    ],
    stages: [
      {
        title: "Three-way handshake",
        short: "SYN → SYN-ACK → ACK",
        body: "Before any data, both sides agree where their byte counters start. The client proposes a sequence number, the server proposes its own and acknowledges the client's, and the client acknowledges the server's. Initial numbers are random in real life; small ones are used here so you can follow the arithmetic.",
        packets: [
          tcpPacket(0, "c2s", "TCP", syn, "ctl", "SYN carries the client's initial sequence number (1000) and the MSS option: the biggest segment it will accept."),
          tcpPacket(0.021, "s2c", "TCP", synack, "ctl", "Ack=1001 means “I got your SYN, send byte 1001 next”. The SYN itself consumes one sequence number."),
          tcpPacket(0.0211, "c2s", "TCP", ackp, "ctl", "The connection is open. This ACK may already carry data in real stacks."),
        ],
      },
      {
        title: "Send data",
        short: "Bytes get numbers",
        body: "Every byte in the stream is numbered. This segment carries five bytes starting at 1001, so the server's acknowledgment will be 1006 — “next byte I want”.",
        packets: [tcpPacket(0.05, "c2s", "TCP", data, "data", "PSH asks the receiver to hand the data to the application now instead of waiting for more.")],
      },
      {
        title: "Acknowledge",
        short: "Cumulative ACKs",
        body: "Acknowledgments are cumulative: Ack=1006 confirms everything before 1006. If a segment goes missing the receiver keeps repeating the same ack, the sender notices the gap and resends only that piece.",
        packets: [tcpPacket(0.071, "s2c", "TCP", ackData, "res", "No payload — a bare ACK. The window field also tells the sender how much more it may send.")],
      },
      {
        title: "Close politely",
        short: "FIN both ways",
        body: "Each direction closes independently. The client sends FIN, the server acknowledges it and sends its own FIN, and the client acknowledges that. The client then waits briefly (TIME-WAIT) in case the last ACK is lost.",
        packets: [
          tcpPacket(0.2, "c2s", "TCP", fin, "ctl", "FIN consumes one sequence number, like SYN."),
          tcpPacket(0.221, "s2c", "TCP", finack, "ctl", "Server acknowledges and closes its half in one segment."),
          tcpPacket(0.2211, "c2s", "TCP", last, "ctl", "Final ACK. Both directions are closed."),
        ],
      },
    ],
    takeaways: [
      "Sequence and acknowledgment numbers count bytes, not packets.",
      "The handshake costs one round trip before the first byte of data.",
      "Reliability comes from acks, timers and retransmission; speed from the window.",
    ],
  };
})();

/* ---------- DHCP ---------- */

const dhcp: ProtocolLesson = {
  slug: "dhcp",
  group: "core",
  name: "DHCP",
  full: "Dynamic Host Configuration Protocol",
  blurb: "How a device with no address gets an IP, a gateway and DNS servers.",
  facts: [
    ["Layer", "Application over UDP"],
    ["Ports", "67 (server) · 68 (client)"],
    ["Sequence", "Discover · Offer · Request · Ack"],
    ["Defined in", "RFC 2131"],
  ],
  nodes: [
    { ...base.client, label: "New laptop", sub: "0.0.0.0", x: 160, y: 330 },
    { id: "switch", kind: "switch", label: "Switch", x: 430, y: 330 },
    { ...base.router, label: "DHCP server", sub: R_IP, x: 740, y: 330 },
  ],
  edges: [
    { from: "client", to: "switch" },
    { from: "switch", to: "router" },
  ],
  stages: [
    {
      title: "Discover",
      short: "Anybody there?",
      body: "A device that just joined has no address, so it broadcasts from 0.0.0.0 to 255.255.255.255 on UDP 67. Its own MAC address is the only identity it has.",
      packets: [{ t: 0, src: "client", dst: "router", proto: "DHCP", info: "Discover — Transaction ID 0x3903f326", size: 342, tone: "req", explain: "Broadcast: every host hears it, only DHCP servers care." }],
    },
    {
      title: "Offer",
      short: "Here is an address",
      body: "A server picks a free address from its pool and offers it along with a lease time, the subnet mask, the router and DNS servers. It reserves the address briefly so the offer stays valid.",
      packets: [{ t: 0.004, src: "router", dst: "client", proto: "DHCP", info: "Offer — 192.168.1.10 · lease 24h · router 192.168.1.1 · DNS 8.8.8.8", size: 342, tone: "res", explain: "Options 1, 3, 6 and 51: mask, gateway, DNS, lease time." }],
    },
    {
      title: "Request",
      short: "I'll take it",
      body: "The client formally asks for the offered address, still by broadcast so that other servers who also offered learn they lost and can free their reservations.",
      packets: [{ t: 0.006, src: "client", dst: "router", proto: "DHCP", info: "Request — 192.168.1.10 from server 192.168.1.1", size: 342, tone: "req", explain: "Option 54 names which server's offer was accepted." }],
    },
    {
      title: "Acknowledge",
      short: "Lease granted",
      body: "The server confirms and starts the lease clock. The laptop configures its interface and is now on the network — typically it will try to renew halfway through the lease.",
      packets: [{ t: 0.009, src: "router", dst: "client", proto: "DHCP", info: "ACK — lease confirmed", size: 342, tone: "res", explain: "From here on the client talks with its real address." }],
    },
  ],
  takeaways: [
    "DHCP bootstraps everything else: no address, no network.",
    "The four steps are D-O-R-A: Discover, Offer, Request, Acknowledge.",
    "Leases expire, so addresses are recycled automatically.",
  ],
};

/* ---------- DNS ---------- */

const dnsLesson: ProtocolLesson = (() => {
  const qName = dnsName("example.com");
  const qHex = qName + "0001" + "0001";
  const hdrQ = "b3a1" + "0100" + "0001" + "0000" + "0000" + "0000";
  const query = hdrQ + qHex;
  const hdrR = "b3a1" + "8180" + "0001" + "0001" + "0000" + "0000";
  const answer = "c00c" + "0001" + "0001" + hex(300, 4) + "0004" + ip(S_IP);
  const response = hdrR + qHex + answer;
  const qLayer: Layer = {
    name: "DNS",
    fields: [
      { name: "Transaction ID", hex: "b3a1", value: "0xb3a1", note: "echoed in the reply" },
      { name: "Flags", hex: "0100", value: "standard query · recursion desired" },
      { name: "Questions", hex: "0001", value: "1" },
      { name: "Answers / NS / extra", hex: "000000000000", value: "0 · 0 · 0" },
      { name: "QNAME", hex: qName, value: "example.com", note: "length-prefixed labels: 7 'example' 3 'com' 0" },
      { name: "QTYPE", hex: "0001", value: "A (IPv4 address)" },
      { name: "QCLASS", hex: "0001", value: "IN (Internet)" },
    ],
  };
  const rLayer: Layer = {
    name: "DNS",
    fields: [
      { name: "Transaction ID", hex: "b3a1", value: "0xb3a1", note: "matches the query" },
      { name: "Flags", hex: "8180", value: "response · recursion available · no error" },
      { name: "Questions / Answers", hex: "00010001", value: "1 · 1" },
      { name: "NS / extra", hex: "00000000", value: "0 · 0" },
      { name: "Question (repeated)", hex: qHex, value: "example.com A IN" },
      { name: "Answer name", hex: "c00c", value: "pointer to offset 12", note: "name compression: reuse the question's name" },
      { name: "Type + class", hex: "00010001", value: "A · IN" },
      { name: "TTL", hex: hex(300, 4), value: "300 s — how long caches may keep it" },
      { name: "RDLENGTH", hex: "0004", value: "4 bytes" },
      { name: "RDATA", hex: ip(S_IP), value: S_IP },
    ],
  };
  const q = udp(53011, 53, query);
  const r = udp(53, 53011, response);
  const fq = frame(R_MAC, C_MAC, C_IP, D_IP, 17, q.hex, [q.layer, qLayer], { id: nextId() });
  const fr = frame(C_MAC, R_MAC, D_IP, C_IP, 17, r.hex, [r.layer, rLayer], { id: nextId() });
  return {
    slug: "dns",
    group: "core",
    name: "DNS",
    full: "Domain Name System",
    blurb: "The phone book of the internet: names in, addresses out.",
    facts: [
      ["Layer", "Application"],
      ["Transport", "UDP 53 (TCP for big answers)"],
      ["Record types", "A · AAAA · CNAME · MX · TXT"],
      ["Defined in", "RFC 1035"],
    ],
    nodes: pick("client", "router", "dns", "server"),
    edges: [
      { from: "client", to: "router" },
      { from: "router", to: "dns" },
      { from: "router", to: "server" },
    ],
    stages: [
      {
        title: "Ask the resolver",
        short: "Question",
        body: "Before connecting to example.com the laptop needs its IP address. It sends one UDP datagram to its configured resolver asking for the A record. The resolver does the legwork (root, TLD, authoritative) on the laptop's behalf.",
        packets: [
          {
            t: 0,
            src: "client",
            dst: "dns",
            proto: "DNS",
            info: "Standard query 0xb3a1 A example.com",
            size: fq.size,
            tone: "req",
            layers: fq.layers,
            explain: "The name is stored as length-prefixed labels, not dots. Recursion-desired asks the resolver to finish the job.",
          },
        ],
      },
      {
        title: "Answer and cache",
        short: "Answer",
        body: "The resolver replies with the same transaction ID and the answer: an address plus a TTL. Everyone along the way — resolver, OS, browser — may cache it until the TTL runs out, which is why DNS changes take time to spread.",
        packets: [
          {
            t: 0.012,
            src: "dns",
            dst: "client",
            proto: "DNS",
            info: `Standard query response 0xb3a1 A example.com A ${S_IP}`,
            size: fr.size,
            tone: "res",
            layers: fr.layers,
            explain: "Notice the pointer c00c — the answer reuses the name from the question instead of repeating it.",
          },
        ],
      },
      {
        title: "Use the answer",
        short: "Connect",
        body: "With an address in hand the browser can open a TCP connection. DNS is usually the first thing every page load waits for, which is why resolvers sit close to users and TTLs matter.",
        packets: [{ t: 0.013, src: "client", dst: "server", proto: "TCP", info: `52344 → 443 [SYN] to ${S_IP}`, size: 74, tone: "ctl", explain: "The lookup is done; the actual conversation can begin." }],
      },
    ],
    takeaways: [
      "DNS is a tiny request/response over UDP, with a transaction ID to match them.",
      "TTL controls how long answers are cached — the main knob for failover speed.",
      "Plain DNS is unencrypted; DoH and DoT exist to fix that.",
    ],
  };
})();

/* ---------- HTTP ---------- */

const H = tcpFactory(80);
const httpLesson: ProtocolLesson = (() => {
  const reqText = text("GET /index.html HTTP/1.1\r\nHost: example.com\r\nAccept: text/html\r\nConnection: keep-alive\r\n\r\n", "HTTP request", "text, one header per line, a blank line ends the headers");
  const resText = text("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: 1256\r\nCache-Control: max-age=3600\r\n\r\n", "HTTP response headers", "the 1256-byte body follows in later segments");
  const syn = H("c2s", 2000, 0, { syn: true }, undefined, true);
  const synack = H("s2c", 7000, 2001, { syn: true, ack: true }, undefined, true);
  const ackp = H("c2s", 2001, 7001, { ack: true });
  const get = H("c2s", 2001, 7001, { psh: true, ack: true }, reqText);
  const ok = H("s2c", 7001, 2001 + len(reqText.hex), { psh: true, ack: true }, resText);
  return {
    slug: "http",
    group: "application",
    name: "HTTP",
    full: "Hypertext Transfer Protocol",
    blurb: "Requests and responses written as readable text.",
    facts: [
      ["Layer", "Application"],
      ["Default port", "80 (443 for HTTPS)"],
      ["Transport", "TCP (HTTP/3 uses QUIC)"],
      ["Defined in", "RFC 9110 / 9112"],
    ],
    nodes: pick("client", "router", "net", "server"),
    edges: [
      { from: "client", to: "router" },
      { from: "router", to: "net" },
      { from: "net", to: "server" },
    ],
    stages: [
      {
        title: "Open a connection",
        short: "TCP first",
        body: "HTTP/1.1 needs a reliable pipe, so a TCP handshake comes first. That costs one round trip before the request can even leave — the reason connection reuse and HTTP/3 matter.",
        packets: [
          tcpPacket(0, "c2s", "TCP", syn, "ctl", "Port 80 identifies the web service.", `52344 → 80 [SYN] Seq=2000`),
          tcpPacket(0.02, "s2c", "TCP", synack, "ctl", "Server accepts."),
          tcpPacket(0.0201, "c2s", "TCP", ackp, "ctl", "Open."),
        ],
      },
      {
        title: "The request",
        short: "GET /index.html",
        body: "A request is a start line, headers and a blank line. The Host header lets one IP serve thousands of sites. Everything here is plain text — anyone on the path can read it, which is why HTTPS exists.",
        packets: [tcpPacket(0.021, "c2s", "HTTP", get, "req", "Look at the Info column of the decoded payload: it is just ASCII.", "GET /index.html HTTP/1.1")],
      },
      {
        title: "The response",
        short: "200 OK",
        body: "The server answers with a status line, headers describing the body and the body itself. Cache-Control tells browsers and CDNs how long they may reuse it. The body arrives in further TCP segments.",
        packets: [tcpPacket(0.04, "s2c", "HTTP", ok, "res", "Status 200 means success. Content-Length lets the client know when the body ends.", "HTTP/1.1 200 OK (text/html)")],
      },
      {
        title: "Render and reuse",
        short: "Keep-alive",
        body: "The browser parses the HTML, discovers more resources and — thanks to keep-alive — requests them over the same connection without a new handshake.",
        packets: [{ t: 0.09, src: "client", dst: "server", proto: "HTTP", info: "GET /styles.css HTTP/1.1", size: 410, tone: "req", explain: "Same TCP connection, no new handshake." }],
      },
    ],
    takeaways: [
      "HTTP is text; one request, one response, over a connection someone else set up.",
      "Headers describe the message: type, length, caching, cookies.",
      "Without TLS everything on the path can read and change it.",
    ],
  };
})();

/* ---------- TLS ---------- */

function tlsHello(): { hex: string; layer: Layer } {
  const random = "7b3e".repeat(16);
  const sni = ascii("example.com");
  const sniExt = "0000" + hex(16, 2) + hex(14, 2) + "00" + hex(sni.length / 2, 2) + sni;
  const verExt = "002b" + "0003" + "02" + "0304";
  const exts = sniExt + verExt;
  const suites = "1301" + "1302" + "1303";
  const body = "0303" + random + "00" + hex(suites.length / 2, 2) + suites + "0100" + hex(exts.length / 2, 2) + exts;
  const handshake = "01" + hex(body.length / 2, 3) + body;
  const record = "16" + "0301" + hex(handshake.length / 2, 2) + handshake;
  return {
    hex: record,
    layer: {
      name: "TLS 1.3 record · ClientHello",
      fields: [
        { name: "Content type", hex: "16", value: "22 (handshake)" },
        { name: "Record version", hex: "0301", value: "TLS 1.0 on the wire (legacy)", note: "kept for middlebox compatibility" },
        { name: "Record length", hex: hex(handshake.length / 2, 2), value: `${handshake.length / 2} bytes` },
        { name: "Handshake type", hex: "01", value: "1 (ClientHello)" },
        { name: "Handshake length", hex: hex(body.length / 2, 3), value: `${body.length / 2} bytes` },
        { name: "Client version", hex: "0303", value: "TLS 1.2 (legacy field)", note: "the real version is in the supported_versions extension" },
        { name: "Client random", hex: random, value: "32 bytes (example)" },
        { name: "Session ID length", hex: "00", value: "0" },
        { name: "Cipher suites", hex: hex(suites.length / 2, 2) + suites, value: "TLS_AES_128_GCM · TLS_AES_256_GCM · TLS_CHACHA20", note: "a real browser offers more, plus extensions for groups and key shares" },
        { name: "Compression", hex: "0100", value: "1 method: null" },
        { name: "Extensions length", hex: hex(exts.length / 2, 2), value: `${exts.length / 2} bytes` },
        { name: "Ext: server_name (SNI)", hex: sniExt, value: "example.com", note: "which site we want — sent in clear" },
        { name: "Ext: supported_versions", hex: verExt, value: "TLS 1.3" },
      ],
    },
  };
}

const tlsLesson: ProtocolLesson = (() => {
  const T4 = tcpFactory(443);
  const hello = T4("c2s", 3000, 9001, { psh: true, ack: true }, tlsHello());
  return {
    slug: "tls",
    group: "security",
    name: "TLS",
    full: "Transport Layer Security",
    blurb: "Agreeing on keys in the open so everything after is private.",
    facts: [
      ["Layer", "Between TCP and the application"],
      ["Used by", "HTTPS, SMTPS, IMAPS, QUIC …"],
      ["Handshake", "1 round trip in TLS 1.3"],
      ["Defined in", "RFC 8446"],
    ],
    nodes: pick("client", "router", "net", "server"),
    edges: [
      { from: "client", to: "router" },
      { from: "router", to: "net" },
      { from: "net", to: "server" },
    ],
    stages: [
      {
        title: "ClientHello",
        short: "Offer & key share",
        body: "The client lists the ciphers and TLS versions it supports, names the site it wants (SNI) and — in TLS 1.3 — already includes its half of a key exchange. Everything here is unencrypted.",
        packets: [
          { t: 0, src: "client", dst: "server", proto: "TLS", info: "Client Hello (SNI=example.com)", size: hello.size, tone: "req", layers: hello.layers, explain: "The record header (16 03 01 …) says “handshake”; inside is the ClientHello. A real browser sends a few hundred bytes — this minimal one keeps every field visible." },
        ],
      },
      {
        title: "ServerHello & certificate",
        short: "Choose & prove",
        body: "The server picks a cipher, sends its half of the key exchange and from this point everything is encrypted. It then presents a certificate chain and a signature, proving it controls the name the client asked for.",
        packets: [
          { t: 0.021, src: "server", dst: "client", proto: "TLS", info: "Server Hello, Change Cipher Spec", size: 1514, tone: "res", explain: "Both sides can now derive the same secret keys without ever sending them." },
          { t: 0.0211, src: "server", dst: "client", proto: "TLS", info: "Encrypted Extensions, Certificate, Certificate Verify, Finished", size: 1514, tone: "res", explain: "The certificate chains up to a CA the browser already trusts." },
        ],
      },
      {
        title: "Finished",
        short: "Handshake done",
        body: "The client checks the certificate (name, expiry, chain, revocation), verifies the signature and sends its own Finished message — a MAC over the whole handshake, so any tampering shows up.",
        packets: [{ t: 0.043, src: "client", dst: "server", proto: "TLS", info: "Change Cipher Spec, Finished", size: 118, tone: "ctl", explain: "One round trip total. Resumption can even skip the wait." }],
      },
      {
        title: "Encrypted application data",
        short: "Private channel",
        body: "From now on every byte is protected by an authenticated cipher (AEAD): an eavesdropper sees only sizes and timing, and a modified byte makes decryption fail.",
        packets: [
          { t: 0.044, src: "client", dst: "server", proto: "TLS", info: "Application Data (GET / HTTP/1.1 …)", size: 540, tone: "data", explain: "The HTTP request is inside, unreadable on the wire." },
          { t: 0.066, src: "server", dst: "client", proto: "TLS", info: "Application Data (HTTP/1.1 200 OK …)", size: 1514, tone: "data", explain: "Same for the response." },
        ],
      },
    ],
    takeaways: [
      "TLS gives confidentiality, integrity and server authentication.",
      "Keys are agreed with Diffie-Hellman; they never cross the wire.",
      "Certificates tie a name to a key through a chain of trust.",
    ],
  };
})();

/* ---------- WebSocket ---------- */

function wsFrame(payload: string, masked: boolean) {
  const key = [0x37, 0xfa, 0x21, 0x3d];
  const bytes = [...payload].map((c) => c.charCodeAt(0));
  const body = masked ? bytes.map((b, i) => b ^ key[i % 4]) : bytes;
  const bodyHex = body.map((b) => hex(b, 1)).join("");
  const keyHex = masked ? key.map((b) => hex(b, 1)).join("") : "";
  const layer: Layer = {
    name: "WebSocket frame",
    fields: [
      { name: "FIN + opcode", hex: "81", value: "final fragment · text frame (0x1)" },
      { name: "MASK + length", hex: hex((masked ? 0x80 : 0) | payload.length, 1), value: `${masked ? "masked · " : ""}${payload.length} bytes` },
      ...(masked ? [{ name: "Masking key", hex: keyHex, value: "random per frame", note: "browsers must mask client frames" }] : []),
      { name: masked ? "Payload (masked)" : "Payload", hex: bodyHex, value: JSON.stringify(payload), note: masked ? "each byte XOR key[i % 4]" : "servers send unmasked" },
    ],
  };
  return { hex: "81" + hex((masked ? 0x80 : 0) | payload.length, 1) + keyHex + bodyHex, layer };
}

const wsLesson: ProtocolLesson = (() => {
  const W = tcpFactory(80);
  const upReq = text(
    "GET /chat HTTP/1.1\r\nHost: example.com\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n",
    "HTTP upgrade request",
    "an ordinary HTTP request asking to switch protocols",
  );
  const upRes = text("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=\r\n\r\n", "HTTP 101 response");
  const f1 = wsFrame("hi", true);
  const f2 = wsFrame("welcome", false);
  const a = W("c2s", 4001, 8001, { psh: true, ack: true }, upReq);
  const b = W("s2c", 8001, 4001 + len(upReq.hex), { psh: true, ack: true }, upRes);
  const c = W("c2s", 4001 + len(upReq.hex), 8001 + len(upRes.hex), { psh: true, ack: true }, { hex: f1.hex, layer: f1.layer });
  const d = W("s2c", 8001 + len(upRes.hex), 4001 + len(upReq.hex) + len(f1.hex), { psh: true, ack: true }, { hex: f2.hex, layer: f2.layer });
  return {
    slug: "websocket",
    group: "application",
    name: "WebSocket",
    full: "WebSocket",
    blurb: "One long-lived connection where either side can speak at any time.",
    facts: [
      ["Layer", "Application"],
      ["Starts as", "An HTTP/1.1 Upgrade"],
      ["Transport", "TCP (often inside TLS)"],
      ["Defined in", "RFC 6455"],
    ],
    nodes: pick("client", "router", "net", "server"),
    edges: [
      { from: "client", to: "router" },
      { from: "router", to: "net" },
      { from: "net", to: "server" },
    ],
    stages: [
      {
        title: "Ask to upgrade",
        short: "HTTP Upgrade",
        body: "A WebSocket begins life as a normal HTTP request with an Upgrade header and a random key. Starting from HTTP means it passes through proxies and firewalls that already allow the web.",
        packets: [tcpPacket(0, "c2s", "HTTP", a, "req", "Sec-WebSocket-Key is a nonce; the server must prove it understood by hashing it.", "GET /chat Upgrade: websocket")],
      },
      {
        title: "Switching protocols",
        short: "101",
        body: "The server answers 101. From the next byte on, this TCP connection no longer speaks HTTP at all — both sides exchange WebSocket frames.",
        packets: [tcpPacket(0.021, "s2c", "HTTP", b, "res", "Sec-WebSocket-Accept is SHA-1(key + a fixed GUID), base64 encoded.", "HTTP/1.1 101 Switching Protocols")],
      },
      {
        title: "Frames in both directions",
        short: "Live messages",
        body: "Messages are tiny frames: two header bytes for short payloads. The client masks its data with a random 4-byte key (to protect broken proxies from cache poisoning); the server does not. Either side may send whenever it likes.",
        packets: [
          tcpPacket(0.05, "c2s", "WebSocket", c, "data", "Decode the payload: XOR each byte with the key and you get “hi”.", 'Text "hi" (masked)'),
          tcpPacket(0.071, "s2c", "WebSocket", d, "data", "No mask on the way down.", 'Text "welcome"'),
        ],
      },
      {
        title: "Keep alive & close",
        short: "Ping / Close",
        body: "Ping and pong frames detect dead connections; a Close frame with a status code ends the conversation cleanly before TCP is torn down.",
        packets: [
          { t: 30, src: "server", dst: "client", proto: "WebSocket", info: "Ping", size: 60, tone: "ctl", explain: "Opcode 0x9." },
          { t: 30.02, src: "client", dst: "server", proto: "WebSocket", info: "Pong", size: 66, tone: "ctl", explain: "Opcode 0xA, echoing the ping's data." },
          { t: 60, src: "client", dst: "server", proto: "WebSocket", info: "Close (1000 normal)", size: 68, tone: "ctl", explain: "Status 1000 = normal closure." },
        ],
      },
    ],
    takeaways: [
      "It upgrades an HTTP connection instead of opening a new kind of port.",
      "Framing is minimal; client frames are masked, server frames are not.",
      "Use it for push — chat, prices, collaboration — not for ordinary fetches.",
    ],
  };
})();

/* ---------- SMTP ---------- */

const smtp: ProtocolLesson = (() => {
  return {
    slug: "smtp",
    group: "application",
    name: "SMTP",
    full: "Simple Mail Transfer Protocol",
    blurb: "A polite text conversation that moves email between servers.",
    facts: [
      ["Layer", "Application"],
      ["Ports", "25 (server-to-server) · 587 (submission)"],
      ["Style", "Lines of text, numeric replies"],
      ["Defined in", "RFC 5321"],
    ],
    nodes: [
      { ...base.client, label: "Alice's mail app", sub: "submits mail", x: 130, y: 380 },
      { id: "server", kind: "server", label: "Alice's server", sub: "mail.alice.test", x: 460, y: 220 },
      { id: "net", kind: "cloud", label: "Internet", x: 600, y: 420 },
      { id: "dest", kind: "server", label: "Bob's server", sub: "mail.bob.test", x: 880, y: 250 },
    ],
    edges: [
      { from: "client", to: "server" },
      { from: "server", to: "net" },
      { from: "net", to: "dest" },
    ],
    stages: [
      {
        title: "Greeting",
        short: "220 / EHLO",
        body: "The receiving server speaks first with a 220 banner. The sender introduces itself with EHLO, and the server lists the extensions it supports — including STARTTLS to upgrade the conversation to encryption.",
        packets: [
          { t: 0, src: "dest", dst: "server", proto: "SMTP", info: "S: 220 mail.bob.test ESMTP ready", size: 90, tone: "res", explain: "Numeric reply codes are for programs; the text is for humans." },
          { t: 0.02, src: "server", dst: "dest", proto: "SMTP", info: "C: EHLO mail.alice.test", size: 78, tone: "req", explain: "EHLO = extended hello." },
          { t: 0.04, src: "dest", dst: "server", proto: "SMTP", info: "S: 250-STARTTLS · 250 SIZE 35882577", size: 120, tone: "res", explain: "250-… lines continue the list; 250 + space ends it." },
        ],
      },
      {
        title: "Envelope",
        short: "MAIL FROM / RCPT TO",
        body: "The envelope — who sends it and who receives it — is separate from the message headers you see in your inbox. Servers route by the envelope alone, which is why “From:” can lie.",
        packets: [
          { t: 0.06, src: "server", dst: "dest", proto: "SMTP", info: "C: MAIL FROM:<alice@alice.test>", size: 90, tone: "req", explain: "The return path for bounces." },
          { t: 0.08, src: "dest", dst: "server", proto: "SMTP", info: "S: 250 OK", size: 62, tone: "res", explain: "Accepted so far." },
          { t: 0.1, src: "server", dst: "dest", proto: "SMTP", info: "C: RCPT TO:<bob@bob.test>", size: 86, tone: "req", explain: "One RCPT per recipient." },
          { t: 0.12, src: "dest", dst: "server", proto: "SMTP", info: "S: 250 OK", size: 62, tone: "res", explain: "The mailbox exists." },
        ],
      },
      {
        title: "The message",
        short: "DATA",
        body: "DATA switches to message mode: headers, a blank line, then the body, ended by a line holding a single dot. The receiver replies 250 once it has safely queued the mail.",
        packets: [
          { t: 0.14, src: "server", dst: "dest", proto: "SMTP", info: "C: DATA", size: 60, tone: "req", explain: "Ask permission to send the content." },
          { t: 0.16, src: "dest", dst: "server", proto: "SMTP", info: "S: 354 End data with <CR><LF>.<CR><LF>", size: 90, tone: "res", explain: "Go ahead." },
          { t: 0.18, src: "server", dst: "dest", proto: "SMTP", info: "C: Subject: Hi … body … .", size: 420, tone: "data", explain: "A lone dot on a line is the terminator." },
          { t: 0.2, src: "dest", dst: "server", proto: "SMTP", info: "S: 250 Queued as 7F3A91", size: 76, tone: "res", explain: "From now on delivery is Bob's server's responsibility." },
        ],
      },
      {
        title: "Quit",
        short: "221",
        body: "A QUIT ends the session. Bob reads the message later over IMAP or POP3 — SMTP only moves mail between servers; it never lets you fetch it.",
        packets: [
          { t: 0.22, src: "server", dst: "dest", proto: "SMTP", info: "C: QUIT", size: 58, tone: "ctl", explain: "Polite goodbye." },
          { t: 0.24, src: "dest", dst: "server", proto: "SMTP", info: "S: 221 Bye", size: 58, tone: "ctl", explain: "Connection closes." },
        ],
      },
    ],
    takeaways: [
      "SMTP pushes mail; IMAP and POP3 are for reading it.",
      "The envelope and the visible headers are different things.",
      "SPF, DKIM and DMARC bolt authentication on afterwards.",
    ],
  };
})();

const OSI: Record<string, number[]> = { arp: [2], icmp: [3], udp: [4], tcp: [4], dhcp: [7], dns: [7], http: [7], websocket: [7], smtp: [7], tls: [6] };
import { protocolLessons2 } from "./protocols2";

const base10: ProtocolLesson[] = [arp, icmp, udpLesson, tcpLesson, dhcp, dnsLesson, httpLesson, wsLesson, smtp, tlsLesson, ...protocolLessons2];
export const protocolLessons: ProtocolLesson[] = base10.map((l) => ({ ...l, osi: l.osi ?? OSI[l.slug] ?? [7] }));

export const protocolGroups: { id: ProtocolLesson["group"]; label: string }[] = [
  { id: "core", label: "Core" },
  { id: "application", label: "Application" },
  { id: "security", label: "Security" },
];

export const getProtocol = (slug: string) => protocolLessons.find((l) => l.slug === slug);
