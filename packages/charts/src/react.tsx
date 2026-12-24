"use client";

import {
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  type Chart as ChartData,
  type ChartMountOptions,
  chartHeight,
  createChart,
  type MountedChart,
  renderChart,
} from "./chart.js";
import { type ChartColor, paint } from "./color.js";
import { type LegendItem, renderLegend } from "./legend.js";

const classes = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");

export interface ChartProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "id">,
    Pick<ChartMountOptions, "group" | "onRead"> {
  /** What lineChart, barChart and the rest return. */
  chart: ChartData;
  /** Lists the series or parts under the chart: names in a line, or rows with values. */
  legend?: "inline" | "rows";
  /** Lights one series or part by name. */
  focus?: string | null;
  /** The width the page will give the chart, when you know it. The server then draws it exactly. */
  width?: number;
}

export function Chart({
  chart,
  group,
  onRead,
  legend,
  focus = null,
  width,
  className,
  style,
  ...props
}: ChartProps) {
  const id = `re-chart-${useId().replace(/\W/g, "")}`;
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const mounted = useRef<MountedChart>(null);
  const latest = useRef({ chart, onRead, focus });
  // The first drawing stays the element's own content. After that the controller draws.
  const [first] = useState(() => ({
    html: { __html: renderChart(chart, { id, width, fluid: !width }) },
    height: `${chartHeight(chart, width ?? 360)}px`,
  }));
  const hasLegend = legend !== undefined;

  useEffect(() => {
    latest.current.onRead = onRead;
    latest.current.focus = focus;
  });
  useEffect(() => {
    if (!root.current) return;
    const controller = createChart(root.current, latest.current.chart, {
      id,
      group,
      legend: hasLegend ? (list.current ?? undefined) : undefined,
      onRead: (index) => latest.current.onRead?.(index),
    });
    controller.focus(latest.current.focus);
    mounted.current = controller;
    return () => {
      mounted.current = null;
      controller.destroy();
    };
  }, [id, group, hasLegend]);
  useEffect(() => {
    if (latest.current.chart === chart) return;
    latest.current.chart = chart;
    mounted.current?.update(chart);
  }, [chart]);
  useEffect(() => {
    mounted.current?.focus(focus);
  }, [focus]);

  return (
    <>
      <div
        role="img"
        aria-label={chart.label}
        data-grows={chart.grows ? "" : undefined}
        {...props}
        ref={root}
        className={classes("re-chart", className)}
        style={{ "--re-chart-height": first.height, ...style } as CSSProperties}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: renderChart escapes every name and value.
        dangerouslySetInnerHTML={first.html}
      />
      {legend && (
        <ChartLegend
          ref={list}
          items={chart.legend ?? []}
          rows={legend === "rows"}
        />
      )}
    </>
  );
}

export interface ChartLegendProps
  extends Omit<HTMLAttributes<HTMLUListElement>, "children"> {
  items: readonly LegendItem[];
  /** Rows with values instead of names in a line. */
  rows?: boolean;
  ref?: Ref<HTMLUListElement>;
}

/** Names and values beside a chart, for rows the chart does not draw itself. */
export function ChartLegend({
  items,
  rows = false,
  className,
  ...props
}: ChartLegendProps) {
  return (
    <ul
      {...props}
      className={classes("re-chart-legend", className)}
      data-rows={rows ? "" : undefined}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: renderLegend escapes every name and value.
      dangerouslySetInnerHTML={{ __html: renderLegend(items) }}
    />
  );
}

export interface ChartDelta {
  /** The change, such as "12%". */
  value: string;
  trend: "up" | "down" | "flat";
  /** Whether the change is welcome. Up is good and down is bad unless you say otherwise. */
  tone?: "good" | "bad" | "none";
  /** What the arrow says to a screen reader. "Up" or "Down" by default. */
  label?: string;
}

export interface ChartCardProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "color"> {
  title: string;
  /** The period or unit, across from the title. */
  context?: string;
  icon?: ReactNode;
  /** The colour of the icon and of a chart that names none. */
  color?: ChartColor;
  /** The one number the card is about. */
  value?: string;
  unit?: string;
  delta?: ChartDelta;
  /** One sentence that says what the number means. */
  note?: ReactNode;
  /**
   * side puts the chart beside the number while the card is at least 400px wide. edge lays the chart on
   * the bottom of the card from edge to edge, for a sparkline with edge.
   */
  layout?: "stack" | "side" | "edge";
}

/** A number, what it means, and the chart behind it. */
export function ChartCard({
  title,
  context,
  icon,
  color,
  value,
  unit,
  delta,
  note,
  layout = "stack",
  className,
  style,
  children,
  ...props
}: ChartCardProps) {
  const id = useId();
  const tone =
    delta?.tone ??
    (delta?.trend === "up" ? "good" : delta?.trend === "down" ? "bad" : "none");
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls.
    <div
      role="group"
      aria-labelledby={id}
      {...props}
      className={classes("re-chart-card", className)}
      style={
        {
          ...(color ? { "--re-chart-accent": paint(color) } : {}),
          ...style,
        } as CSSProperties
      }
    >
      <div className="re-chart-card-head">
        {icon && (
          <span className="re-chart-card-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <p className="re-chart-card-title" id={id}>
          {title}
        </p>
        {context && <p className="re-chart-card-context">{context}</p>}
      </div>
      <div className="re-chart-card-body" data-layout={layout}>
        {(value !== undefined || note) && (
          <div className="re-chart-card-text">
            {value !== undefined && (
              <div className="re-chart-card-figure">
                <span className="re-chart-card-value">{value}</span>
                {unit && <span className="re-chart-card-unit">{unit}</span>}
                {delta && (
                  <span
                    className="re-chart-delta"
                    data-trend={delta.trend}
                    data-tone={tone}
                  >
                    {delta.trend !== "flat" && (
                      <span className="re-chart-hidden">
                        {delta.label ??
                          (delta.trend === "up" ? "Up" : "Down")}{" "}
                      </span>
                    )}
                    {delta.value}
                  </span>
                )}
              </div>
            )}
            {note && <p className="re-chart-card-note">{note}</p>}
          </div>
        )}
        {children && <div className="re-chart-card-plot">{children}</div>}
      </div>
    </div>
  );
}

/** Several cards on one surface, split by hairlines, for the numbers at the top of a page. */
export function ChartGroup({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={classes("re-chart-group", className)} />;
}
