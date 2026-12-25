"use client";
import { createMovingHighlight } from "@reuse-sh/interactions";
import { useEffect, useId, useRef } from "react";
import { MenuSurface } from "@/components/ui/surfaces";
import { useQuietPointerFocus } from "@/lib/use-quiet-pointer-focus";
import { type Framework, frameworkHref } from "../../lib/framework";
import { showFramework, useFramework } from "../../lib/framework-context";
import { Icon } from "../icons";

interface ChooserProps {
  framework: Framework;
  pathname: string;
}
function Menu({ framework, pathname }: ChooserProps) {
  const [quietFocus, setQuietFocus] = useQuietPointerFocus();
  const root = useRef<HTMLDetailsElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const id = useId();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new background appears on the chosen row, where the old one would slide to it when the menu opens again.
  useEffect(() => {
    if (!options.current) return;
    const highlight = createMovingHighlight(options.current, {
      selectedSelector: '[aria-current="true"]',
      className: "rounded-control bg-accent",
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current || !(event.target instanceof Node)) return;
      if (root.current.contains(event.target)) setQuietFocus(true);
      else root.current.open = false;
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && root.current?.open) {
        root.current.open = false;
        root.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onEscape);
    return () => {
      highlight.destroy();
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onEscape);
    };
  }, [setQuietFocus, framework]);
  return (
    <details ref={root} className="re-framework relative mb-5">
      <summary
        data-re-focus-quiet={quietFocus}
        aria-controls={id}
        className="flex min-h-7 w-fit max-w-full cursor-pointer list-none items-center gap-2 text-foreground [&::-webkit-details-marker]:hidden"
      >
        <Icon
          name={framework === "react" ? "react" : "code"}
          className="size-3.5"
        />
        <span>{framework === "react" ? "React" : "HTML + JavaScript"}</span>
        <Icon name="down" className="ml-1 size-3 text-sidebar-foreground" />
      </summary>
      <MenuSurface
        ref={options}
        id={id}
        className="absolute top-full -left-2 z-20 mt-1.5 min-w-48 rounded-xl p-1.5"
      >
        {(["react", "html"] as const).map((option) => (
          <a
            key={option}
            data-re-row
            href={frameworkHref(pathname, option)}
            aria-current={framework === option ? "true" : undefined}
            className="flex min-h-8 items-center gap-2 whitespace-nowrap rounded-control px-2 py-1 text-muted-foreground aria-[current=true]:text-foreground"
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              showFramework(event.currentTarget.href);
              if (root.current) root.current.open = false;
              const mobile = event.currentTarget.closest<HTMLDetailsElement>(
                '[data-slot="docs-disclosure"]',
              );
              if (mobile) mobile.open = false;
              // A click by key has no count. The outline is for keys only.
              (mobile ?? root.current)
                ?.querySelector("summary")
                ?.focus({ focusVisible: event.detail === 0 });
            }}
          >
            <Icon
              name={option === "react" ? "react" : "code"}
              className="size-3.5"
            />
            <span>{option === "react" ? "React" : "HTML + JavaScript"}</span>
            {framework === option ? (
              <Icon name="check" className="ml-auto size-3" />
            ) : null}
          </a>
        ))}
      </MenuSurface>
    </details>
  );
}
export function FrameworkChooser({ pathname }: { pathname: string }) {
  const framework = useFramework();
  return <Menu key={pathname} framework={framework} pathname={pathname} />;
}
