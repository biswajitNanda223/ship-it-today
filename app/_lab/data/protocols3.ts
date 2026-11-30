import { ascii, ethernet, hex, ip, mac, len } from "../bytes";
import type { Layer, Packet, ProtocolLesson, SceneEdge, SceneNode, Stage, Tone } from "../types";
import { tcpFactory, tcpPacket, text } from "./tcp";

/* Batch 3: the rest of the protocol catalogue. Same little network, plus a few special topologies. */

const P = (t: number, src: string, dst: string, proto: string, info: string, size: number, tone: Tone, explain = ""): Packet => ({ t, src, dst, proto, info, size, tone, explain });
const S = (title: string, short: string, body: string, ...packets: Packet[]): Stage => ({ title, short, body, packets });
const nd = (id: string, kind: SceneNode["kind"], label: string, x: number, y: number, sub?: string): SceneNode => ({ id, kind, label, x, y, sub });

const web = (serverLabel = "Server", serverSub = "93.184.216.34"): { nodes: SceneNode[]; edges: SceneEdge[] } => ({
  nodes: [nd("client", "client", "Your laptop", 130, 400, "192.168.1.10"), nd("router", "router", "Home router", 380, 290, "192.168.1.1"), nd("net", "cloud", "Internet", 620, 430), nd("server", "server", serverLabel, 870, 270, serverSub)],
  edges: [{ from: "client", to: "router" }, { from: "router", to: "net" }, { from: "net", to: "server" }],
});
const hop = (a: string, b: string, c: string, label = "Proxy", sub = "") => ({
  nodes: [nd("client", "client", "Client", 120, 300), nd("router", "router", label, 470, 300, sub), nd("server", "server", c, 860, 300)],
  edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }] as SceneEdge[],
  ids: [a, b],
});
void hop;

/* ---- decoded byte helpers ---- */
const C_MAC = "aa:bb:cc:00:00:10";
const field = (name: string, h: string, value: string, note?: string) => ({ name, hex: h, value, note });

function modbusPackets(): Packet[] {
  const T = tcpFactory(502, "10.20.0.5", 49812);
  const reqPdu = "0001" + "0000" + "0006" + "01" + "03" + "006b" + "0003";
  const reqLayer: Layer = { name: "Modbus/TCP", fields: [field("Transaction ID", "0001", "1", "matches the reply to the request"), field("Protocol ID", "0000", "0 (Modbus)"), field("Length", "0006", "6 bytes follow"), field("Unit ID", "01", "slave 1"), field("Function code", "03", "3 · read holding registers"), field("Start address", "006b", "107"), field("Quantity", "0003", "3 registers")] };
  const resHex = "0001" + "0000" + "0009" + "01" + "03" + "06" + "022b" + "0000" + "0064";
  const resLayer: Layer = { name: "Modbus/TCP", fields: [field("Transaction ID", "0001", "1"), field("Protocol ID", "0000", "0"), field("Length", "0009", "9 bytes follow"), field("Unit ID", "01", "slave 1"), field("Function code", "03", "3 · read holding registers"), field("Byte count", "06", "6 bytes of data"), field("Register 107", "022b", "555", "e.g. a temperature × 10"), field("Register 108", "0000", "0"), field("Register 109", "0064", "100")] };
  const a = T("c2s", 7000, 9100, { psh: true, ack: true }, { hex: reqPdu, layer: reqLayer });
  const b = T("s2c", 9100, 7000 + len(reqPdu), { psh: true, ack: true }, { hex: resHex, layer: resLayer });
  return [tcpPacket(0, "c2s", "Modbus", a, "req", "Function 3 asks for three 16-bit registers starting at address 107. Modbus has no authentication or encryption.", "Read Holding Registers · addr 107 · qty 3"), tcpPacket(0.004, "s2c", "Modbus", b, "res", "The reply echoes the function code and returns six bytes: three registers.", "Response: 555, 0, 100")];
}

function socksPackets(): Packet[] {
  const T = tcpFactory(1080, "198.51.100.80", 50210);
  const g = "050100";
  const gL: Layer = { name: "SOCKS5 greeting", fields: [field("Version", "05", "SOCKS 5"), field("Methods count", "01", "1"), field("Method", "00", "no authentication")] };
  const gr = "0500";
  const grL: Layer = { name: "SOCKS5 method choice", fields: [field("Version", "05", "5"), field("Chosen method", "00", "no authentication")] };
  const host = ascii("example.com");
  const rq = "05" + "01" + "00" + "03" + hex(11, 1) + host + "0050";
  const rqL: Layer = { name: "SOCKS5 CONNECT request", fields: [field("Version", "05", "5"), field("Command", "01", "CONNECT"), field("Reserved", "00", "0"), field("Address type", "03", "domain name"), field("Name length", "0b", "11"), field("Host", host, "example.com", "the proxy resolves it, not the client"), field("Port", "0050", "80")] };
  const rp = "05" + "00" + "00" + "01" + ip("198.51.100.80") + "0050";
  const rpL: Layer = { name: "SOCKS5 reply", fields: [field("Version", "05", "5"), field("Status", "00", "succeeded"), field("Reserved", "00", "0"), field("Address type", "01", "IPv4"), field("Bound address", ip("198.51.100.80"), "198.51.100.80"), field("Bound port", "0050", "80")] };
  return [
    tcpPacket(0, "c2s", "SOCKS5", T("c2s", 100, 200, { psh: true, ack: true }, { hex: g, layer: gL }), "ctl", "The client lists the authentication methods it supports.", "Greeting: methods [no-auth]"),
    tcpPacket(0.02, "s2c", "SOCKS5", T("s2c", 200, 100 + len(g), { psh: true, ack: true }, { hex: gr, layer: grL }), "ctl", "The proxy picks one.", "Method selected: no auth"),
    tcpPacket(0.04, "c2s", "SOCKS5", T("c2s", 100 + len(g), 200 + len(gr), { psh: true, ack: true }, { hex: rq, layer: rqL }), "req", "The client asks the proxy to connect onward to example.com:80.", "CONNECT example.com:80"),
    tcpPacket(0.06, "s2c", "SOCKS5", T("s2c", 200 + len(gr), 100 + len(g) + len(rq), { psh: true, ack: true }, { hex: rp, layer: rpL }), "res", "From now on the proxy relays raw bytes both ways.", "Reply: succeeded"),
  ];
}

function pop3Packets(): Packet[] {
  const T = tcpFactory(110, "198.51.100.110", 50300);
  const lines: [("c2s" | "s2c"), string, string][] = [["s2c", "+OK POP3 ready", "Server greeting."], ["c2s", "USER alice", "Sent in clear text on port 110; use 995 with TLS."], ["s2c", "+OK", ""], ["c2s", "PASS ********", ""], ["s2c", "+OK 3 messages", ""], ["c2s", "RETR 1", "Download message 1."], ["s2c", "+OK 1204 octets", "The message follows, ending with a lone '.'"], ["c2s", "DELE 1", "Mark it for deletion."], ["c2s", "QUIT", "Deletions are applied when the session ends."]];
  let cs = 100, ss = 500;
  return lines.map(([dir, l, ex], i) => {
    const pl = text(l + "\r\n", "POP3 line");
    const built = dir === "c2s" ? T("c2s", cs, ss, { psh: true, ack: true }, pl) : T("s2c", ss, cs, { psh: true, ack: true }, pl);
    if (dir === "c2s") cs += len(pl.hex);
    else ss += len(pl.hex);
    return tcpPacket(i * 0.02, dir, "POP3", built, dir === "c2s" ? "req" : "res", ex, `${dir === "c2s" ? "C" : "S"}: ${l}`);
  });
}

const lan = (extra: SceneNode[] = []) => ({
  nodes: [nd("client", "client", "Host A", 130, 330, "aa:bb:cc:00:00:10"), nd("switch", "switch", "Switch", 450, 290), nd("b", "client", "Host B", 770, 130, "aa:bb:cc:00:00:20"), nd("c", "client", "Host C", 770, 450, "aa:bb:cc:00:00:30"), ...extra],
  edges: [{ from: "client", to: "switch" }, { from: "switch", to: "b" }, { from: "switch", to: "c" }] as SceneEdge[],
});

export const protocolLessons3: ProtocolLesson[] = [
  /* ───────── core ───────── */
  (() => {
    const l = lan();
    const frame = (dst: string): Layer[] => [ethernet(dst, C_MAC, 0x88b5), { name: "Payload", fields: [field("Data", ascii("hello"), '"hello"', "padded to 46 bytes on the wire")] }];
    return {
      slug: "ethernet", group: "core", name: "Ethernet", full: "Ethernet and switches", blurb: "Frames, MAC addresses, and how a switch learns where everyone is.", osi: [2],
      facts: [["Layer", "Data link"], ["Address", "48-bit MAC"], ["Min / max frame", "64 B / 1,518 B (1,500 payload)"], ["Standard", "IEEE 802.3"]],
      nodes: l.nodes, edges: l.edges,
      stages: [
        S("Anatomy of a frame", "Frame", "An Ethernet frame is the destination MAC, source MAC, a 2-byte type and the payload, followed by a 4-byte checksum (FCS) that the hardware checks and discards bad frames on. The preamble before it only synchronises the receiver.", { ...P(0, "client", "switch", "Ethernet", "A → B  type 0x88b5 · 5 B payload", 64, "req", "Destination first so a switch can decide early. EtherType says what the payload is: 0x0800 IPv4, 0x0806 ARP, 0x86DD IPv6."), layers: frame("aa:bb:cc:00:00:20") }),
        S("The switch learns", "Learning", "When a frame arrives the switch records 'source MAC aa:bb:cc:00:00:10 is on port 1' in its table. It builds the map from the traffic itself, with no configuration.", P(0.0001, "switch", "switch", "Ethernet", "MAC table: aa:bb:…:10 → port 1", 0, "ctl", "Entries age out after a few minutes.")),
        S("Unknown destination: flood", "Flood", "The switch has never seen Host B's address, so it sends the frame out of every port except the one it came in on. Only B (the owner) accepts it; C silently drops it.", P(0.0002, "switch", "b", "Ethernet", "flooded → B accepts", 64, "data"), P(0.0002, "switch", "c", "Ethernet", "flooded → C drops (not its MAC)", 64, "err")),
        S("Known destination: forward", "Forward", "B replies, and the switch learns B's port. From now on A→B frames go out of one port only, so a switch gives each pair its own collision-free path, unlike the old shared hubs.", P(0.001, "b", "switch", "Ethernet", "B → A  (learn B on port 2)", 64, "res"), P(0.002, "client", "switch", "Ethernet", "A → B  unicast to port 2 only", 64, "req"), P(0.002, "switch", "b", "Ethernet", "forwarded on port 2", 64, "data")),
      ],
      takeaways: ["Switches forward by MAC address and learn it from source addresses.", "Unknown or broadcast destinations are flooded.", "Layer 2 stops at the router: MACs are only meaningful on one link."],
    };
  })(),
  {
    slug: "igmp", group: "core", name: "IGMP", full: "Internet Group Management Protocol", blurb: "Multicast: one stream, delivered only to those who asked for it.", osi: [3],
    facts: [["Layer", "Network (IP protocol 2)"], ["Addresses", "224.0.0.0/4 (multicast)"], ["Roles", "Hosts report, the router queries"], ["Defined in", "RFC 3376 (v3)"]],
    nodes: [nd("server", "server", "Video source", 130, 300, "239.1.1.1"), nd("router", "router", "Multicast router", 430, 300), nd("client", "client", "Host (viewer)", 760, 150), nd("b", "client", "Host (not watching)", 760, 450)],
    edges: [{ from: "server", to: "router" }, { from: "router", to: "client" }, { from: "router", to: "b" }],
    stages: [
      S("Who wants any groups?", "Query", "The router regularly sends a general query to 224.0.0.1 (all hosts) asking which multicast groups have listeners on this link.", P(0, "router", "client", "IGMP", "Membership query to 224.0.0.1", 46, "req"), P(0, "router", "b", "IGMP", "Membership query to 224.0.0.1", 46, "req")),
      S("Join a group", "Report", "A host that wants group 239.1.1.1 sends a membership report. The router now knows to forward that group's traffic onto this link, and only this link.", P(0.5, "client", "router", "IGMP", "Membership report: join 239.1.1.1", 46, "res", "A host also sends an unsolicited report the moment an application subscribes.")),
      S("One stream, many receivers", "Delivery", "The source sends each packet once to 239.1.1.1. Routers replicate it only toward branches with listeners, instead of the source sending a separate copy to each viewer.", P(1, "server", "router", "UDP", "to 239.1.1.1:5004 (RTP)", 1370, "data"), P(1.001, "router", "client", "UDP", "forwarded: the group has a member here", 1370, "data"), P(1.001, "router", "b", "UDP", "not forwarded", 0, "err", "No member, no traffic.")),
      S("Leave the group", "Leave", "When the last listener stops watching, it sends a leave. The router sends a group-specific query to check nobody else is still interested and then stops forwarding.", P(60, "client", "router", "IGMP", "Leave group 239.1.1.1", 46, "ctl")),
    ],
    takeaways: ["Multicast sends one copy and replicates it in the network.", "IGMP tells the last-hop router who is listening.", "Switches often use IGMP snooping to avoid flooding multicast everywhere."],
  },
  (() => {
    const g: { nodes: SceneNode[]; edges: SceneEdge[] } = { nodes: [nd("client", "client", "Your PC", 130, 300), nd("router", "router", "DSL modem", 440, 300), nd("server", "server", "ISP access server", 800, 300, "BRAS")], edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }] };
    return {
      slug: "pppoe", group: "core", name: "PPPoE", full: "Point-to-Point Protocol over Ethernet", blurb: "How many DSL and fibre lines log you in and hand you an address.", osi: [2],
      facts: [["Layer", "Data link"], ["EtherTypes", "0x8863 discovery · 0x8864 session"], ["Overhead", "8 bytes → MTU 1,492"], ["Defined in", "RFC 2516"]],
      nodes: g.nodes, edges: g.edges,
      stages: [
        S("Discovery", "PADI → PADS", "The PC broadcasts PADI to find access concentrators. A server answers PADO with its name, the PC picks one with PADR, and the server confirms with PADS and assigns a session ID.", P(0, "client", "server", "PPPoED", "PADI: any access concentrator?", 60, "req", "Broadcast on EtherType 0x8863."), P(0.01, "server", "client", "PPPoED", "PADO: I'm isp-bras-1", 60, "res"), P(0.02, "client", "server", "PPPoED", "PADR: I'll use you", 60, "req"), P(0.03, "server", "client", "PPPoED", "PADS: session 0x1a2b", 60, "res")),
        S("Link setup (LCP)", "LCP", "Inside the session PPP negotiates link options: maximum receive unit, magic number for loop detection, and the authentication method.", P(0.05, "client", "server", "LCP", "Configure-Request: MRU 1492, auth CHAP", 28, "ctl"), P(0.06, "server", "client", "LCP", "Configure-Ack", 24, "ctl")),
        S("Authenticate", "CHAP", "The ISP sends a challenge; the PC answers with a hash of the challenge and your password. The password itself never crosses the line.", P(0.08, "server", "client", "CHAP", "Challenge (random)", 40, "req"), P(0.09, "client", "server", "CHAP", "Response: MD5(id + secret + challenge)", 44, "res"), P(0.1, "server", "client", "CHAP", "Success", 24, "res")),
        S("Get an address (IPCP)", "IPCP", "IP Control Protocol assigns your IP and DNS servers. Packets then flow as PPP frames inside Ethernet, and the 8-byte header is why the MTU is 1,492.", P(0.12, "server", "client", "IPCP", "Configure-Ack: IP 203.0.113.77, DNS 203.0.113.1", 34, "res"), P(0.2, "client", "server", "PPPoE", "session data: IP packet in PPP", 1500, "data")),
      ],
      takeaways: ["PPPoE adds login to Ethernet-style access lines.", "Discovery finds a server; PPP then does link, auth and addressing.", "The extra header lowers the MTU to 1,492."],
    };
  })(),

  /* ───────── application ───────── */
  {
    slug: "webrtc", group: "application", name: "WebRTC", full: "Web Real-Time Communication", blurb: "Browser-to-browser audio, video and data, with NAT traversal built in.", osi: [7],
    facts: [["Transport", "UDP (SRTP, SCTP over DTLS)"], ["Signalling", "Not specified — you choose"], ["NAT traversal", "ICE with STUN and TURN"], ["Defined in", "RFC 8825 and related"]],
    nodes: [nd("client", "client", "Alice (browser)", 120, 420, "behind NAT"), nd("router", "server", "Signalling server", 480, 130), nd("net", "dns", "STUN server", 480, 470), nd("server", "client", "Bob (browser)", 860, 420, "behind NAT")],
    edges: [{ from: "client", to: "router" }, { from: "server", to: "router" }, { from: "client", to: "net" }, { from: "server", to: "net" }, { from: "client", to: "server", dashed: true }],
    stages: [
      S("Signalling: exchange offers", "Offer / answer", "WebRTC doesn't say how peers find each other. They exchange session descriptions (SDP: codecs, keys fingerprints, addresses) through any channel, usually a WebSocket to your server.", P(0, "client", "router", "WebSocket", "SDP offer: audio opus, video VP9/H.264", 900, "req"), P(0.05, "router", "server", "WebSocket", "relay offer", 900, "req"), P(0.2, "server", "router", "WebSocket", "SDP answer", 850, "res"), P(0.25, "router", "client", "WebSocket", "relay answer", 850, "res")),
      S("Find a path: ICE", "ICE", "Each peer asks a STUN server 'what address do you see me from?', learning its public address and port. These candidates are exchanged and tried in pairs until one works.", P(0.3, "client", "net", "STUN", "Binding request", 56, "req"), P(0.32, "net", "client", "STUN", "Binding response: 203.0.113.9:50123", 68, "res"), P(0.4, "client", "server", "STUN", "connectivity check (hole punching)", 80, "ctl", "Both sides send at once, opening each NAT for the other. If a direct path is impossible a TURN relay carries the media.")),
      S("Secure the channel: DTLS", "DTLS", "The peers run a DTLS handshake over the new path, verifying the certificate fingerprints they swapped in the SDP. No one on the signalling server can read the media.", P(0.5, "client", "server", "DTLS", "ClientHello", 200, "ctl"), P(0.52, "server", "client", "DTLS", "ServerHello · Certificate · Finished", 900, "ctl")),
      S("Media flows peer to peer", "SRTP", "Audio and video travel as SRTP packets directly between browsers, a few milliseconds apart, with feedback (RTCP) letting the sender adapt its bitrate to the network.", P(0.6, "client", "server", "SRTP", "opus 20 ms frames", 172, "data"), P(0.6, "server", "client", "SRTP", "VP9 video @ 1.2 Mbps", 1200, "data"), P(1, "server", "client", "RTCP", "receiver report: 0.4% loss", 80, "ctl")),
    ],
    takeaways: ["WebRTC needs your own signalling channel.", "ICE with STUN/TURN gets through NAT.", "Media is always encrypted (DTLS-SRTP)."],
  },
  {
    slug: "sip", group: "application", name: "SIP", full: "Session Initiation Protocol", blurb: "Setting up, changing and ending voice and video calls.", osi: [7],
    facts: [["Layer", "Application"], ["Ports", "5060 · 5061 (TLS)"], ["Style", "Text, like HTTP"], ["Defined in", "RFC 3261"]],
    nodes: [nd("client", "client", "Alice's phone", 120, 300), nd("router", "server", "SIP proxy", 470, 130), nd("net", "cloud", "Internet", 470, 470), nd("server", "client", "Bob's phone", 860, 300)],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }, { from: "client", to: "net", dashed: true }, { from: "net", to: "server", dashed: true }],
    stages: [
      S("INVITE", "INVITE", "Alice's phone sends INVITE to her proxy with Bob's address and an SDP body describing the codecs and RTP port she can receive on. The proxy locates Bob and forwards it.", P(0, "client", "router", "SIP", "INVITE sip:bob@example.com", 780, "req"), P(0.01, "router", "server", "SIP", "INVITE (forwarded)", 800, "req")),
      S("Ringing", "180 Ringing", "Provisional 1xx responses tell Alice that things are progressing: 100 Trying, then 180 Ringing as Bob's phone rings. She hears ring-back.", P(0.05, "server", "router", "SIP", "180 Ringing", 340, "ctl"), P(0.06, "router", "client", "SIP", "180 Ringing", 340, "ctl")),
      S("Answer and ACK", "200 OK / ACK", "Bob answers: 200 OK carries his own SDP. Alice's ACK completes a three-way handshake, and now both know each other's media address.", P(3, "server", "client", "SIP", "200 OK + SDP", 780, "res"), P(3.01, "client", "server", "SIP", "ACK", 330, "res")),
      S("Media, then BYE", "RTP & BYE", "Voice itself isn't carried by SIP: it flows directly as RTP over UDP. SIP only signals. Either party ends the call with BYE and gets a 200 OK.", P(3.1, "client", "server", "RTP", "G.711 · 20 ms · 172 B", 214, "data"), P(3.1, "server", "client", "RTP", "G.711 · 20 ms · 172 B", 214, "data"), P(120, "client", "server", "SIP", "BYE", 320, "ctl"), P(120.01, "server", "client", "SIP", "200 OK", 280, "ctl")),
    ],
    takeaways: ["SIP signals calls; RTP carries the voice.", "Its text format and response codes echo HTTP.", "Proxies route requests; media goes peer to peer."],
  },
  {
    slug: "rtsp", group: "application", name: "RTSP", full: "Real Time Streaming Protocol", blurb: "A remote control for live video: describe, set up, play, pause.", osi: [7],
    facts: [["Layer", "Application"], ["Port", "554"], ["Media", "RTP over UDP or interleaved in TCP"], ["Defined in", "RFC 7826"]],
    nodes: [nd("client", "client", "Viewer", 130, 300), nd("router", "router", "Network", 480, 300), nd("server", "server", "IP camera", 860, 300, "rtsp://cam/stream1")],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      S("What can you do? What do you have?", "OPTIONS · DESCRIBE", "A text request/response protocol like HTTP. OPTIONS lists supported methods and DESCRIBE returns an SDP document naming the available tracks (H.264 video, AAC audio).", P(0, "client", "server", "RTSP", "OPTIONS rtsp://cam/stream1", 120, "req"), P(0.01, "server", "client", "RTSP", "200 OK · Public: DESCRIBE, SETUP, PLAY", 180, "res"), P(0.02, "client", "server", "RTSP", "DESCRIBE", 130, "req"), P(0.03, "server", "client", "RTSP", "200 OK + SDP (video H.264, audio AAC)", 520, "res")),
      S("SETUP a transport", "SETUP", "For each track the client says where to send it: UDP ports 5000–5001, or interleaved on the TCP connection to cross firewalls. The server answers with a session ID.", P(0.05, "client", "server", "RTSP", "SETUP track1 · RTP/AVP;unicast;client_port=5000-5001", 200, "req"), P(0.06, "server", "client", "RTSP", "200 OK · Session: 12345678", 190, "res")),
      S("PLAY: media flows", "PLAY", "PLAY starts the stream. Video arrives as RTP packets, each timestamped, with RTCP reports on the next port so the sender knows how the network is doing.", P(0.1, "client", "server", "RTSP", "PLAY · Range: npt=0-", 150, "req"), P(0.11, "server", "client", "RTSP", "200 OK · RTP-Info", 190, "res"), P(0.2, "server", "client", "RTP", "H.264 NAL fragments (1400 B each)", 1458, "data")),
      S("Pause and tear down", "TEARDOWN", "PAUSE freezes without discarding the session; TEARDOWN ends it and frees the camera's resources. RTSP itself carries no video.", P(30, "client", "server", "RTSP", "PAUSE", 130, "ctl"), P(60, "client", "server", "RTSP", "TEARDOWN", 130, "ctl")),
    ],
    takeaways: ["RTSP controls a stream; RTP carries it.", "TCP interleaving lets it cross strict firewalls.", "Common in IP cameras and legacy media servers."],
  },
  {
    slug: "rtmp", group: "application", name: "RTMP", full: "Real-Time Messaging Protocol", blurb: "How live streamers push video from their encoder to an ingest server.", osi: [7],
    facts: [["Layer", "Application"], ["Port", "1935"], ["Transport", "TCP"], ["Used for", "Live ingest (OBS → platform)"]],
    nodes: [nd("client", "client", "Encoder (OBS)", 130, 300), nd("router", "cloud", "Internet", 470, 300), nd("server", "server", "Ingest server", 860, 300, "live.example.com")],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      S("Handshake", "C0 · C1 · S0 · S1", "A fixed-format handshake: the version byte, then 1,536 bytes of timestamp and random data each way, echoed back. It isn't secure; the RTMPS variant wraps the whole connection in TLS.", P(0, "client", "server", "RTMP", "C0 + C1 (version 3, 1,536 B)", 1550, "ctl"), P(0.03, "server", "client", "RTMP", "S0 + S1 + S2", 3090, "ctl"), P(0.04, "client", "server", "RTMP", "C2", 1550, "ctl")),
      S("Connect and publish", "connect · publish", "The encoder sends AMF-encoded commands: connect to an application, createStream, then publish with your stream key. The key is the credential, so keep it secret.", P(0.1, "client", "server", "RTMP", "connect('live')", 260, "req"), P(0.11, "server", "client", "RTMP", "_result: NetConnection.Connect.Success", 200, "res"), P(0.15, "client", "server", "RTMP", "publish('stream-key-••••')", 140, "req"), P(0.16, "server", "client", "RTMP", "onStatus: NetStream.Publish.Start", 130, "res")),
      S("Chunked media", "Chunks", "Audio and video are sliced into small chunks (128 bytes by default) with timestamps and interleaved on one connection, so a big keyframe can't delay audio.", P(0.2, "client", "server", "RTMP", "video chunk · H.264 keyframe", 1460, "data"), P(0.2, "client", "server", "RTMP", "audio chunk · AAC", 400, "data")),
      S("Repackage for viewers", "Ingest → HLS", "The ingest server doesn't send RTMP to viewers. It transcodes into several qualities and repackages as HLS or DASH for a CDN. The few seconds of latency are the price of scale.", P(2, "server", "router", "HLS", "segments → CDN", 1460, "data", "End to end this typically adds 3–10 seconds; low-latency variants cut it to 2–3.")),
    ],
    takeaways: ["RTMP is a one-way push from encoder to ingest.", "The stream key is a secret.", "Viewers get HLS/DASH, not RTMP."],
  },
  {
    slug: "doh", group: "application", name: "DoH", full: "DNS over HTTPS", blurb: "Ordinary DNS questions, hidden inside an encrypted HTTPS request.", osi: [7],
    facts: [["Layer", "Application over HTTPS"], ["Port", "443"], ["Media type", "application/dns-message"], ["Defined in", "RFC 8484"]],
    ...web("DoH resolver", "dns.example.net"),
    stages: [
      S("Plain DNS leaks", "The problem", "A classic DNS query is an unencrypted UDP packet. Anyone on the path — café Wi-Fi, an ISP — sees every site you look up and can alter the answers.", P(0, "client", "server", "DNS", "A example.com? (clear text, UDP 53)", 71, "err", "Readable and forgeable by anyone between you and the resolver.")),
      S("Wrap it in HTTPS", "Encrypted query", "The same binary DNS message is sent as the body of an HTTPS request to the resolver. To a network observer it is indistinguishable from any other HTTPS traffic to that host.", P(0.02, "client", "server", "TLS", "handshake with dns.example.net", 517, "ctl"), P(0.06, "client", "server", "HTTPS", "POST /dns-query · application/dns-message", 130, "req")),
      S("Answer inside the tunnel", "Encrypted answer", "The resolver replies with the DNS response, as binary in the HTTP body. HTTP caching and HTTP/2 multiplexing come along for free.", P(0.09, "server", "client", "HTTPS", "200 OK · A 93.184.216.34 · ttl 300", 180, "res")),
      S("Trade-offs", "Who sees what", "The path can no longer read or tamper with the lookups, but the resolver you chose still sees them all, and local filtering (parental controls, enterprise policy) can be bypassed. DoT (DNS over TLS, port 853) offers the same protection on a dedicated port.", P(0.1, "client", "client", "DoH", "choose a resolver you trust", 0, "ctl", "Privacy is moved, not eliminated.")),
    ],
    takeaways: ["DoH hides DNS lookups from the network path.", "The resolver still sees them.", "It uses ordinary HTTPS, so it's hard to block selectively."],
  },
  {
    slug: "pop3", group: "application", name: "POP3", full: "Post Office Protocol v3", blurb: "Download your mail and (usually) delete it from the server.", osi: [7],
    facts: [["Layer", "Application"], ["Ports", "110 · 995 (TLS)"], ["Model", "Download and delete"], ["Defined in", "RFC 1939"]],
    ...web("Mail server", "198.51.100.110"),
    stages: [
      S("Greeting and login", "Login", "POP3 is a simple line-based protocol: +OK means success and -ERR means failure. The server greets first; the client then sends USER and PASS. In the clear on port 110 anyone on the path can read both.", ...pop3Packets().slice(0, 5)),
      S("Download a message", "RETR", "RETR n asks for message n. The server answers +OK with its size and streams the message, ending with a line containing only a dot. A client can also ask for just the first lines with TOP.", ...pop3Packets().slice(5, 7)),
      S("Delete and quit", "DELE · QUIT", "DELE only marks the message. Deletions are applied when the client sends QUIT and the session enters the update state, so a dropped connection loses nothing. This delete-after-download model is why mail doesn't sync between devices.", ...pop3Packets().slice(7)),
    ],
    takeaways: ["POP3 is simple: login, list, retrieve, delete, quit.", "Mail is normally removed from the server, so it can't sync across devices — use IMAP for that.", "Always use the TLS port (995)."],
  },
  {
    slug: "smb", group: "application", name: "SMB", full: "Server Message Block", blurb: "File and printer sharing on Windows and many NAS devices.", osi: [7],
    facts: [["Layer", "Application"], ["Port", "445"], ["Versions", "SMB 2 / 3 (SMB 1 is obsolete)"], ["Defined in", "MS-SMB2"]],
    ...web("File server", "10.0.0.20"),
    stages: [
      S("Negotiate", "NEGOTIATE", "The client lists the dialects it speaks (2.1, 3.0, 3.1.1). The server picks the highest common one and states its capabilities, such as signing and encryption.", P(0, "client", "server", "SMB2", "Negotiate Protocol Request [3.1.1, 3.0, 2.1]", 214, "req"), P(0.01, "server", "client", "SMB2", "Negotiate Response: 3.1.1, signing required", 280, "res")),
      S("Authenticate", "SESSION_SETUP", "Authentication uses Kerberos in a domain or NTLM otherwise: a challenge/response proving the user's identity without sending the password. The server returns a session ID and keys used to sign (and optionally encrypt) later traffic.", P(0.03, "client", "server", "SMB2", "Session Setup (Kerberos / NTLM)", 400, "req"), P(0.05, "server", "client", "SMB2", "Session Setup OK · session id 0x4001", 160, "res")),
      S("Connect to a share", "TREE_CONNECT", "A 'tree' is a share such as \\\\files\\reports. The server checks the user's permissions on it and returns a tree ID used in subsequent requests.", P(0.06, "client", "server", "SMB2", "Tree Connect \\\\files\\reports", 160, "req"), P(0.07, "server", "client", "SMB2", "Tree Connect OK · tree id 1", 100, "res")),
      S("Open, read, close", "CREATE · READ", "To read a file the client sends CREATE (open) to get a file handle, READ with offsets and lengths, then CLOSE. SMB 3 can read many blocks at once over multiple channels and encrypt end to end.", P(0.08, "client", "server", "SMB2", "Create report.xlsx", 200, "req"), P(0.09, "server", "client", "SMB2", "Create OK · file id", 180, "res"), P(0.1, "client", "server", "SMB2", "Read 0–65 535", 120, "req"), P(0.11, "server", "client", "SMB2", "Read response · 64 KB", 1514, "data")),
    ],
    takeaways: ["SMB negotiates a dialect, authenticates, connects to a share, then reads files.", "SMB 1 is insecure and should be disabled.", "Never expose port 445 to the internet."],
  },
  (() => {
    const g = { nodes: [nd("client", "client", "Browser", 110, 300), nd("router", "router", "Forward proxy", 440, 300, "proxy.corp:3128"), nd("server", "server", "Web server", 860, 300, "example.com")], edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }] as SceneEdge[] };
    return {
      slug: "proxy", group: "application", name: "HTTP proxy", full: "Forward proxy and CONNECT tunnels", blurb: "A middleman the client chooses, for filtering, caching and anonymity.", osi: [7],
      facts: [["Layer", "Application"], ["Typical port", "3128 · 8080"], ["HTTPS via", "CONNECT method"], ["Defined in", "RFC 9110"]],
      nodes: g.nodes, edges: g.edges,
      stages: [
        S("Plain HTTP via the proxy", "Absolute URI", "The browser is configured to send its requests to the proxy, using the full URL in the request line. The proxy can apply policy, check the cache, and fetch from the real server.", P(0, "client", "router", "HTTP", "GET http://example.com/ HTTP/1.1", 300, "req"), P(0.02, "router", "server", "HTTP", "GET / HTTP/1.1", 280, "req"), P(0.06, "server", "router", "HTTP", "200 OK", 1514, "res"), P(0.07, "router", "client", "HTTP", "200 OK · X-Cache: MISS", 1514, "res")),
        S("HTTPS needs a tunnel", "CONNECT", "The proxy can't read encrypted traffic, so for https:// the browser asks it to open a raw TCP tunnel with CONNECT example.com:443. The proxy sees the host and port, nothing else.", P(0.1, "client", "router", "HTTP", "CONNECT example.com:443", 140, "req"), P(0.12, "router", "server", "TCP", "opens connection to :443", 74, "ctl"), P(0.14, "router", "client", "HTTP", "200 Connection established", 100, "res")),
        S("End-to-end TLS through it", "Tunnel", "The browser now runs TLS directly with the web server through the tunnel. The proxy only copies bytes. Corporate proxies that must inspect traffic instead install their own root certificate and re-encrypt.", P(0.2, "client", "server", "TLS", "ClientHello (through the tunnel)", 517, "ctl"), P(0.25, "server", "client", "TLS", "ServerHello … Finished", 1514, "ctl")),
        S("Why use one?", "Uses", "Filtering and logging in organisations, caching on slow links, hiding the client's address from the destination, and reaching the internet from a locked-down network. Always authenticate a proxy, or it becomes an open relay.", P(0.3, "client", "router", "HTTP", "Proxy-Authorization: Basic …", 200, "ctl", "407 Proxy Authentication Required is the matching challenge.")),
      ],
      takeaways: ["A forward proxy is chosen by the client.", "CONNECT tunnels TLS through it without decrypting.", "Open proxies are abused; require authentication."],
    };
  })(),
  (() => {
    const g = { nodes: [nd("client", "client", "Browser", 110, 300), nd("router", "lb", "Reverse proxy", 430, 300, "TLS · cache"), nd("a", "server", "App 1", 780, 130), nd("b", "server", "App 2", 780, 470)], edges: [{ from: "client", to: "router" }, { from: "router", to: "a" }, { from: "router", to: "b" }] as SceneEdge[] };
    return {
      slug: "reverse-proxy", group: "application", name: "Reverse proxy", full: "Reverse proxy and load balancer", blurb: "The server-side front door: TLS, caching, routing and protection.", osi: [7],
      facts: [["Layer", "Application"], ["Chosen by", "The site owner, invisible to clients"], ["Examples", "nginx, HAProxy, Envoy"], ["Roles", "TLS · cache · balance · protect"]],
      nodes: g.nodes, edges: g.edges,
      stages: [
        S("Terminate TLS once", "TLS termination", "Clients connect to the proxy, which holds the certificates and does the encryption work. Behind it, services speak plain HTTP (or re-encrypt) on a private network.", P(0, "client", "router", "TLS", "handshake · example.com", 517, "ctl"), P(0.03, "client", "router", "HTTPS", "GET /api/items", 380, "req")),
        S("Route and balance", "Route", "The proxy looks at the host and path and forwards to a healthy backend, rewriting headers like X-Forwarded-For so applications still learn the real client address.", P(0.04, "router", "a", "HTTP", "GET /api/items · X-Forwarded-For: 203.0.113.9", 360, "req"), P(0.07, "a", "router", "HTTP", "200 OK", 900, "res")),
        S("Cache and compress", "Cache", "Cacheable responses are stored at the proxy and served without touching a backend. It also compresses responses and speaks HTTP/2 or HTTP/3 to clients while using simple HTTP/1.1 to servers.", P(0.1, "client", "router", "HTTPS", "GET /logo.png", 300, "req"), P(0.101, "router", "client", "HTTPS", "200 OK · X-Cache: HIT", 8000, "res")),
        S("Protect the backends", "Protection", "Slow-client buffering, request size limits, rate limiting, WAF rules and hiding internal topology all happen here. If a backend fails its health checks, the proxy stops sending it traffic.", P(0.2, "router", "b", "HTTP", "health check GET /healthz", 120, "ctl"), P(0.21, "b", "router", "HTTP", "503 → removed from rotation", 90, "err")),
      ],
      takeaways: ["A reverse proxy represents the server to clients.", "It centralises TLS, caching, routing and limits.", "Health checks turn failures into reduced capacity."],
    };
  })(),
  {
    slug: "captive-portal", group: "application", name: "Captive portal", full: "Captive portal login", blurb: "Why hotel and café Wi-Fi shows a login page before the internet works.", osi: [7],
    facts: [["Layer", "Application (+ DNS/HTTP tricks)"], ["Detection", "HTTP connectivity probe"], ["Modern signal", "DHCP option 114 (RFC 8910)"], ["Defined in", "RFC 8908"]],
    nodes: [nd("client", "client", "Your phone", 120, 350), nd("router", "router", "Wi-Fi gateway", 450, 290), nd("net", "server", "Portal page", 800, 130, "login.cafe.example"), nd("server", "cloud", "Internet", 800, 460)],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "net" }, { from: "router", to: "server", dashed: true }],
    stages: [
      S("Connected, but not online", "Probe", "After joining, the phone quietly requests a URL it knows should return a tiny known response (such as a 204). A real internet connection answers as expected.", P(0, "client", "router", "HTTP", "GET /generate_204 (connectivity check)", 200, "req")),
      S("The gateway intercepts", "Redirect", "Unauthenticated clients are firewalled. The gateway answers the probe itself with a 302 redirect to its login page. The phone notices the wrong answer and pops up a 'sign in to network' sheet.", P(0.02, "router", "client", "HTTP", "302 → https://login.cafe.example/", 250, "err", "A mismatching response is the signal that a portal is intercepting traffic.")),
      S("Log in", "Authenticate", "You accept terms or enter a voucher, usually over HTTPS to the portal. The portal tells the gateway to open access for your device's MAC and IP address for a time.", P(0.5, "client", "net", "HTTPS", "POST /login · voucher=•••", 500, "req"), P(0.6, "net", "router", "RADIUS", "authorise 192.168.1.10 for 2 h", 140, "ctl"), P(0.62, "net", "client", "HTTPS", "200 · you are connected", 300, "res")),
      S("Open and expiring", "Access", "The gateway now lets that client through to the internet until the session timer runs out, then re-captures it. Because HTTPS can't be redirected silently, probes use plain HTTP; newer networks advertise an API URL in DHCP so devices don't have to guess.", P(0.7, "client", "server", "HTTPS", "browsing the real internet", 1200, "data")),
    ],
    takeaways: ["Captive portals depend on intercepting a deliberate HTTP probe.", "They authorise by device address for a limited time.", "Nothing on open Wi-Fi is encrypted by the portal itself — use HTTPS or a VPN."],
  },
  {
    slug: "modbus", group: "application", name: "Modbus", full: "Modbus/TCP", blurb: "The 1979 industrial protocol that still reads sensors and drives PLCs.", osi: [7],
    facts: [["Layer", "Application"], ["Port", "502"], ["Model", "Master / slave over registers"], ["Security", "None built in"]],
    nodes: [nd("client", "client", "SCADA master", 130, 400, "192.168.1.10"), nd("router", "switch", "Plant switch", 400, 290), nd("net", "cloud", "Control network", 620, 430), nd("server", "server", "PLC", 870, 270, "10.20.0.5")],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "net" }, { from: "net", to: "server" }],
    stages: [
      S("Read registers", "Read request", "The master sends a tiny request: unit 1, function 3 (read holding registers), start at address 107, count 3. A transaction ID lets it match replies to requests.", modbusPackets()[0]),
      S("Response", "Response", "The slave returns the function code and the register values as 16-bit words. What they mean (a temperature, a counter) is defined by the device, not by the protocol.", modbusPackets()[1]),
      S("Writes and coils", "Writes", "Function 6 writes a register, 5 switches a coil (a single bit, such as a relay). There are no sessions, logins or checks that the sender is allowed — anyone on the network can operate the machine.", P(1, "client", "server", "Modbus", "Write Single Coil · addr 17 · ON", 66, "req", "Industrial networks must be segmented and firewalled.")),
      S("Why it survives", "Legacy", "It is trivially simple, free of licensing, and supported by virtually every PLC. Security comes from the network around it, or from secure wrappers such as Modbus/TCP over TLS (port 802).", P(1.1, "client", "server", "Modbus", "poll every 1 s", 66, "ctl")),
    ],
    takeaways: ["Modbus reads and writes numbered registers and coils.", "It has no authentication or encryption.", "Protect it with network segmentation."],
  },
  {
    slug: "socks5", group: "application", name: "SOCKS5", full: "SOCKS version 5", blurb: "A general-purpose proxy that forwards any TCP (or UDP) connection.", osi: [7],
    facts: [["Layer", "Session / application"], ["Port", "1080"], ["Auth", "None · username/password · GSSAPI"], ["Defined in", "RFC 1928"]],
    ...web("SOCKS proxy", "198.51.100.80"),
    stages: [S("Negotiate a method", "Greeting", "SOCKS doesn't understand HTTP or anything else: it just opens a pipe. The client first lists the authentication methods it supports and the proxy picks one. Decode the bytes in each packet below.", ...socksPackets().slice(0, 2)), S("Ask for a destination", "CONNECT", "The client names the destination host and port it wants to reach. The proxy opens that connection itself and replies with its status and the address it bound.", ...socksPackets().slice(2)), S("Then raw relay", "Relay", "After the reply the proxy simply copies bytes between the two connections. Any protocol works — HTTP, SSH, IMAP — and because the hostname can be sent to the proxy, DNS is resolved at the proxy, not on the client.", P(0.1, "client", "server", "TCP", "application bytes, relayed unchanged", 540, "data", "This is how tools like `ssh -D` and Tor expose a SOCKS interface."))],
    takeaways: ["SOCKS relays any TCP connection without understanding it.", "The proxy can resolve hostnames for you.", "It does not encrypt: combine it with TLS or SSH."],
  },

  /* ───────── security ───────── */
  {
    slug: "dnssec", group: "security", name: "DNSSEC", full: "DNS Security Extensions", blurb: "Digital signatures that prove a DNS answer is genuine and unaltered.", osi: [7],
    facts: [["Layer", "Application"], ["Adds records", "RRSIG · DNSKEY · DS · NSEC"], ["Protects", "Authenticity and integrity"], ["Does not", "Encrypt queries"]],
    nodes: [nd("client", "client", "Validating resolver", 120, 380), nd("router", "dns", "Root zone", 500, 110, "."), nd("net", "dns", ".com zone", 500, 290), nd("server", "dns", "example.com zone", 860, 380)],
    edges: [{ from: "client", to: "router" }, { from: "client", to: "net" }, { from: "client", to: "server" }],
    stages: [
      S("The problem: forged answers", "Spoofing", "Plain DNS answers are unsigned. An attacker who can race the real reply can poison a cache so that example.com points at the attacker's server.", P(0, "client", "server", "DNS", "A example.com?", 72, "req"), P(0.001, "client", "server", "DNS", "forged answer wins the race ✕", 88, "err")),
      S("Zones sign their data", "RRSIG", "The zone owner signs each record set with a private key. The answer includes an RRSIG signature beside the record, and the zone's public key is published as DNSKEY.", P(0.1, "server", "client", "DNS", "A 93.184.216.34 + RRSIG", 260, "res"), P(0.11, "server", "client", "DNS", "DNSKEY (zone public keys)", 400, "res")),
      S("A chain of trust", "Chain", "How do you trust that DNSKEY? The parent zone (.com) publishes a hash of it, a DS record, and signs that. The same trick links .com to the root, whose key the resolver already holds as its trust anchor.", P(0.15, "net", "client", "DNS", "DS for example.com + RRSIG", 300, "res"), P(0.2, "router", "client", "DNS", "DS for com + RRSIG; root DNSKEY (trust anchor)", 500, "res")),
      S("Validate, or fail", "Validate", "The resolver checks each signature up the chain. If everything verifies, the answer is marked authenticated. If not, it returns SERVFAIL rather than a possibly forged result. NSEC records likewise prove that a name does not exist.", P(0.25, "client", "client", "DNSSEC", "signature chain verified ✓ (AD flag set)", 0, "ctl", "DNSSEC authenticates but does not hide: pair it with DoH or DoT for privacy.")),
    ],
    takeaways: ["DNSSEC signs DNS data; it doesn't encrypt it.", "Trust flows from the root down through DS records.", "A validation failure returns an error, not a fake answer."],
  },
  {
    slug: "wpa3", group: "security", name: "WPA3", full: "Wi-Fi Protected Access 3", blurb: "Stronger Wi-Fi security: password-based key exchange that resists guessing.", osi: [2],
    facts: [["Layer", "Data link"], ["Key exchange", "SAE (Dragonfly)"], ["Cipher", "AES-GCMP-256 · AES-CCMP-128"], ["Standard", "IEEE 802.11-2020"]],
    nodes: [nd("client", "client", "Laptop", 130, 330), nd("router", "router", "Access point", 560, 250), nd("server", "cloud", "Network", 880, 330)],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      S("WPA2's weakness", "Offline guessing", "In WPA2-Personal anyone who records the four-way handshake can try millions of passphrases against it offline, at leisure. A weak password eventually falls.", P(0, "router", "client", "EAPOL", "WPA2 4-way handshake (capturable)", 150, "err", "The captured values let an attacker verify guesses without talking to the network again.")),
      S("SAE: prove knowledge without revealing it", "SAE commit", "Both sides turn the password into a point on an elliptic curve and exchange 'commit' messages. Each guess an attacker wants to test needs a live interaction with the real AP, so offline cracking stops working.", P(0.05, "client", "router", "802.11", "Authentication: SAE Commit (scalar, element)", 160, "req"), P(0.052, "router", "client", "802.11", "Authentication: SAE Commit", 160, "res")),
      S("Confirm and derive keys", "SAE confirm", "They exchange confirmations proving each derived the same secret, producing a fresh Pairwise Master Key that is unique to this session and never sent. Past sessions stay private even if the password later leaks: forward secrecy.", P(0.06, "client", "router", "802.11", "SAE Confirm", 100, "req"), P(0.062, "router", "client", "802.11", "SAE Confirm", 100, "res"), P(0.07, "router", "client", "EAPOL", "4-way handshake (keys already secret)", 150, "ctl")),
      S("Protected management frames", "PMF", "WPA3 requires protected management frames, so an attacker can no longer kick you off with forged deauthentication frames. Open networks gain Opportunistic Wireless Encryption (OWE): encrypted without a password.", P(0.1, "client", "router", "802.11", "Data (AES-GCMP, PMF protected)", 1500, "data")),
    ],
    takeaways: ["WPA3's SAE removes offline password guessing.", "Each session has forward secrecy.", "Protected management frames stop forged disconnects."],
  },
  {
    slug: "radius", group: "security", name: "RADIUS & 802.1X", full: "Port-based network access control", blurb: "Enterprise Wi-Fi and wired login: the switch asks a server whether you may connect.", osi: [2],
    facts: [["Components", "Supplicant · authenticator · RADIUS server"], ["Ports", "UDP 1812 / 1813"], ["Auth", "EAP (e.g. EAP-TLS, PEAP)"], ["Defined in", "IEEE 802.1X · RFC 2865"]],
    nodes: [nd("client", "client", "Laptop", 120, 300, "supplicant"), nd("router", "switch", "Access point / switch", 460, 300, "authenticator"), nd("server", "server", "RADIUS server", 860, 300, "directory")],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      S("The port is closed", "Blocked", "When the laptop connects, the switch port or AP allows only authentication traffic (EAPOL). Nothing else gets through yet.", P(0, "client", "router", "EAPOL", "EAPOL-Start", 60, "ctl"), P(0.01, "router", "client", "EAP", "Request / Identity", 60, "req")),
      S("Identify and relay", "Identity", "The laptop answers with its identity. The switch doesn't judge it: it repackages EAP messages inside RADIUS Access-Request packets to the authentication server and back.", P(0.02, "client", "router", "EAP", "Response / Identity: alice@corp", 80, "res"), P(0.03, "router", "server", "RADIUS", "Access-Request (EAP-Message)", 160, "req")),
      S("Run an EAP method", "EAP-TLS / PEAP", "Inside EAP, the client and server build a TLS tunnel and authenticate: with certificates (EAP-TLS) or with a password protected by the tunnel (PEAP). The switch just relays.", P(0.05, "server", "router", "RADIUS", "Access-Challenge (TLS ServerHello)", 1200, "ctl"), P(0.06, "router", "client", "EAP", "TLS handshake relayed", 1200, "ctl"), P(0.1, "client", "router", "EAP", "client certificate / credentials", 900, "req")),
      S("Accept, with policy", "Access-Accept", "On success the server sends Access-Accept plus attributes (VLAN, bandwidth, session key). The switch opens the port, places the device in the right VLAN, and the key encrypts the Wi-Fi session.", P(0.2, "server", "router", "RADIUS", "Access-Accept · VLAN 30 · MSK", 180, "res"), P(0.21, "router", "client", "EAP", "Success", 60, "res"), P(0.3, "client", "server", "TCP", "network is open", 74, "data")),
    ],
    takeaways: ["802.1X keeps a port closed until you authenticate.", "The switch is only a relay: the RADIUS server decides.", "RADIUS can also assign VLANs and policy."],
  },
  {
    slug: "wireguard", group: "security", name: "WireGuard", full: "WireGuard VPN", blurb: "A tiny, fast VPN built on modern cryptography and a single UDP handshake.", osi: [3],
    facts: [["Layer", "Network (virtual interface)"], ["Transport", "UDP (default 51820)"], ["Crypto", "Noise IK · Curve25519 · ChaCha20-Poly1305"], ["Code size", "~4,000 lines in Linux"]],
    nodes: [nd("client", "client", "Laptop", 130, 380, "10.0.0.2"), nd("router", "cloud", "Internet", 480, 300), nd("server", "server", "VPN server", 860, 300, "10.0.0.1")],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      S("Peers know each other's keys", "Setup", "Each device has a key pair. You configure the peer's public key and an AllowedIPs list — both its routing table and its firewall: only packets from those addresses are accepted after decryption.", P(0, "client", "client", "WireGuard", "config: peer pubkey, endpoint :51820, AllowedIPs 10.0.0.0/24", 0, "ctl", "There are no accounts, certificates or negotiation of algorithms.")),
      S("One round trip handshake", "Handshake", "The initiator sends one message with an ephemeral key, its static key encrypted to the responder, and a timestamp. The responder answers with its own ephemeral key. Both derive session keys; no cipher negotiation.", P(0.01, "client", "server", "WireGuard", "Handshake initiation (148 B)", 190, "req"), P(0.05, "server", "client", "WireGuard", "Handshake response (92 B)", 134, "res")),
      S("Encapsulated traffic", "Data", "Each IP packet from the tunnel is encrypted with ChaCha20-Poly1305 and sent in a UDP datagram with a 16-byte header and a counter that blocks replays. To an observer it's just UDP to one address.", P(0.1, "client", "server", "WireGuard", "Transport data · counter 1 · 1,420 B", 1472, "data"), P(0.11, "server", "client", "WireGuard", "Transport data · counter 1", 1472, "data")),
      S("Stealth and roaming", "Roaming", "The server doesn't answer unauthenticated packets at all, so scanning shows nothing. When your laptop changes network, the next authenticated packet updates the endpoint and the tunnel carries on, re-keying about every two minutes for forward secrecy.", P(120, "client", "server", "WireGuard", "rekey · new ephemeral keys", 190, "ctl")),
    ],
    takeaways: ["WireGuard is a minimal, opinionated VPN.", "Keys identify peers; AllowedIPs is routing and firewall.", "It stays silent to unauthenticated packets."],
  },
  {
    slug: "ipsec", group: "security", name: "IPsec", full: "IP Security (IKEv2 and ESP)", blurb: "Site-to-site and remote-access VPNs built into the IP layer.", osi: [3],
    facts: [["Layer", "Network"], ["Ports", "UDP 500 · 4500 (NAT-T)"], ["Parts", "IKE (keys) + ESP (data)"], ["Defined in", "RFC 7296 · RFC 4303"]],
    nodes: [nd("client", "router", "Office A gateway", 130, 300, "10.1.0.0/16"), nd("router", "cloud", "Internet", 480, 300), nd("server", "router", "Office B gateway", 860, 300, "10.2.0.0/16")],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      S("IKE_SA_INIT", "Protect the control channel", "The gateways agree on algorithms and run a Diffie–Hellman exchange, creating keys for the IKE security association that will protect their own negotiation.", P(0, "client", "server", "IKEv2", "IKE_SA_INIT: proposals, DH value, nonce", 400, "req"), P(0.03, "server", "client", "IKEv2", "IKE_SA_INIT response: chosen suite, DH, nonce", 380, "res")),
      S("IKE_AUTH", "Authenticate", "Now encrypted, each gateway proves its identity (certificate or pre-shared key) and they agree on traffic selectors — which subnets may use the tunnel — and set up the first child SA.", P(0.05, "client", "server", "IKEv2", "IKE_AUTH: ID, AUTH, traffic selectors 10.1/16 ↔ 10.2/16", 520, "req"), P(0.08, "server", "client", "IKEv2", "IKE_AUTH response: ID, AUTH, child SA", 500, "res")),
      S("ESP tunnel mode", "ESP", "Each original IP packet is encrypted and authenticated whole and wrapped in a new IP header addressed gateway-to-gateway, with an ESP header carrying an SPI and sequence number. Observers see only the two gateways talking.", P(0.1, "client", "server", "ESP", "SPI 0x1a2b · seq 1 · encrypted inner packet", 1400, "data"), P(0.11, "server", "client", "ESP", "SPI 0x3c4d · seq 1", 1400, "data")),
      S("Through NAT and over time", "NAT-T & rekey", "ESP has no ports, so NAT breaks it. NAT traversal wraps ESP in UDP on port 4500. Keys are rekeyed after a time or traffic limit, and dead-peer detection notices a failed tunnel.", P(60, "client", "server", "IKEv2", "CREATE_CHILD_SA (rekey)", 300, "ctl"), P(61, "client", "server", "IKEv2", "INFORMATIONAL (liveness)", 100, "ctl")),
    ],
    takeaways: ["IKE negotiates and authenticates; ESP carries the traffic.", "Tunnel mode wraps whole packets between gateways.", "NAT needs UDP encapsulation on port 4500."],
  },
];
void mac;
