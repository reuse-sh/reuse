import { withCn } from "cn/next";
import type { NextConfig } from "next";

// An Amp orb portal opens next dev from its own host, which Amp passes in PUBLIC_URL.
const portal = URL.parse(process.env.PUBLIC_URL ?? "")?.hostname;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Bun checks the generated route types in pnpm type-check.
  typescript: { ignoreBuildErrors: true },
  allowedDevOrigins: portal ? [portal] : [],
  redirects: async () => [
    {
      source: "/lightbox/:page(themes|controls/.*)",
      destination: "/lightbox/looks",
      permanent: true,
    },
    { source: "/react", destination: "/", permanent: true },
    { source: "/react/:path+", destination: "/:path+", permanent: true },
    { source: "/html", destination: "/?framework=html", permanent: true },
    {
      source: "/html/:path+",
      destination: "/:path+?framework=html",
      permanent: true,
    },
  ],
  // Pages live under app/[framework] so each framework prerenders and caches on its own;
  // the public URL keeps choosing it with ?framework=.
  rewrites: async () => [
    // The preview image is the same for every framework, so it is drawn once.
    {
      source: "/:library/og.png",
      destination: "/react/:library/og.png",
    },
    {
      source: "/:path*",
      has: [{ type: "query", key: "framework", value: "html" }],
      destination: "/html/:path*",
    },
    { source: "/:path*", destination: "/react/:path*" },
  ],
};
export default withCn(nextConfig, {
  cwd: import.meta.dirname,
  content: [
    "app/**/*.{ts,tsx}",
    "components/**/*.{ts,tsx}",
    "examples/**/*.{ts,tsx}",
    "lib/**/*.{ts,tsx}",
  ],
  css: "app/globals.css",
  out: ".cn/tables.mjs",
});
