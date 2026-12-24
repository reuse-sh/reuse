import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A chart card with a line under it that says which chart it is and when to take it. */
export function ChartCase({
  name,
  use,
  className,
  children,
}: {
  name: string;
  use: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure
      className={cn(
        "row-span-2 m-0 grid min-w-0 grid-rows-subgrid gap-y-2",
        className,
      )}
    >
      {children}
      <figcaption className="px-1 text-label text-muted-foreground">
        <span className="text-foreground">{name}.</span> {use}
      </figcaption>
    </figure>
  );
}
