import type { ReactNode } from "react";
import { frameworks } from "../../lib/framework";

// next.config.ts rewrites each public URL here by its ?framework= value, so every page
// prerenders once per framework and the CDN serves it without a function call.
export const dynamicParams = false;
export const generateStaticParams = () =>
  frameworks.map((framework) => ({ framework }));

export default function FrameworkLayout({ children }: { children: ReactNode }) {
  return children;
}
