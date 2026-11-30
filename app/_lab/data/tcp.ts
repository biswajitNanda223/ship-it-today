import { ascii, ethernet, frame, len, payloadLayer, tcp } from "../bytes";
import type { Layer, Packet } from "../types";

/* ---------- the little network every lesson happens on ---------- */

export const C_IP = "192.168.1.10";
export const C_MAC = "aa:bb:cc:00:00:10";
export const R_IP = "192.168.1.1";
export const R_MAC = "02:00:5e:00:00:01";
export const S_IP = "93.184.216.34";
export const D_IP = "8.8.8.8";


/* ---------- packet factories ---------- */

let ident = 0x3a10;
export const nextId = () => (ident += 0x0101);

export function tcpFactory(serverPort: number, serverIp = S_IP, clientPort = 52344) {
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

export function tcpPacket(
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

export const text = (s: string, name: string, note?: string) => ({ hex: ascii(s), layer: payloadLayer(name, s, note) });

