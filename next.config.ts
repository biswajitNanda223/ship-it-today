import type { NextConfig } from "next";

const pageCache = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  async redirects() {
    // the first release lived at /lab as one merged app; keep old links working
    return [
      // the API tracks moved out of the Academy into their own section
      { source: "/learn/apis", destination: "/api-lab/rest", permanent: true },
      { source: "/learn/apis/:path*", destination: "/api-lab/rest/:path*", permanent: true },
      { source: "/learn/public-apis", destination: "/api-lab/public-apis", permanent: true },
      { source: "/learn/public-apis/:path*", destination: "/api-lab/public-apis/:path*", permanent: true },
      { source: "/learn/genai", destination: "/api-lab/genai", permanent: true },
      { source: "/learn/rustgis", destination: "/api-lab/rustgis", permanent: true },
      { source: "/lab", destination: "/system-design", permanent: true },
      { source: "/lab/design/:slug", destination: "/system-design/:slug", permanent: true },
      { source: "/lab/protocols/:slug", destination: "/protocols/:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      // the service worker must always be revalidated, or updates never reach users
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      { source: "/manifest-:name.webmanifest", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      // icons are replaced by renaming, never in place
      { source: "/icons/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // lesson pages are static: the CDN may serve them instantly and refresh behind the scenes
      { source: "/system-design/:path*", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/system-design", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/protocols/:path*", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/protocols", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/learn/:path*", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/learn", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/api-lab/:path*", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/api-lab", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/scaling-lab/:path*", headers: [{ key: "Cache-Control", value: pageCache }] },
      { source: "/scaling-lab", headers: [{ key: "Cache-Control", value: pageCache }] },
    ];
  },
};

export default nextConfig;
