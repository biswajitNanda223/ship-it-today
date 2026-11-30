import { frame, udp } from "../bytes";
import type { Layer, Packet, ProtocolLesson, SceneNode, Tone } from "../types";

/* Batch 2 of the protocol explorer: ten more protocols on the same little network. */

const C_IP = "192.168.1.10";
const C_MAC = "aa:bb:cc:00:00:10";
const R_MAC = "02:00:5e:00:00:01";
const N_IP = "129.6.15.28";

const nd: Record<string, SceneNode> = {
  client: { id: "client", kind: "client", label: "Your laptop", sub: C_IP, x: 130, y: 400 },
  router: { id: "router", kind: "router", label: "Home router", sub: "192.168.1.1", x: 380, y: 290 },
  net: { id: "net", kind: "cloud", label: "Internet", x: 620, y: 430 },
  server: { id: "server", kind: "server", label: "Server", sub: "93.184.216.34", x: 870, y: 270 },
};
const std = (...ids: string[]) => ids.map((i) => nd[i]);
const chain = [
  { from: "client", to: "router" },
  { from: "router", to: "net" },
  { from: "net", to: "server" },
];

const pk = (t: number, src: string, dst: string, proto: string, info: string, size: number, tone: Tone, explain: string): Packet => ({ t, src, dst, proto, info, size, tone, explain });

/* a real NTP client request, bytes computed */
function ntpPacket(): Packet {
  const li = "23"; // LI 0, VN 4, mode 3 (client)
  const rest = "00" + "06" + "ec" + "00000000" + "00000000" + "00000000"; // stratum, poll, precision, root delay/disp, ref id
  const zero8 = "0000000000000000";
  const txTime = "eb3b6a2a" + "5f8c0000";
  const body = li + rest + zero8 + zero8 + zero8 + txTime;
  const layer: Layer = {
    name: "NTP",
    fields: [
      { name: "LI · VN · Mode", hex: li, value: "no warning · version 4 · mode 3 (client)" },
      { name: "Stratum", hex: "00", value: "0 (unspecified in a request)" },
      { name: "Poll", hex: "06", value: "2^6 = 64 s" },
      { name: "Precision", hex: "ec", value: "2^-20 s (~1 µs)" },
      { name: "Root delay + dispersion", hex: "0000000000000000", value: "0 in a request" },
      { name: "Reference ID", hex: "00000000", value: "none" },
      { name: "Reference timestamp", hex: zero8, value: "0" },
      { name: "Origin timestamp", hex: zero8, value: "0 (filled by server)" },
      { name: "Receive timestamp", hex: zero8, value: "0 (filled by server)" },
      { name: "Transmit timestamp", hex: txTime, value: "client's clock at send time", note: "seconds since 1900 + a 32-bit fraction" },
    ],
  };
  const u = udp(41123, 123, body);
  const fr = frame(R_MAC, C_MAC, C_IP, N_IP, 17, u.hex, [u.layer, layer], { id: 0x5a5a });
  return { t: 0, src: "client", dst: "server", proto: "NTP", info: "NTP v4 client request", size: fr.size, tone: "req", layers: fr.layers, explain: "Only the transmit timestamp is filled in. The server will fill in the other three, so the client can compute both delay and offset." };
}

export const protocolLessons2: ProtocolLesson[] = [
  {
    slug: "ip",
    group: "core",
    name: "IP",
    full: "Internet Protocol",
    blurb: "Addresses and best-effort forwarding, hop by hop across networks.",
    osi: [3],
    facts: [["Layer", "Network"], ["Address size", "32 bits (IPv4)"], ["Delivery", "Best effort"], ["Defined in", "RFC 791"]],
    nodes: std("client", "router", "net", "server"),
    edges: chain,
    stages: [
      { title: "Local or remote?", short: "Same network?", body: "The laptop compares the destination with its own address and subnet mask. 93.184.216.34 is not inside 192.168.1.0/24, so the packet must go to the default gateway instead of straight to the destination.", packets: [pk(0, "client", "router", "IP", "dst 93.184.216.34 is off-link → send to gateway", 74, "ctl", "The destination IP stays the same all the way; only the next-hop MAC changes.")] },
      { title: "Hop by hop", short: "Routing", body: "Each router reads the destination, looks it up in its routing table by longest matching prefix, and forwards to the next hop, decrementing the TTL. No router knows the whole path.", packets: [pk(0.004, "router", "net", "IP", "TTL 63 · next hop 203.0.113.1", 74, "req", "TTL fell from 64 to 63. A router that reaches zero drops the packet and sends an ICMP error.")] },
      { title: "NAT at the edge", short: "NAT", body: "Your router rewrites the private source address 192.168.1.10 to its single public address, and remembers the mapping so replies can be translated back.", packets: [pk(0.005, "router", "net", "IP", "src 192.168.1.10 → 198.51.100.7 (NAT)", 74, "ctl", "Many private hosts share one public IPv4 address, which is how IPv4 has lasted this long.")] },
      { title: "Delivered, or not", short: "Best effort", body: "IP promises nothing: packets may be lost, duplicated, delayed or reordered. Reliability is added by TCP or by the application on top.", packets: [pk(0.032, "net", "server", "IP", "arrived · TTL 52", 74, "res", "Twelve hops, about 28 ms.")] },
    ],
    takeaways: ["IP addresses identify hosts; routers forward on prefixes.", "Every hop re-frames the packet but keeps the IP header.", "IP is best effort — higher layers add reliability."],
  },
  {
    slug: "ipv6",
    group: "core",
    name: "IPv6",
    full: "Internet Protocol version 6",
    blurb: "128-bit addresses, no NAT, and neighbour discovery instead of ARP.",
    osi: [3],
    facts: [["Layer", "Network"], ["Address size", "128 bits"], ["Header", "Fixed 40 bytes"], ["Defined in", "RFC 8200"]],
    nodes: std("client", "router", "net", "server"),
    edges: chain,
    stages: [
      { title: "Link-local first", short: "fe80::", body: "Every IPv6 interface derives a link-local address (fe80::/64) at once, with no server needed. It is enough to talk on the local link.", packets: [pk(0, "client", "router", "ICMPv6", "Neighbor solicitation for fe80::1", 86, "req", "Replaces ARP; sent to a solicited-node multicast address, not a broadcast.")] },
      { title: "Router advertisement", short: "SLAAC", body: "The router announces the network prefix. The laptop combines it with its own interface identifier, producing a global address by itself: stateless address autoconfiguration.", packets: [pk(0.002, "router", "client", "ICMPv6", "Router advertisement: prefix 2001:db8:1::/64", 110, "res", "Also carries the default gateway, MTU and optionally DNS servers.")] },
      { title: "A simpler header", short: "40-byte header", body: "The IPv6 header has a fixed size and no checksum. Options moved to extension headers, so routers do less work per packet.", packets: [pk(0.01, "client", "server", "IPv6", "2001:db8:1::10 → 2606:2800:220:1::1 · hop limit 64", 94, "req", "Hop limit replaces TTL. Routers never fragment: the sender must discover the path MTU.")] },
      { title: "No NAT required", short: "End to end", body: "With 3.4×10³⁸ addresses, every device can have a globally unique one. Firewalls — not address translation — provide protection, and end-to-end connectivity returns.", packets: [pk(0.04, "server", "client", "IPv6", "reply direct to 2001:db8:1::10", 94, "res", "No translation table on the router.")] },
    ],
    takeaways: ["IPv6 has vastly more addresses, so NAT is unnecessary.", "Neighbor Discovery replaces ARP; SLAAC replaces much of DHCP.", "Routers never fragment IPv6 packets."],
  },
  {
    slug: "bgp",
    group: "core",
    name: "BGP",
    full: "Border Gateway Protocol",
    blurb: "How networks around the world tell each other which addresses they can reach.",
    osi: [7],
    facts: [["Layer", "Application (over TCP)"], ["Port", "179"], ["Scope", "Between autonomous systems"], ["Defined in", "RFC 4271"]],
    nodes: [{ ...nd.client, label: "AS 64500", sub: "your ISP", x: 140, y: 300 }, { id: "router", kind: "router", label: "AS 64510", sub: "transit", x: 470, y: 150 }, { id: "net", kind: "router", label: "AS 64520", sub: "transit", x: 470, y: 450 }, { ...nd.server, label: "AS 64530", sub: "203.0.113.0/24", x: 840, y: 300 }],
    edges: [{ from: "client", to: "router" }, { from: "client", to: "net" }, { from: "router", to: "server" }, { from: "net", to: "server" }],
    stages: [
      { title: "Peers open a session", short: "OPEN", body: "Two border routers open a TCP connection on port 179 and exchange OPEN messages announcing their AS numbers and capabilities. They then send KEEPALIVEs to stay in touch.", packets: [pk(0, "router", "server", "BGP", "OPEN · my AS 64510 · hold 90 s", 85, "ctl", "BGP is a long-lived session, not request/response.")] },
      { title: "Announce a prefix", short: "UPDATE", body: "AS 64530 announces that it can reach 203.0.113.0/24. The UPDATE carries the prefix and an AS_PATH listing the networks it has crossed, to avoid loops.", packets: [pk(0.1, "server", "router", "BGP", "UPDATE 203.0.113.0/24 · AS_PATH [64530]", 96, "data", "Each network prepends its own AS number as it passes the announcement on.")] },
      { title: "Choose a path", short: "Best path", body: "Your ISP hears the prefix from two neighbours: path [64510 64530] and path [64520 64530]. Policy first (prefer customers, local preference), then shortest AS path, decides which is used.", packets: [pk(0.2, "router", "client", "BGP", "UPDATE 203.0.113.0/24 · AS_PATH [64510 64530]", 100, "data", "BGP is about policy and business relationships as much as shortest paths.")] },
      { title: "Withdraw and reroute", short: "Failure", body: "A link fails and the route is withdrawn. Neighbours recompute and traffic shifts to the other path, though global convergence can take seconds to minutes. A wrong announcement can pull traffic into the wrong network, a BGP hijack or leak.", packets: [pk(5, "router", "client", "BGP", "WITHDRAW 203.0.113.0/24", 60, "err", "Route filtering and RPKI are how operators guard against bad announcements.")] },
    ],
    takeaways: ["BGP glues thousands of independent networks into one internet.", "It chooses routes by policy, then AS-path length.", "It trusts announcements, so filtering and RPKI matter."],
  },
  {
    slug: "ntp",
    group: "core",
    name: "NTP",
    full: "Network Time Protocol",
    blurb: "Keeping clocks across the internet within milliseconds of each other.",
    osi: [7],
    facts: [["Layer", "Application"], ["Transport", "UDP 123"], ["Accuracy", "~1–50 ms on the internet"], ["Defined in", "RFC 5905"]],
    nodes: std("client", "router", "net", "server").map((n) => (n.id === "server" ? { ...n, label: "time.nist.gov", sub: N_IP } : n)),
    edges: chain,
    stages: [
      { title: "Ask the time", short: "Request", body: "The client sends a 48-byte UDP packet carrying only its own transmit timestamp (T1).", packets: [ntpPacket()] },
      { title: "Server stamps its answer", short: "Response", body: "The server records when it received the request (T2) and when it replies (T3), and returns all of that along with its stratum — its distance from an atomic reference.", packets: [pk(0.031, "server", "client", "NTP", "NTP v4 server response · stratum 1", 90, "res", "Stratum 1 servers are attached to a reference clock such as GPS.")] },
      { title: "Compute offset and delay", short: "The maths", body: "With four timestamps T1–T4: round-trip delay = (T4 − T1) − (T3 − T2), and offset = ((T2 − T1) + (T3 − T4)) ÷ 2. It assumes the path is symmetric.", packets: [pk(0.032, "client", "client", "NTP", "delay 29 ms · offset +3.4 ms", 0, "ctl", "Not a packet: the calculation the client makes locally.")] },
      { title: "Slew the clock", short: "Adjust gently", body: "Rather than jumping the clock, which would confuse running programs, the client slews it slightly faster or slower until the offset disappears. Several servers are compared to reject outliers.", packets: [pk(64, "client", "server", "NTP", "next poll in 64 s", 90, "req", "Polling lengthens as the clock stabilises.")] },
    ],
    takeaways: ["NTP measures round-trip delay to estimate offset.", "Clocks are slewed, not stepped, to protect software.", "Distributed systems depend on it — and still can't fully trust it."],
  },
  {
    slug: "quic",
    group: "core",
    name: "QUIC",
    full: "QUIC (HTTP/3 transport)",
    blurb: "Reliable streams over UDP, with TLS built in and no head-of-line blocking.",
    osi: [4],
    facts: [["Layer", "Transport (over UDP)"], ["Port", "443/udp"], ["Security", "TLS 1.3 built in"], ["Defined in", "RFC 9000"]],
    nodes: std("client", "router", "net", "server"),
    edges: chain,
    stages: [
      { title: "One round trip to start", short: "Handshake", body: "QUIC combines the transport and TLS 1.3 handshakes in the same flight, so a new connection is ready after one round trip rather than TCP's one plus TLS's one or two.", packets: [pk(0, "client", "server", "QUIC", "Initial [CRYPTO: ClientHello]", 1252, "ctl", "The first packet is padded to 1,200+ bytes so it can't be used for amplification attacks."), pk(0.03, "server", "client", "QUIC", "Initial + Handshake [ServerHello, certificate]", 1252, "ctl", "Everything after the Initial packet is encrypted.")] },
      { title: "Resume with zero round trips", short: "0-RTT", body: "A client that has talked to the server before can send application data in its very first packet, using a remembered key. It is faster, but that data can be replayed, so only safe requests belong there.", packets: [pk(0.04, "client", "server", "QUIC", "0-RTT [STREAM 0: GET /]", 640, "req", "Requests sent as 0-RTT must be idempotent.")] },
      { title: "Independent streams", short: "Streams", body: "Many requests share one connection as separate streams. A lost packet delays only the stream it belonged to. In TCP, one lost segment stalls everything behind it (head-of-line blocking).", packets: [pk(0.06, "server", "client", "QUIC", "STREAM 0, 4, 8 interleaved", 1252, "data", "Loss on stream 4 doesn't hold up streams 0 and 8.")] },
      { title: "Move networks seamlessly", short: "Connection ID", body: "A connection is identified by a connection ID, not the IP-and-port four-tuple, so a phone switching from Wi-Fi to cellular keeps its session instead of reconnecting.", packets: [pk(5, "client", "server", "QUIC", "same Connection ID from a new address", 120, "ctl", "The server validates the new path with a challenge before trusting it.")] },
    ],
    takeaways: ["QUIC = reliable, multiplexed, encrypted transport over UDP.", "It removes TCP's head-of-line blocking and shortens setup.", "Connection IDs make it survive network changes."],
  },
  {
    slug: "https",
    group: "security",
    name: "HTTPS",
    full: "HTTP over TLS",
    blurb: "The ordinary web, with a private and authenticated channel underneath.",
    osi: [6],
    facts: [["Layer", "Application over TLS"], ["Port", "443"], ["Protects", "Content, headers, URL path"], ["Defined in", "RFC 9110 / 8446"]],
    nodes: std("client", "router", "net", "server"),
    edges: chain,
    stages: [
      { title: "Connect and secure", short: "TCP + TLS", body: "The browser opens TCP, then TLS, exactly as in the TLS lesson. The certificate must match the hostname in the address bar.", packets: [pk(0, "client", "server", "TCP", "443 [SYN]", 74, "ctl", "Port 443 signals TLS."), pk(0.022, "client", "server", "TLS", "ClientHello (SNI)", 517, "ctl", "The server name is visible in the clear unless Encrypted Client Hello is used.")] },
      { title: "Request inside the tunnel", short: "Encrypted GET", body: "Method, path, headers and cookies all travel encrypted. An observer sees only the server's address and the size and timing of records.", packets: [pk(0.05, "client", "server", "TLS", "Application Data (GET /account)", 612, "data", "Passwords and session cookies are safe from the café Wi-Fi.")] },
      { title: "Response and headers", short: "Security headers", body: "The server answers inside the same tunnel. Headers like Strict-Transport-Security tell the browser to never use plain HTTP for this site again.", packets: [pk(0.075, "server", "client", "TLS", "Application Data (200 OK, HSTS)", 1514, "data", "HSTS defeats downgrade attacks after the first visit.")] },
      { title: "Trust is verified", short: "The padlock", body: "The padlock means: the key exchange succeeded, the certificate chains to a trusted authority, and it is valid for this name. It says nothing about whether the site itself is honest.", packets: [pk(0.08, "client", "client", "TLS", "certificate valid for example.com ✓", 0, "ctl", "Verification the browser performs locally.")] },
    ],
    takeaways: ["HTTPS = HTTP carried inside TLS.", "It hides content and paths, but not the server's address.", "Certificates prove the name, not trustworthiness."],
  },
  {
    slug: "ssh",
    group: "security",
    name: "SSH",
    full: "Secure Shell",
    blurb: "An encrypted remote terminal with strong, key-based login.",
    osi: [7],
    facts: [["Layer", "Application"], ["Port", "22"], ["Auth", "Password or public key"], ["Defined in", "RFC 4253"]],
    nodes: std("client", "router", "net", "server").map((n) => (n.id === "server" ? { ...n, label: "Remote host", sub: "203.0.113.5" } : n)),
    edges: chain,
    stages: [
      { title: "Version exchange", short: "Hello", body: "Both sides send a plain-text banner such as SSH-2.0-OpenSSH_9.6 and then negotiate the algorithms for key exchange, ciphers, MACs and host-key types.", packets: [pk(0, "client", "server", "SSH", "Protocol: SSH-2.0-OpenSSH_9.6", 90, "ctl", "The only readable part of the whole session."), pk(0.02, "server", "client", "SSH", "Key Exchange Init (algorithm lists)", 1130, "ctl", "Each side lists what it supports in preference order.")] },
      { title: "Key exchange", short: "Keys", body: "A Diffie–Hellman exchange creates a shared secret. The server signs the exchange with its host key, proving it is the machine you meant. The first time, you see the fingerprint prompt; afterwards it's checked against known_hosts.", packets: [pk(0.05, "client", "server", "SSH", "Key Exchange (curve25519 public value)", 120, "ctl", "From here on all traffic is encrypted."), pk(0.07, "server", "client", "SSH", "Key Exchange Reply + host key signature", 450, "ctl", "A changed host key triggers the scary warning — for good reason.")] },
      { title: "Authenticate with a key", short: "Login", body: "Instead of sending a password, the client proves it holds the private key by signing a session-specific challenge. The server checks the signature against your public key in authorized_keys. The secret never leaves your machine.", packets: [pk(0.1, "client", "server", "SSH", "Userauth request: publickey (signed)", 280, "req", "Disable password login once keys are set up."), pk(0.11, "server", "client", "SSH", "Userauth success", 60, "res", "")] },
      { title: "Channels", short: "Session", body: "One connection carries many channels: a shell, file transfer (scp/sftp), and port forwards. Everything is multiplexed and encrypted.", packets: [pk(0.15, "client", "server", "SSH", "Channel open: session · pty-req · shell", 150, "req", "Each keystroke is a small encrypted packet."), pk(0.16, "server", "client", "SSH", "Encrypted data: prompt", 100, "data", "")] },
    ],
    takeaways: ["SSH authenticates the server first, then you.", "Public-key login never sends your secret.", "One connection multiplexes shell, files and tunnels."],
  },
  {
    slug: "ftp",
    group: "application",
    name: "FTP",
    full: "File Transfer Protocol",
    blurb: "The old two-connection way of moving files — and why it troubles firewalls.",
    osi: [7],
    facts: [["Layer", "Application"], ["Ports", "21 control · 20 or ephemeral data"], ["Security", "None (use SFTP/FTPS)"], ["Defined in", "RFC 959"]],
    nodes: std("client", "router", "net", "server").map((n) => (n.id === "server" ? { ...n, label: "FTP server", sub: "198.51.100.21" } : n)),
    edges: chain,
    stages: [
      { title: "Control connection", short: "Login", body: "The client connects to port 21 and exchanges text commands and numeric replies. Credentials travel in clear text, so FTP over an untrusted network is a bad idea.", packets: [pk(0, "server", "client", "FTP", "220 Service ready", 66, "res", "Greeting."), pk(0.03, "client", "server", "FTP", "USER alice / PASS ********", 80, "req", "Visible to anyone on the path.")] },
      { title: "Passive mode", short: "PASV", body: "File data uses a second connection. In passive mode the server opens a random port and tells the client where to connect, which works behind NAT because the client opens both connections.", packets: [pk(0.06, "client", "server", "FTP", "PASV", 62, "req", "Ask the server to listen."), pk(0.08, "server", "client", "FTP", "227 Entering Passive Mode (198,51,100,21,195,80)", 100, "res", "195×256+80 = port 50000.")] },
      { title: "Data connection", short: "Transfer", body: "The client opens the data connection to port 50000 and issues RETR. The file streams over the data connection while the control connection stays idle.", packets: [pk(0.1, "client", "server", "FTP", "RETR report.pdf", 70, "req", "On the control channel."), pk(0.12, "server", "client", "FTP-DATA", "file contents (184 KB)", 1514, "data", "On the separate data channel.")] },
      { title: "Done", short: "Quit", body: "The server confirms the transfer over the control connection; the data connection closes to mark the end of file. QUIT ends the session. Prefer SFTP or FTPS today.", packets: [pk(0.4, "server", "client", "FTP", "226 Transfer complete", 70, "res", ""), pk(0.42, "client", "server", "FTP", "QUIT", 56, "ctl", "")] },
    ],
    takeaways: ["FTP uses two connections: control and data.", "Passive mode is what makes it work through NAT.", "It sends everything unencrypted; use SFTP or FTPS."],
  },
  {
    slug: "imap",
    group: "application",
    name: "IMAP",
    full: "Internet Message Access Protocol",
    blurb: "Reading mail that stays on the server, in sync across every device.",
    osi: [7],
    facts: [["Layer", "Application"], ["Ports", "143 · 993 (TLS)"], ["Model", "Mail stays on the server"], ["Defined in", "RFC 9051"]],
    nodes: std("client", "router", "net", "server").map((n) => (n.id === "server" ? { ...n, label: "Mail server", sub: "imap.example.com" } : n)),
    edges: chain,
    stages: [
      { title: "Secure login", short: "Login", body: "The client connects over TLS on 993, then authenticates. Each command is tagged (A001, A002…) so replies can be matched even when the server answers out of order.", packets: [pk(0, "server", "client", "IMAP", "* OK IMAP4rev2 ready", 70, "res", "Untagged lines begin with *."), pk(0.03, "client", "server", "IMAP", "A001 LOGIN alice ********", 80, "req", "Better: use OAuth or SASL.")] },
      { title: "Open the inbox", short: "SELECT", body: "SELECT INBOX returns how many messages exist and a UIDVALIDITY value that tells a client whether its cached message IDs are still valid.", packets: [pk(0.06, "client", "server", "IMAP", "A002 SELECT INBOX", 64, "req", ""), pk(0.07, "server", "client", "IMAP", "* 1432 EXISTS · * 3 RECENT · A002 OK", 120, "res", "The client now knows the mailbox size.")] },
      { title: "Fetch only what you need", short: "FETCH", body: "The client asks first for headers only, then fetches the body or an attachment on demand, so a phone doesn't download 30 MB to show a subject line.", packets: [pk(0.1, "client", "server", "IMAP", "A003 FETCH 1432 (ENVELOPE BODYSTRUCTURE)", 90, "req", ""), pk(0.12, "server", "client", "IMAP", "* 1432 FETCH (…) · A003 OK", 600, "res", "Partial fetches are why IMAP suits slow links.")] },
      { title: "Wait for push", short: "IDLE", body: "IDLE parks the connection and the server pushes an untagged EXISTS the instant new mail arrives: near-real-time updates without polling.", packets: [pk(0.2, "client", "server", "IMAP", "A004 IDLE", 56, "req", ""), pk(30, "server", "client", "IMAP", "* 1433 EXISTS", 60, "data", "New mail pushed, no polling.")] },
    ],
    takeaways: ["IMAP leaves mail on the server so devices stay in sync.", "Tags match commands to replies.", "IDLE gives push-style notifications."],
  },
  {
    slug: "wifi",
    group: "security",
    name: "Wi-Fi",
    full: "IEEE 802.11 wireless networking",
    blurb: "Finding, joining and securing a wireless network.",
    osi: [1, 2],
    facts: [["Layer", "Physical + data link"], ["Bands", "2.4 · 5 · 6 GHz"], ["Security", "WPA2 / WPA3"], ["Standard", "IEEE 802.11"]],
    nodes: [{ ...nd.client, x: 150, y: 330 }, { id: "router", kind: "router", label: "Access point", sub: "HomeNet", x: 560, y: 250 }, { id: "server", kind: "cloud", label: "Wired network", x: 880, y: 330 }],
    edges: [{ from: "client", to: "router" }, { from: "router", to: "server" }],
    stages: [
      { title: "Find the network", short: "Beacons", body: "The access point broadcasts beacon frames about ten times a second naming the network (SSID), supported rates and security. Your device listens passively or sends probe requests.", packets: [pk(0, "router", "client", "802.11", "Beacon · SSID HomeNet · WPA3-SAE", 180, "res", "The SSID is just a label, anyone can broadcast the same one.")] },
      { title: "Authenticate and associate", short: "Join", body: "The client authenticates (a formality in WPA2/3) and then associates, asking the AP to admit it. The AP assigns an association ID and the link layer is up.", packets: [pk(0.05, "client", "router", "802.11", "Authentication request", 60, "req", ""), pk(0.052, "router", "client", "802.11", "Association response · AID 4", 90, "res", "")] },
      { title: "Derive the keys", short: "4-way handshake", body: "Both sides prove they know the passphrase without sending it, and derive fresh encryption keys for this session in a four-message handshake. WPA3 adds SAE (a password-authenticated key exchange) that resists offline guessing.", packets: [pk(0.08, "router", "client", "EAPOL", "Message 1: AP nonce", 120, "ctl", ""), pk(0.082, "client", "router", "EAPOL", "Message 2: client nonce + proof", 150, "ctl", ""), pk(0.084, "router", "client", "EAPOL", "Message 3: install key", 170, "ctl", ""), pk(0.086, "client", "router", "EAPOL", "Message 4: confirm", 100, "ctl", "Traffic is encrypted from here.")] },
      { title: "Data frames", short: "Encrypted traffic", body: "Wi-Fi is half-duplex and shared, so devices listen before talking (CSMA/CA) and acknowledge every unicast frame. That overhead is why real throughput is far below the headline rate.", packets: [pk(0.1, "client", "router", "802.11", "Data (encrypted, AES-CCMP) + ACK", 1500, "data", "Each frame is individually authenticated.")] },
    ],
    takeaways: ["Beacons advertise, association admits, handshakes secure.", "The passphrase is never transmitted.", "Shared airtime means contention and overhead."],
  },
];
