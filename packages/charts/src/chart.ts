import { type LegendItem, renderLegend } from "./legend.js";
import { between, type Mark, markup, patch, safe } from "./marks.js";
import { textWidth } from "./scale.js";

export interface ReadingRow {
  name: string;
  value: string;
  color?: string;
}

/** What one point of a chart says, in the tooltip and to a screen reader. */
export interface Reading {
  title: string;
  rows: readonly ReadingRow[];
}

/** One drawing of a chart at one size, in CSS pixels. */
export interface Scene {
  /** Grid, axis labels, and everything that stays put while the chart is read. */
  grid: readonly Mark[];
  /** The data. */
  marks: readonly Mark[];
  /** Drawn over the data while nothing is read, such as the marker of the current hour. */
  rest?: readonly Mark[];
  /** Drawn over the data while the point at index is read. */
  live?: (index: number) => readonly Mark[];
  /** The point under x and y, or -1. */
  find?: (x: number, y: number) => number;
  /** Where the tooltip for a point is anchored. */
  at?: (index: number) => readonly [x: number, y: number];
  /** Right edge of the plot, where values or names stand beside it. */
  end?: number;
  /** How the data quiets while a point is read: everything after it, everything else, or not at all. */
  quiet?: "after" | "others";
  /** Set for lists and grids, where ArrowDown moves on. How far ArrowLeft and ArrowRight move. */
  row?: number;
  /** The first point there is room to draw, when older ones are left out. */
  first?: number;
}

/** A chart: what to draw, how to read it, and how tall it is. Built by lineChart, barChart and the rest. */
export interface Chart {
  label: string;
  /** Height in pixels, or a function of the width. */
  height: number | ((width: number) => number);
  /** Points that can be read. */
  count: number;
  /** The point a keyboard reader starts from. */
  start?: number;
  /** For a chart with no points to read: what it says. */
  text?: string;
  /** The name of the item a point belongs to, which lights its row in a legend. */
  name?: (index: number) => string | undefined;
  read: (index: number) => Reading;
  draw: (width: number, height: number, id: string) => Scene;
  /** Shown over the plot when there is no data. */
  message?: string;
  loading?: boolean;
  /** The series or parts, with their colours and values, for a legend. */
  legend?: readonly LegendItem[];
  /** Whether a container taller than the height gets a taller plot. */
  grows?: boolean;
  /** How a drawing at a guessed width fits the page until the script measures it. */
  fits?: "stretch" | "center";
}

export interface ChartMountOptions {
  /** Charts with the same group name read the same point together. */
  group?: string;
  /** Called with the point being read, and with null when reading ends. */
  onRead?: (index: number | null) => void;
  /** A list with the class re-chart-legend to fill. Pointing at a row lights its part of the chart. */
  legend?: HTMLElement;
  /** Prefix for ids inside the drawing. Unique per page. */
  id?: string;
}

export interface MountedChart {
  /** Draws another chart in place. Geometry travels to the new values. */
  update(chart: Chart): void;
  /** Reads the point at index, or ends the reading with null. */
  read(index: number | null): void;
  /** Lights one series or item by name and quiets the others. Null lights all. */
  focus(name: string | null): void;
  destroy(): void;
}

const TRAVEL = 320;
/** What the controller writes on the root, and puts back on destroy. */
const OWNED =
  "role aria-roledescription aria-label aria-busy aria-valuemin aria-valuemax aria-valuenow aria-valuetext tabindex data-re-chart data-loading data-grows data-focus data-quiet".split(
    " ",
  );
const LAYERS = ["grid", "marks", "live"] as const;
const groups = new Map<string, Set<(index: number | null) => void>>();
const sizes = new WeakMap<Element, (width: number, height: number) => void>();
let observer: ResizeObserver | undefined;
let ids = 0;
let drawings = 0;

/** One observer for every chart, so a page of charts is measured in one pass. */
function observe(
  root: Element,
  onSize: (width: number, height: number) => void,
) {
  observer ??= new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries)
      sizes.get(target)?.(contentRect.width, contentRect.height);
  });
  sizes.set(root, onSize);
  observer.observe(root);
  return () => {
    sizes.delete(root);
    observer?.unobserve(root);
  };
}

function svg(layer: string, box: string, content: string, stretch = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="re-chart-layer re-chart-${layer}" viewBox="${box}"${stretch ? ' preserveAspectRatio="none"' : ""} aria-hidden="true">${content}</svg>`;
}

const shapes = (marks: readonly Mark[]): readonly Mark[] =>
  marks
    .filter(([tag]) => tag !== "text" && tag !== "circle")
    .map(([tag, attributes, content]) => [
      tag,
      attributes,
      Array.isArray(content) ? shapes(content) : content,
    ]);

export function chartHeight(chart: Chart, width: number) {
  return typeof chart.height === "number" ? chart.height : chart.height(width);
}

/**
 * The chart as an HTML string at one width, for a server or an email. Pass an id when the same chart
 * must give the same string twice. With fluid, the width is a guess:
 * the drawing stretches to the page without the text and dots that would distort, and a chart that
 * cannot stretch stays empty until createChart measures it.
 */
export function renderChart(
  chart: Chart,
  {
    width = 360,
    id = `re-chart-s${++drawings}`,
    fluid = false,
  }: { width?: number; id?: string; fluid?: boolean } = {},
) {
  const height = chartHeight(chart, width);
  const scene = chart.draw(width, height, id);
  const box = `0 0 ${width} ${height}`;
  const loose = fluid && chart.fits === "stretch";
  const keep = loose ? shapes : (marks: readonly Mark[]) => marks;
  const note =
    chart.message && !chart.loading
      ? `<p class="re-chart-message"${chart.fits === "center" ? " data-center" : ""}>${safe(chart.message)}</p>`
      : "";
  if (fluid && !chart.fits) return note;
  return (
    svg("grid", box, markup(keep(scene.grid)), loose) +
    svg("marks", box, markup(keep(scene.marks)), loose) +
    svg("live", box, markup(keep(scene.rest ?? [])), loose) +
    note
  );
}

function spoken({ title, rows }: Reading) {
  return `${title}${title && rows.length ? ": " : ""}${rows.map((row) => `${row.name} ${row.value}`).join(", ")}`;
}

/** Draws a chart into root and keeps it at the root's size. The root's own content comes back on destroy. */
export function createChart(
  root: HTMLElement,
  chart: Chart,
  options: ChartMountOptions = {},
): MountedChart {
  const document = root.ownerDocument;
  const view = document.defaultView as Window & typeof globalThis;
  const reduced = view.matchMedia("(prefers-reduced-motion: reduce)");
  const id = options.id ?? `re-chart-${++ids}`;
  const before = OWNED.map((name) => [name, root.getAttribute(name)] as const);
  const hadClass = root.classList.contains("re-chart");
  const heightBefore = root.style.getPropertyValue("--re-chart-height");
  const { legend } = options;
  const legendBefore = Array.from(legend?.childNodes ?? []);
  const content = Array.from(root.childNodes);
  const listeners = new AbortController();
  const { signal } = listeners;
  // A height that follows the width is measured first, so the page does not move under the observer.
  const guess =
    typeof chart.height === "number" ? 360 : root.clientWidth || 360;
  const layers = LAYERS.map((layer) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    node.setAttribute("class", `re-chart-layer re-chart-${layer}`);
    node.setAttribute("aria-hidden", "true");
    return node;
  });
  const message = document.createElement("p");
  message.className = "re-chart-message";
  let current = chart;
  let scene: Scene | undefined;
  let shown: readonly (readonly Mark[])[] = [[], []];
  let aimed = shown;
  let width = 0;
  let height = 0;
  /** The height the page gives beyond the chart's own, or 0. */
  let spare = 0;
  let active: number | null = null;
  /** Whether the reading started here and not in another chart of the group. */
  let leads = false;
  let focused: string | null = null;
  let held: string | null = null;
  let frame = 0;
  let tip: HTMLDivElement | undefined;
  /** The widest tooltip of the chart by estimate, counted when the first one opens. */
  let widest: number | undefined;
  let touching: AbortController | undefined;
  let isKeyed = false;
  /** Where the keyboard reader stands, also between readings. */
  let place: number | null = null;
  let pressed: readonly [x: number, y: number] | null = null;
  /** What the live layer shows, which on the way to new values is not where they end. */
  let lit: readonly Mark[] = [];
  let isLit = false;
  let isDestroyed = false;

  function paintLayers(marks: readonly (readonly Mark[])[]) {
    shown = marks;
    patch(layers[0], marks[0]);
    patch(layers[1], marks[1]);
  }

  const liveMarks = () =>
    (active === null ? scene?.rest : scene?.live?.(active)) ?? [];

  function paintLive(marks = liveMarks()) {
    if (!scene) return;
    const reading = active !== null;
    lit = marks;
    patch(layers[2], marks);
    if (reading && scene.quiet) root.dataset.quiet = scene.quiet;
    else delete root.dataset.quiet;
    if (active !== null && scene.quiet === "after")
      root.style.setProperty(
        "--re-chart-at",
        `${scene.at?.(active)[0] ?? 0}px`,
      );
    paintFocus();
  }

  function light(parent: Element, name: string | null | undefined) {
    for (const node of parent.querySelectorAll("[data-name]"))
      node.toggleAttribute("data-lit", node.getAttribute("data-name") === name);
  }

  function paintFocus() {
    root.toggleAttribute("data-focus", focused !== null);
    // Hover skips the walk over every mark unless a name was lit.
    if (focused !== null || isLit) light(layers[1], focused);
    isLit = focused !== null;
    if (!legend) return;
    const name = focused ?? (active === null ? null : current.name?.(active));
    legend.toggleAttribute("data-focus", Boolean(name));
    light(legend, name);
  }

  function draw(travels = false) {
    if (width <= 0) return;
    const from = shown;
    const read = active;
    const fromLive = read === null ? [] : lit;
    const first = scene?.first;
    scene = current.draw(width, height, id);
    if (scene.first !== first) describe();
    const to = [scene.grid, scene.marks];
    // A parent that renders often hands over the same drawing again. That is not a change to show.
    const isSame = travels && markup(aimed.flat()) === markup(to.flat());
    aimed = to;
    if (isSame && frame) {
      if (active !== null) paintLive();
      return;
    }
    view.cancelAnimationFrame(frame);
    frame = 0;
    for (const layer of layers)
      layer.setAttribute("viewBox", `0 0 ${width} ${height}`);
    if (!travels || isSame || reduced.matches || from[1].length === 0) {
      paintLayers(to);
      paintLive();
      return;
    }
    patch(layers[2], []);
    const start = view.performance.now();
    const step = (now: number) => {
      const time = Math.min(1, Math.max(0, now - start) / TRAVEL);
      if (time === 1) {
        frame = 0;
        paintLayers(to);
        paintLive();
        return;
      }
      const eased = 1 - (1 - time) ** 3;
      paintLayers(to.map((marks, index) => between(from[index], marks, eased)));
      // The mark of the point being read travels with its line.
      if (active !== null)
        paintLive(
          active === read ? between(fromLive, liveMarks(), eased) : liveMarks(),
        );
      frame = view.requestAnimationFrame(step);
    };
    step(start);
  }

  function describe() {
    // A chart keeps its tab stop while it loads, so focus is not thrown back to the page.
    const readable = current.count > 0;
    root.style.setProperty(
      "--re-chart-height",
      `${chartHeight(current, width || guess)}px`,
    );
    root.toggleAttribute("data-loading", Boolean(current.loading));
    root.toggleAttribute("data-grows", Boolean(current.grows));
    const values: Record<string, string | undefined> = {
      role: readable ? "slider" : "img",
      "aria-roledescription": readable ? "chart" : undefined,
      "aria-label": readable
        ? current.label
        : [current.label, current.loading ? undefined : current.text]
            .filter(Boolean)
            .join(": "),
      "aria-busy": current.loading ? "true" : undefined,
      tabindex: readable ? "0" : undefined,
      "aria-valuemin": readable ? String(scene?.first ?? 0) : undefined,
      "aria-valuemax": readable ? String(current.count - 1) : undefined,
    };
    const at = active ?? standing();
    values["aria-valuenow"] = readable ? String(at) : undefined;
    values["aria-valuetext"] = readable ? spoken(current.read(at)) : undefined;
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) root.removeAttribute(name);
      else if (root.getAttribute(name) !== value)
        root.setAttribute(name, value);
    }
    message.textContent = current.loading ? "" : (current.message ?? "");
    message.hidden = !message.textContent;
    message.toggleAttribute("data-center", current.fits === "center");
  }

  /** Where a reading by key starts: where the last one was, or the newest point. */
  function standing() {
    const last = current.count - 1;
    return Math.max(
      scene?.first ?? 0,
      Math.min(last, place ?? current.start ?? last),
    );
  }

  let listed: string | undefined;
  function list() {
    if (!legend) return;
    const items = renderLegend(current.legend ?? []);
    if (items === listed) return;
    listed = items;
    legend.innerHTML = items;
  }

  function hideTip() {
    tip?.remove();
    tip = undefined;
  }

  function widestTip() {
    let most = 0;
    for (let index = scene?.first ?? 0; index < current.count; index += 1) {
      const { title, rows } = current.read(index);
      most = Math.max(most, textWidth(title, 12.5));
      for (const { name, value, color } of rows)
        most = Math.max(
          most,
          textWidth(`${name}${value}`, 12.5) + (color ? 36 : 21),
        );
    }
    // The padding of the tooltip, and its narrowest and widest in styles.css.
    return Math.max(124, Math.min(280, most + 22));
  }

  function showTip(index: number) {
    if (!scene?.at) return;
    const box = root.getBoundingClientRect();
    if (box.bottom < 0 || box.top > view.innerHeight) {
      hideTip();
      return;
    }
    const isNew = !tip;
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "re-chart-tip";
      tip.setAttribute("aria-hidden", "true");
      tip.setAttribute("popover", "manual");
      root.append(tip);
      if (tip.isConnected) tip.showPopover?.();
    }
    const { title, rows } = current.read(index);
    const heading = document.createElement("p");
    heading.textContent = title;
    tip.replaceChildren(
      ...(title ? [heading] : []),
      ...rows.map((row) => {
        const line = document.createElement("div");
        if (row.color) {
          const swatch = document.createElement("i");
          swatch.style.background = row.color;
          line.append(swatch);
        }
        const name = document.createElement("span");
        name.textContent = row.name;
        const value = document.createElement("b");
        value.textContent = row.value;
        line.append(name, value);
        return line;
      }),
    );
    const scale = box.width / width || 1;
    const [x, y] = scene.at(index);
    const own = tip.getBoundingClientRect();
    const edge = document.documentElement.clientWidth - 8;
    const column = scene.quiet === "after" || scene.row === undefined;
    const point = box.left + x * scale;
    // Past the plot stand the values of the axis, which a tooltip would cut.
    const right = Math.min(edge, box.left + (scene.end ?? width) * scale + 4);
    const aside = own.width + 14;
    let left = point + aside > right ? point - aside : point + 14;
    let top = box.top + y * scale;
    // Beside the point it would cover a sparkline, or the next card where the plot is narrow.
    // The widest text decides for every point, so the tooltip does not jump between places.
    if (column) widest ??= widestTip();
    const start = Math.max(8, box.left - 16);
    const isNarrow =
      (Math.max(own.width, widest ?? 0) + 14) * 2 > right - start;
    if (column && (box.height < 60 || isNarrow)) {
      left = point - own.width / 2;
      // Over a plot it stays inside the card. A sparkline is narrower than the tooltip itself.
      if (box.height >= 60)
        left = Math.max(start, Math.min(box.right + 16 - own.width, left));
      const above = box.top - own.height - 8;
      const below = box.bottom + 8;
      const fits = below + own.height <= view.innerHeight - 8;
      top = (box.height < 60 && fits) || above < 8 ? below : above;
    } else if (!column) {
      left = point - own.width / 2;
      top -= own.height + 14;
      if (top < 8) top = box.top + y * scale + 18;
    }
    left = Math.max(8, Math.min(edge - own.width, left));
    top = Math.max(8, Math.min(view.innerHeight - own.height - 8, top));
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    if (isNew) {
      // Settles the first place before moves are animated, or Firefox flies in from the corner.
      tip.getBoundingClientRect();
      tip.setAttribute("data-moves", "");
    }
  }

  /** Reads a point here only, without telling the group. */
  function show(index: number | null, withTip: boolean) {
    const next =
      index === null ||
      current.loading ||
      index < (scene?.first ?? 0) ||
      index >= current.count
        ? null
        : index;
    if (next === null) hideTip();
    if (next !== active) {
      active = next;
      paintLive();
      describe();
      options.onRead?.(active);
      // The listener may have read another point or destroyed the chart.
      if (active !== next) return;
    }
    if (next !== null) {
      if (withTip) showTip(next);
      else hideTip();
    }
  }

  const follow = (index: number | null) => {
    leads = false;
    show(index, false);
  };
  const peers = options.group;
  if (peers) {
    if (!groups.has(peers)) groups.set(peers, new Set());
    groups.get(peers)?.add(follow);
  }

  function set(index: number | null, keyed = false) {
    isKeyed = keyed && index !== null;
    leads = true;
    if (keyed) place = index;
    show(index, true);
    leads = active !== null;
    if (peers)
      for (const peer of groups.get(peers) ?? [])
        if (peer !== follow) peer(active);
  }

  function end() {
    touching?.abort();
    touching = undefined;
    if (active !== null && leads) set(null);
  }

  /** Ends the reading of a point this chart can no longer show. A chart that only follows stays silent. */
  function drop() {
    if (leads) set(null);
    else show(null, false);
  }

  /** After a drawing: a day that lost its room is no longer read, and the tooltip follows its point. */
  function settle() {
    if (active !== null && active < (scene?.first ?? 0)) drop();
    if (tip && active !== null) showTip(active);
  }

  function point(event: PointerEvent) {
    if (!scene?.find || current.loading) return;
    const box = root.getBoundingClientRect();
    const scale = box.width / width || 1;
    const index = scene.find(
      (event.clientX - box.left) / scale,
      (event.clientY - box.top) / scale,
    );
    if (event.pointerType !== "mouse" && !touching) {
      touching = new AbortController();
      document.addEventListener(
        "pointerdown",
        (press) => {
          if (!root.contains(press.target as Node)) end();
        },
        { signal: touching.signal, capture: true },
      );
    }
    if (index < 0) drop();
    else set(index);
  }

  const on = <Type extends keyof HTMLElementEventMap>(
    type: Type,
    listener: (event: HTMLElementEventMap[Type]) => void,
  ) => root.addEventListener(type, listener, { signal });
  // A finger that lands may be about to scroll, so a touch reads when it lifts or moves sideways.
  on("pointermove", (event) => {
    if (pressed) {
      const across = Math.abs(event.clientX - pressed[0]);
      const along = Math.abs(event.clientY - pressed[1]);
      if (across < 10 || across <= along) return;
    }
    pressed = null;
    point(event);
  });
  on("pointerdown", (event) => {
    if (event.pointerType === "mouse") point(event);
    else pressed = [event.clientX, event.clientY];
  });
  on("pointerup", (event) => {
    pressed = null;
    if (event.pointerType !== "mouse") point(event);
  });
  on("pointerleave", (event) => {
    if (event.pointerType === "mouse") end();
  });
  on("pointercancel", () => {
    pressed = null;
    end();
  });
  on("blur", end);
  on("focus", () => {
    if (current.count > 0 && active === null && root.matches(":focus-visible"))
      set(standing(), true);
  });
  on("keydown", (event) => {
    if (current.count === 0 || event.altKey || event.ctrlKey || event.metaKey)
      return;
    const first = scene?.first ?? 0;
    const last = current.count - 1;
    const from = active ?? standing();
    const row = scene?.row ?? 1;
    // Down goes to the next row of a list or a calendar. Along an axis it lowers, as in any slider.
    const down = scene?.row === undefined ? -1 : 1;
    const page = Math.max(1, Math.round(current.count / 10 / row)) * row;
    const moves: Record<string, number> = {
      ArrowLeft: from - row,
      ArrowRight: from + row,
      ArrowUp: from - down,
      ArrowDown: from + down,
      PageUp: from - down * page,
      PageDown: from + down * page,
      Home: first,
      End: last,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    if (current.loading) return;
    // The first arrow shows where the reader stands. The next one moves.
    const isFirst = active === null && event.key.startsWith("Arrow");
    set(
      Math.max(first, Math.min(last, isFirst ? from : moves[event.key])),
      true,
    );
  });
  view.addEventListener(
    "scroll",
    (event) => {
      if (active === null || !leads) return;
      const moved = event.target;
      if (moved instanceof view.Node && !moved.contains(root)) return;
      // Tabbing to a chart scrolls it into view, so a keyboard reading moves with the page.
      if (!isKeyed) end();
      else showTip(active);
    },
    { signal, capture: true, passive: true },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || active === null || !leads) return;
      // A dialog around the chart closes on the next Escape, not on this one, wherever the focus is.
      event.preventDefault();
      event.stopPropagation();
      set(null);
    },
    { signal, capture: true },
  );

  function takeOver() {
    root.classList.add("re-chart");
    root.setAttribute("data-re-chart", "");
    root.replaceChildren(...layers, message);
  }

  if (legend)
    for (const type of ["pointerover", "pointerleave"] as const)
      legend.addEventListener(
        type,
        (event) => {
          if (event.pointerType !== "mouse") return;
          const row =
            type === "pointerover" &&
            (event.target as Element).closest("[data-name]");
          focused = row ? row.getAttribute("data-name") : held;
          paintFocus();
        },
        { signal },
      );

  height = chartHeight(chart, guess);
  describe();
  list();
  root.classList.add("re-chart");
  const unobserve = observe(root, (nextWidth, nextHeight) => {
    if (nextWidth <= 0) return;
    const isFirst = width === 0;
    const own = chartHeight(current, nextWidth);
    spare = nextHeight > own ? nextHeight : 0;
    const tall = current.grows && spare ? spare : own;
    if (!isFirst && nextWidth === width && tall === height) return;
    width = nextWidth;
    height = tall;
    root.style.setProperty("--re-chart-height", `${own}px`);
    if (isFirst) takeOver();
    draw();
    settle();
  });

  return {
    update(next) {
      if (isDestroyed) return;
      const before = chartHeight(current, width || guess);
      const own = chartHeight(next, width || guess);
      current = next;
      widest = undefined;
      if (active !== null && (active >= next.count || next.loading)) drop();
      // The listener may have destroyed the chart.
      if (isDestroyed) return;
      describe();
      // A box that keeps its height sends no new measure, so a chart of another height asks for it.
      if (own !== before) spare = root.clientHeight || spare;
      height = next.grows && spare > own ? spare : own;
      list();
      draw(true);
      settle();
    },
    read(index) {
      if (isDestroyed) return;
      if (index === null) drop();
      else set(index);
    },
    focus(name) {
      if (isDestroyed || (name === held && name === focused)) return;
      held = name;
      focused = name;
      paintFocus();
    },
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      end();
      if (active !== null) drop();
      view.cancelAnimationFrame(frame);
      listeners.abort();
      unobserve();
      if (peers) {
        groups.get(peers)?.delete(follow);
        if (groups.get(peers)?.size === 0) groups.delete(peers);
      }
      for (const [name, value] of before)
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      if (!hadClass) root.classList.remove("re-chart");
      root.style.removeProperty("--re-chart-at");
      if (heightBefore)
        root.style.setProperty("--re-chart-height", heightBefore);
      else root.style.removeProperty("--re-chart-height");
      for (const name of ["class", "style"])
        if (!root.getAttribute(name)) root.removeAttribute(name);
      if (legend) {
        legend.replaceChildren(...legendBefore);
        legend.removeAttribute("data-focus");
      }
      if (width > 0) root.replaceChildren(...content);
    },
  };
}
