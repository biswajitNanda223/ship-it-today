import type { Metadata, Viewport } from "next";
import { catalog } from "./catalog";
import { LabShell } from "./LabShell";
import "./lab.css";

export const metadata: Metadata = {
  title: { default: "Systems Lab — Ship It Today", template: "%s · Systems Lab" },
  description:
    "Interactive system design lessons and a byte-level protocol explorer in one place: load balancing, caching, sharding and queues, plus ARP, TCP, DNS, TLS and more.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Systems Lab", statusBarStyle: "default" },
  openGraph: { title: "Systems Lab — Ship It Today", description: "Watch systems work. Read every packet.", images: ["/og.png"] },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#131119" },
  ],
};

// Runs before first paint so a saved dark theme never flashes light.
const themeScript = `try{var p=JSON.parse(localStorage.getItem("ship-it-today:lab:v1")||"{}");var t=p.theme||"system";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.labTheme=t}catch(e){}`;

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <LabShell catalog={catalog}>{children}</LabShell>
    </>
  );
}
