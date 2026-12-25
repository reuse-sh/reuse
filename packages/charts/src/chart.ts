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
  /** What the chart adds to the tooltip of another chart in its group, when that is not every row. */
  brief?: readonly ReadingRow[];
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
  live?: (index: number, time?: number) => readonly Mark[];
  /** The point under x and y, or -1. */
  find?: (x: number, y: number) => number;
  /** Where the tooltip for a point is anchored. */
  at?: (index: number, time?: number) => readonly [x: number, y: number];
  /** The time at x, for a chart that is read between its points as well. */
  time?: (x: number) => number;
  /** Right edge of the plot, where values or names stand beside it. */
  end?: number;
  /** How the data quiets while a point is read: everything after it, everything else, or not at all. */
  quiet?: "after" | "others";
  /** Set for lists and grids, where ArrowDown moves on. How far ArrowLeft and ArrowRight move. */
  row?: number;
  /** The first point there is room to draw, when older ones are left out. */
  first?: number;
  /** The grid fills what the data leaves, so it swaps at once when the number of marks changes. */
  fills?: boolean;
}

/** One moment of a chart that moves with the clock. The next one is made from it. */
export interface Moment {
  scene: Scene;
  /** Nothing will move until the chart is updated. */
  rests: boolean;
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
  /** What a point says, or the time near it. */
  read: (index: number, time?: number) => Reading;
  draw: (width: number, height: number, id: string) => Scene;
  /** For a chart that moves with the clock: the drawing at a time, or at once where it belongs when calm. */
  play?: (
    before: Moment | undefined,
    now: number,
    width: number,
    height: number,
    id: string,
    calm: boolean,
  ) => Moment;
  /** What decides the drawing besides the data. Under reduced motion only a change of it shows at once. */
  view?: string;
  /** When a point was measured, and the point measured at a time or -1. Charts of a group then meet by time. */
  time?: (index: number) => number;
  seek?: (time: number) => number;
  /** The chart to draw in place of the shown one: a paused chart keeps the data that is on screen. */
  after?: (shown: Chart) => Chart;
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
  /** Charts with the same group name read the same point together, and one tooltip lists them all. */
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
/** A chart as the others in its group see it. */
interface Member {
  root: Element;
  follow: (...read: ReadPoint) => void;
  /** What this chart adds to the tooltip of another one. */
  rows: (index: number, time?: number) => readonly ReadingRow[];
  /** Another chart of the group changed what it says. */
  refresh: () => void;
  /** The point the group reads now, as its leader named it, its time, and whether time stands still for it. */
  reading: () => ReadPoint;
}
type ReadPoint = readonly [
  index: number | null,
  time?: number,
  isHeld?: boolean,
];
const groups = new Map<string, Set<Member>>();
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
    .filter(
      ([tag, { class: name }]) =>
        tag !== "text" &&
        tag !== "circle" &&
        !String(name).startsWith("re-chart-pill"),
    )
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
  const layers = ["grid", "marks", "live"].map((layer) => {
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
  /** The view box the layers have. */
  let boxed = "";
  /** The height the page gives beyond the chart's own, or 0. */
  let spare = 0;
  let active: number | null = null;
  /** The time being read, when a pointer stands between two points. */
  let when: number | undefined;
  /** Time stands still for a reading by key or call. Under a pointer it goes on. */
  let isHeld = false;
  /** Whether the reading started here and not in another chart of the group. */
  let leads = false;
  let focused: string | null = null;
  let held: string | null = null;
  let frame = 0;
  let tip: HTMLDivElement | undefined;
  /** What the tooltip says now. */
  let told: string | undefined;
  /** The widest and tallest tooltip of the chart by estimate, counted when the first one opens. */
  let reserve: { wide: number; tall: number } | undefined;
  /** The side of the point the open tooltip is on: before it, after it, or not chosen yet. */
  let side: -1 | 0 | 1 = 0;
  /** The point the open tooltip stood at last. */
  let stood: number | null = null;
  let glide: Animation | undefined;
  /** Where the mouse reads from. A key, a finger and a call read from the point itself. */
  let mouse: readonly [x: number, y: number] | null = null;
  /** Where a mouse or a finger is in the window, which finds its place again when the chart moves. */
  let spot: readonly [x: number, y: number] | null = null;
  let touching: AbortController | undefined;
  let isKeyed = false;
  /** Where the keyboard reader stands, also between readings. */
  let place: number | null = null;
  let pressed: readonly [x: number, y: number] | null = null;
  /** What the live layer shows, which on the way to new values is not where they end. */
  let lit: readonly Mark[] = [];
  let isLit = false;
  /** Where a chart that moves with the clock stands. */
  let moment: Moment | undefined;
  /** Calls off its next frame. */
  let halt: (() => void) | undefined;
  /** Its new data, which waits until the reading ends. */
  let waiting: Chart | undefined;
  /** The chart its scene was drawn from, and when. */
  let drawn: Chart | undefined;
  let drawnAt = 0;
  let watcher: IntersectionObserver | undefined;
  let isSeen = true;
  /** Nobody watched since the last frame, so the next one starts where the data is by then. */
  let wasAway = false;
  let isDestroyed = false;

  function paintLayers(marks: readonly (readonly Mark[])[]) {
    shown = marks;
    patch(layers[0], marks[0]);
    patch(layers[1], marks[1]);
  }

  const liveMarks = () =>
    (active === null ? scene?.rest : scene?.live?.(active, when)) ?? [];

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
        `${scene.at?.(active, when)[0] ?? 0}px`,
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

  const box = () => `0 0 ${width} ${height}`;
  function fit() {
    if (boxed === box()) return;
    boxed = box();
    for (const layer of layers) layer.setAttribute("viewBox", boxed);
  }

  /** Takes a chart that moves with the clock to this moment, and on to the next frame. */
  function play(now: number) {
    if (!current.play) return;
    const first = scene?.first;
    const calm = reduced.matches || wasAway;
    const next = current.play(moment, now, width, height, id, calm);
    moment = next;
    drawn = current;
    drawnAt = now;
    wasAway = !isSeen;
    if (next.scene !== scene) {
      scene = next.scene;
      fit();
      paintLayers([scene.grid, scene.marks]);
      // Also when this chart had no point there until now.
      if (isSeen && heard[0] !== null && !isHeld)
        if (leads && spot) aim();
        else self.follow(...heard);
      if (active === null || isHeld) patch(layers[2], liveMarks());
      if (scene.first !== first) describe();
    }
    roll();
  }

  /** Draws data and time that came while nobody watched, before a point is read. */
  function catchUp() {
    if (active !== null || !current.play || !scene) return;
    if (drawn !== current || wasAway) play(view.performance.now());
  }

  function roll() {
    if (halt || !isSeen || !moment) return;
    if (isDestroyed || isHeld || current.loading) return;
    if (moment.rests && drawn === current) return;
    const next = () => {
      const frame = view.requestAnimationFrame((now) => {
        halt = undefined;
        play(now);
      });
      halt = () => view.cancelAnimationFrame(frame);
    };
    if (reduced.matches) {
      // The line then moves on by the second, as a clock does.
      const timer = view.setTimeout(next, 1000);
      halt = () => view.clearTimeout(timer);
    } else next();
  }

  function stop() {
    halt?.();
    halt = undefined;
  }

  function draw(travels = false) {
    if (width <= 0) return;
    if (current.play) {
      view.cancelAnimationFrame(frame);
      frame = 0;
      if (!watcher) {
        watcher = new view.IntersectionObserver((entries) => {
          isSeen = entries[entries.length - 1].isIntersecting;
          if (isSeen) roll();
          else {
            wasAway = true;
            stop();
          }
        });
        watcher.observe(root);
      }
      const isAway = !isSeen || document.hidden;
      wasAway ||= isAway;
      const isPaced =
        reduced.matches &&
        halt &&
        drawn?.view === current.view &&
        boxed === box();
      if (travels && moment && !current.loading && (isAway || isPaced)) {
        roll();
        return;
      }
      stop();
      // Time that stands still does so also when the page gives another width.
      play(isHeld ? drawnAt : view.performance.now());
      paintLive();
      return;
    }
    stop();
    moment = undefined;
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
    fit();
    if (!travels || isSame || reduced.matches || from[1].length === 0) {
      paintLayers(to);
      paintLive();
      return;
    }
    patch(layers[2], []);
    const swaps = scene.fills && from[1].length !== to[1].length;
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
      paintLayers(
        swaps
          ? to
          : to.map((marks, index) => between(from[index], marks, eased)),
      );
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
    const at = active ?? standing();
    const values: Record<string, string | number | undefined> = {
      role: readable ? "slider" : "img",
      "aria-roledescription": readable ? "chart" : undefined,
      "aria-label": readable
        ? current.label
        : [current.label, current.loading ? undefined : current.text]
            .filter(Boolean)
            .join(": "),
      "aria-busy": current.loading ? "true" : undefined,
      tabindex: readable ? 0 : undefined,
      "aria-valuemin": readable ? (scene?.first ?? 0) : undefined,
      "aria-valuemax": readable ? current.count - 1 : undefined,
      "aria-valuenow": readable ? at : undefined,
      "aria-valuetext": readable ? spoken(current.read(at)) : undefined,
    };
    // The value of a focused slider is read out at every change, which a live chart would never end.
    const isQuiet =
      current.play &&
      readable &&
      !isHeld &&
      document.activeElement === root &&
      root.hasAttribute("aria-valuetext");
    for (const [name, value] of Object.entries(values)) {
      if (isQuiet && name.startsWith("aria-value")) continue;
      if (value === undefined) root.removeAttribute(name);
      else if (root.getAttribute(name) !== `${value}`)
        root.setAttribute(name, `${value}`);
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
    glide = undefined;
  }

  /** What the tooltip says: this chart in full, and the others of its group beside it. */
  function tell(index: number, time?: number): Reading {
    const own = current.read(index, time);
    const members = peers ? groups.get(peers) : undefined;
    if (!members || members.size < 2) return own;
    const rows = Array.from(members)
      // In the order of the page, whichever was drawn first.
      .sort((a, b) =>
        a.root.compareDocumentPosition(b.root) &
        view.Node.DOCUMENT_POSITION_PRECEDING
          ? 1
          : -1,
      )
      .flatMap((member) =>
        member === self
          ? own.rows
          : member.rows(index, time ?? current.time?.(index)),
      );
    // One color for all tells nothing apart.
    const isPlain =
      rows.length > 1 && rows.every((row) => row.color === rows[0].color);
    return {
      title: own.title,
      rows: isPlain ? rows.map(({ name, value }) => ({ name, value })) : rows,
    };
  }

  function measureTips() {
    let wide = 0;
    let tall = 0;
    const first = scene?.first ?? 0;
    // A long feed is measured at some of its points, so that a reading opens at once.
    const step = Math.ceil(current.count / 400);
    for (let index = first; index < current.count; index += step) {
      const { title, rows } = tell(index);
      tall = Math.max(tall, rows.length + (title ? 1 : 0));
      wide = Math.max(wide, textWidth(title, 12.5));
      for (const { name, value, color } of rows)
        wide = Math.max(
          wide,
          textWidth(`${name}${value}`, 12.5) + (color ? 36 : 21),
        );
    }
    // The padding and line height of the tooltip, and its narrowest and widest in styles.css.
    return {
      wide: Math.ceil(Math.max(124, Math.min(280, wide + 22))),
      tall: tall * 19 + 16,
    };
  }

  function fillTip(tip: HTMLElement, { title, rows }: Reading) {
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
  }

  function showTip(index: number) {
    if (!scene?.at) return;
    const box = root.getBoundingClientRect();
    if (box.bottom < 0 || box.top > view.innerHeight) {
      hideTip();
      return;
    }
    const isNew = !tip;
    const edge = document.documentElement.clientWidth - 8;
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "re-chart-tip";
      tip.setAttribute("aria-hidden", "true");
      tip.setAttribute("popover", "manual");
      root.append(tip);
      if (tip.isConnected) tip.showPopover?.();
      told = undefined;
      stood = null;
      side = 0;
      if (current.play) reserve = undefined;
    }
    reserve ??= measureTips();
    const reading = tell(index, when);
    const text = JSON.stringify(reading);
    if (told !== text) {
      fillTip(tip, reading);
      // One width for every point, so the text does not shift while the pointer moves.
      tip.style.minWidth = `${Math.min(reserve.wide, Math.max(0, edge - 8))}px`;
      told = text;
    }
    const seen = tip.getBoundingClientRect();
    const own = { width: tip.offsetWidth, height: tip.offsetHeight };
    // The estimate can fall short in a wide font. The width then grows once and stays.
    if (own.width > reserve.wide) {
      reserve.wide = own.width;
      tip.style.minWidth = `${own.width}px`;
    }
    const { wide } = reserve;
    const tall = Math.max(own.height, reserve.tall);
    const scale = box.width / width || 1;
    const [x, y] = scene.at(index, when);
    const isAlong = scene.quiet === "after" || scene.row === undefined;
    // A chart without an axis is a strip, such as a sparkline, and its number stands above it.
    const isLow = box.height < 60 || (isAlong && scene.end === undefined);
    const start = Math.max(8, box.left - 16);
    // Past the plot stand the values of the axis, which a tooltip would cut.
    const last = box.left + (scene.end ?? width) * scale;
    const end = Math.min(edge, last + 4);
    const px = !mouse
      ? box.left + x * scale
      : isAlong
        ? Math.min(last, mouse[0])
        : mouse[0];
    // The pointer stands up to half a step away from its point, which stays free as well.
    const beside =
      current.count > 1 && when === undefined
        ? scene.at(index ? index - 1 : 1)[0]
        : x;
    const reach = 14 + Math.min(40, (Math.abs(x - beside) * scale) / 2);
    const gap = mouse ? reach : 14;
    const before = side;
    let left: number;
    let top: number;
    // Both sides need room to spare, or a hand that trembles in the middle would flip it.
    if (isAlong && !isLow && (wide + reach) * 2 + 80 <= end - start) {
      // Beside the point. It changes sides only when it runs out of room.
      const hasRight = px + gap + wide <= end;
      if (side >= 0) side = hasRight ? 1 : -1;
      else if (px - gap - wide < start) side = 1;
      left = side > 0 ? px + gap : px - gap - own.width;
      top = box.top + y * scale;
    } else {
      left = px - own.width / 2;
      // Over a plot it stays inside the card. A sparkline is narrower than the tooltip itself.
      if (!isLow)
        left = Math.max(start, Math.min(box.right + 16 - own.width, left));
      if (isAlong || isLow) {
        // Clear of the plot and of the number over it. A hand hides what is under a finger.
        const hasAbove = box.top - tall - 16 >= 0;
        const hasBelow = box.bottom + tall + 16 <= view.innerHeight;
        const isTouched = touching && !mouse && !isKeyed;
        side = ((isLow || !isTouched) && hasBelow) || !hasAbove ? 1 : -1;
        top = side > 0 ? box.bottom + 8 : box.top - own.height - 8;
      } else {
        // In a list or a map it goes with the pointer both ways.
        const py = mouse ? mouse[1] : box.top + y * scale;
        const hasAbove = py - tall - 22 >= 0;
        if (side <= 0) side = hasAbove ? -1 : 1;
        else if (py + tall + 30 > view.innerHeight && hasAbove) side = -1;
        top = side > 0 ? py + 22 : py - own.height - 14;
      }
    }
    left = Math.round(Math.max(8, Math.min(edge - own.width, left)));
    top = Math.round(
      Math.max(8, Math.min(view.innerHeight - own.height - 8, top)),
    );
    tip.style.transform = `translate(${left}px, ${top}px)`;
    // With the mouse it keeps up exactly. A change of side and a step by key travel.
    const isStep = isKeyed && stood !== index;
    const isTurn = before !== 0 && before !== side;
    stood = index;
    if (isNew || !(isStep || isTurn) || reduced.matches) return;
    const dx = seen.left - left;
    const dy = seen.top - top;
    if (!dx && !dy) return;
    glide?.cancel();
    glide = tip.animate?.(
      [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }],
      { duration: isStep ? 160 : 240, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
    );
  }

  /** Reads a point here only, without telling the group. */
  function show(index: number | null, withTip: boolean, time?: number) {
    const next =
      index === null ||
      current.loading ||
      index < (scene?.first ?? 0) ||
      index >= current.count
        ? null
        : index;
    when = time;
    if (next === null) {
      isHeld = false;
      hideTip();
    }
    if (next !== active) {
      active = next;
      paintLive();
      describe();
      options.onRead?.(active);
      // The listener may have read another point or destroyed the chart.
      if (active !== next) return;
    } else if (next !== null && current.play) paintLive();
    if (next !== null && withTip) showTip(next);
    else hideTip();
    if (isHeld) stop();
    else if (waiting) {
      const chart = waiting;
      waiting = undefined;
      update(chart);
    } else roll();
  }

  const peers = options.group;
  /** The point here that another chart of the group means. */
  const mate = (index: number, time?: number) => {
    if (time === undefined || !current.seek) return index;
    // The data that waits for the end of a held reading may know this time already.
    if (waiting && time > (current.time?.(current.count - 1) ?? time))
      return -1;
    const own = current.seek(time);
    // A point just out of view still holds the line that comes into it.
    return own >= 0 && own + 1 === scene?.first ? own + 1 : own;
  };
  let heard: ReadPoint = [null];
  const self: Member = {
    root,
    follow(index, time, held = false) {
      if (isDestroyed) return;
      heard = [index, time, held];
      leads = false;
      if (index !== null) catchUp();
      const follow = () => {
        isHeld = held;
        show(index === null ? null : mate(index, time), false, time);
      };
      follow();
      // Without the point the reading ends, and data that waited for that may hold it.
      if (active === null) follow();
    },
    rows(given, time) {
      const index = mate(given, time);
      if (!scene || current.loading || index < (scene.first ?? 0)) return [];
      if (index >= current.count) return [];
      const { brief, rows } = current.read(index, time);
      return brief ?? rows;
    },
    refresh: retell,
    reading: () => heard,
  };
  const others = () =>
    Array.from(groups.get(peers ?? "") ?? []).filter((peer) => peer !== self);
  if (peers) {
    if (!groups.has(peers)) groups.set(peers, new Set());
    groups.get(peers)?.add(self);
  }

  /** Takes up the reading of the group, for a chart that mounts or loads in the middle of it. */
  function join() {
    if (active !== null) return;
    const read = others()
      .map((peer) => peer.reading())
      .find(([index]) => index !== null);
    if (read) self.follow(...read);
  }

  /** Says the open tooltip again, after this chart or another of its group changed. */
  function retell() {
    told = undefined;
    // The tooltip of a moving chart is told again at every value, and would change its width each time.
    if (!current.play) reserve = undefined;
    if (tip && active !== null) showTip(active);
  }

  function tellPeers() {
    for (const peer of others()) peer.refresh();
  }

  function set(index: number | null, keyed = false, time?: number) {
    catchUp();
    isKeyed = keyed && index !== null;
    if (keyed) mouse = spot = null;
    isHeld = !spot || !current.play || reduced.matches;
    leads = true;
    if (keyed) place = index;
    // The chart may move on inside show, and must not take up the reading that ends here.
    if (index === null) heard = [null];
    show(index, true, time);
    leads = active !== null;
    heard = [active, when ?? current.time?.(active ?? -1), isHeld];
    for (const peer of others()) peer.follow(...heard);
  }

  /** Reads what is under the pointer. */
  function aim() {
    if (!scene?.find || !spot) return;
    const box = root.getBoundingClientRect();
    const scale = box.width / width || 1;
    const x = (spot[0] - box.left) / scale;
    const index = scene.find(x, (spot[1] - box.top) / scale);
    if (index < 0) drop();
    else set(index, false, scene.time?.(x));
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
    retell();
  }

  function point(event: PointerEvent) {
    catchUp();
    if (!scene?.find || current.loading) return;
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
    spot = [event.clientX, event.clientY];
    mouse = event.pointerType === "mouse" ? spot : null;
    aim();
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
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!current.count || !/^(Arrow|Page|Home|End)/.test(event.key)) return;
    catchUp();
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
    if (isFirst) {
      join();
      tellPeers();
    }
  });

  function update(next: Chart) {
    if (isDestroyed) return;
    waiting = undefined;
    // Points of a live chart leave at one end and come at the other, so while one is held all stay.
    if (current.play && next.play && !next.loading)
      if (isHeld) {
        waiting = next;
        return;
      } else {
        place = null;
        // The pointer finds its point again among those that are left.
        if (active !== null)
          active = Math.min(active, Math.max(0, next.count - 1));
      }
    next = next.after?.(current) ?? next;
    const before = chartHeight(current, width || guess);
    const own = chartHeight(next, width || guess);
    const hadNone = current.loading || current.count === 0;
    current = next;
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
    if (hadNone) join();
    tellPeers();
  }

  return {
    update,
    read(index) {
      if (isDestroyed) return;
      mouse = spot = null;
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
      drop();
      view.cancelAnimationFrame(frame);
      stop();
      watcher?.disconnect();
      listeners.abort();
      unobserve();
      if (peers) {
        groups.get(peers)?.delete(self);
        if (groups.get(peers)?.size === 0) groups.delete(peers);
        tellPeers();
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
