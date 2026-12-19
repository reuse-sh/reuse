export const frameworks = ["react", "html"] as const;
export type Framework = (typeof frameworks)[number];

export type FrameworkParams = Promise<{ framework: string }>;

export function frameworkFrom(value: unknown): Framework {
  return value === "html" ? "html" : "react";
}

export function frameworkHref(href: string, framework: Framework) {
  if (framework === "react") return href;
  const [path, hash] = href.split("#");
  return `${path}${path.includes("?") ? "&" : "?"}framework=html${hash ? `#${hash}` : ""}`;
}
