import { safe } from "./marks.js";

/** One row of a legend: a series or a part, with its value and a quieter note such as its share. */
export interface LegendItem {
  /** Lights the series or part of the same name in the chart. */
  name?: string;
  /** Any CSS colour, or a variable such as var(--re-chart-blue). */
  color?: string;
  value?: string;
  note?: string;
  /** Colours the note when it is a change that is welcome or not. */
  tone?: "good" | "bad";
  /** Puts the trend icon before the note. */
  trend?: "up" | "down";
}

/** The items of a list with the class re-chart-legend, as an HTML string. */
export function renderLegend(items: readonly LegendItem[]) {
  return items
    .map(({ name, color, value, note, tone, trend }) => {
      const lights = name !== undefined && color !== undefined;
      // A bare swatch, such as a step between Less and More, is nothing to read out.
      const isBare = name === undefined && value === undefined && !note;
      return `<li${lights ? ` data-name="${safe(name)}"` : ""}${isBare ? ' aria-hidden="true"' : ""}>${
        color ? `<i style="background:${safe(color)}"></i>` : ""
      }${name === undefined ? "" : `<span>${safe(name)}</span>`}${
        note === undefined
          ? ""
          : `<small${tone ? ` data-tone="${tone}"` : ""}${trend ? ` data-trend="${trend}"><span class="re-chart-hidden">${trend === "up" ? "Up" : "Down"} </span` : ""}>${safe(note)}</small>`
      }${value === undefined ? "" : `<b>${safe(value)}</b>`}</li>`;
    })
    .join("");
}
