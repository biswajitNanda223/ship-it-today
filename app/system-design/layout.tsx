import type { Metadata, Viewport } from "next";
import { designCatalog, designDocsCatalog, designPlaybookCatalog } from "../_lab/catalog";
import { Shell } from "../_lab/Shell";
import "../_lab/lab.css";

export const metadata: Metadata = {
  title: { default: "System Design — Ship It Today", template: "%s · System Design" },
  description:
    "An interactive system design course: every idea is an animated diagram you step through. Load balancing, caching, sharding, consensus, queues and whole-system designs.",
  manifest: "/manifest-system-design.webmanifest",
  appleWebApp: { capable: true, title: "System Design", statusBarStyle: "default" },
  openGraph: { title: "System Design — Ship It Today", description: "Design it. Scale it. Ship it today.", images: ["/og.png"] },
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

export default function SystemDesignLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <Shell product="design" items={designCatalog} extra={[...designPlaybookCatalog, ...designDocsCatalog]} sibling={{ href: "/protocols", label: "Protocols" }}>
        {children}
      </Shell>
    </>
  );
}
