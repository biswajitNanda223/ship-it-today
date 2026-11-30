import type { Metadata, Viewport } from "next";
import { protocolCatalog, protocolDocsCatalog } from "../_lab/catalog";
import { Shell } from "../_lab/Shell";
import "../_lab/lab.css";

export const metadata: Metadata = {
  title: { default: "Protocol Explorer — Ship It Today", template: "%s · Protocol Explorer" },
  description:
    "Watch the internet work, packet by packet. Interactive lessons on ARP, TCP, DNS, TLS and more, with every packet decoded byte by byte.",
  manifest: "/manifest-protocols.webmanifest",
  appleWebApp: { capable: true, title: "Protocol Explorer", statusBarStyle: "default" },
  openGraph: { title: "Protocol Explorer — Ship It Today", description: "Watch the internet work, packet by packet.", images: ["/og.png"] },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#131119" },
  ],
};

const themeScript = `try{var p=JSON.parse(localStorage.getItem("ship-it-today:lab:v1")||"{}");var t=p.theme||"system";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.labTheme=t}catch(e){}`;

export default function ProtocolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <Shell product="protocols" items={protocolCatalog} extra={protocolDocsCatalog} sibling={{ href: "/system-design", label: "System design" }}>
        {children}
      </Shell>
    </>
  );
}
