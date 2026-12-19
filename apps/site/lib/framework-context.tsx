"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import { type Framework, frameworkFrom } from "./framework";

const Context = createContext<Framework | null>(null);
const EVENT = "re-framework-change";

function subscribe(update: () => void) {
  window.addEventListener("popstate", update);
  window.addEventListener(EVENT, update);
  return () => {
    window.removeEventListener("popstate", update);
    window.removeEventListener(EVENT, update);
  };
}

function read() {
  return frameworkFrom(
    new URLSearchParams(window.location.search).get("framework"),
  );
}

export function FrameworkScope({
  framework,
  children,
}: {
  framework: Framework;
  children: ReactNode;
}) {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: framework }));
  }, [framework]);
  return <Context value={framework}>{children}</Context>;
}

/** The page's framework hydrates first; the URL decides after, as the chooser only pushes it. */
export function useFramework() {
  const page = useContext(Context);
  return useSyncExternalStore(subscribe, read, () => page ?? "react");
}

export function showFramework(href: string) {
  window.history.pushState(null, "", href);
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function FrameworkOnly({
  value,
  children,
}: {
  value: Framework;
  children: ReactNode;
}) {
  return useFramework() === value ? children : null;
}

/** The public path: a prerendered page sees its internal /react or /html prefix. */
export function usePagePathname() {
  return usePathname().replace(/^\/(react|html)(?=\/|$)/, "") || "/";
}
